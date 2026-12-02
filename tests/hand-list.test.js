import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  currentPageRoute, goBack, isValidAppState, navigateTo, openHandList, openListedState, openPastHandDraft,
  pressDraftKey, saveDraft, selectHandListSegment, startFreeSession,
} from '../js/app-state.js';
import { confirmDelete, openDeleteDialog } from '../js/hand-detail-state.js';
import {
  buildHandListModel, buildRow, countStatistics, HAND_LIST_SEGMENT, handListViewOf, isValidHandListView, percentOf,
} from '../js/hand-list-model.js';
import { createRoute } from '../js/navigation.js';
import { hasContent, knownNetOf, missingItemTextsOf } from '../js/record-facts.js';
import { SITUATION_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { findRecord } from '../js/tournament.js';

const START = 1_700_000_000_000;

function statisticsOf(state) {
  return buildHandListModel(state.data.tournament, state.handList).statistics;
}

function listedState(stateId) {
  return openListedState(findListedState(stateId));
}

function typeKeys(state, keyIds) {
  return keyIds.reduce((current, keyId, index) => pressDraftKey(current, keyId, null, START + index), state);
}

describe('P09: the statistics card (M5-04)', () => {
  test('P09-A: the numbers of the draft at the start (M5-04-A8)', () => {
    const statistics = statisticsOf(listedState('P09-A'));
    assert.deepEqual(
      [statistics.coverage, statistics.coverageDetail, statistics.completeness, statistics.completenessDetail, statistics.counts],
      ['85%', 'Recorded 23 · Skipped 4', '63%', 'No missing items 5 of 8', 'One-tap folds 15 · Hands 8 · To complete 3'],
    );
    assert.equal(statistics.note, 'Hands that you did not record or skip are not counted.');
  });

  test('P09-C: no record shows "—", not 0% (M5-04-R8, A6)', () => {
    const statistics = statisticsOf(listedState('P09-C'));
    assert.deepEqual([statistics.coverage, statistics.completeness], ['—', '—']);
    assert.equal(statistics.counts, 'One-tap folds 0 · Hands 0 · To complete 0');
  });

  test('P09-D, P09-E, and P09-F give the numbers of their drafts', () => {
    const numbers = (stateId) => {
      const statistics = statisticsOf(listedState(stateId));
      return [statistics.coverage, statistics.completeness, statistics.completenessDetail, statistics.counts];
    };
    assert.deepEqual(numbers('P09-D'), ['86%', '56%', 'No missing items 5 of 9', 'One-tap folds 15 · Hands 9 · To complete 4']);
    assert.deepEqual(numbers('P09-E'), ['85%', '71%', 'No missing items 5 of 7', 'One-tap folds 15 · Hands 7 · To complete 2']);
    assert.deepEqual(numbers('P09-F'), ['85%', '100%', 'No missing items 8 of 8', 'One-tap folds 15 · Hands 8 · To complete 0']);
  });

  test('the counts: a fold with cards is a hand; a stopped Draft has missing items (M5-04-R4, M4-10-R10)', () => {
    const context = { time: '16:00', level: 'L5', heroPosition: 'CO' };
    const records = [
      { handNumber: 1, kind: 'fold', text: '', context },
      { handNumber: 2, kind: 'fold', text: '72o f', context },
      { handNumber: 3, kind: 'skip', text: '', context },
      { handNumber: 4, kind: 'hand', text: 'AKo', isDraft: false, isCompletionStopped: true, context },
    ];
    assert.deepEqual(countStatistics(records), {
      recorded: 3, skipped: 1, oneTapFolds: 1, hands: 2, noMissingItems: 1, toComplete: 0,
    });
    assert.equal(percentOf(23, 27), 85);
    assert.equal(percentOf(0, 0), null);
  });
});

describe('P09: the segments and the rows (M4-10-R1 to R4, M4-11-R12)', () => {
  test('P09-A: all records, the newest first, with the marks of the draft', () => {
    const model = buildHandListModel(listedState('P09-A').data.tournament, null);
    assert.deepEqual(model.segments.map((segment) => [segment.text, segment.isSelected]), [['All 27', true], ['To complete 3', false]]);
    const rows = model.rows.slice(0, 8).map((row) => [row.head, row.main, row.tags.join('+')]);
    assert.deepEqual(rows, [
      ['#27 · 16:15 · L5 · BTN', 'Fold (cards unknown)', ''],
      ['#26 · 16:13 · L5 · SB', 'AKo r2.5bb BB c', 'Draft'],
      ['#25 · 16:11 · L5 · BB', 'Skip', ''],
      ['#24 · 16:09 · L5 · UTG', '72o f', ''],
      ['#23 · 16:07 · L5 · MP1 ?', 'Fold (cards unknown)', 'To calibrate'],
      ['#22 · 16:05 · L5 · MP2', 'QQ ai', 'Important+Draft'],
      ['#21 · 16:04 · L5 · LJ', 'AQs r1k BB raise 3k f', ''],
      ['#20 · 16:03 · L5 · HJ', 'A? r BB c / K72', 'Draft+To parse'],
    ]);
    assert.ok(model.rows.every((row) => row.missing === null));
  });

  test('P09-B: the queue is all Drafts, the important first, with the missing items', () => {
    const state = listedState('P09-B');
    const model = buildHandListModel(state.data.tournament, state.handList);
    assert.deepEqual(model.rows.map((row) => [row.handNumber, row.missing]), [
      [22, 'Missing: actions after the all-in, result'],
      [26, 'Missing: actions after pre-flop, result'],
      [20, 'Missing: hole cards, actions after the flop, result'],
    ]);
  });

  test('P09-F: the queue with no hands shows "No hands to complete"; P09-C shows "No records yet"', () => {
    const queue = listedState('P09-F');
    const empty = listedState('P09-C');
    assert.equal(buildHandListModel(queue.data.tournament, queue.handList).emptyText, 'No hands to complete');
    assert.equal(buildHandListModel(queue.data.tournament, queue.handList).rows.length, 0);
    assert.equal(buildHandListModel(empty.data.tournament, empty.handList).emptyText, 'No records yet');
    assert.equal(buildHandListModel(empty.data.tournament, empty.handList).addPastHand.isEnabled, false);
  });

  test('P09-D: the past hand #28 is after #12, with "Added later" and "Draft", and no position', () => {
    const state = listedState('P09-D');
    const model = buildHandListModel(state.data.tournament, state.handList);
    const index = model.rows.findIndex((row) => row.handNumber === 28);
    assert.deepEqual([model.rows[index - 1].handNumber, model.rows[index + 1].handNumber], [13, 12]);
    assert.equal(model.rows[index].head, '#28 · Added 16:17 · L3');
    assert.deepEqual(model.rows[index].tags, ['Added later', 'Draft']);
    assert.equal(model.rows[index].isPastHand, true);
    assert.equal(model.focusHandNumber, 28);
  });

  test('a Draft that the prototype cannot parse shows its missing items after the parse', () => {
    const record = { handNumber: 28, kind: 'hand', text: 'KK r', isDraft: true, context: { time: '16:17', level: 'L5', heroPosition: 'UTG+1' } };
    const row = buildRow(record, 9, true);
    assert.equal(row.missing, 'Missing: shows after the parse');
    assert.equal(row.head, '#28 · 16:17 · L5 · MP1');
  });

  test('the page state has a check and a default', () => {
    assert.deepEqual(handListViewOf(null), { segment: HAND_LIST_SEGMENT.ALL, focusHandNumber: null });
    assert.equal(isValidHandListView({ segment: 'toComplete', focusHandNumber: null }), true);
    assert.equal(isValidHandListView({ segment: 'other', focusHandNumber: null }), false);
    assert.equal(isValidHandListView({ segment: 'all', focusHandNumber: '28' }), false);
  });
});

describe('P09: the transitions', () => {
  test('"Hands" opens the last segment; "Complete" of a break opens "To complete" (Part 2, section 4.3)', () => {
    const opened = openHandList(startFreeSession(SITUATION_ID.IN_PROGRESS), HAND_LIST_SEGMENT.TO_COMPLETE);
    assert.equal(currentPageRoute(opened).page, 'P09');
    assert.equal(opened.handList.segment, HAND_LIST_SEGMENT.TO_COMPLETE);
    const again = openHandList(goBack(opened), null);
    assert.equal(again.handList.segment, HAND_LIST_SEGMENT.TO_COMPLETE);
    const all = selectHandListSegment(again, HAND_LIST_SEGMENT.ALL);
    assert.equal(all.handList.segment, HAND_LIST_SEGMENT.ALL);
    assert.equal(selectHandListSegment(all, 'other'), all);
  });

  test('"Add a past hand" and "Save" show P09 with the new row; the hand is a Draft (M4-10-A12)', () => {
    const list = openHandList(startFreeSession(SITUATION_ID.IN_PROGRESS), null);
    const typed = typeKeys(openPastHandDraft(list, START), ['Q', 'Q', 'r', '1', 'k', 'BTN', 'c']);
    const saved = saveDraft(typed, START + 100);
    assert.deepEqual(saved.trail.map((route) => route.page), ['P02', 'P06', 'P09']);
    const record = findRecord(saved.data.tournament, 28);
    assert.deepEqual([record.isPastHand, record.isDraft, record.isToParse], [true, true, false]);
    assert.equal(saved.handList.focusHandNumber, 28);
    const statistics = statisticsOf(saved);
    assert.deepEqual([statistics.coverage, statistics.completeness, statistics.counts], [
      '86%', '56%', 'One-tap folds 15 · Hands 9 · To complete 4',
    ]);
    assert.equal(saved.data.tournament.counts.pending, 4);
    assert.equal(isValidAppState(JSON.parse(JSON.stringify(saved))), true);
  });

  test('a past hand with a text that the prototype cannot parse is a Draft with "To parse"', () => {
    const typed = typeKeys(openPastHandDraft(startFreeSession(SITUATION_ID.IN_PROGRESS), START), ['K', 'K']);
    const record = findRecord(saveDraft(typed, START + 100).data.tournament, 28);
    assert.deepEqual([record.isDraft, record.isToParse], [true, true]);
  });

  test('the delete of hand 26 on P08 shows P09 with the numbers of P09-E (M4-10-A13)', () => {
    const detail = navigateTo(openHandList(startFreeSession(SITUATION_ID.IN_PROGRESS), null), createRoute('P08', 26));
    const deleted = confirmDelete(openDeleteDialog(detail, 26), 26);
    assert.equal(currentPageRoute(deleted).page, 'P09');
    const statistics = statisticsOf(deleted);
    assert.deepEqual([statistics.coverageDetail, statistics.completeness], ['Recorded 22 · Skipped 4', '71%']);
  });
});

describe('the facts of a record (P09, P10)', () => {
  test('content, missing items, and the known net result', () => {
    const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
    assert.deepEqual([hasContent(findRecord(tournament, 27)), hasContent(findRecord(tournament, 24))], [false, true]);
    assert.deepEqual(missingItemTextsOf(findRecord(tournament, 26)), ['actions after pre-flop', 'result']);
    assert.equal(missingItemTextsOf(findRecord(tournament, 21)).length, 0);
    assert.deepEqual(knownNetOf(findRecord(tournament, 19)), { net: 6200, isUnsure: false });
    assert.deepEqual(knownNetOf(findRecord(tournament, 21)), { net: -1000, isUnsure: false });
    assert.deepEqual(knownNetOf(findRecord(tournament, 10)), { net: -2400, isUnsure: true });
    assert.equal(knownNetOf(findRecord(tournament, 27)), null);
    assert.deepEqual(knownNetOf({ ...findRecord(tournament, 27), edits: { net: -400 } }), { net: -400, isUnsure: false });
  });
});
