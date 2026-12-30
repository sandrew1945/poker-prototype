import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  balanceOf, settlementOf, settleTournament, startChipsFactsOf, startChipsOf, typedStartChipsOf,
} from '../js/chip-balance.js';
import { addSnapshot, reconcile } from '../js/chips.js';
import { ANTE_TYPE, withAnteType } from '../js/forced-bets.js';
import { withActionEdit, withNet, withResult } from '../js/hand-record.js';
import { handStatusText } from '../js/hand-status-labels.js';
import { parsedRecord } from '../js/record-facts.js';
import { SAMPLE_DATA } from '../js/sample-data/index.js';
import { createSessionData, SITUATION_ID } from '../js/situations.js';
import { deleteRecord, findRecord, recordFold, replaceRecord, saveNewHand, savePastHand, undoLastFold } from '../js/tournament.js';

const HAND_26_TEXT = 'AKo r2bb BB c / K72 b1k BB f';

function sampleTournament() {
  return createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
}

function change(tournament, recordId, changeOf) {
  return replaceRecord(tournament, changeOf(findRecord(tournament, recordId)));
}

function waitForParse(tournament, recordId) {
  return change(tournament, recordId, (record) => ({ ...record, isToParse: true }));
}

describe('the balance: the last snapshot and the chip changes of the later hands (M5-05-R1)', () => {
  test('the layout L13 (a) gives 24,400: 24,000 − 800 (#25) + 1,200 (#26) (M5-05-A1)', () => {
    const balance = balanceOf(sampleTournament());
    assert.deepEqual([balance.chips, balance.isPending, balance.confirmedAfterId], [SAMPLE_DATA.part2.balance.chips, false, 27]);
    assert.equal(balance.snapshot.chips, 24000);
    assert.deepEqual(balance.entries.map(({ record, settlement }) => [record.id, settlement.net]), [[24, 0], [25, -800], [26, 1200], [27, 0]]);
  });

  test('the start chips of a hand are the balance before it: 23,200 for hand 26 (M4-08-A13)', () => {
    const tournament = sampleTournament();
    assert.deepEqual([19, 25, 26, 27].map((recordId) => startChipsOf(tournament, recordId)), [18400, 24000, 23200, 24400]);
  });

  test('a "Fold" with no input settles at once, with no network (M5-05-A2)', () => {
    const inBigBlind = { ...sampleTournament(), table: { isSet: false }, heroPosition: 'BB' };
    const folded = recordFold(inBigBlind, { time: '16:17' });
    assert.deepEqual([balanceOf(folded).chips, balanceOf(folded).isPending], [24400 - 800, false]);
    assert.equal(balanceOf(undoLastFold(folded)).chips, 24400);
  });

  test('a "Fold" with a text that has no "f" is pending before the parse, and then settles (M4-04-R17)', () => {
    const folded = recordFold(sampleTournament(), { time: '16:17', text: 'AKo r2.5bb BB c' });
    assert.deepEqual([balanceOf(folded).chips, balanceOf(folded).waitsFor], [24400, [{ recordId: 28, missing: ['parse'] }]]);
    const parsed = change(folded, 28, parsedRecord);
    assert.equal(findRecord(parsed, 28).isDraft, false);
    assert.equal(handStatusText(settlementOf(parsed, 28), 400), 'Lose -2.5BB');
    assert.deepEqual([balanceOf(parsed).chips, balanceOf(parsed).isPending], [23400, false]);
  });

  test('a snapshot after a fold stays the balance after the undo of the fold (M5-05-R8, R14)', () => {
    const folded = recordFold(sampleTournament(), { time: '16:17' });
    const undone = undoLastFold(addSnapshot(folded, { chips: 23000, time: '16:18' }));
    assert.deepEqual([undone.chipSnapshots.at(-1).afterRecordId, balanceOf(undone).chips], [27, 23000]);
    assert.equal(balanceOf(recordFold(undone, { time: '16:19' })).chips, 23000);
  });

  test('without a snapshot there is no balance, but each hand has its status (M5-05-A10)', () => {
    const tournament = { ...sampleTournament(), chipSnapshots: [] };
    assert.deepEqual([balanceOf(tournament).chips, balanceOf(tournament).isPending], [null, false]);
    assert.equal(handStatusText(settlementOf(tournament, 25), 400), 'Lose -2BB');
    assert.equal(startChipsOf(tournament, 25), null);
  });
});

describe('a pending hand (M5-05-R6, R8; layout L13 b)', () => {
  test('the App shows the last confirmed balance and the hand that it waits for (M5-05-A3)', () => {
    const balance = balanceOf(waitForParse(sampleTournament(), 26));
    assert.deepEqual([balance.chips, balance.isPending, balance.confirmedAfterId], [23200, true, 25]);
    assert.deepEqual(balance.waitsFor, [{ recordId: 26, missing: ['parse'] }]);
    assert.equal(balance.entries.find(({ record }) => record.id === 26).settlement.forcedBets, 200);
  });

  test('after the parse, the balance is 24,400 and not 24,200: the blind counts one time only', () => {
    const waiting = waitForParse(sampleTournament(), 26);
    assert.equal(balanceOf(change(waiting, 26, parsedRecord)).chips, 24400);
  });

  test('the start chips after a pending hand are not known until it settles (M4-08-A12)', () => {
    const waiting = waitForParse(sampleTournament(), 26);
    assert.equal(startChipsOf(waiting, 27), null);
    assert.equal(startChipsOf(change(waiting, 26, parsedRecord), 27), 24400);
  });

  test('a new snapshot is the balance at once; a later settlement changes only its interval (M5-05-A8)', () => {
    const waiting = addSnapshot(waitForParse(sampleTournament(), 26), { chips: 24500, time: '16:18' });
    assert.deepEqual([balanceOf(waiting).chips, balanceOf(waiting).isPending], [24500, false]);
    assert.deepEqual([reconcile(waiting).at(-1).ledger, reconcile(waiting).at(-1).pendingCount], [-800, 1]);
    const parsed = change(waiting, 26, parsedRecord);
    assert.equal(balanceOf(parsed).chips, 24500);
    const interval = reconcile(parsed).at(-1);
    assert.deepEqual([interval.ledger, interval.unexplained, interval.pendingCount], [400, 100, 0]);
  });
});

describe('one settlement for each hand (M5-05-R4, A4)', () => {
  test('a second settlement of the same hand changes nothing', () => {
    const tournament = sampleTournament();
    const first = settleTournament(tournament);
    const again = change(waitForParse(tournament, 26), 26, parsedRecord);
    assert.deepEqual(settleTournament(tournament), first);
    assert.equal(balanceOf(again).chips, first.balance.chips);
    // The state after a restart of the App.
    assert.deepEqual(settleTournament(JSON.parse(JSON.stringify(tournament))), first);
  });

  test('a change of only the raise from 800 to 1,000 also changes the call: +1,400 and 24,600', () => {
    const changed = change(sampleTournament(), 26, (record) => withActionEdit(record, 'preflop-0', { type: 'raiseTo', chips: 1000 }));
    assert.deepEqual([settlementOf(changed, 26).net, balanceOf(changed).chips], [1400, 24600]);
    const back = change(changed, 26, (record) => withActionEdit(record, 'preflop-0', { type: 'raiseTo', chips: 800 }));
    assert.deepEqual([settlementOf(back, 26).net, balanceOf(back).chips], [1200, 24400]);
  });

  test('the call follows a new bet on each street: hand 19 gives +7,000, and hand 13 gives +1,000', () => {
    const newFlopBet = change(sampleTournament(), 19, (record) => withActionEdit(record, 'flop-0', { type: 'bet', chips: 2000 }));
    assert.equal(settlementOf(newFlopBet, 19).net, 7000);
    const newRaise = change(sampleTournament(), 13, (record) => withActionEdit(record, 'preflop-0', { type: 'raiseTo', chips: 700 }));
    assert.equal(settlementOf(newRaise, 13).net, 1000);
  });

  test('an amount that the player gives for a call stays after a change of the raise', () => {
    const changed = change(sampleTournament(), 26, (record) =>
      withActionEdit(withActionEdit(record, 'preflop-1', { type: 'call', chips: 700 }), 'preflop-0', { type: 'raiseTo', chips: 1000 }),
    );
    // Pot 700 + 700 + 400 = 1,800; bet not called 300 + 1,000; total paid in 2,000.
    assert.deepEqual([settlementOf(changed, 26).net, balanceOf(changed).chips], [1100, 24300]);
  });

  test('a net that the player types replaces the calculated net (M4-12-A21)', () => {
    const changed = change(sampleTournament(), 26, (record) => withNet(record, 1000));
    assert.equal(handStatusText(settlementOf(changed, 26), 400), 'Win +2.5BB');
    assert.equal(balanceOf(changed).chips, 24200);
  });

  test('a delete and an insert calculate the balance again (M5-05-A12, R14)', () => {
    const tournament = sampleTournament();
    assert.equal(balanceOf(deleteRecord(tournament, 25)).chips, 25200);
    const past = { text: '72o f', tags: [], isDraft: false, isToParse: false, time: '16:20' };
    // A past hand before the last snapshot does not change the balance (M5-05-R8). Its position is not known.
    assert.deepEqual([balanceOf(savePastHand(tournament, { ...past, afterRecordId: 12 })).isPending], [false]);
    const pending = balanceOf(savePastHand(tournament, { ...past, afterRecordId: 25 }));
    assert.deepEqual([pending.chips, pending.waitsFor], [23200, [{ recordId: 29, missing: ['position'] }]]);
  });
});

describe('the start chips that the player typed (M4-08-R11, R12, A12 to A14)', () => {
  function withStartChips(tournament, recordId, chips, appliesToLater = false) {
    return change(tournament, recordId, (record) => ({ ...record, startChips: { chips, appliesToLater } }));
  }

  test('the source of the start chips: a snapshot, the balance, a pending hand, the player, or none', () => {
    const tournament = sampleTournament();
    assert.deepEqual(startChipsFactsOf(tournament, 26), { startChips: 23200, source: { kind: 'balance', recordId: 25 } });
    const first = startChipsFactsOf(tournament, 1);
    assert.deepEqual([first.startChips, first.source.kind, first.source.snapshot.isStartingChips], [20000, 'snapshot', true]);
    assert.deepEqual(startChipsFactsOf(tournament, 23), { startChips: null, source: { kind: 'pending', recordIds: [20, 22] } });
    assert.equal(startChipsFactsOf(withStartChips(tournament, 23, 21000), 23).source.kind, 'typed');
    assert.deepEqual(startChipsFactsOf({ ...tournament, chipSnapshots: [] }, 26), { startChips: null, source: { kind: 'none' } });
  });

  test('a late settlement changes a calculated value, and it does not change a typed value (A12)', () => {
    const pending = waitForParse(sampleTournament(), 26);
    assert.equal(startChipsOf(pending, 27), null);
    const typed = withStartChips(pending, 27, 24000);
    const parsed = change(typed, 26, (record) => ({ ...record, isToParse: false }));
    assert.equal(startChipsOf(change(pending, 26, (record) => ({ ...record, isToParse: false })), 27), 24400);
    assert.deepEqual([startChipsOf(parsed, 27), balanceOf(parsed).chips], [24000, 24400]);
  });

  test('the second option changes the later hands and the balance until the next snapshot or typed value (A14, P2-Q52)', () => {
    const later = withStartChips(sampleTournament(), 26, 23500, true);
    assert.deepEqual([startChipsOf(later, 25), startChipsOf(later, 27), balanceOf(later).chips], [24000, 24700, 24700]);
    const typedAfter = withStartChips(later, 27, 30000);
    assert.deepEqual([startChipsOf(typedAfter, 27), balanceOf(typedAfter).chips], [30000, 24700]);
    // The snapshot 24,000 of 16:08 is after hand 23: the hands after it and the balance do not change.
    const beforeSnapshot = withStartChips(sampleTournament(), 21, 20000, true);
    assert.deepEqual([startChipsOf(beforeSnapshot, 22), startChipsOf(beforeSnapshot, 24), balanceOf(beforeSnapshot).chips], [19000, 24000, 24400]);
  });

  test('a typed base also gives the start chips of the hands after a pending hand; an empty value does not', () => {
    const pending = waitForParse(sampleTournament(), 26);
    const typed = withStartChips(pending, 27, 24400, true);
    assert.deepEqual([balanceOf(typed).chips, balanceOf(typed).isPending], [24400, false]);
    const empty = withStartChips(sampleTournament(), 26, null, true);
    assert.deepEqual([startChipsOf(empty, 26), startChipsOf(empty, 27)], [null, 24400]);
  });

  test('a value from the storage that is not a number of chips is not used', () => {
    const wrong = change(sampleTournament(), 26, (record) => ({ ...record, startChips: { chips: '23200' } }));
    assert.deepEqual([typedStartChipsOf(findRecord(wrong, 26)), startChipsOf(wrong, 26)], [null, 23200]);
  });
});

describe('the type of the Ante and the limits of the balance', () => {
  test('a new type applies to the later hands; a recorded hand keeps its type (M5-05-A6)', () => {
    const blinds = { smallBlind: 200, bigBlind: 400, ante: 40 };
    const changed = withAnteType({ ...sampleTournament(), blinds }, ANTE_TYPE.EACH_PLAYER);
    const folded = recordFold(changed, { time: '16:17' });
    assert.equal(settlementOf(folded, 25).net, -800);
    // Hand 28 is in CO.
    assert.deepEqual([settlementOf(folded, 28).net, balanceOf(folded).chips], [-40, 24360]);
  });

  test('a new Level changes only the number of BB (M5-05-A7)', () => {
    const blinds = { smallBlind: 300, bigBlind: 600, ante: 600 };
    assert.equal(balanceOf({ ...sampleTournament(), level: 'L6', blinds }).chips, 24400);
  });

  test('a balance below 0 does not show: the App asks for a snapshot (M5-05-A13)', () => {
    const tournament = change(sampleTournament(), 26, (record) => withNet(record, -23300));
    const balance = balanceOf(tournament);
    assert.deepEqual([balance.chips, balance.isPending], [23200, true]);
    assert.deepEqual(balance.waitsFor, [{ recordId: 26, missing: ['chip snapshot'] }]);
  });

  test('an all-in with no result is pending, and the balance is not 0 (M5-05-R13)', () => {
    const context = { ...findRecord(sampleTournament(), 22).context, time: '16:17' };
    const allIn = saveNewHand(sampleTournament(), { text: 'QQ ai', tags: [], context, isDraft: true });
    assert.deepEqual([balanceOf(allIn).chips, balanceOf(allIn).isPending], [24400, true]);
    // The opponents are still missing after the player gives the result.
    const lost = change(allIn, 28, (record) => withResult(record, 'lost'));
    assert.equal(balanceOf(lost).isPending, true);
  });
});

describe('the parse of the sample data (M4-03, M4-09-R10)', () => {
  test('a hand with a missing item becomes a Draft; a usual fold does not', () => {
    const context = findRecord(sampleTournament(), 26).context;
    const hand = (kind, text) => ({ kind, text, context, isToParse: true, isDraft: false });
    assert.deepEqual([parsedRecord(hand('hand', 'QQ ai')).isDraft, parsedRecord(hand('hand', 'QQ ai')).isToParse], [true, false]);
    assert.equal(parsedRecord(hand('hand', HAND_26_TEXT)).isDraft, false);
    assert.equal(parsedRecord(hand('fold', '72o f')).isDraft, false);
  });

  test('a text that the sample data do not have keeps the mark "To parse"', () => {
    const record = { kind: 'hand', text: 'no such text', isToParse: true, isDraft: false };
    assert.equal(parsedRecord(record), record);
  });
});
