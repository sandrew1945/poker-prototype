import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { APP_EVENT } from '../js/app-events.js';
import {
  currentPageRoute, isValidAppState, navigateTo, openListedState, openNewDraft, pressDraftKey, saveDraft, setCondition,
  startFreeSession, tapFold,
} from '../js/app-state.js';
import {
  addSnapshot, applyChipsKey, buildCurve, changeSnapshot, readChipsText, reconcile, removeSnapshot,
} from '../js/chips.js';
import { changeText, depthText, signedBigBlindsText } from '../js/chips-labels.js';
import { buildChipNoticeModel, buildChipsModel } from '../js/chips-model.js';
import {
  closeOutOfChips, closeSnapshotEdit, deleteSnapshotInEdit, endTournamentFromQuestion, leaveChips, openSnapshotEdit,
  pressChipsKey, reBuy, saveSnapshot, saveSnapshotEdit, showChipsInput, showChipsReview,
} from '../js/chips-state.js';
import { isValidChipsInput } from '../js/chips-view.js';
import { balanceOf } from '../js/chip-balance.js';
import { CONDITION_ID, STORAGE } from '../js/conditions.js';
import { createRoute } from '../js/navigation.js';
import { SITUATION_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { buildStatusBar } from '../js/status-bar.js';
import { deleteRecord } from '../js/tournament.js';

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
    assert.equal(changeText(-2700, 400), '−2,700 (−6.8BB)');
    assert.equal(changeText(-1700, 400), '−1,700 (−4.3BB)');
    assert.equal(changeText(5600, 400), '+5,600 (+14BB)');
    assert.equal(signedBigBlindsText(1900, 150), '+12.7BB');
    assert.equal(changeText(0, 400), '0 (0BB)');
  });
});

describe('P10: the reconciliation (M5-03) and the curve (M5-02)', () => {
  test('P10-B: the chip values of the intervals of the draft P10-M, the newest first', () => {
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
  test('P10-A: the last snapshot, the chips, the BB depth, and the change (M5-01-A2, M5-03-A1)', () => {
    const state = listedState('P10-A');
    const { input } = buildChipsModel(state.data.tournament, state.chipsInput);
    assert.deepEqual([input.lastSnapshot, input.typedChips, input.depth, input.change, input.isSaveEnabled], [
      '24,000 (60BB) · 16:08 · L5', '= 21,300', '= 53BB (BB 400)', '−2,700 (−6.8BB) from the last snapshot', true,
    ]);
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

  test('P10-B, P10-F, and P10-I: the rows, "Reconciliation needs two snapshots.", and "Starting chips"', () => {
    const review = (stateId) => {
      const state = listedState(stateId);
      return buildChipsModel(state.data.tournament, state.chipsInput).review;
    };
    const full = review('P10-B');
    assert.deepEqual(full.intervals[0], {
      interval: '15:31 → 16:08', counts: '3 known · 2 pending', measured: '+5,600', measuredBigBlinds: '+14BB',
      ledger: '+4,000', ledgerBigBlinds: '+10BB', unexplained: '+1,600', unexplainedBigBlinds: '+4BB',
      isLedgerUnsure: false,
    });
    assert.deepEqual(full.snapshots.map((row) => row.text), [
      '16:08 · L5 · 24,000 (60BB)', '15:31 · L4 · 18,400 (61BB)', '14:58 · L2 · 21,500 (143BB)', '14:00 · L1 · 20,000 (200BB)',
    ]);
    assert.equal(full.snapshots[3].tag, 'Starting chips');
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
      'Change from the last snapshot: −2,700 (−6.8BB)',
      'Unexplained difference: −3,100 (−7.8BB)',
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

  test('with "Phone storage: Full", "Save" on P07 fails and the input stays (SF-1, M8-01-R7)', () => {
    const opened = openNewDraft(setCondition(startFreeSession(SITUATION_ID.IN_PROGRESS), CONDITION_ID.STORAGE, STORAGE.FULL), START);
    const typed = ['A', 'K', 'o'].reduce((current, keyId, index) => pressDraftKey(current, keyId, null, START + index), opened);
    const failed = saveDraft(typed, START + 10);
    assert.equal(currentPageRoute(failed).page, 'P07');
    assert.deepEqual([failed.draft.text, failed.draft.hasSaveFailed], ['AKo', true]);
    assert.equal(failed.data.tournament.records.length, 27);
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
    assert.equal(isValidChipsInput({ text: '21', isNotSavedLastTime: true, hasSaveFailed: false, isReviewShown: false, edit: null }), true);
    assert.equal(isValidChipsInput({ text: 21, isNotSavedLastTime: true, hasSaveFailed: false, isReviewShown: false, edit: null }), false);
    assert.equal(isValidChipsInput({ text: '', isNotSavedLastTime: false, hasSaveFailed: false, isReviewShown: true, edit: { index: '1', text: '' } }), false);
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
