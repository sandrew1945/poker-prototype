import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { BALANCE_PART, balanceBaseOf, balancePartsOf } from '../js/balance-parts.js';
import { balanceOf } from '../js/chip-balance.js';
import { balancePartLabel, balancePartValue, waitsForText } from '../js/chips-labels.js';
import { buildBalance } from '../js/chips-model.js';
import { ANTE_TYPE } from '../js/forced-bets.js';
import { sampleTournament, withRecordToParse } from '../js/state-list-records.js';
import { deleteRecord, findRecord, replaceRecord } from '../js/tournament.js';

function withRecord(tournament, recordId, changes) {
  return replaceRecord(tournament, { ...findRecord(tournament, recordId), ...changes });
}

function withContext(tournament, recordId, changes) {
  return withRecord(tournament, recordId, { context: { ...findRecord(tournament, recordId).context, ...changes } });
}

function rowsOf(tournament) {
  return balancePartsOf(balanceOf(tournament)).map((part) => [balancePartLabel(part), balancePartValue(part)]);
}

/** The base (the last snapshot, or typed start chips) plus the change of each part. */
function sumOfParts(tournament) {
  const balance = balanceOf(tournament);
  return balancePartsOf(balance).reduce((sum, part) => sum + (part.change ?? 0), balanceBaseOf(balance).chips);
}

describe('the parts of the balance (M5-05-R9, layout L13)', () => {
  test('the hands after the last snapshot in their order, and the hands with no change in one part', () => {
    const tournament = sampleTournament();
    assert.deepEqual(rowsOf(tournament), [['#25 blind and ante', '-800 (-2BB)'], ['#26 win', '+1,200 (+3BB)'], ['#24, #27 fold', '0']]);
    assert.equal(sumOfParts(tournament), balanceOf(tournament).chips);
  });

  test('typed start chips for the later hands are one more part, so the sum is the balance (P2-Q52, M4-08-R12)', () => {
    const typed = withRecord(sampleTournament(), 26, { startChips: { chips: 23500, appliesToLater: true } });
    assert.deepEqual(rowsOf(typed), [
      ['#25 blind and ante', '-800 (-2BB)'],
      ['#26 start chips, typed', '+300 (+0.8BB)'],
      ['#26 win', '+1,200 (+3BB)'],
      ['#24, #27 fold', '0'],
    ]);
    assert.equal(balanceOf(typed).chips, 24700);
    assert.equal(sumOfParts(typed), 24700);
  });

  test('typed start chips for one hand, or with no difference, give no part', () => {
    const oneHand = withRecord(sampleTournament(), 26, { startChips: { chips: 23500, appliesToLater: false } });
    const sameChips = withRecord(sampleTournament(), 26, { startChips: { chips: 23200, appliesToLater: true } });
    for (const tournament of [oneHand, sameChips]) {
      assert.equal(rowsOf(tournament).length, 3);
      assert.equal(sumOfParts(tournament), 24400);
    }
  });

  test('typed start chips after a pending hand: the hand shows with no number, and the sum is the balance', () => {
    const pending = withContext(sampleTournament(), 25, { heroPosition: null });
    const typed = withRecord(pending, 26, { startChips: { chips: 23500, appliesToLater: true } });
    assert.deepEqual(rowsOf(typed), [
      ['#25 pending', '—'],
      ['#26 start chips, typed', '-500 (-1.3BB)'],
      ['#26 win', '+1,200 (+3BB)'],
      ['#24, #27 fold', '0'],
    ]);
    assert.equal(sumOfParts(typed), balanceOf(typed).chips);
  });

  test('a pending hand after typed start chips: the typed chips are the last confirmed balance', () => {
    const typed = withRecord(sampleTournament(), 26, { startChips: { chips: 23500, appliesToLater: true } });
    const balance = buildBalance(withRecordToParse(typed, 26));
    assert.deepEqual(balance.lines.map(({ label, value }) => [label, value]), [
      ['Last confirmed, after #25', '23,500 (59BB)'], ['#26 small blind', '-200 (-0.5BB)'], ['#27 fold', '0'],
    ]);
  });

  test('with no snapshot, the typed start chips are the base, and the sum is the balance (M4-08-R12)', () => {
    const noSnapshot = { ...sampleTournament(), chipSnapshots: [] };
    const typed = withRecord(noSnapshot, 26, { startChips: { chips: 23200, appliesToLater: true } });
    assert.deepEqual(rowsOf(typed), [['#26 win', '+1,200 (+3BB)'], ['#27 fold', '0']]);
    assert.deepEqual([sumOfParts(typed), balanceOf(typed).chips], [24400, 24400]);
    // Later typed start chips are one more part, as with a snapshot.
    const typedAgain = withRecord(typed, 27, { startChips: { chips: 24000, appliesToLater: true } });
    assert.deepEqual(rowsOf(typedAgain), [['#26 win', '+1,200 (+3BB)'], ['#27 start chips, typed', '-400 (-1BB)'], ['#27 fold', '0']]);
    assert.deepEqual([sumOfParts(typedAgain), balanceOf(typedAgain).chips], [24000, 24000]);
  });

  test('with no snapshot, a pending hand after typed start chips shows the typed chips as the last confirmed balance', () => {
    const noSnapshot = { ...sampleTournament(), chipSnapshots: [] };
    const linesWith = (tournament, recordId) => {
      const typed = withRecord(tournament, recordId, { startChips: { chips: 23200, appliesToLater: true } });
      const balance = buildBalance(withRecordToParse(typed, 26));
      assert.equal(balance.value, 'Pending');
      return balance.lines.map(({ label, value }) => [label, value]);
    };
    const later = [['#26 small blind', '-200 (-0.5BB)'], ['#27 fold', '0']];
    assert.deepEqual(linesWith(noSnapshot, 26), [['Last confirmed, after #25', '23,200 (58BB)'], ...later]);
    const firstHand = { ...noSnapshot, records: noSnapshot.records.slice(25) };
    assert.deepEqual(linesWith(firstHand, 26), [['Last confirmed, before #1', '23,200 (58BB)'], ...later]);
  });

  test('the names of the blinds and the antes (M5-05-R2, A5)', () => {
    const eachPlayer = { anteType: ANTE_TYPE.EACH_PLAYER, blinds: { smallBlind: 200, bigBlind: 400, ante: 40 } };
    const labelOf = (changes) => rowsOf(withContext(sampleTournament(), 25, changes))[0];
    assert.deepEqual(labelOf({ ...eachPlayer, heroPosition: 'CO' }), ['#25 ante', '-40 (-0.1BB)']);
    assert.deepEqual(labelOf({ ...eachPlayer, heroPosition: 'SB' }), ['#25 blind and ante', '-240 (-0.6BB)']);
    assert.deepEqual(labelOf({ heroPosition: 'SB' }), ['#25 small blind', '-200 (-0.5BB)']);
    assert.deepEqual(labelOf({ blinds: { smallBlind: 200, bigBlind: 400, ante: 0 } }), ['#25 big blind', '-400 (-1BB)']);
  });

  test('two pending hands: each hand has its cause, and the settled hands after them stay in the list (M5-05-R6)', () => {
    const tournament = withContext(withRecordToParse(sampleTournament(), 26), 24, { heroPosition: null });
    const balance = buildBalance(tournament);
    assert.deepEqual(balance.waits.map((wait) => wait.text), ['Waits for: #24 position', 'Waits for: #26 parse']);
    assert.deepEqual(balance.lines.map(({ label, value }) => [label, value]), [
      ['Last confirmed, after #23', '24,000 (60BB)'], ['#25 blind and ante', '-800 (-2BB)'], ['#26 small blind', '-200 (-0.5BB)'], ['#27 fold', '0'],
    ]);
    assert.equal(waitsForText(22, ['opponents', 'result']), 'Waits for: #22 opponents, result');
  });

  test('a balance below 0 is "Pending", and P10 asks for a snapshot (M5-05-R12, A13)', () => {
    const tournament = sampleTournament();
    const snapshots = tournament.chipSnapshots.map((snapshot, index) => (index === 3 ? { ...snapshot, chips: 1000 } : snapshot));
    const lost = withRecord({ ...tournament, chipSnapshots: snapshots }, 26, { edits: { net: -1600, result: 'lost' } });
    const balance = buildBalance(lost);
    assert.deepEqual([balance.value, balance.note], [
      'Pending', 'The balance is below 0: a record is missing or not correct. Type your chips.',
    ]);
    assert.equal(balance.lines.some((line) => line.value.startsWith('-') && line.label.startsWith('Last')), false);
  });

  test('a value that is not sure has the highlight on its line and on the balance (M5-05-R7)', () => {
    const balance = buildBalance(withContext(sampleTournament(), 25, { isPositionToCalibrate: true }));
    assert.deepEqual([balance.isUnsure, balance.lines.map((line) => line.isUnsure)], [true, [false, true, false, false]]);
  });

  test('the delete of hand 25 gives 25,200 (M5-05-A12)', () => {
    const deleted = deleteRecord(sampleTournament(), 25);
    assert.equal(sumOfParts(deleted), 25200);
    assert.deepEqual(rowsOf(deleted), [['#25 win', '+1,200 (+3BB)'], ['#24, #26 fold', '0']]);
  });

  test('the kinds of the parts are the words of the page for a win, a loss, and a fold', () => {
    assert.deepEqual([BALANCE_PART.WIN, BALANCE_PART.LOSE, BALANCE_PART.FOLD], ['win', 'lose', 'fold']);
  });
});
