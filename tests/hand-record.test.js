import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { readTypedAmount, readTypedNet, readTypedWholeNumber } from '../js/amount.js';
import { CARD_SHAPE, formatCard, isCard, parseCard } from '../js/cards.js';
import {
  ACTION_TYPE, editsOf, findField, findStandardRecord, MISSING_ITEM, missingItemsOf, OUTCOME,
  resolveStandardRecord, standardRecordOf, withActionEdit, withCardEdit, withContextEdit, withNet, withReading, withResult,
} from '../js/hand-record.js';
import { SAMPLE_DATA } from '../js/sample-data/index.js';
import { settledRecordOf } from '../js/settled-record.js';
import { settleRecord } from '../js/settlement.js';
import { createSessionData } from '../js/situations.js';
import { findRecord, RECORD_KIND } from '../js/tournament.js';

const EXAMPLE_HAND_1 = 'AKo r2.5bb BB c';
const EXAMPLE_HAND_2 = 'AQs r BB c / Q72 BB x b1200 BB f';
const EXAMPLE_HAND_3 = 'A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣';

function sessionRecord(recordId) {
  const { tournament } = createSessionData('in-progress');
  return { tournament, record: findRecord(tournament, recordId) };
}

/** A sample hand with the text of the earlier drafts: the Draft #26, or #21 with two readings. */
function earlierRecord(hand) {
  const { tournament, record } = sessionRecord(hand.recordId);
  return { tournament, record: { ...record, text: hand.text, isDraft: hand.isDraft, tags: [...hand.tags] } };
}

const { draft26: DRAFT_26, twoReadings21: TWO_READINGS_21 } = SAMPLE_DATA.records.earlierHands;

function allCards(standard) {
  const streets = standard.streets.flatMap((street) => street.board ?? []);
  const players = standard.showdown ? standard.showdown.players.flatMap((player) => player.cards ?? []) : [];
  return [...standard.heroCards, ...streets, ...players];
}

describe('the notation of a card (M4-05-R1, R9)', () => {
  test('a card has a rank and a suit, a rank only, or is unknown', () => {
    assert.deepEqual(parseCard('A♠'), { rank: 'A', suit: '♠', shape: CARD_SHAPE.FULL });
    assert.deepEqual(parseCard('T'), { rank: 'T', suit: null, shape: CARD_SHAPE.RANK_ONLY });
    assert.deepEqual(parseCard('?'), { rank: null, suit: null, shape: CARD_SHAPE.UNKNOWN });
    assert.equal(formatCard('J', '♠'), 'J♠');
    assert.equal(formatCard('J', null), 'J');
    assert.equal(formatCard(null, null), '?');
  });

  test('a text that is not a card is not accepted', () => {
    for (const text of ['1♠', 'A♠♠', 'As', '', 'AK', null]) {
      assert.equal(isCard(text), false, String(text));
    }
    assert.throws(() => formatCard(null, '♠'), RangeError);
  });
});

describe('the standard records of the sample data (M4-03-R12 to R17)', () => {
  test('each recorded sample hand, each example hand of section 4.3, and each hand of the drafts has a standard record', () => {
    const { records } = createSessionData('in-progress').tournament;
    for (const record of records.filter((candidate) => candidate.text)) {
      assert.ok(findStandardRecord(record.text), `#${record.id}`);
    }
    for (const text of [EXAMPLE_HAND_1, EXAMPLE_HAND_2, EXAMPLE_HAND_3, DRAFT_26.text, TWO_READINGS_21.text]) {
      assert.ok(findStandardRecord(text), text);
    }
    for (const row of Object.values(SAMPLE_DATA.handDetailStateRecords)) {
      assert.ok(findStandardRecord(row.text), row.text);
    }
  });

  test('example hand 3 is the text of #19, and a Draft is a hand with a missing item', () => {
    const { records } = createSessionData('in-progress').tournament;
    assert.equal(records[18].text, EXAMPLE_HAND_3);
    for (const record of records.filter((candidate) => candidate.text)) {
      assert.equal(record.isDraft, missingItemsOf(findStandardRecord(record.text), record).length > 0, `#${record.id}`);
    }
  });

  test('a text that the sample data do not have has no standard record', () => {
    assert.equal(findStandardRecord('KK r'), null);
    assert.equal(findStandardRecord(''), null);
    assert.equal(findStandardRecord(`  ${EXAMPLE_HAND_1}  `).text, EXAMPLE_HAND_1);
  });

  test('a usual fold has "Hero folds" after the text, with no missing item and no winner (M4-04-R2, M4-10-R1)', () => {
    const standard = findStandardRecord(EXAMPLE_HAND_1);
    const resolved = resolveStandardRecord(standard, { kind: RECORD_KIND.FOLD, text: EXAMPLE_HAND_1 });
    const actions = resolved.streets.flatMap((street) => street.actions.map((value) => [value.fieldId, value.actor, value.type]));
    assert.deepEqual(actions, [['preflop-0', 'Hero', 'raiseTo'], ['preflop-1', 'BB', 'call'], ['preflop-2', 'Hero', 'fold']]);
    assert.deepEqual(resolved.streets.map((street) => street.street), ['preflop']);
    assert.deepEqual([resolved.missingItems, resolved.result, resolved.playerResult], [[], 'Hero folded', null]);
    // The sample data and a saved hand with the same text do not change.
    assert.deepEqual(resolveStandardRecord(standard, { kind: RECORD_KIND.HAND }).missingItems, [MISSING_ITEM.RESULT]);
  });

  test('the fold of a usual fold goes to the last street of the text; the player can change it on P08', () => {
    const text = 'A? r BB c / K72';
    const fold = { kind: RECORD_KIND.FOLD, text };
    const resolved = resolveStandardRecord(findStandardRecord(text), fold);
    assert.deepEqual(resolved.streets.map((street) => [street.street, street.actions.length]), [['preflop', 2], ['flop', 1]]);
    const changed = withActionEdit(fold, 'flop-0', { type: ACTION_TYPE.CHECK });
    assert.deepEqual(missingItemsOf(findStandardRecord(text), changed), [MISSING_ITEM.RESULT]);
  });

  test('each sample text gives a fold of Hero with "Fold", except a hand that Hero did not play', () => {
    for (const standard of SAMPLE_DATA.standardRecords) {
      const resolved = resolveStandardRecord(standard, { kind: RECORD_KIND.FOLD, text: standard.text });
      const folds = resolved.streets.flatMap((street) => street.actions).filter((value) => value.actor === 'Hero' && value.type === ACTION_TYPE.FOLD);
      assert.equal(folds.length, resolved.isHeroIn ? 1 : 0, standard.text);
      assert.deepEqual(resolved.missingItems, [], standard.text);
    }
  });

  test('hand 29 is a hand that Hero did not play (O11)', () => {
    const { text } = SAMPLE_DATA.handDetailStateRecords.hand29;
    assert.equal(resolveStandardRecord(findStandardRecord(text), { edits: null }).isHeroIn, false);
    assert.equal(resolveStandardRecord(findStandardRecord(EXAMPLE_HAND_3), { edits: null }).isHeroIn, true);
  });

  test('each card is valid, and no fuzzy card has a suit (M4-05-R2)', () => {
    for (const standard of SAMPLE_DATA.standardRecords) {
      assert.ok(allCards(standard).every(isCard), standard.text);
      if (standard.heroCardKind) {
        assert.ok(standard.heroCards.every((card) => parseCard(card).suit === null), standard.text);
      }
      for (const player of standard.showdown ? standard.showdown.players : []) {
        if (player.cardKind) {
          assert.ok(player.cards.every((card) => parseCard(card).suit === null), standard.text);
        }
      }
    }
  });

  test('each action kind is known, and a pot that depends on a field names an action with readings', () => {
    for (const standard of SAMPLE_DATA.standardRecords) {
      for (const street of standard.streets) {
        assert.ok(street.actions.every((value) => Object.values(ACTION_TYPE).includes(value.type)), standard.text);
        if (street.potDependsOn) {
          const index = Number(street.potDependsOn.split('-')[1]);
          assert.ok(street.actions[index].readings.length > 1, standard.text);
        }
      }
    }
  });
});

describe('the record that P08 shows, with the changes of the player', () => {
  test('example hand 3: the streets, the board, the pots, and the showdown (P08-A)', () => {
    const { record } = sessionRecord(19);
    const resolved = resolveStandardRecord(findStandardRecord(record.text), record);
    assert.deepEqual(resolved.heroCards.map((field) => field.card), ['A♠', 'K♦']);
    assert.deepEqual(resolved.streets.map((street) => street.pot), [null, 3000, 5400, 11400]);
    assert.deepEqual(resolved.showdown.board.map((field) => field.card), ['K♥', '7♠', '2♦', '5♣', '9♥']);
    assert.deepEqual(resolved.showdown.board.map((field) => field.fieldId), ['board-0', 'board-1', 'board-2', 'board-3', 'board-4']);
    assert.equal(resolved.showdown.decision.text, 'Hero wins');
    assert.deepEqual(resolved.missingItems, []);
  });

  test('a field with two readings is not sure, and so is its pot (P08-D, M4-03-R15, M4-11-R6)', () => {
    const { record } = earlierRecord(TWO_READINGS_21);
    const standard = findStandardRecord(record.text);
    const resolved = resolveStandardRecord(standard, record);
    const field = findField(resolved, 'preflop-1').field;
    assert.equal(field.isUnsure, true);
    assert.equal(resolved.streets[0].isPotUnsure, true);
    assert.equal(resolved.streets[0].pot, 4600);
  });

  test('a selected reading is a fact: no highlight, and the pot of the reading (P08-E, M4-03-A9)', () => {
    const { record } = earlierRecord(TWO_READINGS_21);
    const standard = findStandardRecord(record.text);
    const resolved = resolveStandardRecord(standard, withReading(record, 'preflop-1', 1));
    const field = findField(resolved, 'preflop-1').field;
    assert.equal(field.type, ACTION_TYPE.RAISE_BY);
    assert.equal(field.totalChips, 4000);
    assert.equal(field.isUnsure, false);
    assert.deepEqual([resolved.streets[0].pot, resolved.streets[0].isPotUnsure], [5600, false]);
    const current = resolveStandardRecord(standard, withReading(record, 'preflop-1', 0));
    assert.equal(findField(current, 'preflop-1').field.isUnsure, false);
  });

  test('a change of a fold changes the end of the hand: the showdown, the result, and the missing items (M4-03-R16)', () => {
    const endingAfter = (recordId, fieldId, value) => {
      const { record } = sessionRecord(recordId);
      const resolved = resolveStandardRecord(findStandardRecord(record.text), withActionEdit(record, fieldId, value));
      return [resolved.showdown === null, resolved.result, resolved.missingItems];
    };
    const fold = { type: ACTION_TYPE.FOLD };
    const call = { type: ACTION_TYPE.CALL };
    // Hero folds: the App does not name the winner (M4-12-R15).
    assert.deepEqual(endingAfter(19, 'river-0', fold), [true, 'Hero folded', []]);
    assert.deepEqual(endingAfter(26, 'flop-0', fold), [true, 'Hero folded', []]);
    assert.deepEqual(endingAfter(19, 'river-1', fold), [true, 'Hero wins, no showdown', []]);
    // No fold decides the hand: the result is missing (M4-10-R1).
    assert.deepEqual(endingAfter(26, 'flop-1', call), [true, null, [MISSING_ITEM.RESULT]]);
    assert.deepEqual(endingAfter(23, 'preflop-2', call), [true, null, [MISSING_ITEM.RESULT]]);
    // A change of an amount does not change the end of the hand.
    assert.deepEqual(endingAfter(26, 'flop-0', { type: ACTION_TYPE.BET, chips: 900 }), [true, 'Hero wins, no showdown', []]);
  });

  test('the result and the net that the text gives do not apply after a fold decides the hand', () => {
    const { text } = SAMPLE_DATA.handDetailStateRecords.hand10;
    const changed = withActionEdit({ kind: RECORD_KIND.HAND, text }, 'river-1', { type: ACTION_TYPE.FOLD });
    const resolved = resolveStandardRecord(findStandardRecord(text), changed);
    assert.deepEqual([resolved.playerResult, resolved.playerResultHint, resolved.result], [null, null, 'Hero wins, no showdown']);
    const sidePot = SAMPLE_DATA.handDetailStateRecords.hand15.text;
    const heroFolds = withActionEdit({ kind: RECORD_KIND.HAND, text: sidePot }, 'river-1', { type: ACTION_TYPE.FOLD });
    assert.equal(resolveStandardRecord(findStandardRecord(sidePot), heroFolds).actual, null);
  });

  test('an edited action and an edited card replace the values of the parse (M4-03-R16)', () => {
    const { record } = sessionRecord(19);
    const edited = withCardEdit(withActionEdit(record, 'flop-0', { type: 'bet', chips: 1250 }), 'board-0', 'K♠');
    const resolved = resolveStandardRecord(findStandardRecord(record.text), edited);
    assert.deepEqual(
      { type: findField(resolved, 'flop-0').field.type, chips: findField(resolved, 'flop-0').field.chips },
      { type: 'bet', chips: 1250 },
    );
    assert.equal(resolved.showdown.board[0].card, 'K♠');
    assert.equal(record.edits, undefined, 'the input record does not change');
    assert.deepEqual(withActionEdit(record, 'river-0', { type: 'fold', chips: 5 }).edits.actions['river-0'], { type: 'fold' });
    assert.throws(() => withActionEdit(record, 'flop-0', { type: 'limp' }), RangeError);
    assert.throws(() => withCardEdit(record, 'board-0', 'X♠'), RangeError);
  });

  test('the mark "o" or "s" shows only while a hole card has no suit (M4-05-A5, A7)', () => {
    const { record } = sessionRecord(26);
    const standard = findStandardRecord(record.text);
    assert.equal(resolveStandardRecord(standard, record).heroCardKind, 'o');
    const specific = withCardEdit(withCardEdit(record, 'hero-0', 'A♠'), 'hero-1', 'K♦');
    assert.equal(resolveStandardRecord(standard, specific).heroCardKind, null);
  });

  test('the missing items are the opponents and the result; the result goes when the player gives it (M4-10-R1, R6)', () => {
    const { record: draft } = earlierRecord(DRAFT_26);
    const standard = findStandardRecord(draft.text);
    assert.deepEqual(missingItemsOf(standard, draft), [MISSING_ITEM.RESULT]);
    assert.deepEqual(missingItemsOf(standard, withResult(draft, OUTCOME.LOST)), []);
    const { record: allIn } = sessionRecord(22);
    const allInStandard = findStandardRecord(allIn.text);
    assert.deepEqual(missingItemsOf(allInStandard, allIn), [MISSING_ITEM.OPPONENTS, MISSING_ITEM.RESULT]);
    assert.deepEqual(missingItemsOf(allInStandard, withResult(allIn, OUTCOME.LOST)), [MISSING_ITEM.OPPONENTS]);
    assert.deepEqual(missingItemsOf(null, draft), []);
  });

  test('an unknown hole card is not a missing item (P2-Q53)', () => {
    const { record } = sessionRecord(20);
    assert.deepEqual(missingItemsOf(findStandardRecord(record.text), record), [MISSING_ITEM.RESULT]);
  });

  test('the net and the context of the player replace the values of the record (M4-12-R8, M4-08-R7)', () => {
    const { record } = sessionRecord(19);
    assert.equal(resolveStandardRecord(findStandardRecord(record.text), withNet(record, -1000)).actual.net, -1000);
    assert.throws(() => withNet(record, 2.5), RangeError);
    const blinds = { smallBlind: 300, bigBlind: 600, ante: 600 };
    const changed = withContextEdit(record, { level: 'L6', blinds, heroPosition: 'HJ' });
    assert.deepEqual([changed.context.level, changed.context.blinds, changed.context.heroPosition], ['L6', blinds, 'HJ']);
    assert.equal(changed.context.time, record.context.time);
    assert.equal(changed.isContextConfirmed, true);
  });

  test('the changes of a record from the storage that are not valid are not used', () => {
    assert.deepEqual(editsOf({ edits: { actions: 'x', result: 'maybe', net: 'NaN' } }), {
      actions: {},
      readings: {},
      cards: {},
      opponents: [],
      result: null,
      net: null,
    });
  });
});

describe('a change of an earlier action to "Fold" (review finding F5 of POKER-65)', () => {
  const ACTIONS_OF = (resolved) => resolved.streets.map((street) => street.actions.map((action) => `${action.actor} ${action.type}`));

  test('the later actions of the player do not count; a change back shows them again', () => {
    const { record } = sessionRecord(19);
    const standard = standardRecordOf(record);
    const folded = withActionEdit(record, 'flop-0', { type: ACTION_TYPE.FOLD });
    assert.deepEqual(ACTIONS_OF(resolveStandardRecord(standard, folded)), [
      ['Hero raiseTo', 'BTN call'], ['Hero fold', 'BTN call'], ['BTN call'], ['BTN check'],
    ]);
    const back = withActionEdit(folded, 'flop-0', { type: ACTION_TYPE.BET, chips: 1200 });
    assert.deepEqual(ACTIONS_OF(resolveStandardRecord(standard, back)), ACTIONS_OF(resolveStandardRecord(standard, record)));
  });

  test('the net has only the chips before the fold', () => {
    const { record } = sessionRecord(19);
    const heroFolds = withActionEdit(record, 'flop-0', { type: ACTION_TYPE.FOLD });
    assert.equal(settleRecord(heroFolds, { startChips: 18400 }).net, -1000);
    const buttonFolds = withActionEdit(record, 'preflop-1', { type: ACTION_TYPE.FOLD });
    assert.equal(settleRecord(buttonFolds, { startChips: 18400 }).net, 1000);
  });
});

describe('the keys H and V in a text (M4-03-R18, A13)', () => {
  function resolvedOf(text) {
    const standard = findStandardRecord(text);
    return resolveStandardRecord(standard, { ...sessionRecord(26).record, text });
  }

  test('V with no position shows as "V"; the net waits for the position of V', () => {
    const text = 'AKo r2.5bb V c / K72 b1200 V f';
    const resolved = resolvedOf(text);
    assert.deepEqual(resolved.streets.map((street) => street.actions[1].actor), ['V', 'V']);
    assert.deepEqual([resolved.result, resolved.missingItems], ['Hero wins, no showdown', []]);
    assert.deepEqual(settleRecord({ ...sessionRecord(26).record, text }).missing, ['position of V']);
  });

  test('V with a position is that opponent, with no highlight', () => {
    const actors = resolvedOf('AKo r2.5bb BTN c / K72 b1200 V f').streets.map((street) => street.actions[1]);
    assert.deepEqual(actors.map((action) => [action.actor, Boolean(action.isActorUnsure)]), [['BTN', false], ['BTN', false]]);
  });
});

describe('the all-in of Hero with no amount (M4-07-R6, A4)', () => {
  test('the start chips give the amount and the call after it', () => {
    const { record } = sessionRecord(22);
    const called = { ...record, text: 'QQ ai BB c lose', context: { ...record.context, heroPosition: 'CO' } };
    const standard = settledRecordOf(called, settleRecord(called, { startChips: 24400 }), 24400);
    assert.deepEqual(standard.streets[0].actions.map((action) => action.chips), [24400, 24400]);
    const unknown = settledRecordOf(called, settleRecord(called), null);
    assert.deepEqual(unknown.streets[0].actions.map((action) => action.chips), [null, null]);
  });
});

describe('the boxes of P08 accept only numbers', () => {
  test('an amount (P08-F)', () => {
    assert.deepEqual(readTypedAmount('1,250'), { isEmpty: false, isValid: true, value: 1250 });
    assert.deepEqual(readTypedAmount(' 2.5 '), { isEmpty: false, isValid: true, value: 2.5 });
    assert.deepEqual(readTypedAmount(''), { isEmpty: true, isValid: true, value: null });
    for (const text of ['1e3', '-5', '1.2.3', '<b>', '12k']) {
      assert.equal(readTypedAmount(text).isValid, false, text);
    }
  });

  test('a whole number (P08-O) and a net result with a sign (M4-12-R8)', () => {
    assert.equal(readTypedWholeNumber('400'), 400);
    assert.equal(readTypedWholeNumber('4.5'), null);
    assert.equal(readTypedNet('-1,000'), -1000);
    assert.equal(readTypedNet('−1000'), -1000);
    assert.equal(readTypedNet('+6200'), 6200);
    assert.equal(readTypedNet(''), null);
    assert.equal(readTypedNet('12 chips'), null);
  });
});
