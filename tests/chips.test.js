import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { APP_EVENT } from '../js/app-events.js';
import {
  currentPageRoute, goBack, isValidAppState, navigateTo, openListedState, setCondition, startFreeSession, tickAppState,
} from '../js/app-state.js';
import {
  addSnapshot, applyChipsKey, buildCurve, changeSnapshot, readChipsText, reconcile, removeSnapshot, withReBuySnapshotDue,
} from '../js/chips.js';
import { changeText, depthText } from '../js/chips-labels.js';
import { buildChipNoticeModel, buildChipsModel } from '../js/chips-model.js';
import {
  closeOutOfChips, closeSnapshotEdit, deleteSnapshotInEdit, endTournamentFromQuestion, leaveChips, openChipsAfterReBuy,
  openPendingHand, openSnapshotEdit, pressChipsKey, reBuy, reBuyFromStrip, saveSnapshot, saveSnapshotEdit, showChipsInput,
  showChipsReview,
} from '../js/chips-state.js';
import { CHIP_NOTICE_REASON, isValidChipsInput } from '../js/chips-view.js';
import { balanceOf } from '../js/chip-balance.js';
import { CONDITION_ID, NETWORK, STORAGE } from '../js/conditions.js';
import { createRoute } from '../js/navigation.js';
import { tapFold } from '../js/quick-input-state.js';
import { SITUATION_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { buildStatusBar } from '../js/status-bar.js';
import { leaveTablePage, moveTable, setUpLater } from '../js/table-page-state.js';
import { deleteRecord, findRecord, replaceRecord } from '../js/tournament.js';

const START = 1_700_000_000_000;
const P10 = createRoute('P10');

function openChips() {
  return navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), P10);
}

function pressKeys(state, keyIds) {
  return keyIds.reduce((current, keyId, index) => pressChipsKey(current, keyId, START + index), state);
}

function listedState(stateId) {
  return openListedState(findListedState(stateId));
}

function modelOf(state) {
  return buildChipsModel(state.data.tournament, state.chipsInput);
}

function linesOf(balance) {
  return balance.lines.map(({ label, value }) => [label, value]);
}

describe('P10: the typed value (M5-01-R4, R8)', () => {
  test('"k" multiplies by 1,000; "21.3k" and "21300" give the same chips (M5-01-A4)', () => {
    assert.deepEqual(readChipsText('21.3k'), { isEmpty: false, isValid: true, chips: 21300 });
    assert.equal(readChipsText('21300').chips, 21300);
    assert.equal(readChipsText('0').chips, 0);
    assert.equal(readChipsText('.5k').chips, 500);
  });

  test('a value that is not a number is not valid (P10-E)', () => {
    for (const text of ['21..3', 'k', '21k3', '1kk', '.']) {
      assert.equal(readChipsText(text).isValid, false, text);
    }
    assert.deepEqual(readChipsText(''), { isEmpty: true, isValid: false, chips: null });
  });

  test('the keys add to the value; the delete key removes the last character; the length has a limit', () => {
    assert.equal(['2', '1', '.', '3', 'k'].reduce(applyChipsKey, ''), '21.3k');
    assert.equal(applyChipsKey('21.3k', 'delete'), '21.3');
    assert.equal(applyChipsKey('123456789', '0'), '123456789');
    assert.throws(() => applyChipsKey('', '-'), RangeError);
  });
});

describe('P10: the texts with chips and BB (M5-02-R11, R12)', () => {
  test('a BB depth is a whole number, with one decimal below 1BB', () => {
    assert.deepEqual([depthText(21300, 400), depthText(24300, 400), depthText(21, 400), depthText(0, 400)], [
      '53BB', '61BB', '0.1BB', '0BB',
    ]);
    assert.equal(depthText(24000, null), '—');
  });

  test('a change has a sign and one decimal of BB', () => {
    assert.equal(changeText(-2700, 400), '-2,700 (-6.8BB)');
    assert.equal(changeText(-1700, 400), '-1,700 (-4.3BB)');
    assert.equal(changeText(5600, 400), '+5,600 (+14BB)');
    assert.equal(changeText(0, 400), '0');
    assert.equal(changeText(100, null), '+100 (—)');
  });
});

describe('P10: the reconciliation (M5-03) and the curve (M5-02)', () => {
  test('the chip values of the intervals of the draft P10-M, the newest first', () => {
    const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
    const rows = reconcile(tournament).reverse().map((interval) => [
      `${interval.from.time}-${interval.to.time}`, interval.measured, interval.ledger, interval.unexplained,
      interval.isLedgerUnsure, interval.bigBlind,
    ]);
    assert.deepEqual(rows, [
      ['15:31-16:08', 5600, 4000, 1600, false, 400],
      ['14:58-15:31', -3100, 200, -3300, false, 300],
      ['14:00-14:58', 1500, -300, 1800, false, 150],
    ]);
  });

  test('the settled and the pending hands come from the records of each interval', () => {
    const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
    const counts = reconcile(tournament).map((interval) => [interval.knownCount, interval.pendingCount]);
    assert.deepEqual(counts, [[7, 0], [11, 0], [3, 2]]);
  });

  test('a new snapshot 24,100 gives +100, +400, and −300 (M5-03-A1, draft P10-L)', () => {
    const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
    const saved = addSnapshot(tournament, { chips: 24100, time: '16:18' });
    const last = reconcile(saved).at(-1);
    assert.deepEqual([last.measured, last.ledger, last.unexplained, last.knownCount, last.pendingCount], [100, 400, -300, 4, 0]);
    assert.equal(balanceOf(saved).chips, 24100);
    assert.equal(saved.chipSnapshots.at(-1).afterRecordId, 27);
  });

  test('a ledger with a value that is not sure has the highlight (M5-03-R7)', () => {
    const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
    const records = tournament.records.map((record) =>
      record.id === 25 ? { ...record, context: { ...record.context, isPositionToCalibrate: true } } : record,
    );
    assert.equal(reconcile(addSnapshot({ ...tournament, records }, { chips: 24100, time: '16:18' })).at(-1).isLedgerUnsure, true);
  });

  test('a deleted record is not in the ledger, and its snapshot keeps its place (M4-10-R18)', () => {
    const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
    const saved = addSnapshot(tournament, { chips: 24100, time: '16:18' });
    const last = reconcile(deleteRecord(deleteRecord(saved, 25), 27)).at(-1);
    assert.deepEqual([last.ledger, last.unexplained, last.knownCount, last.pendingCount], [1200, -1100, 2, 0]);
  });

  test('edit and delete change the status bar, the curve, and the reconciliation at once (M5-01-R9, A5)', () => {
    const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
    const edited = changeSnapshot(tournament, 3, { chips: 21800, time: '16:20' });
    // The balance also has the hands #25 (−800) and #26 (+1,200).
    assert.deepEqual([balanceOf(edited).chips, edited.chipSnapshots[3].editedAt], [22200, '16:20']);
    assert.equal(reconcile(edited).at(-1).measured, 3400);
    const removed = removeSnapshot(edited, 3);
    assert.deepEqual([removed.chipSnapshots.length, reconcile(removed).length], [3, 2]);
    // Without the last snapshot, the balance waits for the Drafts #20 and #22: 18,400 + 6,200 (#19).
    assert.deepEqual([balanceOf(removed).chips, balanceOf(removed).isPending], [24600, true]);
    assert.equal(balanceOf(removeSnapshot(removeSnapshot(removeSnapshot(removed, 0), 0), 0)).chips, null);
    assert.throws(() => changeSnapshot(tournament, 9, { chips: 1, time: '16:20' }), RangeError);
    assert.throws(() => addSnapshot(tournament, { chips: -1, time: '16:20' }), RangeError);
  });

  test('the curve has a column for each Level from L1 to now and a point for each snapshot (M5-02-A1, A4)', () => {
    const curve = buildCurve(startFreeSession(SITUATION_ID.IN_PROGRESS).data.tournament);
    assert.deepEqual(curve.columns.map((column) => column.levelId), ['L1', 'L2', 'L3', 'L4', 'L5']);
    assert.deepEqual(curve.points.map((point) => point.chips), [20000, 21500, 18400, 24000]);
    assert.ok(curve.points.every((point, index) => index === 0 || point.x >= curve.points[index - 1].x));
    assert.deepEqual(curve.points.map((point) => point.isLabelBelow), [false, false, true, false]);
    assert.equal(buildCurve(listedState('P10-F').data.tournament), null);
    assert.equal(buildCurve(listedState('P10-I').data.tournament).columns.length, 5);
  });
});

describe('P10: the page model', () => {
  test('P10-J: the balance with its parts, and the typed value with its two changes (L13 a, M5-05-A1, M5-01-R7)', () => {
    const { balance, input } = modelOf(listedState('P10-J'));
    assert.deepEqual([balance.label, balance.value, balance.isPending, balance.waits], ['Balance now', '24,400 (61BB)', false, []]);
    assert.deepEqual(linesOf(balance), [
      ['Last snapshot 16:08', '24,000'],
      ['#25 blind and ante', '-800 (-2BB)'],
      ['#26 win', '+1,200 (+3BB)'],
      ['#24, #27 fold', '0'],
    ]);
    assert.deepEqual([input.label, input.text, input.typedChips, input.isSaveEnabled], ['Correct the balance', '24.4k', '= 24,400 (61BB)', true]);
    assert.deepEqual(input.changes, ['From the balance now: 0', 'From the last snapshot: +400 (+1BB)']);
  });

  test('P10-K: "Pending", the last confirmed balance, the blind of the hand, and what it waits for (L13 b, M5-05-A3)', () => {
    const { balance, input } = modelOf(listedState('P10-K'));
    assert.deepEqual([balance.value, balance.isPending], ['Pending', true]);
    assert.deepEqual(linesOf(balance), [['Last confirmed, after #25', '23,200 (58BB)'], ['#26 small blind', '-200 (-0.5BB)']]);
    assert.deepEqual(balance.waits, [{ recordId: 26, text: 'Waits for: #26 parse' }]);
    assert.deepEqual(input.changes, ['From the last confirmed balance: +1,200 (+3BB)', 'From the last snapshot: +400 (+1BB)']);
  });

  test('a new Level changes only the number of BB of the balance (M5-05-R10, A7)', () => {
    const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
    const nextLevel = { ...tournament, level: 'L6', blinds: { smallBlind: 300, bigBlind: 600, ante: 600 } };
    const { balance } = buildChipsModel(nextLevel, null);
    assert.equal(balance.value, '24,400 (41BB)');
    assert.deepEqual(linesOf(balance)[1], ['#25 blind and ante', '-800 (-2BB)']);
  });

  test('with no snapshot, the balance is not known, and the typed value has no change (M5-05-R1)', () => {
    const { balance, input } = modelOf(pressKeys(showChipsInput(listedState('P10-F')), ['2', 'k']));
    assert.deepEqual([balance.value, balance.lines, balance.note], ['--', [], 'No chip snapshot yet']);
    assert.deepEqual([input.typedChips, input.changes], ['= 2,000 (5BB)', []]);
  });

  test('with no snapshot, typed start chips for the later hands give the balance, its lines, and the difference (M4-08-R12)', () => {
    const { tournament } = listedState('P10-F').data;
    const typed = replaceRecord(tournament, {
      ...findRecord(tournament, 26), startChips: { chips: 23200, appliesToLater: true },
    });
    const { balance, input } = buildChipsModel(typed, { text: '24.5k' });
    assert.deepEqual([balance.value, balance.isPending, balance.note], ['24,400 (61BB)', false, null]);
    assert.equal(buildStatusBar(typed).chips, '24,400');
    assert.deepEqual(linesOf(balance), [['#26 start chips, typed', '23,200 (58BB)'], ['#26 win', '+1,200 (+3BB)'], ['#27 fold', '0']]);
    // There is no last snapshot, thus only the difference to the balance shows (M5-01-R7).
    assert.deepEqual(input.changes, ['From the balance now: +100 (+0.3BB)']);
  });

  test('P10-E, P10-H, and SF-2 show their notices', () => {
    const notices = (stateId) => {
      const state = listedState(stateId);
      return buildChipsModel(state.data.tournament, state.chipsInput).input.notices.map((notice) => notice.title);
    };
    assert.deepEqual(notices('P10-E'), ['Not a number. The App did not save it.']);
    assert.deepEqual(notices('P10-H'), ['Not saved last time']);
    assert.deepEqual(notices('SF-2'), ['Not saved: the phone storage is full']);
    const error = listedState('P10-E');
    assert.equal(buildChipsModel(error.data.tournament, error.chipsInput).input.isSaveEnabled, false);
  });

  test('P10-M, P10-F, and P10-I: the rows, "Reconciliation needs two snapshots.", and "Starting chips"', () => {
    const review = (stateId) => modelOf(listedState(stateId)).review;
    const full = review('P10-M');
    assert.deepEqual([full.intervals[0].interval, full.intervals[0].counts, full.intervals[0].unexplained], [
      '16:08 → 16:18', '4 known - 0 pending', '-300',
    ]);
    assert.equal(full.note, 'Unexplained = pending hands, hands that the App does not know, and played hands with an empty Fold. It is not an error.');
    assert.deepEqual(full.intervals[1], {
      interval: '15:31 → 16:08', counts: '3 known - 2 pending', measured: '+5,600', measuredBigBlinds: '+14BB',
      ledger: '+4,000', ledgerBigBlinds: '+10BB', unexplained: '+1,600', unexplainedBigBlinds: '+4BB',
      isLedgerUnsure: false,
    });
    assert.deepEqual(full.snapshots.map((row) => row.text), [
      '16:18 · L5 · 24,100 (60BB)', '16:08 · L5 · 24,000 (60BB)', '15:31 · L4 · 18,400 (61BB)', '14:58 · L2 · 21,500 (143BB)', '14:00 · L1 · 20,000 (200BB)',
    ]);
    assert.equal(full.snapshots[4].tag, 'Starting chips');
    // The curve uses only the snapshots (M5-02-R2).
    assert.deepEqual(full.curve.points.map((point) => point.chips), [20000, 21500, 18400, 24000, 24100]);
    assert.equal(review('P10-F').needsTwoText, 'Reconciliation needs two snapshots.');
    assert.equal(review('P10-F').snapshots.length, 0);
    assert.equal(review('P10-I').needsTwoText, 'Reconciliation needs two snapshots.');
  });

  test('P10-D: the edit panel shows the new chips and the BB depth of the snapshot', () => {
    const state = listedState('P10-D');
    const { edit } = buildChipsModel(state.data.tournament, state.chipsInput);
    assert.deepEqual([edit.title, edit.valueText, edit.depth, edit.isSaveEnabled], ['Snapshot 16:08 · L5', '24,300', '= 61BB (BB 400)', true]);
  });
});

describe('P10: the transitions', () => {
  test('"Save snapshot" goes back, updates the status bar, and shows the result strip (M5-01-R6, A2, A3)', () => {
    const typed = pressKeys(openChips(), ['2', '1', '.', '3', 'k']);
    const saved = saveSnapshot(typed, START + 10);
    assert.equal(currentPageRoute(saved).page, 'P06');
    const bar = buildStatusBar(saved.data.tournament);
    assert.deepEqual([bar.chips, bar.depth], ['21,300', '53BB']);
    assert.deepEqual(buildChipNoticeModel(saved.data.tournament, saved.chipNotice).lines, [
      'Snapshot saved: 21,300 (53BB)',
      'Change from the last snapshot: -2,700 (-6.8BB)',
      'Unexplained difference: -3,100 (-7.8BB)',
    ]);
    assert.equal(saved.chipsInput, null);
    assert.equal(isValidAppState(JSON.parse(JSON.stringify(saved))), true);
  });

  test('the strip goes at the next record or at the next page', () => {
    const saved = saveSnapshot(pressKeys(openChips(), ['2', '1', '3', '0', '0']), START + 10);
    assert.equal(tapFold(saved, START + 20).chipNotice, null);
    assert.equal(navigateTo(saved, createRoute('P09')).chipNotice, null);
  });

  test('a first snapshot has no change and no difference (M5-01-A7)', () => {
    const state = listedState('P10-F');
    const saved = saveSnapshot(pressKeys(showChipsInput(state), ['2', '1', '3', '0', '0']), START + 10);
    assert.deepEqual(buildChipNoticeModel(saved.data.tournament, saved.chipNotice).lines, ['Snapshot saved: 21,300 (53BB)']);
  });

  test('a value that is not a number is not saved (P10-E, M5-01-R8)', () => {
    const typed = pressKeys(openChips(), ['2', '1', '.', '.', '3']);
    assert.equal(saveSnapshot(typed, START + 10), typed);
  });

  test('a snapshot of 0 shows the question; "Re-buy" adds a Buy-in; the close keeps the snapshot (M5-01-A12)', () => {
    const saved = saveSnapshot(pressKeys(openChips(), ['0']), START + 10);
    assert.equal(saved.chipNotice.isDialogOpen, true);
    const model = buildChipNoticeModel(saved.data.tournament, saved.chipNotice);
    assert.equal(model.dialog.reBuyDetail, 'Adds a Buy-in of USD 500');
    const bought = reBuy(saved, START + 20);
    assert.equal(bought.data.tournament.buyIns.length, saved.data.tournament.buyIns.length + 1);
    assert.equal(bought.chipNotice.isDialogOpen, false);
    const closed = closeOutOfChips(saved);
    assert.deepEqual([closed.chipNotice.isDialogOpen, balanceOf(closed.data.tournament).chips], [false, 0]);
    assert.equal(currentPageRoute(endTournamentFromQuestion(saved)).page, 'P03');
  });

  test('the back control makes no snapshot; the value stays with "Not saved last time" (M5-01-R10, A6)', () => {
    const typed = pressKeys(openChips(), ['2', '1']);
    const left = leaveChips(typed, START + 10);
    assert.equal(currentPageRoute(left).page, 'P06');
    assert.equal(left.data.tournament.chipSnapshots.length, 4);
    assert.equal(balanceOf(left.data.tournament).chips, 24400);
    const again = navigateTo(left, P10);
    assert.deepEqual([again.chipsInput.text, again.chipsInput.isNotSavedLastTime], ['21', true]);
    assert.equal(pressChipsKey(again, '0', START + 20).chipsInput.isNotSavedLastTime, false);
  });

  test('with "Phone storage: Full", the save fails and the value stays (SF-2, M8-01-R7)', () => {
    const typed = pressKeys(setCondition(openChips(), CONDITION_ID.STORAGE, STORAGE.FULL), ['2', '1', '.', '3', 'k']);
    const failed = saveSnapshot(typed, START + 10);
    assert.equal(currentPageRoute(failed).page, 'P10');
    assert.deepEqual([failed.chipsInput.text, failed.chipsInput.hasSaveFailed], ['21.3k', true]);
    assert.equal(failed.data.tournament.chipSnapshots.length, 4);
    const retried = saveSnapshot(setCondition(failed, CONDITION_ID.STORAGE, STORAGE.AVAILABLE), START + 20);
    assert.equal(balanceOf(retried.data.tournament).chips, 21300);
  });

  test('the edit panel saves or deletes a snapshot; the delete has no confirmation (P10-D)', () => {
    const review = showChipsReview(openChips());
    const opened = openSnapshotEdit(review, 3);
    assert.deepEqual(opened.chipsInput.edit, { index: 3, text: '24000' });
    const typed = pressKeys(opened, ['delete', 'delete', 'delete', '8', '0', '0']);
    assert.equal(typed.chipsInput.edit.text, '24800');
    assert.equal(typed.chipsInput.text, '');
    const saved = saveSnapshotEdit(typed, START + 10);
    assert.deepEqual([saved.data.tournament.chipSnapshots[3].chips, saved.chipsInput.edit], [24800, null]);
    const deleted = deleteSnapshotInEdit(openSnapshotEdit(saved, 3));
    assert.equal(deleted.data.tournament.chipSnapshots.length, 3);
    assert.equal(closeSnapshotEdit(opened).chipsInput.edit, null);
    assert.equal(openSnapshotEdit(review, 9), review);
  });

  test('P10 opens with the input, and "Record chips" goes back to the input', () => {
    const review = showChipsReview(openChips());
    assert.equal(review.chipsInput.isReviewShown, true);
    assert.equal(showChipsInput(review).chipsInput.isReviewShown, false);
    assert.equal(navigateTo(navigateTo(review, createRoute('P06')), P10).chipsInput.isReviewShown, false);
  });

  test('the event of "Save snapshot" has the chips', () => {
    const typed = pressKeys(openChips(), ['2', '1', '.', '3', 'k']);
    assert.equal(APP_EVENT.SNAPSHOT_SAVED, 'snapshotSaved');
    assert.equal(saveSnapshot(typed, START + 10).data.tournament.chipSnapshots.at(-1).chips, 21300);
  });

  test('the page state has a check', () => {
    const valid = { text: '21', isNotSavedLastTime: true, hasSaveFailed: false, isReviewShown: false, edit: null, setupNext: null };
    assert.equal(isValidChipsInput(valid), true);
    assert.equal(isValidChipsInput({ ...valid, text: 21 }), false);
    assert.equal(isValidChipsInput({ ...valid, isReviewShown: true, edit: { index: '1', text: '' } }), false);
    assert.equal(isValidChipsInput({ ...valid, setupNext: 'sameTable' }), true);
    assert.equal(isValidChipsInput({ ...valid, setupNext: 'other' }), false);
  });
});

describe('P10: the balance and a new snapshot (M5-05-R8, P2-Q47)', () => {
  test('"Open" shows the pending hand on P08; the back control keeps the typed value (M5-05-R6)', () => {
    const opened = openPendingHand(listedState('P10-K'), 26);
    assert.deepEqual(currentPageRoute(opened), { page: 'P08', param: '26' });
    const back = goBack(opened);
    assert.deepEqual([currentPageRoute(back).page, back.chipsInput.text], ['P10', '24.4k']);
  });

  test('a snapshot after a pending hand replaces the balance; the later settlement changes only the interval (M5-05-A8)', () => {
    const pending = listedState('P10-K');
    const typed = pressKeys({ ...pending, chipsInput: null }, ['2', '4', '5', '0', '0']);
    const saved = saveSnapshot(typed, START + 10);
    assert.deepEqual(modelOf(saved).balance.lines.length, 1);
    assert.deepEqual([modelOf(saved).balance.value, modelOf(saved).balance.isPending], ['24,500 (61BB)', false]);
    const before = reconcile(saved.data.tournament).at(-1);
    assert.deepEqual([before.ledger, before.unexplained, before.pendingCount], [-800, 1300, 1]);
    // The network is back: the App parses hand 26.
    const parsed = tickAppState(setCondition(saved, CONDITION_ID.NETWORK, NETWORK.ON), START + 20);
    const after = reconcile(parsed.data.tournament).at(-1);
    assert.deepEqual([after.ledger, after.unexplained, after.pendingCount], [400, 100, 0]);
    assert.equal(modelOf(parsed).balance.value, '24,500 (61BB)');
  });

  test('when the network is back, the pending balance settles with no action of the player (M5-05-A3)', () => {
    const settled = tickAppState(setCondition(listedState('P10-K'), CONDITION_ID.NETWORK, NETWORK.ON), START);
    assert.equal(modelOf(settled).balance.value, '24,400 (61BB)');
  });
});

describe('P10: the snapshot after a Re-buy (M5-01-R16, draft P10-N)', () => {
  const lostAllIn = () => navigateTo(listedState('P06-Q'), createRoute('P06'));

  test('P10-N: the start chips are in the box, with the mark "Re-buy"', () => {
    const { balance, input } = modelOf(listedState('P10-N'));
    assert.equal(balance.value, '0 (0BB)');
    assert.deepEqual(linesOf(balance).slice(-2), [['#28 lose', '-24,400 (-61BB)'], ['#24, #27 fold', '0']]);
    assert.deepEqual([input.text, input.typedChips, input.changes], ['20,000', '50BB', []]);
    assert.deepEqual(input.reBuy, {
      tag: 'Re-buy', title: 'Re-buy: your new chips', note: 'The start chips are filled in. You can change them.',
    });
  });

  test('"Re-buy" of the strip opens P10 with the start chips; the snapshot starts a new interval (M5-01-A13)', () => {
    const opened = reBuyFromStrip(lostAllIn(), START);
    assert.deepEqual([currentPageRoute(opened).page, opened.chipsInput.text], ['P10', '20000']);
    const saved = saveSnapshot(opened, START + 10);
    // Then the set-up of the table shows (Part 1, M1-01-R11, A23).
    assert.deepEqual([currentPageRoute(saved).page, saved.tableView.setup.heroSeat], ['P05', null]);
    const { tournament } = saved.data;
    assert.deepEqual([tournament.chipSnapshots.at(-1).isReBuy, tournament.isReBuySnapshotDue], [true, false]);
    assert.equal(balanceOf(tournament).chips, 20000);
    assert.equal(buildStatusBar(tournament).chips, '20,000');
    // No interval ends at the Re-buy snapshot, thus no unexplained difference has the 20,000 chips.
    assert.deepEqual(reconcile(tournament).map((interval) => interval.toIndex), [1, 2, 3]);
    assert.deepEqual(buildChipNoticeModel(tournament, saved.chipNotice).lines, ['Snapshot saved: 20,000 (50BB)']);
    assert.equal(modelOf(saved).review.snapshots[0].tag, 'Re-buy');
    assert.equal(isValidAppState(JSON.parse(JSON.stringify(saved))), true);
    // The next snapshot has an interval from the Re-buy.
    const next = addSnapshot(tournament, { chips: 21000, time: '16:30' });
    assert.deepEqual([next.chipSnapshots.at(-1).isReBuy, reconcile(next).at(-1).measured], [undefined, 1000]);
  });

  test('after "Re-buy" of the strip, "Set up later" keeps the table and the position of Hero (Part 1, M1-01-R11, A23)', () => {
    const before = lostAllIn().data.tournament;
    for (const leave of [saveSnapshot, leaveChips]) {
      const setup = leave(reBuyFromStrip(lostAllIn(), START), START + 10);
      const later = setUpLater(setup, START + 20);
      assert.deepEqual([currentPageRoute(later).page, later.data.tournament.table], ['P06', before.table]);
      assert.equal(later.data.tournament.heroPosition, before.heroPosition);
    }
  });

  test('the back control of the set-up after "Re-buy" of the strip shows P06 and keeps the table', () => {
    const { table } = lostAllIn().data.tournament;
    const left = leaveTablePage(leaveChips(reBuyFromStrip(lostAllIn(), START), START + 10), START + 20);
    assert.deepEqual([currentPageRoute(left).page, left.data.tournament.table], ['P06', table]);
    // After it, "Move table" with "Set up later" keeps no table, as before.
    const moved = moveTable(navigateTo(left, createRoute('P05')));
    assert.equal(setUpLater(moved, START + 30).data.tournament.table.isSet, false);
  });

  test('a second snapshot of 0 after a Re-buy asks again, and the set-up does not show (M5-01-R15)', () => {
    const cleared = ['delete', 'delete', 'delete', 'delete', 'delete', '0'];
    const asked = saveSnapshot(pressKeys(reBuyFromStrip(lostAllIn(), START), cleared), START + 10);
    assert.deepEqual([currentPageRoute(asked).page, asked.chipNotice.isDialogOpen], ['P06', true]);
  });

  test('"Re-buy" after a snapshot of 0 also opens P10 with the start chips (M5-01-R15, R16)', () => {
    const asked = saveSnapshot(pressKeys(openChips(), ['0']), START);
    const opened = openChipsAfterReBuy(reBuy(asked, START + 10), CHIP_NOTICE_REASON.SNAPSHOT);
    assert.deepEqual([currentPageRoute(opened).page, opened.chipsInput.text, opened.chipNotice], ['P10', '20000', null]);
  });

  test('the player can change the preset value, or leave P10 with no snapshot; the preset is not a typed value', () => {
    const opened = reBuyFromStrip(lostAllIn(), START);
    const left = leaveChips(opened, START + 10);
    assert.deepEqual([left.chipsInput.text, left.chipsInput.isNotSavedLastTime], ['', false]);
    assert.equal(balanceOf(left.data.tournament).chips, 0);
    const again = navigateTo(left, P10);
    assert.equal(again.chipsInput.text, '20000');
    const typed = pressKeys(again, ['delete', 'delete', 'delete', 'k']);
    assert.deepEqual([modelOf(typed).input.text, modelOf(typed).input.typedChips, modelOf(typed).input.reBuy.note], [
      '20k', '= 20,000 (50BB)', null,
    ]);
  });

  test('without start chips, the box is empty (M5-01-R16)', () => {
    const state = lostAllIn();
    const tournament = { ...state.data.tournament, startChips: null };
    const opened = reBuyFromStrip({ ...state, data: { ...state.data, tournament } }, START);
    assert.deepEqual([opened.chipsInput.text, modelOf(opened).input.reBuy.note], ['', null]);
  });

  test('after the delete of a Re-buy snapshot, the next snapshot has the mark again', () => {
    const { tournament } = saveSnapshot(reBuyFromStrip(lostAllIn(), START), START + 10).data;
    const deleted = removeSnapshot(tournament, 4);
    assert.equal(addSnapshot(deleted, { chips: 30000, time: '16:20' }).chipSnapshots.at(-1).isReBuy, true);
  });

  test('after the delete in the edit panel, "Record chips" shows the start chips again', () => {
    const saved = saveSnapshot(reBuyFromStrip(lostAllIn(), START), START + 10);
    const deleted = deleteSnapshotInEdit(openSnapshotEdit(navigateTo(saved, P10), 4));
    const { input } = modelOf(showChipsInput(deleted));
    assert.deepEqual([input.text, input.reBuy.title], ['20,000', 'Re-buy: your new chips']);
  });

  test('after the delete of an old Re-buy snapshot, the snapshot after it gives the chips of the Re-buy (M5-01-R9, R16)', () => {
    const { tournament } = saveSnapshot(reBuyFromStrip(lostAllIn(), START), START + 10).data;
    const later = addSnapshot(tournament, { chips: 25000, time: '16:20' });
    const deleted = removeSnapshot(later, 4);
    assert.deepEqual([deleted.chipSnapshots.at(-1).isReBuy, deleted.isReBuySnapshotDue], [true, false]);
    assert.equal(balanceOf(deleted).chips, 25000);
    // P10 does not ask for the chips of the Re-buy again.
    const { input, review } = buildChipsModel(deleted, null);
    assert.deepEqual([input.text, input.reBuy, review.snapshots[0].tag], ['', null, 'Re-buy']);
    // No interval crosses the Re-buy, thus the new chips are not in an unexplained difference (M5-01-A13).
    assert.deepEqual(reconcile(deleted).map((interval) => interval.toIndex), [1, 2, 3]);
    // The next usual snapshot has no mark, and it has its interval (M5-03-R3).
    const next = addSnapshot(deleted, { chips: 26000, time: '16:30' });
    assert.deepEqual([next.chipSnapshots.at(-1).isReBuy, reconcile(next).at(-1).measured], [undefined, 1000]);
  });

  test('a second Re-buy that waits for its chips still waits after the delete of the first Re-buy snapshot', () => {
    const { tournament } = saveSnapshot(reBuyFromStrip(lostAllIn(), START), START + 10).data;
    const bustAgain = withReBuySnapshotDue(addSnapshot(tournament, { chips: 0, time: '16:20' }));
    const deleted = removeSnapshot(bustAgain, 4);
    assert.deepEqual([deleted.chipSnapshots.at(-1).isReBuy, deleted.isReBuySnapshotDue], [true, true]);
  });
});

describe('the status bar without a snapshot', () => {
  test('the chips show "--" and the BB depth "—" (M5-02-R6, A6; draft P10-F)', () => {
    const bar = buildStatusBar(listedState('P10-F').data.tournament);
    assert.deepEqual([bar.chips, bar.depth], ['--', '—']);
    // With only the starting chips, the balance waits for the first Draft (#20).
    const starting = buildStatusBar(listedState('P10-I').data.tournament);
    assert.deepEqual([starting.chips, starting.depth], ['26,100', '65BB · Pending']);
  });
});
