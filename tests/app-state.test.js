import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { APP_EVENT, createAppEvent } from '../js/app-events.js';
import {
  beginCurrentTask, countSystemKeyPress, createInitialAppState, currentPageRoute, endTestSessionEarly, goBack,
  isRouteAvailable, isValidAppState, leaveDraft, navigateTo, openContinuationDraft, openListedState, openNewDraft,
  pressDraftKey, readCondition, recoverAfterReload, registerTap, reportEvent, resetFreeSession, returnToApp, saveDraft,
  sessionSnapshot, setCondition, startFreeSession, startTestSession, syncDraftText, tapOneTapButton, toggleImportant,
} from '../js/app-state.js';
import { CONDITION_ID, NETWORK } from '../js/conditions.js';
import { createRoute, HOME_ROUTE } from '../js/navigation.js';
import { TASK_RESULT } from '../js/results.js';
import { findTestTask, TEST_TASKS } from '../js/session-plan.js';
import { SITUATION_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { RECORD_KIND } from '../js/tournament.js';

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

function newSession(clock, setId = 'all') {
  return startTestSession({ sessionId: 's1', label: 'Player A practice', setId, nowMs: clock.now() });
}

function pageOf(state) {
  return currentPageRoute(state).page;
}

/** Does the task T08 with one tap on 「弃牌」. */
function doFoldTask(state, clock) {
  const started = beginCurrentTask(state, clock.next());
  return tap(started, clock, (current, nowMs) => tapOneTapButton(current, RECORD_KIND.FOLD, nowMs));
}

/** Does one task T09: 「记一手」, the keys of the example hand, 「保存」. */
function doHandTask(state, clock, keyIds) {
  const started = beginCurrentTask(state, clock.next());
  const opened = tap(started, clock, openNewDraft);
  const typed = typeKeys(opened, clock, keyIds);
  return tap(typed, clock, saveDraft);
}

function doFullSession(clock, setId) {
  let state = doFoldTask(newSession(clock, setId), clock);
  for (const testTaskId of state.test.taskIds.slice(1)) {
    state = doHandTask(state, clock, findTestTask(testTaskId).keySequence);
  }
  return state;
}

describe('a full test session with the set "All tasks" (the four test tasks of POKER-13)', () => {
  const clock = createClock();
  const state = doFullSession(clock, 'all');
  const rows = state.test.rows;

  test('has one row for each test task, in order', () => {
    assert.deepEqual(rows.map((row) => row.testTaskId), ['T08-fold', 'T09-example-1', 'T09-example-2', 'T09-example-3']);
  });

  test('T08 has 1 user action, 0 typed fields, and 0 key presses', () => {
    assert.deepEqual(
      [rows[0].userActions, rows[0].typedFields, rows[0].keyPresses, rows[0].timeMs],
      [1, 0, 0, 250],
    );
    assert.equal(rows[0].resultText, 'Fold (hole cards unknown)');
    assert.equal(rows[0].matchesExpected, true);
    assert.equal(rows[0].isWithinLimit, null);
  });

  test('each T09 example hand gives the three numbers of Part 2: 3 actions, 1 typed field, 10/19/43 key presses', () => {
    assert.deepEqual(
      rows.slice(1).map((row) => [row.userActions, row.typedFields, row.keyPresses]),
      [[3, 1, 10], [3, 1, 19], [3, 1, 43]],
    );
  });

  test('each T09 row keeps the reference text, agrees with the expected result, and is complete', () => {
    for (const [index, row] of rows.slice(1).entries()) {
      assert.equal(row.resultText, TEST_TASKS[index + 1].reference);
      assert.equal(row.matchesExpected, true);
      assert.equal(row.result, TASK_RESULT.COMPLETED);
    }
  });

  test('the T09 time runs from 「记一手」 to 「保存」', () => {
    // 「记一手」, then 10 key presses, then 「保存」: 11 steps of 250 ms.
    assert.equal(rows[1].timeMs, 11 * 250);
    assert.equal(rows[1].isWithinLimit, true);
  });

  test('the session ends on the results page', () => {
    assert.equal(pageOf(state), 'results');
    assert.equal(state.test.measurement, null);
    assert.ok(state.test.finishedAtMs > START);
    assert.equal(sessionSnapshot(state).rows.length, 4);
    assert.equal(sessionSnapshot(state).setName, 'All tasks');
  });
});

describe('the set "Path 2" (T08, T09)', () => {
  test('gives the same four test tasks and the same numbers', () => {
    const state = doFullSession(createClock(), 'path-2');
    assert.deepEqual(
      state.test.rows.map((row) => [row.testTaskId, row.userActions, row.typedFields, row.keyPresses]),
      [['T08-fold', 1, 0, 0], ['T09-example-1', 3, 1, 10], ['T09-example-2', 3, 1, 19], ['T09-example-3', 3, 1, 43]],
    );
  });

  test('a set that does not exist cannot start', () => {
    assert.throws(() => newSession(createClock(), 'path-3'), RangeError);
    assert.throws(() => newSession(createClock(), 'unknown'), RangeError);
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
    assert.equal(started.data.tournament.nextHandNumber, 28);
    assert.equal(started.data.tournament.heroPosition, 'CO');
  });

  test('a task does not start from a different page or twice', () => {
    const clock = createClock();
    const started = beginCurrentTask(newSession(clock), clock.next());
    assert.equal(beginCurrentTask(started, clock.next()), started);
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

  test('a tap on 「重要」 is a user action; system keyboard input is a key press', () => {
    const clock = createClock();
    const afterFold = doFoldTask(newSession(clock), clock);
    let state = tap(beginCurrentTask(afterFold, clock.next()), clock, openNewDraft);
    state = tap(state, clock, (current) => toggleImportant(current));
    state = typeKeys(state, clock, ['A', 'K', 'o']);
    state = countSystemKeyPress(state, clock.next());
    state = syncDraftText(state, 'AKo 紧', 5);
    state = tap(state, clock, saveDraft);
    const row = state.test.rows[1];
    assert.deepEqual([row.userActions, row.typedFields, row.keyPresses], [4, 1, 4]);
    assert.equal(row.resultText, 'AKo 紧');
    assert.equal(row.matchesExpected, false);
    assert.equal(state.data.tournament.records.at(-1).isImportant, true);
  });

  test('a one-tap record during a T09 task ends the task, but it does not agree with the expected result', () => {
    const clock = createClock();
    const afterFold = doFoldTask(newSession(clock), clock);
    const started = beginCurrentTask(afterFold, clock.next());
    const state = tap(started, clock, (current, nowMs) => tapOneTapButton(current, RECORD_KIND.SKIP, nowMs));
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

describe('a stop before the save (Part 2, section 4.3)', () => {
  test('the back control with text auto-saves a pending hand and records "stopped"', () => {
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
    assert.equal(state.data.tournament.continuationHandNumber, 28);
    assert.equal(state.data.tournament.counts.pending, 4);
    assert.equal(pageOf(state), 'task');
  });

  test('the back control with an empty box saves nothing and does not move the position', () => {
    const clock = createClock();
    const free = startFreeSession(SITUATION_ID.IN_PROGRESS);
    const state = leaveDraft(openNewDraft(free, clock.next()), clock.next());
    assert.equal(pageOf(state), 'P06');
    assert.equal(state.data.tournament.records.length, free.data.tournament.records.length);
    assert.equal(state.data.tournament.heroPosition, free.data.tournament.heroPosition);
  });

  test('「继续」 opens the auto-saved text, and the save does not move the position again', () => {
    const clock = createClock();
    const opened = typeKeys(openNewDraft(startFreeSession(SITUATION_ID.IN_PROGRESS), clock.next()), clock, ['A', 'K', 'o']);
    const left = leaveDraft(opened, clock.next());
    const continued = openContinuationDraft(left);
    assert.equal(pageOf(continued), 'P07');
    assert.equal(continued.draft.text, 'AKo');
    assert.equal(continued.draft.caret, 3);
    assert.equal(continued.data.tournament.continuationHandNumber, null);
    const saved = saveDraft(typeKeys(continued, clock, ['r', '3', 'k']), clock.next());
    assert.equal(pageOf(saved), 'P06');
    assert.equal(saved.data.tournament.records.at(-1).text, 'AKo r3k');
    assert.equal(saved.data.tournament.heroPosition, left.data.tournament.heroPosition);
    assert.equal(saved.data.tournament.nextHandNumber, left.data.tournament.nextHandNumber);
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
    assert.equal(recovered.data.tournament.continuationHandNumber, 28);
    assert.equal(pageOf(recovered), 'task');
  });

  test('a reload in P07 of the free mode shows P06 with the continuation bar', () => {
    const clock = createClock();
    const state = typeKeys(openNewDraft(startFreeSession(SITUATION_ID.IN_PROGRESS), clock.next()), clock, ['Q', 'Q']);
    const recovered = recoverAfterReload(state);
    assert.equal(pageOf(recovered), 'P06');
    assert.equal(recovered.data.tournament.records.at(-1).text, 'QQ');
    assert.equal(recovered.data.tournament.continuationHandNumber, 28);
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
    const folded = tapOneTapButton(free, RECORD_KIND.FOLD, clock.next());
    assert.equal(folded.data.tournament.nextHandNumber, 29);
    const reset = resetFreeSession(navigateTo(folded, createRoute('P10')));
    assert.equal(reset.data.tournament.nextHandNumber, 28);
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
    assert.equal(isValidAppState({ ...createInitialAppState(), trail: [{ page: 'P99', param: null }] }), false);
    assert.equal(isValidAppState({ ...startFreeSession(SITUATION_ID.IN_PROGRESS), data: null }), false);
    assert.equal(isValidAppState({ ...startFreeSession(SITUATION_ID.IN_PROGRESS), trail: [createRoute('P07')] }), false);
    assert.equal(isValidAppState({ ...createInitialAppState(), mode: 'test', test: null }), false);
    const session = newSession(createClock());
    assert.equal(isValidAppState({ ...session, test: { ...session.test, taskIds: ['T99-unknown'] } }), false);
  });
});
