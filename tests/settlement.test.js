import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { ANTE_TYPE, anteTypeOf, forcedBetsOf, withAnteType } from '../js/forced-bets.js';
import { handStatusText, notRecordedText } from '../js/hand-status-labels.js';
import { withActionEdit, withNet, withResult } from '../js/hand-record.js';
import { SAMPLE_DATA } from '../js/sample-data/index.js';
import { settledRecordOf } from '../js/settled-record.js';
import { HAND_STATUS, settleRecord } from '../js/settlement.js';

const L5_BLINDS = { smallBlind: 200, bigBlind: 400, ante: 400 };
const SMALL_ANTE_BLINDS = { smallBlind: 200, bigBlind: 400, ante: 40 };

/** The context of a hand in L5 at a table of 9 players with the BB Ante. */
function contextOf(heroPosition, details = {}) {
  return { blinds: L5_BLINDS, anteType: ANTE_TYPE.BB_ANTE, playerCount: 9, heroPosition, isPositionToCalibrate: false, ...details };
}

/** A "Fold" with no input. */
function emptyFold(heroPosition, details) {
  return { kind: 'fold', text: '', context: contextOf(heroPosition, details) };
}

/** A usual fold: "Fold" with an input. The player does not write "f" (M4-04-R2). */
function usualFold(text, heroPosition, details) {
  return { kind: 'fold', text, context: contextOf(heroPosition, details) };
}

function savedHand(text, heroPosition, details) {
  return { kind: 'hand', text, context: contextOf(heroPosition, details) };
}

function action(actor, type, chips) {
  return chips === undefined ? { actor, type } : { actor, type, chips };
}

/** A standard record of a test. The hole cards are not necessary for the settlement. */
function standardOf(streets, details = {}) {
  return { heroCards: ['A', 'K'], heroCardKind: 'o', result: null, missingItems: [], streets, ...details };
}

function preflop(...actions) {
  return { street: 'preflop', board: [], actions };
}

function statusOf(settlement, bigBlind = 400) {
  return handStatusText(settlement, bigBlind);
}

describe('the blind and the ante of Hero (M5-05-R2, R3, R11)', () => {
  test('BB Ante: only the BB pays an Ante', () => {
    const totals = ['CO', 'BTN', 'SB', 'BB'].map((position) => forcedBetsOf(contextOf(position)).total);
    assert.deepEqual(totals, [0, 0, 200, 800]);
  });

  test('an Ante of each player: 40 in CO, 240 in the SB, and 440 in the BB (M5-05-A5)', () => {
    const details = { blinds: SMALL_ANTE_BLINDS, anteType: ANTE_TYPE.EACH_PLAYER };
    const totals = ['CO', 'SB', 'BB'].map((position) => forcedBetsOf(contextOf(position, details)).total);
    assert.deepEqual(totals, [40, 240, 440]);
  });

  test('with two players, the BTN pays the small blind', () => {
    assert.equal(forcedBetsOf(contextOf('BTN', { playerCount: 2 })).total, 200);
    assert.equal(forcedBetsOf(contextOf('BB', { playerCount: 2 })).total, 800);
  });

  test('the missing data have a name; with no blinds, a position that pays nothing is still known', () => {
    assert.equal(forcedBetsOf(contextOf(null)).missing, 'position');
    assert.equal(forcedBetsOf(contextOf('BB', { blinds: null })).missing, 'blinds');
    assert.deepEqual(forcedBetsOf(contextOf('CO', { blinds: null })), { blind: 0, ante: 0, total: 0, missing: null });
    const unknownAnte = { blinds: { ...L5_BLINDS, ante: null }, anteType: ANTE_TYPE.EACH_PLAYER };
    assert.equal(forcedBetsOf(contextOf('CO', unknownAnte)).missing, 'ante');
  });

  test('the preset type is the BB Ante, and a type that is not known is rejected', () => {
    assert.equal(anteTypeOf({}), ANTE_TYPE.BB_ANTE);
    assert.equal(withAnteType({ id: 't' }, ANTE_TYPE.EACH_PLAYER).anteType, ANTE_TYPE.EACH_PLAYER);
    assert.throws(() => withAnteType({}, 'noAnte'), RangeError);
  });
});

describe('a "Fold" with no input (M4-04-R5, M5-05-R2)', () => {
  test('in the BB with a BB Ante at BB 400, the status is "Lose -2BB" (M4-04-A15)', () => {
    const settlement = settleRecord(emptyFold('BB'));
    assert.deepEqual([settlement.status, settlement.net], [HAND_STATUS.LOSE, -800]);
    assert.equal(notRecordedText(settlement, 400), 'Lose -2BB - not recorded');
  });

  test('in CO, there is no chip change: "Fold - not recorded"', () => {
    const settlement = settleRecord(emptyFold('CO'));
    assert.deepEqual([settlement.status, settlement.net, settlement.missing], [HAND_STATUS.FOLD, 0, []]);
    assert.equal(notRecordedText(settlement, 400), 'Fold - not recorded');
  });

  test('with an Ante of each player, each fold has a chip change (M5-05-A5)', () => {
    const details = { blinds: SMALL_ANTE_BLINDS, anteType: ANTE_TYPE.EACH_PLAYER };
    const texts = ['CO', 'SB', 'BB'].map((position) => statusOf(settleRecord(emptyFold(position, details))));
    assert.deepEqual(texts, ['Lose -0.1BB', 'Lose -0.6BB', 'Lose -1.1BB']);
  });

  test('with no known position, the hand waits for the position (M5-05-A9)', () => {
    const settlement = settleRecord(emptyFold(null));
    assert.deepEqual([settlement.status, settlement.net, settlement.missing], [HAND_STATUS.PENDING, null, ['position']]);
  });

  test('a position to calibrate gives a value that is not sure', () => {
    assert.equal(settleRecord(emptyFold('BB', { isPositionToCalibrate: true })).isUnsure, true);
    assert.equal(settleRecord(emptyFold('CO', { isPositionToCalibrate: true })).isUnsure, false);
  });

  test('Hero does not pay more than the chips that Hero has (M5-05-R12)', () => {
    assert.equal(settleRecord(emptyFold('BB'), { startChips: 300 }).net, -300);
  });

  test('"+ Add cards" does not change the settlement: the App knows that Hero paid nothing more', () => {
    const withCards = { ...emptyFold('BB'), holeCards: 'A9o', text: 'A9o f' };
    assert.deepEqual([settleRecord(withCards).status, settleRecord(withCards).net], [HAND_STATUS.LOSE, -800]);
  });
});

describe('a "Fold" with an input: the App saves the text and "Hero folds" (M4-04-R2, R8, R17)', () => {
  test('a text with no "f" is a fold: "AKo r2.5bb BB c" gives "Lose -2.5BB"', () => {
    const settlement = settleRecord(usualFold('AKo r2.5bb BB c', 'CO'));
    assert.deepEqual([settlement.net, settlement.missing, statusOf(settlement)], [-1000, [], 'Lose -2.5BB']);
    assert.deepEqual(settlement.detail, { potWon: 0, betNotCalled: 0, totalPaidIn: 1000 });
  });

  test('"72o" and "Fold" give the same result as "72o f" (M4-04-R8, A16)', () => {
    for (const [position, expected] of [['UTG', 'Fold'], ['SB', 'Lose -0.5BB'], ['BB', 'Lose -2BB']]) {
      const settlement = settleRecord(usualFold('72o', position));
      assert.deepEqual(settlement, settleRecord(savedHand('72o f', position)), position);
      assert.equal(statusOf(settlement), expected);
    }
  });

  test('a text that already has the "f" of Hero does not change', () => {
    assert.equal(statusOf(settleRecord(usualFold('KJs r1200 BB r4k f', 'MP1'))), 'Lose -3BB');
  });

  test('an amount or a position that is not known still stops the settlement', () => {
    assert.deepEqual(settleRecord(usualFold('A? r BB c / K72', 'CO')).missing, ['amount']);
    assert.deepEqual(settleRecord(usualFold('AKo r2.5bb BB c', null)).missing, ['position']);
  });

  test('before the parse, the fold is pending (M4-04-R17)', () => {
    assert.deepEqual(settleRecord({ ...usualFold('AKo r2.5bb BB c', 'CO'), isToParse: true }).missing, ['parse']);
  });

  test('Hero folded, thus a usual fold is never a "Win", also when the text has a result', () => {
    const text = 'AKo r2bb BB c / K72 b1k BB f';
    assert.equal(statusOf(settleRecord(usualFold(text, 'SB'))), 'Lose -4.5BB');
    const withResultOfText = standardOf([preflop(action('Hero', 'raiseTo', 1000), action('BB', 'call', 1000))], { playerResult: 'won' });
    assert.equal(statusOf(settleRecord(usualFold('test', 'CO'), { standard: withResultOfText })), 'Lose -2.5BB');
  });

  test('the showdown of the text does not apply to a usual fold (M4-12-R15)', () => {
    const { text } = SAMPLE_DATA.records.inProgress.find((row) => row.recordId === 19);
    const settlement = settleRecord(usualFold(text, 'CO'));
    const shown = settledRecordOf(usualFold(text, 'CO'), settlement);
    assert.deepEqual([settlement.net, statusOf(settlement)], [-5200, 'Lose -13BB']);
    assert.deepEqual([shown.showdown, shown.result, shown.actual.net], [null, 'Hero folded', -5200]);
  });

  test('a net that the player types replaces the net of the fold (M4-12-R7)', () => {
    assert.equal(settleRecord(withNet(usualFold('AKo r2.5bb BB c', 'CO'), -1200)).net, -1200);
  });

  test('a saved hand is also a fold when the player changes an action of Hero to "Fold" (M4-03-R16)', () => {
    const changed = withActionEdit(savedHand('AKo r2.5bb BB c', 'CO'), 'preflop-0', { type: 'fold' });
    assert.deepEqual([settleRecord(changed).missing, statusOf(settleRecord(changed))], [[], 'Fold']);
  });
});

describe('the net of a hand: pot won + bet not called − total paid in (M4-12-R7, R15 to R18)', () => {
  test('hand 26 of the layout L5: +1,200, "Win +3BB", with no showdown (M4-12-A17)', () => {
    const settlement = settleRecord(savedHand('AKo r2bb BB c / K72 b1k BB f', 'SB'));
    assert.deepEqual(settlement.detail, { potWon: 2000, betNotCalled: 1000, totalPaidIn: 1800 });
    assert.equal(settlement.net, 1200);
    assert.equal(statusOf(settlement), 'Win +3BB');
  });

  test('a fold of Hero after a raise is "Lose -3BB"; a fold with no other bet is "Fold" (M4-12-A18)', () => {
    assert.equal(statusOf(settleRecord(savedHand('KJs r1200 BB r4k f', 'MP1'))), 'Lose -3BB');
    assert.equal(statusOf(settleRecord(savedHand('72o f', 'UTG'))), 'Fold');
  });

  test('a showdown: hand 19 gives +6,200 (15.5BB)', () => {
    const { text } = SAMPLE_DATA.records.inProgress.find((row) => row.recordId === 19);
    const settlement = settleRecord(savedHand(text, 'CO'));
    assert.deepEqual(settlement.detail, { potWon: 11400, betNotCalled: 0, totalPaidIn: 5200 });
    assert.equal(statusOf(settlement), 'Win +15.5BB');
  });

  test('a split pot is a Win, also when the chips of Hero decrease (M4-12-A19, P2-Q51)', () => {
    const fromCutoff = standardOf([preflop(action('Hero', 'raiseTo', 1000), action('BB', 'call', 1000))], { playerResult: 'split' });
    const heroInCutoff = settleRecord(savedHand('test', 'CO'), { standard: fromCutoff });
    assert.deepEqual([heroInCutoff.net, statusOf(heroInCutoff)], [300, 'Win +0.8BB']);
    const fromBigBlind = standardOf([preflop(action('CO', 'raiseTo', 1000), action('Hero', 'call', 1000))], { playerResult: 'split' });
    const heroInBigBlind = settleRecord(savedHand('test', 'BB'), { standard: fromBigBlind });
    assert.deepEqual([heroInBigBlind.net, statusOf(heroInBigBlind)], [-100, 'Win -0.3BB']);
  });

  test('a tie of the system decision divides the pot (draft P08-K)', () => {
    const { text } = SAMPLE_DATA.handDetailStateRecords.hand9;
    const blinds = { smallBlind: 100, bigBlind: 200, ante: 200 };
    const settlement = settleRecord(savedHand(text, 'BTN', { blinds }));
    assert.deepEqual([settlement.net, statusOf(settlement, 200)], [150, 'Win +0.8BB']);
  });

  test('all the other players fold to Hero in the BB: Hero wins the SB (M4-12-A20)', () => {
    const settlement = settleRecord(savedHand('win', 'BB'), { standard: standardOf([preflop()], { playerResult: 'won' }) });
    assert.deepEqual([settlement.net, statusOf(settlement)], [200, 'Win +0.5BB']);
  });

  test('an all-in with no amount uses the start chips (M5-05-A11, P2-Q55)', () => {
    const standard = standardOf([preflop(action('Hero', 'allIn', null), action('BB', 'call', null))], { missingItems: ['result'] });
    const record = savedHand('QQ ai BB c', 'CO');
    assert.deepEqual(settleRecord(record, { startChips: 24400, standard }).missing, ['result']);
    const lost = withResult(record, 'lost');
    assert.equal(settleRecord(lost, { startChips: 24400, standard }).net, -24400);
    assert.deepEqual(settleRecord(lost, { startChips: null, standard }).missing, ['amount']);
  });

  test('a hand that Hero did not play has no chip change (hand 29)', () => {
    const { text, position } = SAMPLE_DATA.handDetailStateRecords.hand29;
    assert.equal(statusOf(settleRecord(savedHand(text, position))), 'Fold');
  });

  test('the result of the player replaces the system decision (M4-12-R10)', () => {
    const { text } = SAMPLE_DATA.handDetailStateRecords.hand10;
    const blinds = { smallBlind: 100, bigBlind: 200, ante: 200 };
    const settlement = settleRecord(savedHand(text, 'CO', { blinds }));
    assert.deepEqual([settlement.net, settlement.isUnsure], [-4400, false]);
  });
});

describe('a change of an action on P08 settles the hand again (M4-03-R16, M5-05-R4)', () => {
  const HAND_26 = 'AKo r2bb BB c / K72 b1k BB f';

  function settledAfter(text, position, fieldId, value) {
    return settleRecord(withActionEdit(savedHand(text, position), fieldId, value));
  }

  test('the opponent folds and does not call: Hero wins with no missing item (M4-10-R1, M4-12-R15)', () => {
    const settlement = settledAfter('AKo r2.5bb BB c', 'CO', 'preflop-1', { type: 'fold' });
    // Hero wins the SB, the BB, and the BB Ante.
    assert.deepEqual([settlement.net, settlement.missing, statusOf(settlement)], [1000, [], 'Win +2.5BB']);
  });

  test('the opponent calls and does not fold: the hand waits for the result', () => {
    const waiting = withActionEdit(savedHand(HAND_26, 'SB'), 'flop-1', { type: 'call' });
    assert.deepEqual([statusOf(settleRecord(waiting)), settleRecord(waiting).missing], ['Pending', ['result']]);
    assert.equal(settleRecord(withResult(waiting, 'lost')).net, -1800);
  });

  test('Hero folds: the total paid in is lost, also with a showdown in the text', () => {
    assert.equal(settledAfter(HAND_26, 'SB', 'flop-0', { type: 'fold' }).net, -800);
    const { text } = SAMPLE_DATA.records.inProgress.find((row) => row.recordId === 19);
    assert.equal(settledAfter(text, 'CO', 'river-0', { type: 'fold' }).net, -5200);
  });

  test('a "Raise by" gives the total bet of the player and of the call after it (M4-07-R4)', () => {
    const standard = standardOf([preflop(action('Hero', 'raiseTo', 1000), action('BB', 'raiseBy', 2000), action('Hero', 'call'))], {
      playerResult: 'lost',
    });
    const record = savedHand('test', 'CO');
    assert.equal(settleRecord(record, { standard }).net, -3000);
    assert.equal(settleRecord(withActionEdit(record, 'preflop-0', { type: 'raiseTo', chips: 1200 }), { standard }).net, -3200);
  });

  test('a call of a bet that is not sure gives a net that is not sure (M4-03-R15)', () => {
    const raise = { ...action('BTN', 'raiseTo', 1000), readings: [{ type: 'raiseTo', chips: 1000 }, { type: 'raiseBy', chips: 1000 }] };
    const standard = standardOf([preflop(raise, action('Hero', 'call')), { street: 'flop', board: ['K', '7', '2'], actions: [action('Hero', 'fold')] }]);
    const settlement = settleRecord(savedHand('test', 'CO'), { standard });
    assert.deepEqual([settlement.net, settlement.isUnsure], [-1000, true]);
  });
});

describe('a pending hand (M4-12-R8, R16, M5-05-R6)', () => {
  test('a text that waits for the parse, and a text that the sample data do not have', () => {
    const waiting = settleRecord({ ...savedHand('AKo r2bb BB c / K72 b1k BB f', 'SB'), isToParse: true });
    assert.deepEqual([statusOf(waiting), waiting.missing, waiting.forcedBets], ['Pending', ['parse'], 200]);
    assert.deepEqual(settleRecord(savedHand('no such text', 'CO')).missing, ['parse']);
  });

  test('the opponents and the result, or an amount', () => {
    assert.deepEqual(settleRecord(savedHand('QQ ai', 'MP2')).missing, ['opponents', 'result']);
    assert.deepEqual(settleRecord(savedHand('AQs r BB c / Q72 BB x b1200 BB f', 'CO')).missing, ['amount']);
  });

  test('a win or a split pot of a fold with no input waits for the net of the player (M4-12-R8, R10)', () => {
    const fold = emptyFold('BB');
    assert.deepEqual(['won', 'split'].map((result) => settleRecord(withResult(fold, result)).missing), [['amount'], ['amount']]);
    assert.equal(settleRecord(withResult(fold, 'lost')).net, -800);
    assert.equal(statusOf(settleRecord(withNet(withResult(fold, 'won'), 1600))), 'Win +4BB');
    assert.equal(settleRecord(withNet(withResult(fold, 'split'), -100)).status, HAND_STATUS.WIN, 'a split pot is a win (M4-12-R17)');
  });

  test('a net of the sample data belongs to its result only (M4-12-R10)', () => {
    const standard = standardOf([preflop()], { actual: { net: -38000 } });
    const settle = (result) => settleRecord(withResult(savedHand('test', 'CO'), result), { standard });
    assert.deepEqual([settle(null).net, settle('lost').net], [-38000, -38000]);
    assert.deepEqual([settle('won').missing, settle('split').missing], [['amount'], ['amount']]);
  });

  test('a side pot waits for the player, and the net that the player types settles it (M4-12-A8)', () => {
    const record = savedHand(SAMPLE_DATA.handDetailStateRecords.hand15.text, 'UTG');
    assert.deepEqual(settleRecord(record).missing, ['your check']);
    assert.equal(statusOf(settleRecord(withNet(record, 6000))), 'Win +15BB');
    const threePlayers = standardOf([preflop(action('Hero', 'allIn', 5000), action('BTN', 'call', 5000), action('BB', 'call', 5000))], {
      playerResult: 'won',
    });
    assert.deepEqual(settleRecord(savedHand('test', 'CO'), { standard: threePlayers }).missing, ['your check']);
  });

  test('three players with no all-in have no side pot: the App settles the hand (P2-Q56)', () => {
    const standard = standardOf([preflop(action('Hero', 'raiseTo', 1000), action('BTN', 'call', 1000), action('BB', 'call', 1000))], {
      playerResult: 'won',
    });
    assert.equal(settleRecord(savedHand('test', 'CO'), { standard }).net, 2600);
  });

  test('a hand with no known position waits for the position', () => {
    assert.deepEqual(settleRecord(savedHand('72o f', null)).missing, ['position']);
  });
});
