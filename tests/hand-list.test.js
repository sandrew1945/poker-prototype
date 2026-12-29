import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  currentPageRoute, goBack, isValidAppState, navigateTo, openHandList, openListedState, selectHandListSegment, startFreeSession,
} from '../js/app-state.js';
import { openPastHandInput, pressInputKey, saveOtherHand, tapFold } from '../js/quick-input-state.js';
import { confirmDelete, openDeleteDialog } from '../js/hand-detail-state.js';
import {
  buildHandListModel, buildRow, HAND_LIST_SEGMENT, handListViewOf, isValidHandListView, percentOf,
} from '../js/hand-list-model.js';
import { createRoute } from '../js/navigation.js';
import { hasContent, missingItemTextsOf } from '../js/record-facts.js';
import { SITUATION_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { countHands, findRecord } from '../js/tournament.js';

const START = 1_700_000_000_000;

function statisticsOf(state) {
  return buildHandListModel(state.data.tournament, state.handList).statistics;
}

function listedState(stateId) {
  return openListedState(findListedState(stateId));
}

function typeKeys(state, keyIds) {
  return keyIds.reduce((current, keyId, index) => pressInputKey(current, keyId, null, START + index), state);
}

describe('P09: the statistics card (M5-04)', () => {
  test('P09-A: the numbers of the draft at the start (M5-04-A13, layout L8)', () => {
    const statistics = statisticsOf(listedState('P09-A'));
    assert.deepEqual(
      [statistics.coverage, statistics.coverageDetail, statistics.completeness, statistics.completenessDetail, statistics.counts],
      ['33%', 'Recorded 9 · Not recorded 18', '78%', 'No missing items 7 of 9', 'All 27 · To complete 2'],
    );
    assert.equal(statistics.note, 'Hands that the App does not know are not counted.');
  });

  test('P09-C: no record shows "—", not 0% (M5-04-R8, A6)', () => {
    const statistics = statisticsOf(listedState('P09-C'));
    assert.deepEqual([statistics.coverage, statistics.completeness], ['—', '—']);
    assert.equal(statistics.counts, 'All 0 · To complete 0');
  });

  test('P09-D, P09-E, and P09-F give the numbers of their drafts', () => {
    const numbers = (stateId) => {
      const statistics = statisticsOf(listedState(stateId));
      return [statistics.coverage, statistics.completeness, statistics.completenessDetail, statistics.counts];
    };
    assert.deepEqual(numbers('P09-D'), ['36%', '70%', 'No missing items 7 of 10', 'All 28 · To complete 3']);
    assert.deepEqual(numbers('P09-E'), ['31%', '75%', 'No missing items 6 of 8', 'All 26 · To complete 2']);
    assert.deepEqual(numbers('P09-F'), ['33%', '100%', 'No missing items 9 of 9', 'All 27 · To complete 0']);
  });

  test('the counts: a fold with cards is recorded; a stopped Draft has missing items (M5-04-R2, R4, M4-10-R10)', () => {
    const records = [
      { kind: 'fold', text: '' },
      { kind: 'fold', text: '72o f' },
      { kind: 'fold', text: '' },
      { kind: 'hand', text: 'AKo', isDraft: false, isCompletionStopped: true },
    ];
    assert.deepEqual(countHands(records), { all: 4, recorded: 2, notRecorded: 2, complete: 1, toComplete: 0 });
    assert.equal(percentOf(9, 27), 33);
    assert.equal(percentOf(0, 0), null);
  });

  test('one more "Fold" with no input: the coverage is 32%, and the completeness does not change (M5-04-A15)', () => {
    const before = listedState('P09-A');
    const statistics = statisticsOf(tapFold(before, START));
    assert.deepEqual([statistics.coverage, statistics.completeness, statistics.counts], ['32%', '78%', 'All 28 · To complete 2']);
  });
});

describe('P09: the segments and the rows (M4-10-R1 to R4, M4-11-R12)', () => {
  test('P09-A: all records, the newest first, with the marks of the draft', () => {
    const model = buildHandListModel(listedState('P09-A').data.tournament, null);
    assert.deepEqual(model.segments.map((segment) => [segment.text, segment.isSelected]), [['All 27', true], ['To complete 2', false]]);
    const rows = model.rows.slice(0, 8).map((row) => [row.head, row.main, row.tags.join('+')]);
    assert.deepEqual(rows, [
      ['#27 · 16:15 · L5 · BTN', 'Fold - not recorded', ''],
      ['#26 · 16:13 · L5 · SB', 'AKo r2bb BB c / K72 b1k BB f', 'Key hand'],
      ['#25 · 16:11 · L5 · BB', 'Lose -2BB - not recorded', ''],
      ['#24 · 16:09 · L5 · UTG', '72o f', ''],
      ['#23 · 16:07 · L5 · MP1', 'KJs r1200 BB r4k f', ''],
      ['#22 · 16:05 · L5 · MP2', 'QQ ai', 'Draft'],
      ['#21 · 16:04 · L5 · LJ', 'AQs r1k BB r3k f', 'Question'],
      ['#20 · 16:03 · L5 · HJ', 'A? r BB c / K72', 'Key hand+Draft'],
    ]);
    assert.ok(model.rows.every((row) => row.missing === null));
  });

  test('P09-B: the queue has only Drafts, the gold star first, with the missing items (M4-10-R1, A3)', () => {
    const state = listedState('P09-B');
    const model = buildHandListModel(state.data.tournament, state.handList);
    assert.deepEqual(model.rows.map((row) => [row.recordId, row.missing]), [
      [20, 'Missing: result'],
      [22, 'Missing: opponents, result'],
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

  test('P09-D: the past hand is #13 after #12, with "Added later" and "Draft", and no position', () => {
    const state = listedState('P09-D');
    const model = buildHandListModel(state.data.tournament, state.handList);
    const index = model.rows.findIndex((row) => row.recordId === 29);
    assert.deepEqual([model.rows[index - 1].recordId, model.rows[index + 1].recordId], [13, 12]);
    assert.equal(model.rows[index - 1].head, '#14 · 15:22 · L3 · MP2');
    assert.equal(model.rows[index].head, '#13 · Added 16:17 · L3');
    assert.deepEqual(model.rows[index].tags, ['Added later', 'Draft']);
    assert.equal(model.rows[index].isPastHand, true);
    assert.equal(model.focusRecordId, 29);
  });

  test('a Draft that the prototype cannot parse shows its missing items after the parse', () => {
    const record = { id: 28, handNumber: 28, kind: 'hand', text: 'KK r', isDraft: true, context: { time: '16:17', level: 'L5', heroPosition: 'UTG+1' } };
    const row = buildRow(record, { status: 'pending', net: null }, { playerCount: 9, isQueue: true });
    assert.equal(row.missing, 'Missing: shows after the parse');
    assert.equal(row.head, '#28 · 16:17 · L5 · MP1');
  });

  test('the page state has a check and a default', () => {
    assert.deepEqual(handListViewOf(null), { segment: HAND_LIST_SEGMENT.ALL, focusRecordId: null });
    assert.equal(isValidHandListView({ segment: 'toComplete', focusRecordId: null }), true);
    assert.equal(isValidHandListView({ segment: 'other', focusRecordId: null }), false);
    assert.equal(isValidHandListView({ segment: 'all', focusRecordId: '28' }), false);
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
    const typed = typeKeys(openPastHandInput(list, START), ['Q', 'Q', 'r', '1', 'k', 'BTN', 'c']);
    const saved = saveOtherHand(typed, START + 100);
    assert.deepEqual(saved.trail.map((route) => route.page), ['P02', 'P03', 'P06', 'P09']);
    const record = findRecord(saved.data.tournament, 29);
    assert.equal(record.handNumber, 28);
    assert.deepEqual([record.isPastHand, record.isDraft, record.isToParse], [true, true, false]);
    assert.equal(saved.handList.focusRecordId, 29);
    const statistics = statisticsOf(saved);
    assert.deepEqual([statistics.coverage, statistics.completeness, statistics.counts], [
      '36%', '70%', 'All 28 · To complete 3',
    ]);
    assert.equal(isValidAppState(JSON.parse(JSON.stringify(saved))), true);
  });

  test('a past hand with a text that the prototype cannot parse is a Draft with "To parse"', () => {
    const typed = typeKeys(openPastHandInput(startFreeSession(SITUATION_ID.IN_PROGRESS), START), ['K', 'K']);
    const record = findRecord(saveOtherHand(typed, START + 100).data.tournament, 29);
    assert.deepEqual([record.isDraft, record.isToParse], [true, true]);
  });

  test('the delete of hand 26 on P08 shows P09 with the numbers of P09-E (M4-10-A13)', () => {
    const detail = navigateTo(openHandList(startFreeSession(SITUATION_ID.IN_PROGRESS), null), createRoute('P08', 26));
    const deleted = confirmDelete(openDeleteDialog(detail, 26), 26);
    assert.equal(currentPageRoute(deleted).page, 'P09');
    const statistics = statisticsOf(deleted);
    assert.deepEqual([statistics.coverageDetail, statistics.completeness], ['Recorded 8 · Not recorded 18', '75%']);
  });
});

describe('the facts of a record (P09, P10)', () => {
  test('content and missing items', () => {
    const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
    assert.deepEqual([hasContent(findRecord(tournament, 27)), hasContent(findRecord(tournament, 24))], [false, true]);
    assert.deepEqual(missingItemTextsOf(findRecord(tournament, 22)), ['opponents', 'result']);
    assert.deepEqual(missingItemTextsOf(findRecord(tournament, 21)), []);
    assert.equal(missingItemTextsOf({ text: 'no such text' }), null);
  });
});
