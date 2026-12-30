import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  currentPageRoute, goBack, isValidAppState, navigateTo, openHandList, openListedState, selectHandListSegment, startFreeSession,
} from '../js/app-state.js';
import { confirmDelete, openDeleteDialog, stopCompleting } from '../js/hand-detail-state.js';
import { buildHandListModel, buildRow, percentOf } from '../js/hand-list-model.js';
import { insertPreview } from '../js/hand-list-panels.js';
import {
  closeHandListPanel, completeNotRecordedHand, insertAndWrite, leaveHandList, openAddPastHand, openAfterHandList,
  openTagFilter, selectAfterHand, showAllHands, showNotRecordedHands, toggleFilterTag,
} from '../js/hand-list-state.js';
import {
  HAND_LIST_KIND, HAND_LIST_PANEL, HAND_LIST_SEGMENT, handListViewOf, isValidHandListView,
} from '../js/hand-list-view.js';
import { OUTCOME } from '../js/hand-record.js';
import { addResult } from '../js/hand-request-state.js';
import { handReviewOf } from '../js/hand-review.js';
import { createRoute } from '../js/navigation.js';
import { leaveQuickInput, pressInputKey, saveOtherHand, tapFold } from '../js/quick-input-state.js';
import { hasContent, missingItemTextsOf } from '../js/record-facts.js';
import { SITUATION_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { TAG_ID } from '../js/tags.js';
import { countHands, findRecord } from '../js/tournament.js';
import { endTournament } from '../js/tournaments.js';

const START = 1_700_000_000_000;
const PAST_HAND_KEYS = ['Q', 'Q', 'r', '1', 'k', 'BTN', 'c'];

function modelOf(state) {
  return buildHandListModel(state.data.tournament, state.handList);
}

function statisticsOf(state) {
  const { statistics, segments } = modelOf(state);
  return [statistics.recorded, statistics.shares, ...segments.map((segment) => segment.text)];
}

function listedState(stateId) {
  return openListedState(findListedState(stateId));
}

function openHistory() {
  return openHandList(startFreeSession(SITUATION_ID.IN_PROGRESS), null);
}

function typeKeys(state, keyIds) {
  return keyIds.reduce((current, keyId, index) => pressInputKey(current, keyId, null, START + index), state);
}

/** Selects the hand before the missed hand in the panel "Add a past hand", and opens P06. */
function insertAfter(state, recordId) {
  return insertAndWrite(selectAfterHand(openAfterHandList(openAddPastHand(state)), recordId), START);
}

function numbersOf(state) {
  return state.data.tournament.records.map((record) => [record.id, record.handNumber]);
}

describe('P09: the statistics (M5-04)', () => {
  test('P09-G: the numbers of the layout L8 (M5-04-A13)', () => {
    assert.deepEqual(statisticsOf(listedState('P09-G')), [
      'Recorded 9 - Not recorded 18', 'Coverage 33% - Completeness 78%', 'All 27', 'To complete 2',
    ]);
    assert.equal(modelOf(listedState('P09-G')).statistics.note, 'Hands that the App does not know are not counted.');
  });

  test('P09-M: no record shows "—", not 0% (M5-04-R8, A6)', () => {
    assert.deepEqual(statisticsOf(listedState('P09-M')), [
      'Recorded 0 - Not recorded 0', 'Coverage — - Completeness —', 'All 0', 'To complete 0',
    ]);
  });

  test('P09-L, P09-N, and P09-F give the numbers of their drafts', () => {
    assert.deepEqual(statisticsOf(listedState('P09-L')), [
      'Recorded 10 - Not recorded 18', 'Coverage 36% - Completeness 70%', 'All 28', 'To complete 3',
    ]);
    assert.deepEqual(statisticsOf(listedState('P09-N')), [
      'Recorded 8 - Not recorded 18', 'Coverage 31% - Completeness 75%', 'All 26', 'To complete 2',
    ]);
    assert.deepEqual(statisticsOf(listedState('P09-F')).slice(1), ['Coverage 33% - Completeness 100%', 'All 27', 'To complete 0']);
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

  test('after "Stop completing", a hand counts as complete when it gets its last item (M5-04-R4)', () => {
    const stopped = stopCompleting(navigateTo(openHistory(), createRoute('P08', 20)), 20);
    assert.deepEqual(statisticsOf(stopped).slice(1), ['Coverage 33% - Completeness 78%', 'All 27', 'To complete 1']);
    const lost = addResult(stopped, 20, OUTCOME.LOST, START);
    assert.deepEqual(statisticsOf(lost).slice(1), ['Coverage 33% - Completeness 89%', 'All 27', 'To complete 1']);
    assert.equal(findRecord(lost.data.tournament, 20).isDraft, false);
  });

  test('one more "Fold" with no input: the coverage is 32%, and the completeness does not change (M5-04-A15)', () => {
    assert.deepEqual(statisticsOf(tapFold(listedState('P09-G'), START)).slice(1), [
      'Coverage 32% - Completeness 78%', 'All 28', 'To complete 2',
    ]);
  });
});

describe('P09: the segments and the rows (M4-10-R1 to R4, M4-11-R12, M4-12-R16)', () => {
  test('P09-G: all the hands, the newest first, with the status, the marks, and the tags of the layout L8 (M4-11-A13)', () => {
    const model = modelOf(listedState('P09-G'));
    assert.equal(model.title, 'History');
    assert.deepEqual(model.segments.map((segment) => segment.isSelected), [true, false]);
    const rows = model.rows.slice(0, 8).map((row) => [
      `${row.number} ${row.time} ${row.position}`, row.text, row.status, [...row.marks, ...row.tags.map((tag) => tag.label)].join('+'),
    ]);
    assert.deepEqual(rows, [
      ['#27 16:15 BTN', 'not recorded', 'Fold', ''],
      ['#26 16:13 SB', 'AKo r2bb BB c / K72 b1k BB f', 'Win +3BB', 'Key hand'],
      ['#25 16:11 BB', 'not recorded', 'Lose -2BB', ''],
      ['#24 16:09 UTG', '72o f', 'Fold', ''],
      ['#23 16:07 MP1', 'KJs r1200 BB r4k f', 'Lose -3BB', ''],
      ['#22 16:05 MP2', 'QQ ai', 'Pending', 'Draft'],
      ['#21 16:04 LJ', 'AQs r1k BB r3k f', 'Lose -2.5BB', 'Question'],
      ['#20 16:03 HJ', 'A? r BB c / K72', 'Pending', 'Draft+Key hand'],
    ]);
    assert.ok(model.rows.every((row) => row.missing === null && row.level === null));
  });

  test('P09-H: the queue has only Drafts, the gold star first, with the Level and the missing items (M4-10-R1, R4, A3)', () => {
    assert.deepEqual(modelOf(listedState('P09-H')).rows.map((row) => [row.recordId, row.level, row.missing]), [
      [20, 'L5', 'Missing: result'],
      [22, 'L5', 'Missing: opponents, result'],
    ]);
  });

  test('P09-F shows "No hands to complete"; P09-M shows "No hands yet"', () => {
    assert.deepEqual([modelOf(listedState('P09-F')).emptyText, modelOf(listedState('P09-F')).rows.length], ['No hands to complete', 0]);
    assert.deepEqual([modelOf(listedState('P09-M')).emptyText, modelOf(listedState('P09-M')).rows.length], ['No hands yet', 0]);
  });

  test('P09-L: the past hand is #13 after #12: no time, the Level is not sure, and no position (M4-10-R16)', () => {
    const model = modelOf(listedState('P09-L'));
    const index = model.rows.findIndex((row) => row.recordId === 29);
    assert.deepEqual([model.rows[index - 1].number, model.rows[index + 1].number], ['#14', '#12']);
    const { number, time, level, isLevelUnsure, position, status, marks, isPastHand } = model.rows[index];
    assert.deepEqual([number, time, level, isLevelUnsure, position, status, marks, isPastHand], [
      '#13', null, 'L3', true, 'position unknown', 'Pending', ['Added later', 'Draft'], true,
    ]);
    assert.equal(model.focusRecordId, 29);
  });

  test('a hand that waits for the parse, and a position to calibrate, have a mark (M4-11-R12)', () => {
    const record = {
      id: 28, handNumber: 28, kind: 'hand', text: 'KK r', isDraft: true, isToParse: true, tags: ['keyHand', 'question'],
      context: { time: '16:17', level: 'L5', blinds: null, heroPosition: 'UTG+1', isPositionToCalibrate: true },
    };
    const settlement = { status: 'pending', net: null, isUnsure: false };
    const row = buildRow(record, settlement, { playerCount: 9, showsLevel: true, showsMissing: true });
    assert.deepEqual([row.position, row.marks, row.missing], ['MP1 ?', ['Draft', 'To parse', 'To calibrate'], 'Missing: shows after the parse']);
    // Two tags: each star has its text (P2-Q58).
    assert.deepEqual(row.tags, [{ label: 'Key hand', color: 'gold' }, { label: 'Question', color: 'blue' }]);
  });

  test('the page state has a check and a default', () => {
    const view = handListViewOf(null);
    assert.deepEqual(view, { segment: 'all', focusRecordId: null, tagFilter: [], list: 'history', panel: null, afterRecordId: null });
    assert.equal(isValidHandListView(view), true);
    const wrong = [
      { segment: 'other' }, { focusRecordId: '28' }, { list: 'other' }, { panel: 'other' }, { afterRecordId: '12' },
      { tagFilter: ['other'] }, { tagFilter: 'keyHand' }, { tagFilter: ['keyHand', 'keyHand'] },
    ];
    assert.ok(wrong.every((fields) => !isValidHandListView({ ...view, ...fields })));
  });
});

describe('P09: the filter with the four tags (M4-10-R21, A18, draft P09-I)', () => {
  const idsOf = (state) => modelOf(state).rows.map((row) => row.recordId);

  test('P09-I: "Key hand" shows only #26 and #20; the numbers and the statistics do not change', () => {
    const filtered = listedState('P09-I');
    const model = modelOf(filtered);
    assert.deepEqual([idsOf(filtered), model.filter], [[26, 20], { text: 'Filter: Key hand', colors: ['gold'] }]);
    assert.deepEqual(model.rows.map((row) => row.number), ['#26', '#20']);
    assert.deepEqual(statisticsOf(filtered), statisticsOf(listedState('P09-G')));
    assert.deepEqual([model.panel.title, model.panel.allHands.isSelected], ['Show hands with these tags', false]);
    assert.deepEqual(model.panel.rows.map((row) => [row.label, row.isSelected]), [
      ['Key hand', true], ['Turning point', false], ['Question', false], ['Review later', false],
    ]);
  });

  test('two tags show the hands with one of them; "All hands" shows all; a second tap removes a tag', () => {
    const opened = openTagFilter(openHistory());
    assert.deepEqual([modelOf(opened).filter, modelOf(opened).panel.allHands.isSelected], [{ text: 'Filter: all', colors: [] }, true]);
    const one = toggleFilterTag(opened, TAG_ID.QUESTION);
    assert.deepEqual(idsOf(one), [21]);
    const two = toggleFilterTag(one, TAG_ID.KEY_HAND);
    assert.deepEqual([idsOf(two), modelOf(two).filter], [[26, 21, 20], { text: 'Filter: 2 tags', colors: ['gold', 'blue'] }]);
    assert.deepEqual(idsOf(toggleFilterTag(two, TAG_ID.QUESTION)), [26, 20]);
    assert.equal(idsOf(showAllHands(two)).length, 27);
    assert.equal(two.data, opened.data);
  });

  test('a tag that no hand has shows an empty list', () => {
    const none = closeHandListPanel(toggleFilterTag(openTagFilter(openHistory()), TAG_ID.REVIEW_LATER));
    assert.deepEqual([idsOf(none), modelOf(none).emptyText, modelOf(none).panel], [[], 'No hands with these tags', null]);
  });

  test('the filter does not change the queue "To complete": a tag shows the segment "All", and the queue has no filter', () => {
    const queue = selectHandListSegment(openHistory(), HAND_LIST_SEGMENT.TO_COMPLETE);
    const filtered = toggleFilterTag(openTagFilter(queue), TAG_ID.QUESTION);
    assert.deepEqual([filtered.handList.segment, idsOf(filtered)], ['all', [21]]);
    const back = selectHandListSegment(filtered, HAND_LIST_SEGMENT.TO_COMPLETE);
    assert.deepEqual([idsOf(back), modelOf(back).filter.text], [[20, 22], 'Filter: all']);
  });

  test('the filter stays after P08; a new entry shows all the hands', () => {
    const filtered = toggleFilterTag(openTagFilter(openHistory()), TAG_ID.KEY_HAND);
    const detail = navigateTo(filtered, createRoute('P08', 26));
    const back = goBack(detail);
    assert.deepEqual([idsOf(back), back.handList.panel], [[26, 20], null]);
    assert.equal(idsOf(openHandList(goBack(back), null)).length, 27);
  });
});

describe('P09: "Add a past hand", the insert (M4-10-R15, R19, A12, A16, A17, layout L9)', () => {
  const panelOf = (state) => modelOf(state).panel;
  const previewOf = (state) => panelOf(state).insert.preview.map(({ from, to }) => `${from} -> ${to}`);

  test('the preset place is after the last hand, and the preview has no moved hand', () => {
    const opened = openAddPastHand(openHistory());
    assert.deepEqual([panelOf(opened).complete.note, panelOf(opened).insert.afterNumber], ['18 hands. The number does not change.', '27']);
    assert.deepEqual(previewOf(opened), ['new hand -> #28', 'current hand 28 -> 29']);
  });

  test('P09-J: the preview after hand 12; it is the same as the numbers after "Save"', () => {
    const opened = selectAfterHand(openAfterHandList(openAddPastHand(openHistory())), 12);
    assert.deepEqual(panelOf(opened), panelOf(listedState('P09-J')));
    assert.deepEqual(previewOf(opened), ['new hand -> #13', '#13 to #27 -> #14 to #28', 'current hand 28 -> 29']);
    assert.deepEqual(previewOf(selectAfterHand(opened, 26)), ['new hand -> #27', '#27 -> #28', 'current hand 28 -> 29']);
    const saved = saveOtherHand(typeKeys(insertAndWrite(opened, START), PAST_HAND_KEYS), START + 100);
    const { records } = saved.data.tournament;
    assert.deepEqual([records[12].id, records[12].handNumber, records[13].id, records.at(-1).handNumber], [29, 13, 13, 28]);
    assert.deepEqual(statisticsOf(saved), statisticsOf(listedState('P09-L')));
  });

  test('the preview, "Cancel", and the back control change no data (A16)', () => {
    const history = openHistory();
    const before = structuredClone(history.data);
    const opened = selectAfterHand(openAfterHandList(openAddPastHand(history)), 12);
    modelOf(opened);
    assert.deepEqual(opened.data, before);
    const cancelled = closeHandListPanel(opened);
    assert.deepEqual([cancelled.data, cancelled.handList.panel, currentPageRoute(cancelled).page], [before, null, 'P09']);
    // "Insert and write", and then the back control with no input.
    const left = leaveQuickInput(insertAndWrite(opened, START), START);
    assert.deepEqual([numbersOf(left), currentPageRoute(left).page], [numbersOf(history), 'P09']);
  });

  test('the back control with an input saves the missed hand as a Draft (M4-10-R15)', () => {
    const left = leaveQuickInput(typeKeys(insertAfter(openHistory(), 12), ['Q', 'Q']), START + 100);
    const record = findRecord(left.data.tournament, 29);
    assert.deepEqual([record.handNumber, record.text, record.isDraft, record.isPastHand], [13, 'QQ', true, true]);
  });

  test('"Save" shows P09 with the new row, in "All" and with no filter; the current hand and the position stay', () => {
    const queue = selectHandListSegment(openHistory(), HAND_LIST_SEGMENT.TO_COMPLETE);
    const saved = saveOtherHand(typeKeys(insertAfter(queue, 12), PAST_HAND_KEYS), START + 100);
    assert.deepEqual(saved.trail.map((route) => route.page), ['P02', 'P03', 'P06', 'P09']);
    assert.deepEqual([saved.handList.focusRecordId, saved.handList.segment, saved.handList.panel], [29, 'all', null]);
    const { tournament } = saved.data;
    assert.deepEqual([tournament.heroPosition, tournament.currentRecordId], ['CO', 28]);
    const record = findRecord(tournament, 29);
    assert.deepEqual([record.isPastHand, record.isDraft, record.isToParse, record.context.level], [true, true, false, 'L3']);
    assert.equal(isValidAppState(JSON.parse(JSON.stringify(saved))), true);
  });

  test('the tags, the AI reviews, the shares, and the sent cards stay with their hand after an insert (A17)', () => {
    const history = openHistory();
    const saved = saveOtherHand(typeKeys(insertAfter(history, 12), PAST_HAND_KEYS), START + 100);
    const review = { request: null, review: { text: 'a review' } };
    const reviewed = { ...history, data: { ...history.data, tournament: { ...history.data.tournament, handReviews: { 20: review } } } };
    const savedReview = saveOtherHand(typeKeys(insertAfter(reviewed, 12), PAST_HAND_KEYS), START + 100);
    assert.deepEqual(handReviewOf(savedReview.data.tournament, 20), review);
    assert.deepEqual([saved.data.share, saved.data.social], [history.data.share, history.data.social]);
    const tagsById = (state) => state.data.tournament.records.filter((record) => record.id !== 29).map((record) => [record.id, record.tags]);
    assert.deepEqual(tagsById(saved), tagsById(openHistory()));
    assert.deepEqual(modelOf(saved).rows.find((row) => row.recordId === 20).number, '#21');
  });

  test('a past hand with a text that the prototype cannot parse is a Draft with "To parse"', () => {
    const saved = saveOtherHand(typeKeys(insertAfter(openHistory(), 27), ['K', 'K']), START + 100);
    const record = findRecord(saved.data.tournament, 29);
    assert.deepEqual([record.handNumber, record.isDraft, record.isToParse], [28, true, true]);
  });

  test('with a current Draft, the preset place is before it, and the preview gives its new number', () => {
    const typed = typeKeys(startFreeSession(SITUATION_ID.IN_PROGRESS), ['K', 'Q', 's']);
    // The exit to P03 makes the Draft #28. It stays the current hand (M4-09-R15).
    const { tournament } = leaveQuickInput(typed, START).data;
    assert.deepEqual(insertPreview(tournament, 27), { newNumber: 28, moved: null, current: { from: 28, to: 29 } });
    assert.deepEqual(insertPreview(tournament, 26), {
      newNumber: 27, moved: { from: [27, 27], to: [28, 28] }, current: { from: 28, to: 29 },
    });
    const opened = openAddPastHand({ ...openHistory(), data: { ...openHistory().data, tournament } });
    assert.equal(panelOf(opened).insert.afterNumber, '27');
  });

  test('P09-M: with no hands, the panel opens, but the two methods are not available', () => {
    const opened = openAddPastHand(listedState('P09-M'));
    const { complete, insert } = panelOf(opened);
    assert.deepEqual([complete.isEnabled, insert.isEnabled, insert.emptyText, insert.preview], [false, false, 'No hands yet', []]);
    assert.equal(insertAndWrite(opened, START), opened);
  });

  test('after the end of the tournament, "Add a past hand" is not available', () => {
    const history = openHistory();
    assert.equal(modelOf(history).addPastHand.isEnabled, true);
    const ended = endTournament(history.data.tournament, { prize: null, result: null, time: '23:20' });
    assert.equal(buildHandListModel(ended, null).addPastHand.isEnabled, false);
  });

  test('the list of "After hand" has all the hands, the newest first, with one selection', () => {
    const { records } = panelOf(openAfterHandList(openAddPastHand(openHistory())));
    assert.deepEqual([records.length, records[0]], [27, { recordId: 27, isSelected: true, head: '#27 · 16:15 · L5', main: 'Fold - not recorded' }]);
    const opened = openAddPastHand(openHistory());
    assert.equal(selectAfterHand(opened, 99), opened);
  });
});

describe('P09: "Add a past hand", a hand that is not recorded (M4-10-R14, R20, A11, draft P09-K)', () => {
  test('P09-K: only the 18 hands that are not recorded, with their Level', () => {
    const shown = showNotRecordedHands(openAddPastHand(openHistory()));
    const model = modelOf(shown);
    assert.deepEqual([model.title, model.intro, model.rows.length], ['Not recorded', '18 hands. Tap a hand to complete it.', 18]);
    assert.deepEqual([model.filter, model.statistics, model.segments, model.addPastHand, model.panel], [null, null, null, null, null]);
    assert.ok(model.rows.every((row) => row.isNotRecorded));
    assert.deepEqual([model.rows[1].number, model.rows[1].level, model.rows[1].position, model.rows[1].status], ['#25', 'L5', 'BB', 'Lose -2BB']);
  });

  test('a tap opens P06; "Save" shows P08, and the number, the time, and the Level stay', () => {
    const shown = showNotRecordedHands(openHistory());
    const before = findRecord(shown.data.tournament, 25);
    const opened = completeNotRecordedHand(shown, 25);
    assert.deepEqual(currentPageRoute(opened), { page: 'P06', param: '25' });
    const saved = saveOtherHand(typeKeys(opened, ['7', '2', 'o', 'f']), START + 100);
    assert.deepEqual(saved.trail.map((route) => route.page), ['P02', 'P03', 'P06', 'P09', 'P08']);
    const record = findRecord(saved.data.tournament, 25);
    assert.deepEqual([record.text, record.handNumber, record.context, record.isPastHand], ['72o f', 25, before.context, undefined]);
    assert.equal(saved.data.tournament.heroPosition, 'CO');
    // The back control shows the list again, without the completed hand.
    assert.deepEqual([modelOf(goBack(saved)).title, modelOf(goBack(saved)).rows.length], ['Not recorded', 17]);
  });

  test('a hand with a record does not open from the list', () => {
    const shown = showNotRecordedHands(openHistory());
    assert.equal(completeNotRecordedHand(shown, 26), shown);
  });
});

describe('P09: the transitions', () => {
  test('"History" opens the last segment; "To complete" of a break opens the queue (Part 2, section 4.3)', () => {
    const opened = openHandList(startFreeSession(SITUATION_ID.IN_PROGRESS), HAND_LIST_SEGMENT.TO_COMPLETE);
    assert.equal(currentPageRoute(opened).page, 'P09');
    assert.equal(opened.handList.segment, HAND_LIST_SEGMENT.TO_COMPLETE);
    const again = openHandList(goBack(opened), null);
    assert.equal(again.handList.segment, HAND_LIST_SEGMENT.TO_COMPLETE);
    const all = selectHandListSegment(again, HAND_LIST_SEGMENT.ALL);
    assert.equal(all.handList.segment, HAND_LIST_SEGMENT.ALL);
    assert.equal(selectHandListSegment(all, 'other'), all);
  });

  test('the back control closes the list "After hand", the panel, the list "Not recorded", and then the page', () => {
    const picking = openAfterHandList(openAddPastHand(showNotRecordedHands(openHistory())));
    const panel = leaveHandList(picking);
    assert.equal(panel.handList.panel, HAND_LIST_PANEL.ADD_PAST_HAND);
    const list = leaveHandList(panel);
    assert.deepEqual([list.handList.panel, list.handList.list], [null, HAND_LIST_KIND.NOT_RECORDED]);
    const history = leaveHandList(list);
    assert.deepEqual([history.handList.list, currentPageRoute(history).page], [HAND_LIST_KIND.HISTORY, 'P09']);
    assert.equal(currentPageRoute(leaveHandList(history)).page, 'P06');
  });

  test('a panel closes when a different page opens', () => {
    const opened = openAddPastHand(openHistory());
    assert.equal(navigateTo(opened, createRoute('P10')).handList.panel, null);
  });

  test('the delete of hand 26 on P08 shows P09 with the numbers of P09-N (M4-10-A13)', () => {
    const detail = navigateTo(openHistory(), createRoute('P08', 26));
    const deleted = confirmDelete(openDeleteDialog(detail, 26), 26);
    assert.equal(currentPageRoute(deleted).page, 'P09');
    assert.deepEqual(statisticsOf(deleted), statisticsOf(listedState('P09-N')));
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
