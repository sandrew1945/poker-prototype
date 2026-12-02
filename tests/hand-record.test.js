import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { readTypedAmount, readTypedNet, readTypedWholeNumber } from '../js/amount.js';
import { CARD_SHAPE, formatCard, isCard, parseCard } from '../js/cards.js';
import {
  ACTION_TYPE, editsOf, findField, findStandardRecord, isHandOver, MISSING_ITEM, missingItemsOf, OUTCOME,
  resolveStandardRecord, withActionEdit, withCardEdit, withContextEdit, withNet, withReading, withResult,
} from '../js/hand-record.js';
import { SAMPLE_DATA } from '../js/sample-data/index.js';
import { createSessionData } from '../js/situations.js';
import { findRecord } from '../js/tournament.js';

const EXAMPLE_HAND_1 = 'AKo r2.5bb BB c';
const EXAMPLE_HAND_2 = 'AQs r BB c / Q72 BB x b1200 BB f';
const EXAMPLE_HAND_3 = 'A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣';

function sessionRecord(handNumber) {
  const { tournament } = createSessionData('in-progress');
  return { tournament, record: findRecord(tournament, handNumber) };
}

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
  test('each hand of the drafts and each example hand of section 4.3 has a standard record', () => {
    const { records } = createSessionData('in-progress').tournament;
    for (const handNumber of [19, 21, 26]) {
      assert.ok(findStandardRecord(records[handNumber - 1].text), `#${handNumber}`);
    }
    for (const text of [EXAMPLE_HAND_1, EXAMPLE_HAND_2, EXAMPLE_HAND_3]) {
      assert.ok(findStandardRecord(text), text);
    }
    for (const row of Object.values(SAMPLE_DATA.handDetailStateRecords)) {
      assert.ok(findStandardRecord(row.text), row.text);
    }
  });

  test('example hand 1 is the text of #26, and example hand 3 is the text of #19', () => {
    const { records } = createSessionData('in-progress').tournament;
    assert.equal(records[25].text, EXAMPLE_HAND_1);
    assert.equal(records[18].text, EXAMPLE_HAND_3);
  });

  test('a text that the sample data do not have has no standard record: #20 waits for the parse', () => {
    assert.equal(findStandardRecord('A? r BB c / K72'), null);
    assert.equal(findStandardRecord(''), null);
    assert.equal(findStandardRecord(`  ${EXAMPLE_HAND_1}  `).text, EXAMPLE_HAND_1);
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
  test('example hand 3: the streets, the board, the pots, the showdown, and the net (P08-A)', () => {
    const { record } = sessionRecord(19);
    const resolved = resolveStandardRecord(findStandardRecord(record.text), record);
    assert.deepEqual(resolved.heroCards.map((field) => field.card), ['A♠', 'K♦']);
    assert.deepEqual(resolved.streets.map((street) => street.pot), [null, 3000, 5400, 11400]);
    assert.deepEqual(resolved.showdown.board.map((field) => field.card), ['K♥', '7♠', '2♦', '5♣', '9♥']);
    assert.deepEqual(resolved.showdown.board.map((field) => field.fieldId), ['board-0', 'board-1', 'board-2', 'board-3', 'board-4']);
    assert.equal(resolved.showdown.decision.text, 'Hero wins');
    assert.equal(resolved.actual.net, 6200);
    assert.deepEqual(resolved.missingItems, []);
  });

  test('a field with two readings is not sure, and so is its pot (P08-D, M4-03-R15, M4-11-R6)', () => {
    const { record } = sessionRecord(21);
    const standard = findStandardRecord(record.text);
    const resolved = resolveStandardRecord(standard, record);
    const field = findField(resolved, 'preflop-1').field;
    assert.equal(field.isUnsure, true);
    assert.equal(resolved.streets[0].isPotUnsure, true);
    assert.equal(resolved.streets[0].pot, 4600);
  });

  test('a selected reading is a fact: no highlight, and the pot of the reading (P08-E, M4-03-A9)', () => {
    const { record } = sessionRecord(21);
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

  test('the missing items go when the player gives the result or the hole cards (M4-10-R1, R6)', () => {
    const { record } = sessionRecord(26);
    const standard = findStandardRecord(record.text);
    assert.deepEqual(missingItemsOf(standard, record), [MISSING_ITEM.ACTIONS, MISSING_ITEM.RESULT]);
    assert.deepEqual(missingItemsOf(standard, withResult(record, OUTCOME.LOST)), [MISSING_ITEM.ACTIONS]);
    const hand7 = { ...record, text: SAMPLE_DATA.handDetailStateRecords.hand7.text, edits: undefined };
    const standard7 = findStandardRecord(hand7.text);
    assert.deepEqual(missingItemsOf(standard7, hand7), [MISSING_ITEM.HOLE_CARDS, MISSING_ITEM.RESULT]);
    assert.deepEqual(missingItemsOf(standard7, withCardEdit(hand7, 'hero-1', 'K')), [MISSING_ITEM.RESULT]);
    assert.deepEqual(missingItemsOf(null, record), []);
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
      result: null,
      net: null,
    });
  });
});

describe('a hand that is over (Part 3, M6-01-R20)', () => {
  test('a newer record, a fold of Hero, a showdown, or a result shows that the hand is over', () => {
    const { tournament, record } = sessionRecord(26);
    assert.equal(isHandOver(record, tournament), true, 'a newer record (#27)');
    const newest = { ...tournament, records: tournament.records.slice(0, 26) };
    assert.equal(isHandOver(record, newest), false);
    assert.equal(isHandOver(withResult(record, OUTCOME.WON), newest), true);
    assert.equal(isHandOver({ ...record, isHandOverConfirmed: true }, newest), true);
    assert.equal(isHandOver({ ...record, text: '72o f' }, newest), true, 'Hero folds');
    assert.equal(isHandOver({ ...record, text: EXAMPLE_HAND_3 }, newest), true, 'a showdown');
    assert.equal(isHandOver({ ...record, text: 'A? r BB c / K72' }, newest), false, 'no standard record');
    assert.equal(isHandOver(record, { ...newest, status: 'ended' }), true, 'the tournament is ended');
  });

  test('a one-tap fold is over', () => {
    const { tournament, record } = sessionRecord(27);
    assert.equal(isHandOver(record, tournament), true);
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
