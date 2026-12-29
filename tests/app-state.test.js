import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { APP_EVENT, createAppEvent } from '../js/app-events.js';
import {
  beginCurrentTask, countSystemKeyPress, createInitialAppState, currentPageRoute, endTestSessionEarly, goBack,
  isRouteAvailable, isValidAppState, leaveDraft, navigateTo, openContinuationDraft, openLastRecord, openListedState,
  openHandList, openNewDraft, openPastHandDraft, openRecordInput, pressCardKey, pressDraftKey, readCondition,
  recoverAfterReload, registerKeyPress, registerTap,
  reportEvent, resetFreeSession, returnToApp, saveDraft, selectPastHandAnchor, sessionSnapshot, setCondition,
  startFreeSession, startTestSession, syncDraftText, tapFold, tickAppState, toggleCardKeys, toggleKeyHand,
  togglePastHandPicker,
} from '../js/app-state.js';
import { pressChipsKey, saveSnapshot } from '../js/chips-state.js';
import { confirmManual, confirmScan, pressShutter, selectClockSegment, stepManualLevel, tapNextLevel } from '../js/clock-page-state.js';
import { CLOCK_READING_MS, CLOCK_SCREEN, SHEET_READING_MS } from '../js/clock-view.js';
import { openSheetCapture, takeSheetImage, useSheetStructure } from '../js/structure-page-state.js';
import { calibrateFromBar, calibrateOnPage, finishSetup, selectSeatEvent, tapSetupSeat, tapTableSeat } from '../js/table-page-state.js';
import { CONDITION_ID, NETWORK } from '../js/conditions.js';
import { AI_WAIT_MS } from '../js/ai-request.js';
import { addResult, confirmHandOver, openMissingItem, requestReview } from '../js/hand-detail-state.js';
import { REVIEW_TARGET } from '../js/hand-detail-view.js';
import { requestStageReview } from '../js/stage-review-state.js';
import { requestPostMessage, requestTournamentSummary } from '../js/post-tournament-state.js';
import { resultCardRoute, tournamentReviewRoute } from '../js/post-tournament-route.js';
import { buildHandListModel, HAND_LIST_SEGMENT } from '../js/hand-list-model.js';
import { createRoute, HOME_ROUTE } from '../js/navigation.js';
import { TASK_RESULT } from '../js/results.js';
import { findTestTask, TEST_TASKS } from '../js/session-plan.js';
import { SITUATION_ID } from '../js/situations.js';
import { findListedState, STATE_LIST } from '../js/state-list.js';
import { balanceOf, settlementOf } from '../js/chip-balance.js';
import { currentHandNumber } from '../js/hand-numbers.js';
import { countHands, findRecord, savePastHand } from '../js/tournament.js';
import { startTournament } from '../js/tournament-info-state.js';
import { defaultNewForm } from '../js/tournament-info-model.js';
import { tapNewTournament } from '../js/tournament-list-state.js';
import { dateOfTime } from '../js/tournaments.js';
import { findPlayer, openAddFriend, openChat, sendRequestToFoundPlayer } from '../js/friends-state.js';
import { sendMessage, typeMessage } from '../js/chat-state.js';
import { sendHandCard, shareToTarget, startSystemShare } from '../js/share-state.js';
import { SHARE_PROGRESS_MS } from '../js/share-view.js';

const START = 1_700_000_000_000;
const P06 = createRoute('P06');

/** A clock for the test: each call to next() is a later time. */
function createClock(startMs = START, stepMs = 250) {
  let nowMs = startMs;
  return {
    now: () => nowMs,
    next: () => {
      nowMs += stepMs;
      return nowMs;
    },
  };
}

function tap(state, clock, action) {
  const nowMs = clock.next();
  return action(registerTap(state, nowMs), nowMs);
}

function typeKeys(state, clock, keyIds) {
  return keyIds.reduce((current, keyId) => pressDraftKey(current, keyId, null, clock.next()), state);
}

function pressCardKeys(state, clock, keyIds) {
  return keyIds.reduce((current, keyId) => pressCardKey(current, keyId, clock.next()), state);
}

/** A session with the set "Path 2": T08 first, then T09 with example hand 1. */
function newSession(clock, setId = 'path-2') {
  return startTestSession({ sessionId: 's1', label: 'Player A practice', setId, nowMs: clock.now() });
}

function pageOf(state) {
  return currentPageRoute(state).page;
}

/** Does the task T08 with one tap on "Fold". */
function doFoldTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  return tap(started, clock, (current, nowMs) => tapFold(current, nowMs));
}

/** Does the task "T08 with cards": "Fold", "+ Add cards", then 7, 2, o. */
function doFoldCardsTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  const folded = tap(started, clock, (current, nowMs) => tapFold(current, nowMs));
  const opened = tap(folded, clock, (current) => toggleCardKeys(current));
  return pressCardKeys(opened, clock, findTestTask('T08-cards').keySequence);
}

/** Does one task T09: "Record hand", the keys of the example hand, "Save". */
function doHandTask(state, clock, keyIds) {
  const started = beginCurrentTask(state, clock.next());
  const opened = tap(started, clock, openNewDraft);
  const typed = typeKeys(opened, clock, keyIds);
  return tap(typed, clock, saveDraft);
}

/** Does the task T10 from the last records: a tap on the Draft #26, the keys, "Save". */
function doLastRecordsTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  const opened = tap(started, clock, (current, nowMs) => openLastRecord(current, 26, nowMs));
  const typed = typeKeys(opened, clock, findTestTask('T10-last-records').keySequence);
  return tap(typed, clock, saveDraft);
}

/** Does the task T10 from the continuation bar: the preparation, then "Continue", "BB c", and "Save". */
function doContinuationBarTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  const opened = tap(started, clock, openNewDraft);
  const typed = typeKeys(opened, clock, ['A', 'K', 'o', 'r', '2', '.', '5', 'bb']);
  const left = tap(typed, clock, leaveDraft);
  const continued = tap(left, clock, openContinuationDraft);
  const completed = typeKeys(continued, clock, findTestTask('T10-continuation-bar').keySequence);
  return tap(completed, clock, saveDraft);
}

/** Does the task "T10 in place": "Hands" (P09 opens "To complete"), hand 26, "+ Result", "Lost" (M4-10-A4). */
function doInPlaceTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  const list = tap(started, clock, (current) => openHandList(current, null));
  const detail = tap(list, clock, (current) => navigateTo(current, createRoute('P08', 26)));
  const opened = tap(detail, clock, (current) => openMissingItem(current, 26, 'result'));
  return tap(opened, clock, (current, nowMs) => addResult(current, 26, 'lost', nowMs));
}

/** Does the task "T10 with shorthand": "Hands", hand 26, "Complete", the keys, "Save" (M4-10-A5). */
function doShorthandTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  const list = tap(started, clock, (current) => openHandList(current, null));
  const detail = tap(list, clock, (current) => navigateTo(current, createRoute('P08', 26)));
  const opened = tap(detail, clock, (current) => openRecordInput(current, 26));
  const typed = typeKeys(opened, clock, findTestTask('T10-shorthand').keySequence);
  return tap(typed, clock, saveDraft);
}

/** Does the task "T10 past hand": "Hands", "Add a past hand", the keys, "Save" (M4-10-A12). */
function doPastHandTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  const list = tap(started, clock, (current) => openHandList(current, null));
  const opened = tap(list, clock, openPastHandDraft);
  const typed = typeKeys(opened, clock, findTestTask('T10-past-hand').keySequence);
  return tap(typed, clock, saveDraft);
}

/** Does the task T11: "Chips", the keys of "21.3k", "Save snapshot" (M5-01-A2). */
function doSnapshotTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  const opened = tap(started, clock, (current) => navigateTo(current, createRoute('P10')));
  const typed = findTestTask('T11-snapshot').keySequence.reduce(
    (current, keyId) => pressChipsKey(current, keyId, clock.next()),
    opened,
  );
  return tap(typed, clock, saveSnapshot);
}

/**
 * Does a task T01: "+ New tournament", the typed fields of the form (one key press for each
 * character, as the boxes of P03-A count them), then "Start tournament".
 */
function doNewTournamentTask(state, clock, typed = {}) {
  const started = beginCurrentTask(state, clock.next());
  const opened = tap(started, clock, tapNewTournament);
  const pressed = Object.entries(typed).reduce(
    (current, [fieldId, text]) => [...text].reduce((inner) => registerKeyPress(inner, `p03-${fieldId}`, clock.next()), current),
    opened,
  );
  const form = { ...defaultNewForm(pressed.data, dateOfTime(clock.now())), buyIn: typed['buy-in'] ?? '', startChips: typed['start-chips'] ?? '' };
  return tap(pressed, clock, (current, nowMs) => startTournament(current, form, nowMs));
}

/** Opens P04 with a tap on the clock zone of the status bar, as the shell does. */
function openClockPage(state, clock) {
  return tap(state, clock, (current) => navigateTo(current, createRoute('P04')));
}

/** Types a text in a box of P04: one key press for each character. */
function typeInBox(state, clock, boxId, text) {
  return [...text].reduce((current) => registerKeyPress(current, boxId, clock.next()), state);
}

/** The texts of the boxes of the manual input after the SB of a Level that is not in the structure (M2-03-R4). */
function typedSmallBlindTexts(smallBlind) {
  const bigBlind = String(smallBlind * 2);
  return { timeText: '', smallBlindText: String(smallBlind), bigBlindText: bigBlind, anteText: bigBlind, isBigBlindSuggested: true, isAnteSuggested: true };
}

/** Does the task T02: the clock zone, the shutter key, then "Confirm and start timer" on the result. */
function doClockScanTask(state, clock) {
  const opened = openClockPage(beginCurrentTask(state, clock.next()), clock);
  const read = tickAppState(tap(opened, clock, pressShutter), clock.now() + CLOCK_READING_MS);
  return tap(read, clock, (current, nowMs) => confirmScan(current, '', nowMs));
}

/** Does the task T03 for a Level of the structure: the clock zone, "+", then "Confirm and start timer". */
function doLevelOfStructureTask(state, clock) {
  const opened = openClockPage(beginCurrentTask(state, clock.next()), clock);
  const stepped = tap(opened, clock, (current, nowMs) => stepManualLevel(current, 1, nowMs));
  return tap(stepped, clock, (current, nowMs) => confirmManual(current, {}, nowMs));
}

/** Does the task T03 for a Level that is not in the structure: the clock zone, the SB 1200, then the confirmation. */
function doLevelNotInStructureTask(state, clock) {
  const opened = openClockPage(beginCurrentTask(state, clock.next()), clock);
  const typed = typeInBox(opened, clock, 'p04-small-blind', '1200');
  return tap(typed, clock, (current, nowMs) => confirmManual(current, typedSmallBlindTexts(1200), nowMs));
}

/** Does the task T04 with "Next level": the clock zone, then "Next level". */
function doNextLevelTask(state, clock) {
  const opened = openClockPage(beginCurrentTask(state, clock.next()), clock);
  return tap(opened, clock, tapNextLevel);
}

/** Does the task T04 after the end of the structure: the clock zone, "Next level", the SB 1000, then the confirmation. */
function doAfterEndTask(state, clock) {
  const opened = openClockPage(beginCurrentTask(state, clock.next()), clock);
  const manual = tap(opened, clock, tapNextLevel);
  const typed = typeInBox(manual, clock, 'p04-small-blind', '1000');
  return tap(typed, clock, (current, nowMs) => confirmManual(current, typedSmallBlindTexts(1000), nowMs));
}

/** Does the task of the structure sheet: the clock zone, "Structure", "Scan sheet", the shutter key, "Use this structure". */
function doStructureSheetTask(state, clock) {
  const opened = openClockPage(beginCurrentTask(state, clock.next()), clock);
  const structure = tap(opened, clock, (current, nowMs) => selectClockSegment(current, 'structure', null, nowMs));
  const camera = tap(structure, clock, (current) => openSheetCapture(current, CLOCK_SCREEN.SHEET_CAMERA));
  const read = tickAppState(tap(camera, clock, takeSheetImage), clock.now() + SHEET_READING_MS);
  return tap(read, clock, (current, nowMs) => useSheetStructure(current, '', nowMs));
}

const TASK_DOERS = Object.freeze({
  'T01-default': (state, clock) => doNewTournamentTask(state, clock),
  'T01-buy-in-chips': (state, clock) => doNewTournamentTask(state, clock, { 'buy-in': '500', 'start-chips': '20000' }),
  'T08-fold': doFoldTask,
  'T08-cards': doFoldCardsTask,
  'T10-last-records': doLastRecordsTask,
  'T10-continuation-bar': doContinuationBarTask,
  'T10-in-place': doInPlaceTask,
  'T10-shorthand': doShorthandTask,
  'T10-past-hand': doPastHandTask,
  'T11-snapshot': doSnapshotTask,
  'T02-scan': doClockScanTask,
  'T03-structure': doLevelOfStructureTask,
  'T03-not-in-structure': doLevelNotInStructureTask,
  'T04-next-level': doNextLevelTask,
  'T04-after-end': doAfterEndTask,
  'M2-10-sheet': doStructureSheetTask,
  'T05-setup': doTableSetupTask,
  'T06-bust': doBustTask,
  'T06-seat-filled': doSeatFilledTask,
  'T07-bar': doCalibrationBarTask,
  'T07-page': doCalibrationPageTask,
  'T12-hand-over': (state, clock) => doAiReviewTask(state, clock, 19, false),
  'T12-question': (state, clock) => doAiReviewTask(state, clock, 28, true),
  'T13-generate': doStageReviewTask,
  'M7-01-nickname': doFriendRequestTask,
  'M7-02-message': doTextMessageTask,
  'T14-send': doSendCardTask,
  'T15-system-share': doSystemShareTask,
  'T16-generate': (state, clock) => doPostTournamentTask(state, clock, tournamentReviewRoute, requestTournamentSummary),
  'T17-generate': (state, clock) => doPostTournamentTask(state, clock, resultCardRoute, requestPostMessage),
});

/**
 * Does the task T16 or T17 (Part 3, section 5.2): on P03 of the ended tournament, "Tournament review" or "Result
 * card", then "Generate review" or "Generate message". The task ends when the AI result shows.
 */
function doPostTournamentTask(state, clock, routeOf, request) {
  const started = beginCurrentTask(state, clock.next());
  const opened = tap(started, clock, (current) => navigateTo(current, routeOf('tournament-2026-11-28')));
  const requested = tap(opened, clock, (current, nowMs) => request(current, nowMs));
  return waitForAiResult(requested, clock);
}

/** Does the task T14 (M7-04-A1): "Share" on P08 of hand 19, then "Send to Mika". */
function doSendCardTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  const shared = tap(started, clock, (current, nowMs) => requestReview(current, 19, REVIEW_TARGET.SHARE, nowMs));
  return tap(shared, clock, (current, nowMs) => sendHandCard(current, '', nowMs));
}

/**
 * Does the task T15 (M7-05-A1): "Share", "System share (image and link)", the wait of the progress, then a target of
 * the example of the system share sheet. The target is not a user action of the App.
 */
function doSystemShareTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  const shared = tap(started, clock, (current, nowMs) => requestReview(current, 19, REVIEW_TARGET.SHARE, nowMs));
  let waiting = tap(shared, clock, (current, nowMs) => startSystemShare(current, 'Test01', nowMs));
  for (let elapsed = 0; elapsed <= SHARE_PROGRESS_MS; elapsed += 250) {
    waiting = tickAppState(waiting, clock.next());
  }
  return shareToTarget(waiting, clock.next());
}

/** Does the task of a friend request (M7-01-A1): the tab "Friends", "+ Add friend", the nickname, "Find", the request. */
function doFriendRequestTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  const friends = tap(started, clock, (current) => navigateTo(current, createRoute('P13')));
  const adding = tap(friends, clock, openAddFriend);
  const typed = typeInBox(adding, clock, 'friendNickname', 'Nina_P');
  const found = tap(typed, clock, (current) => findPlayer(current, 'Nina_P'));
  return tap(found, clock, (current, nowMs) => sendRequestToFoundPlayer(current, nowMs));
}

/** Does the task of a text message (M7-02-A1): the row of Mika, the text, then "Send". */
function doTextMessageTask(state, clock) {
  const text = 'I was afraid of a better king.';
  const started = beginCurrentTask(state, clock.next());
  const chat = tap(started, clock, (current) => openChat(current, 'Mika'));
  const typed = [...text].reduce((current, character, index) => typeMessage(current, 'Mika', text.slice(0, index + 1), clock.next()), chat);
  return tap(typed, clock, (current, nowMs) => sendMessage(current, 'Mika', text, nowMs));
}

/** The simulated wait of an AI result: the clock moves on, and the shell keeps the state current (tickAppState). */
function waitForAiResult(state, clock) {
  for (let elapsed = 0; elapsed < AI_WAIT_MS; elapsed += 250) {
    clock.next();
  }
  return tickAppState(state, clock.now());
}

/** Does the task T12: "AI review" on P08, and "Hand is over" for the newest record (M6-01-A1, A15). */
function doAiReviewTask(state, clock, recordId, isQuestion) {
  const started = beginCurrentTask(state, clock.next());
  const tapped = tap(started, clock, (current, nowMs) => requestReview(current, recordId, REVIEW_TARGET.AI_REVIEW, nowMs));
  const opened = isQuestion ? tap(tapped, clock, (current, nowMs) => confirmHandOver(current, recordId, nowMs)) : tapped;
  return waitForAiResult(opened, clock);
}

/** Does the task T13: "Stage review" on P06 of the break, then "Generate review" (M6-02-A13). */
function doStageReviewTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  const opened = tap(started, clock, (current) => navigateTo(current, createRoute('P12')));
  const requested = tap(opened, clock, (current, nowMs) => requestStageReview(current, nowMs));
  return waitForAiResult(requested, clock);
}

function openTablePage(state, clock) {
  return tap(state, clock, (current) => navigateTo(current, createRoute('P05')));
}

/** Does the task T05: "Set up table", seat 5, seat 3 (the Button), then "Done" (M3-01-A1). */
function doTableSetupTask(state, clock) {
  const opened = openTablePage(beginCurrentTask(state, clock.next()), clock);
  const hero = tap(opened, clock, (current) => tapSetupSeat(current, 5));
  const button = tap(hero, clock, (current) => tapSetupSeat(current, 3));
  return tap(button, clock, finishSetup);
}

/** Does the task T06 for a bust: the position zone, seat 4, then "Bust" (M3-02-A1). */
function doBustTask(state, clock) {
  const opened = openTablePage(beginCurrentTask(state, clock.next()), clock);
  const menu = tap(opened, clock, (current, nowMs) => tapTableSeat(current, 4, nowMs));
  return tap(menu, clock, (current, nowMs) => selectSeatEvent(current, 'bust', nowMs));
}

/** Does the task T06 for a seat filled: the position zone, then the empty seat 7 (M3-02-A9). */
function doSeatFilledTask(state, clock) {
  const opened = openTablePage(beginCurrentTask(state, clock.next()), clock);
  return tap(opened, clock, (current, nowMs) => tapTableSeat(current, 7, nowMs));
}

/** Does the task T07 with the calibration bar: one tap on "CO" (M3-04-A1). */
function doCalibrationBarTask(state, clock) {
  return tap(beginCurrentTask(state, clock.next()), clock, (current, nowMs) => calibrateFromBar(current, 'CO', nowMs));
}

/** Does the task T07 without the bar: the position zone, then "BTN" (M3-04-A2). */
function doCalibrationPageTask(state, clock) {
  const opened = openTablePage(beginCurrentTask(state, clock.next()), clock);
  return tap(opened, clock, (current, nowMs) => calibrateOnPage(current, 'BTN', nowMs));
}

function doTask(state, clock, testTaskId) {
  const doer = TASK_DOERS[testTaskId];
  return doer ? doer(state, clock) : doHandTask(state, clock, findTestTask(testTaskId).keySequence);
}

function doFullSession(clock, setId) {
  let state = newSession(clock, setId);
  for (const testTaskId of state.test.taskIds) {
    state = doTask(state, clock, testTaskId);
  }
  return state;
}

function rowNumbers(row) {
  return [row.userActions, row.typedFields, row.keyPresses];
}

describe('a full test session with the set "All tasks"', () => {
  const clock = createClock();
  const state = doFullSession(clock, 'all');
  const rows = state.test.rows;
  const rowOf = (testTaskId) => rows.find((row) => row.testTaskId === testTaskId);

  test('has one row for each test task, in order: T01 to T17, then the tasks with an ID of the prototype', () => {
    assert.deepEqual(rows.map((row) => row.testTaskId), [
      'T01-default', 'T01-buy-in-chips', 'T02-scan', 'T03-structure', 'T03-not-in-structure', 'T04-next-level',
      'T04-after-end', 'T05-setup', 'T06-bust', 'T06-seat-filled', 'T07-bar', 'T07-page', 'T08-fold',
      'T09-example-1', 'T09-example-2', 'T09-example-3', 'T10-last-records', 'T10-continuation-bar', 'T10-in-place',
      'T10-shorthand', 'T10-past-hand', 'T11-snapshot', 'T12-hand-over', 'T12-question', 'T13-generate',
      'T14-send', 'T15-system-share', 'T16-generate', 'T17-generate',
      'M2-10-sheet', 'M7-01-nickname', 'M7-02-message', 'T08-cards',
    ]);
    assert.equal(rowOf('M8-02-export'), undefined, 'The export is not in the product (card POKER-47).');
  });

  test('T16 and T17 give the numbers of Part 3, section 5.2, and the time includes the simulated wait', () => {
    const ids = ['T16-generate', 'T17-generate'];
    assert.deepEqual(ids.map((id) => [id, ...rowNumbers(rowOf(id))]), [
      ['T16-generate', 2, 0, 0],
      ['T17-generate', 2, 0, 0],
    ]);
    for (const id of ids) {
      assert.equal(rowOf(id).result, TASK_RESULT.COMPLETED, id);
      assert.equal(rowOf(id).matchesExpected, true, id);
      assert.equal(rowOf(id).isWithinLimit, null, id);
      assert.ok(rowOf(id).timeMs >= AI_WAIT_MS, id);
    }
    assert.deepEqual(ids.map((id) => rowOf(id).resultText), ['AI summary of 2026-11-28 MTT NLH', 'Message of 2026-11-28 MTT NLH']);
  });

  test('T14 and T15 give the numbers of Part 3, section 5.2 (card POKER-35)', () => {
    const ids = ['T14-send', 'T15-system-share'];
    assert.deepEqual(ids.map((id) => [id, ...rowNumbers(rowOf(id))]), [
      ['T14-send', 2, 0, 0],
      ['T15-system-share', 2, 0, 0],
    ]);
    for (const id of ids) {
      assert.equal(rowOf(id).result, TASK_RESULT.COMPLETED, id);
      assert.equal(rowOf(id).matchesExpected, true, id);
    }
    assert.equal(rowOf('T14-send').timeLimitSeconds, 30);
    assert.equal(rowOf('T14-send').isWithinLimit, true);
    assert.equal(rowOf('T14-send').resultText, 'Hand 19 to Mika');
  });

  test('T12 and T13 give the numbers of Part 3, section 5.2, and the time includes the simulated wait', () => {
    const ids = ['T12-hand-over', 'T12-question', 'T13-generate'];
    assert.deepEqual(ids.map((id) => [id, ...rowNumbers(rowOf(id))]), [
      ['T12-hand-over', 1, 0, 0],
      ['T12-question', 2, 0, 0],
      ['T13-generate', 2, 0, 0],
    ]);
    for (const id of ids) {
      assert.equal(rowOf(id).result, TASK_RESULT.COMPLETED, id);
      assert.equal(rowOf(id).matchesExpected, true, id);
      assert.equal(rowOf(id).isWithinLimit, null, id);
      assert.ok(rowOf(id).timeMs >= AI_WAIT_MS, id);
    }
    assert.deepEqual(ids.map((id) => rowOf(id).resultText), ['AI review of hand 19', 'AI review of hand 28', 'Stage review L4–L6']);
  });

  test('the tasks of P13 and P14 give the numbers of the flows of the card POKER-34 (M7-01-A1, M7-02-A1)', () => {
    const ids = ['M7-01-nickname', 'M7-02-message'];
    assert.deepEqual(ids.map((id) => [id, ...rowNumbers(rowOf(id))]), [
      ['M7-01-nickname', 5, 1, 6],
      ['M7-02-message', 3, 1, 30],
    ]);
    for (const id of ids) {
      assert.equal(rowOf(id).result, TASK_RESULT.COMPLETED, id);
      assert.equal(rowOf(id).matchesExpected, true, id);
      assert.equal(rowOf(id).isWithinLimit, null, id);
    }
    // The results have no text of a chat (M7-02-R12): only the number of characters.
    assert.deepEqual(ids.map((id) => rowOf(id).resultText), ['Friend request to Nina_P', 'Message to Mika (30 characters)']);
  });

  test('the tasks of P05 give the numbers of Part 1, section 7.2, and agree with the expected result', () => {
    const ids = ['T05-setup', 'T06-bust', 'T06-seat-filled', 'T07-bar', 'T07-page'];
    assert.deepEqual(ids.map((id) => [id, ...rowNumbers(rowOf(id))]), [
      ['T05-setup', 4, 0, 0],
      ['T06-bust', 3, 0, 0],
      ['T06-seat-filled', 2, 0, 0],
      ['T07-bar', 1, 0, 0],
      ['T07-page', 2, 0, 0],
    ]);
    for (const id of ids) {
      assert.equal(rowOf(id).matchesExpected, true, id);
      assert.equal(rowOf(id).result, TASK_RESULT.COMPLETED, id);
    }
  });

  test('the tasks of P04 give the numbers of Part 1, sections 7.2 and 3.10, and agree with the expected result', () => {
    const ids = ['T02-scan', 'T03-structure', 'T03-not-in-structure', 'T04-next-level', 'T04-after-end', 'M2-10-sheet'];
    assert.deepEqual(ids.map((id) => [id, ...rowNumbers(rowOf(id))]), [
      ['T02-scan', 3, 0, 0],
      ['T03-structure', 3, 0, 0],
      ['T03-not-in-structure', 3, 1, 4],
      ['T04-next-level', 2, 0, 0],
      ['T04-after-end', 4, 1, 4],
      ['M2-10-sheet', 5, 0, 0],
    ]);
    for (const id of ids) {
      assert.equal(rowOf(id).matchesExpected, true, id);
      assert.equal(rowOf(id).result, TASK_RESULT.COMPLETED, id);
      assert.equal(rowOf(id).isWithinLimit, null, id);
    }
    assert.deepEqual(ids.map((id) => rowOf(id).resultText), [
      'L5 · 200/400/400', 'L2 · 75/150/150', 'L11 · 1,200/2,400/2,400', 'L6 · 300/600/600', 'L11 · 1,000/2,000/2,000', 'Structure sheet',
    ]);
  });

  test('T01 with the default values gives 2 user actions and 0 typed fields (Part 1, section 7.2)', () => {
    const row = rowOf('T01-default');
    assert.deepEqual(rowNumbers(row), [2, 0, 0]);
    assert.equal(row.matchesExpected, true);
    assert.equal(row.result, TASK_RESULT.COMPLETED);
    assert.equal(row.isWithinLimit, null);
    assert.match(row.resultText, /^\d{4}-\d{2}-\d{2} MTT NLH$/);
  });

  test('T01 with a Buy-in and starting chips gives 4 user actions and 2 typed fields', () => {
    const row = rowOf('T01-buy-in-chips');
    assert.deepEqual(rowNumbers(row), [4, 2, 8]);
    assert.equal(row.matchesExpected, true);
    assert.match(row.resultText, / · Buy-in USD 500 · Starting chips 20,000$/);
  });

  test('T08 has 1 user action, 0 typed fields, and 0 key presses', () => {
    const row = rowOf('T08-fold');
    assert.deepEqual([...rowNumbers(row), row.timeMs], [1, 0, 0, 250]);
    assert.equal(row.resultText, 'Fold - not recorded');
    assert.equal(row.matchesExpected, true);
    assert.equal(row.isWithinLimit, null);
  });

  test('T08 with cards: the fold (1/0/0) and the option of section 4.3 (2/1/3) give 3/1/3', () => {
    const row = rowOf('T08-cards');
    assert.deepEqual(rowNumbers(row), [3, 1, 3]);
    assert.equal(row.resultText, '72o f');
    assert.equal(row.matchesExpected, true);
    assert.equal(row.result, TASK_RESULT.COMPLETED);
  });

  test('each T09 example hand gives the three numbers of Part 2: 3 actions, 1 typed field, 10/19/43 key presses', () => {
    assert.deepEqual(
      ['T09-example-1', 'T09-example-2', 'T09-example-3'].map((id) => rowNumbers(rowOf(id))),
      [[3, 1, 10], [3, 1, 19], [3, 1, 43]],
    );
  });

  test('each T09 row keeps the reference text, agrees with the expected result, and is complete', () => {
    for (const task of TEST_TASKS.filter((candidate) => candidate.taskId === 'T09')) {
      const row = rowOf(task.id);
      assert.equal(row.resultText, task.reference);
      assert.equal(row.matchesExpected, true);
      assert.equal(row.result, TASK_RESULT.COMPLETED);
    }
  });

  test('the T09 time runs from "Record hand" to "Save" and is compared with the limit of 30 seconds', () => {
    // "Record hand", then 10 key presses, then "Save": 11 steps of 250 ms.
    assert.equal(rowOf('T09-example-1').timeMs, 11 * 250);
    assert.equal(rowOf('T09-example-1').isWithinLimit, true);
  });

  test('T10 from the last records gives 3/1/12 and the full text of hand 26 (M4-10-A10)', () => {
    const row = rowOf('T10-last-records');
    assert.deepEqual(rowNumbers(row), [3, 1, 12]);
    assert.equal(row.resultText, 'AKo r2.5bb BB c / K72 x BB b1200 f');
    assert.equal(row.matchesExpected, true);
    assert.equal(row.isWithinLimit, null);
  });

  test('T10 from the continuation bar measures only the part from "Continue": 3/1 and 2 key presses', () => {
    const row = rowOf('T10-continuation-bar');
    assert.deepEqual(rowNumbers(row), [3, 1, 2]);
    assert.equal(row.resultText, 'AKo r2.5bb BB c');
    assert.equal(row.matchesExpected, true);
    // "Continue", then 2 key presses, then "Save": the time starts at "Continue".
    assert.equal(row.timeMs, 3 * 250);
  });

  test('T10 in place gives 4/0/0 (Part 2, section 4.3) and the result of hand 26', () => {
    const row = rowOf('T10-in-place');
    assert.deepEqual(rowNumbers(row), [4, 0, 0]);
    assert.equal(row.resultText, 'Hand 26: Lost');
    assert.equal(row.matchesExpected, true);
    assert.equal(row.isWithinLimit, null);
  });

  test('T10 with shorthand gives 5/1/12 and the full text of hand 26 (M4-10-A5)', () => {
    const row = rowOf('T10-shorthand');
    assert.deepEqual(rowNumbers(row), [5, 1, 12]);
    assert.equal(row.resultText, 'AKo r2.5bb BB c / K72 x BB b1200 f');
    assert.equal(row.matchesExpected, true);
  });

  test('T10 for a past hand gives 4/1/7 and the hand #28 (M4-10-A12)', () => {
    const row = rowOf('T10-past-hand');
    assert.deepEqual(rowNumbers(row), [4, 1, 7]);
    assert.equal(row.resultText, 'QQ r1k BTN c');
    assert.equal(row.matchesExpected, true);
  });

  test('T11 gives 3/1/5 and is compared with the limit of 30 seconds (M5-01-A2, D8)', () => {
    const row = rowOf('T11-snapshot');
    assert.deepEqual(rowNumbers(row), [3, 1, 5]);
    assert.equal(row.resultText, '21,300');
    assert.equal(row.matchesExpected, true);
    // "Chips", then 5 key presses, then "Save snapshot": 6 steps of 250 ms.
    assert.equal(row.timeMs, 6 * 250);
    assert.equal(row.isWithinLimit, true);
  });

  test('the session ends on the results page', () => {
    assert.equal(pageOf(state), 'results');
    assert.equal(state.test.measurement, null);
    assert.ok(state.test.finishedAtMs > START);
    assert.equal(sessionSnapshot(state).rows.length, 33);
    assert.equal(sessionSnapshot(state).setName, 'All tasks');
  });
});

describe('the set "Path 2" (T08, T09 with example hand 1)', () => {
  test('gives the two test tasks and the numbers of section 4.3 of Part 2', () => {
    const state = doFullSession(createClock(), 'path-2');
    assert.deepEqual(
      state.test.rows.map((row) => [row.testTaskId, ...rowNumbers(row)]),
      [['T08-fold', 1, 0, 0], ['T09-example-1', 3, 1, 10]],
    );
  });

  test('a set that does not exist cannot start', () => {
    assert.throws(() => newSession(createClock(), 'unknown'), RangeError);
  });

  test('"Path 4" has T14 and T15 (main page, section 9.2; Part 3, section 5.2)', () => {
    const state = doFullSession(createClock(), 'path-4');
    assert.deepEqual(state.test.rows.map((row) => [row.testTaskId, row.result]), [
      ['T14-send', TASK_RESULT.COMPLETED],
      ['T15-system-share', TASK_RESULT.COMPLETED],
    ]);
  });
});

describe('the start of a test task', () => {
  test('shows the start page with a new copy of the data of its situation', () => {
    const clock = createClock();
    const afterFold = doFoldTask(newSession(clock), clock);
    assert.equal(pageOf(afterFold), 'task');
    const started = beginCurrentTask(afterFold, clock.next());
    assert.equal(pageOf(started), 'P06');
    assert.equal(started.situationId, SITUATION_ID.IN_PROGRESS);
    assert.equal(currentHandNumber(started.data.tournament), 28);
    assert.equal(started.data.tournament.heroPosition, 'CO');
  });

  test('a task does not start from a different page or twice', () => {
    const clock = createClock();
    const started = beginCurrentTask(newSession(clock), clock.next());
    assert.equal(beginCurrentTask(started, clock.next()), started);
  });

  test('"T10 in place" starts with "To complete" as the last segment of P09 (Part 2, section 4.3)', () => {
    const clock = createClock();
    const session = newSession(clock, 'all');
    // The first task of "All tasks" (T01) has no page state of P09.
    assert.equal(beginCurrentTask(session, clock.next()).handList, null);
    const inPlaceSession = { ...session, test: { ...session.test, taskIds: ['T10-in-place'] } };
    const list = tap(beginCurrentTask(inPlaceSession, clock.next()), clock, (current) => openHandList(current, null));
    const model = buildHandListModel(list.data.tournament, list.handList);
    assert.equal(pageOf(list), 'P09');
    assert.equal(model.segment, HAND_LIST_SEGMENT.TO_COMPLETE);
    assert.ok(model.rows.some((row) => row.recordId === 26));
  });
});

describe('measurement details', () => {
  test('a slow T09 is not in the limit of 30 seconds', () => {
    const clock = createClock(START, 4000);
    const afterFold = doFoldTask(newSession(clock), clock);
    const state = doHandTask(afterFold, clock, TEST_TASKS[1].keySequence);
    assert.equal(state.test.rows[1].timeMs, 11 * 4000);
    assert.equal(state.test.rows[1].isWithinLimit, false);
  });

  test('the T09 time does not include the wait before the first tap', () => {
    const clock = createClock();
    const afterFold = doFoldTask(newSession(clock), clock);
    const shownAt = clock.now() + 1000;
    const firstTapAt = shownAt + 60_000;
    const saveAt = firstTapAt + 10_000;
    let state = beginCurrentTask(afterFold, shownAt);
    state = openNewDraft(registerTap(state, firstTapAt), firstTapAt);
    state = pressDraftKey(state, 'A', null, firstTapAt + 1000);
    state = saveDraft(registerTap(state, saveAt), saveAt);
    assert.equal(state.test.rows[1].timeMs, 10_000);
  });

  test('a tap on "Key hand" is a user action; system keyboard input is a key press', () => {
    const clock = createClock();
    const afterFold = doFoldTask(newSession(clock), clock);
    let state = tap(beginCurrentTask(afterFold, clock.next()), clock, openNewDraft);
    state = tap(state, clock, (current) => toggleKeyHand(current));
    state = typeKeys(state, clock, ['A', 'K', 'o']);
    state = countSystemKeyPress(state, clock.next());
    state = syncDraftText(state, 'AKo tight', 9);
    state = tap(state, clock, saveDraft);
    const row = state.test.rows[1];
    assert.deepEqual([row.userActions, row.typedFields, row.keyPresses], [4, 1, 4]);
    assert.equal(row.resultText, 'AKo tight');
    assert.equal(row.matchesExpected, false);
    assert.deepEqual(state.data.tournament.records.at(-1).tags, ['keyHand']);
  });

  test('a fold during a T09 task ends the task, but it does not agree with the expected result', () => {
    const clock = createClock();
    const afterFold = doFoldTask(newSession(clock), clock);
    const started = beginCurrentTask(afterFold, clock.next());
    const state = tap(started, clock, (current, nowMs) => tapFold(current, nowMs));
    assert.equal(state.test.rows[1].result, TASK_RESULT.COMPLETED);
    assert.equal(state.test.rows[1].matchesExpected, false);
  });

  test('the save is not available while the box is empty (M4-09-R7)', () => {
    const clock = createClock();
    const opened = openNewDraft(startFreeSession(SITUATION_ID.IN_PROGRESS), clock.next());
    assert.equal(saveDraft(opened, clock.next()), opened);
  });
});

describe('reportEvent', () => {
  test('changes nothing outside a test task', () => {
    const state = startFreeSession(SITUATION_ID.IN_PROGRESS);
    assert.equal(reportEvent(state, createAppEvent(APP_EVENT.HAND_SAVED, { text: 'AKo' }), START), state);
  });

  test('a stop event of the task ends it with the result "stopped"', () => {
    const clock = createClock();
    const started = beginCurrentTask(newSession(clock), clock.next());
    const state = reportEvent(started, createAppEvent(APP_EVENT.HAND_INPUT_LEFT, { text: '' }), clock.next());
    assert.equal(state.test.rows.length, 1);
    assert.equal(state.test.rows[0].result, TASK_RESULT.STOPPED);
    assert.equal(state.test.rows[0].matchesExpected, false);
  });

  test('an event type that is not known is rejected', () => {
    assert.throws(() => createAppEvent('unknownEvent'), RangeError);
  });
});

describe('the text of a result names the display number of now (M4-10-R19)', () => {
  test('after an insert before hand 26, the result of T10 in place names hand 27', () => {
    const clock = createClock();
    const session = newSession(clock, 'all');
    const taskIndex = session.test.taskIds.indexOf('T10-in-place');
    const started = beginCurrentTask({ ...session, test: { ...session.test, taskIndex } }, clock.next());
    const past = { text: 'QQ r1k BTN c', tags: [], afterRecordId: 12, isDraft: false, time: '16:20' };
    const tournament = savePastHand(started.data.tournament, past);
    const opened = navigateTo({ ...started, data: { ...started.data, tournament } }, createRoute('P08', 26));
    const done = tap(opened, clock, (current, nowMs) => addResult(current, 26, 'lost', nowMs));
    assert.deepEqual([done.test.rows.at(-1).resultText, done.test.rows.at(-1).matchesExpected], ['Hand 27: Lost', true]);
  });
});

describe('a stop before the save (Part 2, section 4.3)', () => {
  test('the back control with text auto-saves a Draft and records "stopped"', () => {
    const clock = createClock();
    const afterFold = doFoldTask(newSession(clock), clock);
    let state = tap(beginCurrentTask(afterFold, clock.next()), clock, openNewDraft);
    state = typeKeys(state, clock, ['A', 'K', 'o', 'r', '2', '.', '5', 'bb']);
    state = tap(state, clock, leaveDraft);
    const row = state.test.rows[1];
    assert.equal(row.result, TASK_RESULT.STOPPED);
    assert.equal(row.resultText, 'AKo r2.5bb');
    assert.equal(row.isWithinLimit, false);
    assert.equal(row.matchesExpected, false);
    assert.equal(state.data.tournament.continuationRecordId, 28);
    assert.equal(countHands(state.data.tournament.records).toComplete, 3);
    assert.equal(state.data.tournament.records.at(-1).isDraft, true);
    // T09 is the last task of "Path 2".
    assert.equal(pageOf(state), 'results');
  });

  test('the back control with an empty box saves nothing and does not move the position', () => {
    const clock = createClock();
    const free = startFreeSession(SITUATION_ID.IN_PROGRESS);
    const state = leaveDraft(openNewDraft(free, clock.next()), clock.next());
    assert.equal(pageOf(state), 'P06');
    assert.equal(state.data.tournament.records.length, free.data.tournament.records.length);
    assert.equal(state.data.tournament.heroPosition, free.data.tournament.heroPosition);
  });

  test('"Continue" opens the auto-saved text, and the save does not move the position again', () => {
    const clock = createClock();
    const opened = typeKeys(openNewDraft(startFreeSession(SITUATION_ID.IN_PROGRESS), clock.next()), clock, ['A', 'K', 'o']);
    const left = leaveDraft(opened, clock.next());
    const continued = openContinuationDraft(left, clock.next());
    assert.equal(pageOf(continued), 'P07');
    assert.equal(continued.draft.text, 'AKo');
    assert.equal(continued.draft.caret, 3);
    assert.equal(continued.data.tournament.continuationRecordId, null);
    const saved = saveDraft(typeKeys(continued, clock, ['r', '3', 'k']), clock.next());
    assert.equal(pageOf(saved), 'P06');
    assert.equal(saved.data.tournament.records.at(-1).text, 'AKo r3k');
    assert.equal(saved.data.tournament.heroPosition, left.data.tournament.heroPosition);
    assert.equal(currentHandNumber(saved.data.tournament), currentHandNumber(left.data.tournament));
  });

  test('a reload in P07 auto-saves the input and records "stopped" at the last user action', () => {
    const clock = createClock();
    const afterFold = doFoldTask(newSession(clock), clock);
    let state = tap(beginCurrentTask(afterFold, clock.next()), clock, openNewDraft);
    state = typeKeys(state, clock, ['A', 'K', 'o']);
    const lastKeyAt = clock.now();
    const recovered = recoverAfterReload(state);
    const row = recovered.test.rows[1];
    assert.equal(row.result, TASK_RESULT.STOPPED);
    assert.equal(row.resultText, 'AKo');
    assert.equal(row.timeMs, lastKeyAt - state.test.measurement.startedAtMs);
    assert.equal(recovered.data.tournament.continuationRecordId, 28);
    assert.equal(pageOf(recovered), 'results');
  });

  test('a reload in P07 of the free mode shows P06 with the continuation bar', () => {
    const clock = createClock();
    const state = typeKeys(openNewDraft(startFreeSession(SITUATION_ID.IN_PROGRESS), clock.next()), clock, ['Q', 'Q']);
    const recovered = recoverAfterReload(state);
    assert.equal(pageOf(recovered), 'P06');
    assert.equal(recovered.data.tournament.records.at(-1).text, 'QQ');
    assert.equal(recovered.data.tournament.continuationRecordId, 28);
  });

  test('a reload on the home page or on a page of the free mode changes nothing', () => {
    const initial = createInitialAppState();
    assert.equal(recoverAfterReload(initial), initial);
    const free = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P10'));
    assert.equal(recoverAfterReload(free), free);
  });
});

describe('end of a session before the last task', () => {
  test('keeps the finished tasks and marks the session as ended early', () => {
    const clock = createClock();
    const afterFold = doFoldTask(newSession(clock), clock);
    const ended = endTestSessionEarly(afterFold, clock.next());
    assert.equal(pageOf(ended), 'results');
    assert.equal(sessionSnapshot(ended).hasEndedEarly, true);
    assert.equal(sessionSnapshot(ended).rows.length, 1);
  });
});

describe('navigation and the back control', () => {
  test('a page opens on top of the trail, and the back control goes to the page before', () => {
    const free = startFreeSession(SITUATION_ID.IN_PROGRESS);
    const onChips = navigateTo(free, createRoute('P10'));
    assert.deepEqual(onChips.trail.map((route) => route.page), ['P02', 'P06', 'P10']);
    assert.equal(pageOf(goBack(onChips)), 'P06');
  });

  test('a session starts with the App pages before its start page, so P06 goes back to P02 (rule R1)', () => {
    const free = startFreeSession(SITUATION_ID.IN_PROGRESS);
    assert.deepEqual(free.trail.map((route) => route.page), ['P02', 'P06']);
    assert.deepEqual(goBack(free).trail, [createRoute('P02')]);
    assert.deepEqual(openListedState(findListedState('SB-6')).trail.map((route) => route.page), ['P02', 'P06']);
    assert.deepEqual(startFreeSession(SITUATION_ID.NEW_PLAYER).trail.map((route) => route.page), ['P01']);
  });

  test('without a page before, the back control opens the parent page of the page map', () => {
    const free = { ...startFreeSession(SITUATION_ID.IN_PROGRESS), trail: [createRoute('P10')] };
    assert.deepEqual(goBack(free).trail, [createRoute('P06')]);
  });

  test('on a first-level page of the free mode, the back control opens the prototype home', () => {
    const ended = startFreeSession(SITUATION_ID.ENDED);
    assert.deepEqual(goBack(ended).trail.map((route) => route.page), ['P02', 'home']);
  });

  test('the back control skips a page that cannot show now', () => {
    const clock = createClock();
    const opened = openNewDraft(startFreeSession(SITUATION_ID.IN_PROGRESS), clock.next());
    const onChips = navigateTo({ ...opened, draft: null }, createRoute('P10'));
    assert.deepEqual(goBack(onChips).trail.map((route) => route.page), ['P02', 'P06']);
  });

  test('a tool page without a page before goes back to the prototype home', () => {
    const results = { ...createInitialAppState(), trail: [createRoute('results')] };
    assert.deepEqual(goBack(results).trail, [HOME_ROUTE]);
    assert.equal(goBack(createInitialAppState()).trail.length, 1);
  });

  test('"Back to the App" goes from the tools to the last App page', () => {
    const onHome = navigateTo(navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P10')), HOME_ROUTE);
    assert.equal(pageOf(returnToApp(onHome)), 'P10');
    const onlyHome = { ...startFreeSession(SITUATION_ID.BREAK), trail: [HOME_ROUTE] };
    assert.equal(pageOf(returnToApp(onlyHome)), 'P06');
  });
});

describe('available routes', () => {
  test('the test mode shows the task card between tasks and only App pages during a task', () => {
    const clock = createClock();
    const session = newSession(clock);
    assert.equal(isRouteAvailable(session, createRoute('task')), true);
    assert.equal(isRouteAvailable(session, P06), false);
    assert.equal(isRouteAvailable(session, HOME_ROUTE), false);
    const started = beginCurrentTask(session, clock.next());
    assert.equal(isRouteAvailable(started, P06), true);
    assert.equal(isRouteAvailable(started, createRoute('P13')), true);
    assert.equal(isRouteAvailable(started, createRoute('task')), false);
  });

  test('P07 needs a draft, and P06 needs a tournament in progress', () => {
    const free = startFreeSession(SITUATION_ID.IN_PROGRESS);
    assert.equal(isRouteAvailable(free, createRoute('P07')), false);
    assert.equal(isRouteAvailable(openNewDraft(free, START), createRoute('P07')), true);
    assert.equal(isRouteAvailable(startFreeSession(SITUATION_ID.ENDED), P06), false);
    assert.equal(isRouteAvailable(startFreeSession(SITUATION_ID.NEW_PLAYER), createRoute('P01')), true);
  });

  test('without a session, only the tool pages show', () => {
    const initial = createInitialAppState();
    assert.equal(isRouteAvailable(initial, createRoute('P02')), false);
    assert.equal(isRouteAvailable(initial, createRoute('states')), true);
    assert.equal(isRouteAvailable(initial, createRoute('task')), false);
  });
});

describe('free mode, listed states, and conditions', () => {
  test('each sample situation starts at its start page', () => {
    const starts = Object.values(SITUATION_ID).map((id) => [id, pageOf(startFreeSession(id))]);
    assert.deepEqual(starts, [
      ['new-player', 'P01'], ['before-start', 'P06'], ['in-progress', 'P06'], ['break', 'P06'], ['ended', 'P02'],
    ]);
  });

  test('"Reset data" sets the data of the free mode back to the sample data', () => {
    const clock = createClock();
    const free = startFreeSession(SITUATION_ID.IN_PROGRESS);
    const folded = tapFold(free, clock.next());
    assert.equal(currentHandNumber(folded.data.tournament), 29);
    const reset = resetFreeSession(navigateTo(folded, createRoute('P10')));
    assert.equal(currentHandNumber(reset.data.tournament), 28);
    assert.equal(pageOf(reset), 'P06');
  });

  test('a listed state opens its page with its data changes on a copy of the sample data', () => {
    const state = openListedState(findListedState('SB-5'));
    assert.equal(state.mode, 'free');
    assert.equal(pageOf(state), 'P06');
    assert.equal(state.data.tournament.table.isPositionToCalibrate, true);
    assert.equal(startFreeSession(SITUATION_ID.IN_PROGRESS).data.tournament.table.isPositionToCalibrate, false);
  });

  test('a page reads the condition "Network"', () => {
    const free = startFreeSession(SITUATION_ID.IN_PROGRESS);
    assert.equal(readCondition(free, CONDITION_ID.NETWORK), NETWORK.ON);
    const offline = setCondition(free, CONDITION_ID.NETWORK, NETWORK.OFF);
    assert.equal(readCondition(offline, CONDITION_ID.NETWORK), NETWORK.OFF);
    assert.throws(() => setCondition(free, CONDITION_ID.NETWORK, 'slow'), RangeError);
  });
});

describe('the settlement of a saved hand (M5-05-R4, R6)', () => {
  const HAND_26_KEYS = ['A', 'K', 'o', 'r', '2', 'bb', 'BB', 'c', '/', 'K', '7', '2', 'b', '1', 'k', 'BB', 'f'];

  /** Saves the hand of the layout L5 as hand 28, with Hero in the SB. */
  function saveInSmallBlind(network) {
    const clock = createClock();
    const free = setCondition(startFreeSession(SITUATION_ID.IN_PROGRESS), CONDITION_ID.NETWORK, network);
    const inSmallBlind = calibrateOnPage(navigateTo(free, createRoute('P05')), 'SB', clock.next());
    const opened = openNewDraft(goBack(inSmallBlind), clock.next());
    return { clock, saved: saveDraft(typeKeys(opened, clock, HAND_26_KEYS), clock.next()) };
  }

  test('with no network, the hand is pending; it settles when the network is back, one time only (M5-05-A3)', () => {
    const { clock, saved } = saveInSmallBlind(NETWORK.OFF);
    const offline = tickAppState(saved, clock.next());
    assert.equal(findRecord(offline.data.tournament, 28).text, 'AKo r2bb BB c / K72 b1k BB f');
    assert.deepEqual([balanceOf(offline.data.tournament).chips, balanceOf(offline.data.tournament).isPending], [24400, true]);
    const online = tickAppState(setCondition(offline, CONDITION_ID.NETWORK, NETWORK.ON), clock.next());
    assert.equal(settlementOf(online.data.tournament, 28).net, 1200);
    assert.deepEqual([balanceOf(online.data.tournament).chips, balanceOf(online.data.tournament).isPending], [25600, false]);
    const later = tickAppState(tickAppState(online, clock.next()), clock.next());
    assert.equal(balanceOf(later.data.tournament).chips, 25600);
  });

  test('a saved hand with a missing item becomes a Draft after its parse (M4-09-R10)', () => {
    const clock = createClock();
    const opened = openNewDraft(startFreeSession(SITUATION_ID.IN_PROGRESS), clock.next());
    const saved = saveDraft(typeKeys(opened, clock, ['Q', 'Q', 'ai']), clock.next());
    assert.equal(findRecord(saved.data.tournament, 28).isDraft, false);
    const parsed = findRecord(tickAppState(saved, clock.next()).data.tournament, 28);
    assert.deepEqual([parsed.isDraft, parsed.isToParse], [true, false]);
  });
});

describe('state from the browser storage', () => {
  test('accepts the states that the prototype makes', () => {
    const clock = createClock();
    assert.equal(isValidAppState(createInitialAppState()), true);
    assert.equal(isValidAppState(startFreeSession(SITUATION_ID.IN_PROGRESS)), true);
    assert.equal(isValidAppState(openNewDraft(startFreeSession(SITUATION_ID.IN_PROGRESS), clock.next())), true);
    assert.equal(isValidAppState(newSession(clock)), true);
    assert.equal(isValidAppState(JSON.parse(JSON.stringify(beginCurrentTask(newSession(clock), clock.next())))), true);
  });

  test('rejects a state of the old version or with a different shape', () => {
    const oldVersion = { version: 1, mode: null, screen: 'home', tournament: null, draft: null, test: null };
    assert.equal(isValidAppState(oldVersion), false);
    assert.equal(isValidAppState(null), false);
    assert.equal(isValidAppState({ version: 99 }), false);
    // The state before the card POKER-65: the records have no internal number.
    assert.equal(isValidAppState({ ...startFreeSession(SITUATION_ID.IN_PROGRESS), version: 13 }), false);
    assert.equal(isValidAppState({ ...createInitialAppState(), trail: [{ page: 'P99', param: null }] }), false);
    assert.equal(isValidAppState({ ...startFreeSession(SITUATION_ID.IN_PROGRESS), data: null }), false);
    assert.equal(isValidAppState({ ...startFreeSession(SITUATION_ID.IN_PROGRESS), trail: [createRoute('P07')] }), false);
    assert.equal(isValidAppState({ ...createInitialAppState(), mode: 'test', test: null }), false);
    const session = newSession(createClock());
    assert.equal(isValidAppState({ ...session, test: { ...session.test, taskIds: ['T99-unknown'] } }), false);
  });
});

describe('P06: the last records (M4-04-R12)', () => {
  test('a tap on a Draft opens P07 with its text, the caret at the end, and its own context', () => {
    const state = openLastRecord(startFreeSession(SITUATION_ID.IN_PROGRESS), 22, START);
    assert.equal(pageOf(state), 'P07');
    assert.equal(state.draft.text, 'QQ ai');
    assert.equal(state.draft.caret, 'QQ ai'.length);
    assert.equal(state.draft.continuesRecordId, 22);
    assert.equal(state.draft.context.heroPosition, 'MP2');
  });

  test('a tap on a different record opens the route of P08 for that hand', () => {
    const state = openLastRecord(startFreeSession(SITUATION_ID.IN_PROGRESS), 27, START);
    assert.deepEqual(currentPageRoute(state), createRoute('P08', 27));
  });

  test('"Save" of the Draft returns to P06, does not move the position, and removes the mark "Draft"', () => {
    const clock = createClock();
    const free = startFreeSession(SITUATION_ID.IN_PROGRESS);
    const opened = openLastRecord(free, 22, clock.next());
    const saved = saveDraft(typeKeys(opened, clock, ['BB', 'c']), clock.next());
    assert.equal(pageOf(saved), 'P06');
    const record = findRecord(saved.data.tournament, 22);
    assert.equal(record.text, 'QQ ai BB c');
    assert.equal(record.isDraft, false);
    assert.equal(saved.data.tournament.heroPosition, free.data.tournament.heroPosition);
    assert.equal(currentHandNumber(saved.data.tournament), 28);
    assert.equal(countHands(saved.data.tournament.records).toComplete, 1);
  });
});

describe('P06: "+ Add cards" and the card keys (M4-04-R13)', () => {
  function foldAndOpenKeys() {
    const folded = tapFold(startFreeSession(SITUATION_ID.IN_PROGRESS), START);
    return toggleCardKeys(folded);
  }

  test('each key press saves the cards at once; the record shows "72o f"', () => {
    const clock = createClock();
    const opened = foldAndOpenKeys();
    assert.equal(opened.data.tournament.cardKeysRecordId, 28);
    const pressed = pressCardKeys(opened, clock, ['7', '2']);
    assert.equal(findRecord(pressed.data.tournament, 28).text, '72 f');
    const complete = pressCardKey(pressed, 'o', clock.next());
    assert.equal(findRecord(complete.data.tournament, 28).text, '72o f');
    assert.equal(complete.data.tournament.heroPosition, opened.data.tournament.heroPosition);
  });

  test('a tap on "+ Add cards" again, a different control, or the next record closes the card keys', () => {
    const opened = foldAndOpenKeys();
    assert.equal(toggleCardKeys(opened).data.tournament.cardKeysRecordId, null);
    assert.equal(navigateTo(opened, createRoute('P10')).data.tournament.cardKeysRecordId, null);
    assert.equal(goBack(opened).data.tournament.cardKeysRecordId, null);
    const next = tapFold(opened, START + 1000);
    assert.equal(next.data.tournament.cardKeysRecordId, null);
    assert.equal(pressCardKey(next, '7', START + 2000), next);
  });

  test('a card key is a key press of one typed field; the tap on "+ Add cards" is a user action', () => {
    const clock = createClock();
    const session = newSession(clock, 'all');
    const foldSession = { ...session, test: { ...session.test, taskIds: ['T08-fold', 'T08-cards'] } };
    const afterFold = doFoldTask(foldSession, clock);
    const state = doFoldCardsTask(afterFold, clock);
    assert.deepEqual(rowNumbers(state.test.rows[1]), [3, 1, 3]);
  });
});

describe('P07: past hand (M4-10-R15, R16)', () => {
  function openPastHand() {
    return openPastHandDraft(startFreeSession(SITUATION_ID.IN_PROGRESS), START);
  }

  test('opens after the last record, with no position', () => {
    const state = openPastHand();
    assert.equal(pageOf(state), 'P07');
    assert.deepEqual(state.draft.pastHand, { afterRecordId: 27, isPickerOpen: false });
    assert.equal(state.draft.context.heroPosition, null);
    assert.equal(state.draft.context.level, 'L5');
  });

  test('a tap on the context bar opens the record list; a tap on a record selects it and closes the list', () => {
    const opened = togglePastHandPicker(openPastHand());
    assert.equal(opened.draft.pastHand.isPickerOpen, true);
    const selected = selectPastHandAnchor(opened, 12);
    assert.deepEqual(selected.draft.pastHand, { afterRecordId: 12, isPickerOpen: false });
    assert.equal(selected.draft.context.level, 'L3');
  });

  test('"Save" puts the hand after the selected record, shows P09, and does not move the position', () => {
    const clock = createClock();
    const selected = selectPastHandAnchor(togglePastHandPicker(openPastHand()), 12);
    const saved = saveDraft(typeKeys(selected, clock, ['Q', 'Q', 'r', '1', 'k', 'BTN', 'c']), clock.next());
    assert.equal(pageOf(saved), 'P09');
    assert.deepEqual(saved.trail.map((route) => route.page), ['P02', 'P06', 'P09']);
    const { tournament } = saved.data;
    assert.equal(tournament.heroPosition, 'CO');
    assert.equal(currentHandNumber(tournament), 29);
    const record = findRecord(tournament, 29);
    assert.deepEqual([record.handNumber, record.text], [13, 'QQ r1k BTN c']);
    assert.equal(saved.handList.focusRecordId, 29);
  });

  test('the back control with text keeps the past hand as a Draft', () => {
    const clock = createClock();
    const left = leaveDraft(typeKeys(openPastHand(), clock, ['Q', 'Q']), clock.next());
    const record = findRecord(left.data.tournament, 29);
    assert.equal(record.isDraft, true);
    assert.equal(record.isPastHand, true);
    assert.equal(left.data.tournament.continuationRecordId, null);
  });
});

describe('the start event of the task T10 from the continuation bar', () => {
  test('the preparation is not measured, and leaving P07 in the preparation does not stop the task', () => {
    const clock = createClock();
    let state = newSession(clock, 'all');
    for (const testTaskId of state.test.taskIds.slice(0, state.test.taskIds.indexOf('T10-continuation-bar'))) {
      state = doTask(state, clock, testTaskId);
    }
    state = beginCurrentTask(state, clock.next());
    state = tap(state, clock, openNewDraft);
    state = typeKeys(state, clock, ['A', 'K', 'o']);
    state = tap(state, clock, leaveDraft);
    assert.equal(state.test.measurement.isWaitingForStartEvent, true);
    assert.equal(state.test.measurement.taps, 0);
    assert.equal(pageOf(state), 'P06');
    state = tap(state, clock, openContinuationDraft);
    assert.equal(state.test.measurement.isWaitingForStartEvent, false);
    assert.equal(state.test.measurement.taps, 1);
  });
});

describe('the states of P06 and P07 in the tool "State list"', () => {
  test('each state opens its page with a state that the browser can keep', () => {
    for (const listedState of STATE_LIST) {
      const state = openListedState(listedState);
      assert.equal(pageOf(state), listedState.route.page, listedState.stateId);
      assert.equal(isRouteAvailable(state, listedState.route), true, listedState.stateId);
      assert.equal(isValidAppState(JSON.parse(JSON.stringify(state))), true, listedState.stateId);
    }
  });

  test('P06-B: the Draft of hand 28, the next hand 29 in HJ, and the calibration bar', () => {
    const { tournament } = openListedState(findListedState('P06-B')).data;
    assert.equal(tournament.continuationRecordId, 28);
    assert.equal(findRecord(tournament, 28).isDraft, true);
    assert.deepEqual([currentHandNumber(tournament), tournament.heroPosition], [29, 'HJ']);
    assert.equal(tournament.table.isPositionToCalibrate, true);
  });

  test('P06-E: the card keys are open for the fold of hand 27 with "72o f"', () => {
    const { tournament } = openListedState(findListedState('P06-E')).data;
    assert.equal(tournament.cardKeysRecordId, 27);
    assert.equal(findRecord(tournament, 27).text, '72o f');
  });

  test('P06-F: no network, and hand 28 "To parse"', () => {
    const state = openListedState(findListedState('P06-F'));
    assert.equal(readCondition(state, CONDITION_ID.NETWORK), NETWORK.OFF);
    assert.equal(findRecord(state.data.tournament, 28).isToParse, true);
  });

  test('P07-C completes the Draft #26; P07-D uses the system keyboard', () => {
    const completion = openListedState(findListedState('P07-C')).draft;
    assert.equal(completion.continuesRecordId, 26);
    assert.equal(completion.text, 'AKo r2.5bb BB c / K72 x BB b1200 f');
    assert.equal(openListedState(findListedState('P07-D')).draft.usesSystemKeyboard, true);
  });

  test('P07-H has no Level and no blinds; P07-E and P07-F have 8 and 10 players', () => {
    const notSynced = openListedState(findListedState('P07-H')).draft.context;
    assert.deepEqual([notSynced.level, notSynced.blinds, notSynced.heroPosition], [null, null, 'CO']);
    assert.equal(openListedState(findListedState('P07-E')).data.tournament.playerCount, 8);
    assert.equal(openListedState(findListedState('P07-F')).data.tournament.playerCount, 10);
  });

  test('P07-I and P07-J are past hands; P07-J shows the record list', () => {
    assert.equal(openListedState(findListedState('P07-I')).draft.pastHand.isPickerOpen, false);
    assert.equal(openListedState(findListedState('P07-J')).draft.pastHand.isPickerOpen, true);
  });

  test('during a break, a new hand gets the context of the Level after the break (draft P06-C)', () => {
    const state = openNewDraft(startFreeSession(SITUATION_ID.BREAK), START);
    assert.equal(state.draft.context.level, 'L7');
    assert.equal(state.draft.context.blinds.bigBlind, 800);
  });
});
