import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { APP_EVENT, createAppEvent } from '../js/app-events.js';
import {
  AI_RESULT, CAMERA, CLOCK_SCAN, CONDITION_ID, conditionValue, defaultConditions, isNetworkOn, NETWORK, normalizeConditions, OUTSIDE_SHARE,
  SIGN_IN, STORAGE, withCondition,
} from '../js/conditions.js';
import { handListViewOf, isValidHandListView } from '../js/hand-list-view.js';
import { TIMER_START } from '../js/measurement.js';
import { isValidRoute } from '../js/navigation.js';
import {
  availableTestSets, findTestSet, matchesExpected, TEST_SETS, TEST_TASKS, testTasksOfSet,
} from '../js/session-plan.js';
import { createSessionData, isKnownSituation } from '../js/situations.js';
import { applyChanges, groupStates, STATE_LIST } from '../js/state-list.js';

describe('the tool "State list"', () => {
  test('has the 14 states of the new drafts of P05 (Part 1, section 7.3)', () => {
    const p05 = groupStates()[4];
    assert.equal(p05.title, 'P05 Table and position');
    assert.deepEqual(p05.states.map((state) => state.stateId), [
      'P05-Q', 'P05-C', 'P05-I', 'P05-J', 'P05-K', 'P05-D', 'P05-F', 'P05-G', 'P05-H', 'P05-L', 'P05-M', 'P05-N', 'P05-O', 'P05-P',
    ]);
  });

  test('has the states of P01 to P05, the status bar, P06, P08 to P10, the save-failed notice of M8-01, P11, and P12', () => {
    const groups = groupStates().slice(5);
    assert.deepEqual(groups.map((group) => group.title), [
      'Status bar', 'P06 Quick input', 'P08 Hand detail', 'P09 History',
      'P10 Chips', 'M8-01 Save failed (no page of its own)', 'P11 AI hand review', 'P12 Stage review', 'P13 Friends', 'P14 Chat',
      'P15 Hand card and share', 'P17 Read-only share page', 'P18 Tournament review', 'P19 Result card and message',
    ]);
    assert.deepEqual(groups[0].states.map((state) => state.stateId), ['SB-1', 'SB-2', 'SB-5', 'SB-8', 'SB-9', 'SB-10', 'SB-11', 'L5-5s']);
    assert.deepEqual(groups[1].states.map((state) => state.stateId), [
      'P06-I', 'P06-J', 'P06-K', 'P06-L', 'P06-M', 'P06-N', 'P06-O', 'P06-P', 'P06-Q', 'P06-R', 'P06-S', 'P06-T',
      'P06-U', 'P06-V', 'P06-W', 'P06-X', 'P06-Y', 'P06-Z',
    ]);
    assert.equal(STATE_LIST.some((state) => state.stateId.startsWith('P07') || state.route.page === 'P07'), false);
    assert.deepEqual(groups[2].states.map((state) => state.stateId), [
      'P08-A', 'P08-D', 'P08-E', 'P08-F', 'P08-H', 'P08-I', 'P08-J', 'P08-K', 'P08-L', 'P08-M', 'P08-N', 'P08-P',
      'P08-R', 'P08-S', 'P08-T', 'P08-U', 'P08-V', 'P08-W', 'P08-X', 'P08-Y', 'P08-Z', 'P08-AA', 'P08-AB', 'P08-AC',
    ]);
    assert.deepEqual(groups[3].states.map((state) => state.stateId), [
      'P09-G', 'P09-H', 'P09-I', 'P09-J', 'P09-K', 'P09-L', 'P09-M', 'P09-N', 'P09-F',
    ]);
    assert.deepEqual(groups[4].states.map((state) => state.stateId), [
      'P10-J', 'P10-K', 'P10-L', 'P10-M', 'P10-N', 'P10-D', 'P10-E', 'P10-H', 'P10-F', 'P10-I', 'P10-G',
    ]);
    assert.deepEqual(groups[5].states.map((state) => state.stateId), ['SF-1', 'SF-2']);
  });

  test('has the 26 states of the new drafts of P11 and P12 (Part 3, section 5.3)', () => {
    const [p11, p12] = groupStates().slice(11);
    assert.deepEqual(p11.states.map((state) => state.stateId), [
      'P11-L', 'P11-M', 'P11-N', 'P11-O', 'P11-P', 'P11-Q', 'P11-D', 'P11-E', 'P11-F', 'P11-G', 'P11-H', 'P11-J', 'P11-K',
    ]);
    assert.deepEqual(p12.states.map((state) => state.stateId), [
      'P12-M', 'P12-N', 'P12-O', 'P12-D', 'P12-E', 'P12-P', 'P12-Q', 'P12-R', 'P12-G', 'P12-H', 'P12-I', 'P12-K', 'P12-L',
    ]);
  });

  test('has the 24 states of the new drafts of P01, P02, and P03 (Part 1, section 7.3)', () => {
    const [p01, p02, p03] = groupStates();
    assert.deepEqual([p01.title, p02.title, p03.title], ['P01 Account', 'P02 Tournament list', 'P03 Tournament information']);
    assert.deepEqual(p01.states.map((state) => state.stateId), ['P01-A', 'P01-C', 'P01-F', 'P01-B', 'P01-D', 'P01-E']);
    assert.deepEqual(p02.states.map((state) => state.stateId), ['P02-A', 'P02-B', 'P02-C', 'P02-D', 'P02-E', 'P02-F']);
    assert.deepEqual(p03.states.map((state) => state.stateId), [
      'P03-A', 'P03-J', 'P03-K', 'P03-L', 'P03-D', 'P03-M', 'P03-N', 'P03-H', 'P03-O', 'P03-E', 'P03-I', 'P03-G',
    ]);
  });

  test('has the 26 states of the new drafts of P04 (Part 1, section 7.3)', () => {
    const p04 = groupStates()[3];
    assert.equal(p04.title, 'P04 Clock and structure');
    assert.deepEqual(p04.states.map((state) => state.stateId), [
      'P04-A', 'P04-F', 'P04-B', 'P04-J', 'P04-K', 'P04-L', 'P04-G', 'P04-H', 'P04-I', 'P04-AA', 'P04-AB', 'P04-AC',
      'P04-C', 'P04-U', 'P04-V', 'P04-Q', 'P04-Y', 'P04-X', 'P04-Z', 'P04-W', 'P04-O', 'P04-P', 'P04-R', 'P04-E', 'P04-S', 'P04-T',
    ]);
  });

  test('each state is data with a known route, a known situation, and changes that apply', () => {
    for (const state of STATE_LIST) {
      assert.ok(isValidRoute(state.route), state.stateId);
      assert.ok(isKnownSituation(state.situationId), state.stateId);
      assert.doesNotThrow(() => applyChanges(createSessionData(state.situationId), state.changes), state.stateId);
    }
  });

  test('has the 25 states of the drafts of P18 and P19 that apply (Part 3, section 5.3)', () => {
    const [p18, p19] = groupStates().slice(17);
    assert.deepEqual(p18.states.map((state) => state.stateId), [
      'P18-K', 'P18-L', 'P18-D', 'P18-M', 'P18-E', 'P18-F', 'P18-G', 'P18-N', 'P18-O', 'P18-I', 'P18-P',
    ]);
    assert.deepEqual(p19.states.map((state) => state.stateId), [
      'P19-J', 'P19-C', 'P19-P', 'P19-D', 'P19-K', 'P19-M', 'P19-N', 'P19-O', 'P19-E', 'P19-L', 'P19-Q', 'P19-G', 'P19-H', 'P19-R',
    ]);
  });

  test('has the 26 states of the drafts of P15 and P17 that apply (Part 3, section 5.3), and no state of P16 (POKER-47)', () => {
    const [p15, p17] = groupStates().slice(15);
    assert.equal(p15.title, 'P15 Hand card and share');
    assert.deepEqual(p15.states.map((state) => state.stateId), [
      'P15-P', 'P15-Q', 'P15-R', 'P15-D', 'P15-E', 'P15-AA', 'P15-F', 'P15-Z', 'P15-H', 'P15-AB', 'P15-AC', 'P15-AD',
      'P15-S', 'P15-J', 'P15-K', 'P15-T', 'P15-U', 'P15-V', 'P15-W', 'P15-X', 'P15-Y', 'P15-M',
    ]);
    assert.equal(p17.title, 'P17 Read-only share page');
    assert.deepEqual(p17.states.map((state) => state.stateId), ['P17-A', 'P17-B', 'P17-D', 'P17-C']);
    assert.equal(STATE_LIST.some((state) => state.group === 'P16' || state.stateId.startsWith('P16') || state.route.page === 'P16'), false);
  });

  test('the data changes apply to a copy', () => {
    const data = createSessionData('in-progress');
    const changed = applyChanges(data, [{ path: 'tournament.clock.status', value: 'break' }]);
    assert.equal(changed.tournament.clock.status, 'break');
    assert.equal(data.tournament.clock.status, 'running');
    assert.throws(() => applyChanges(data, [{ path: 'tournament.missing.field', value: 1 }]), RangeError);
  });

  test('a change can add an item to a list or remove one', () => {
    const data = createSessionData('in-progress');
    const inserted = applyChanges(data, [{ path: 'tournament.records', insertAt: 12, value: { handNumber: 28 } }]);
    assert.deepEqual(inserted.tournament.records.slice(11, 14).map((record) => record.handNumber), [12, 28, 13]);
    const removed = applyChanges(data, [{ path: 'tournament.records', removeAt: 26 }]);
    assert.equal(removed.tournament.records.length, 26);
    assert.equal(removed.tournament.records.at(-1).handNumber, 26);
    assert.equal(data.tournament.records.length, 27);
    assert.throws(() => applyChanges(data, [{ path: 'tournament.records', removeAt: 27 }]), RangeError);
    assert.throws(() => applyChanges(data, [{ path: 'tournament.counts', insertAt: 0, value: 1 }]), RangeError);
  });
});

describe('the conditions', () => {
  test('the condition "Network" has the values on and off; the default is on', () => {
    assert.deepEqual(defaultConditions(), {
      network: NETWORK.ON,
      storage: STORAGE.AVAILABLE,
      signIn: SIGN_IN.SUCCEEDS,
      clockScan: CLOCK_SCAN.RESULT,
      aiResult: AI_RESULT.RESULT,
      camera: CAMERA.ALLOWED,
      outsideShare: OUTSIDE_SHARE.SUCCEEDS,
    });
    assert.equal(isNetworkOn(defaultConditions()), true);
    assert.equal(isNetworkOn(withCondition(defaultConditions(), CONDITION_ID.NETWORK, NETWORK.OFF)), false);
  });

  test('the condition "Phone storage" has the values available and full; the default is available (M8-01-R7)', () => {
    const full = withCondition(defaultConditions(), CONDITION_ID.STORAGE, STORAGE.FULL);
    assert.equal(conditionValue(full, CONDITION_ID.STORAGE), STORAGE.FULL);
    assert.equal(conditionValue(defaultConditions(), CONDITION_ID.STORAGE), STORAGE.AVAILABLE);
    assert.throws(() => withCondition(defaultConditions(), CONDITION_ID.STORAGE, 'half'), RangeError);
  });

  test('values that are not known are not used', () => {
    const defaults = {
      network: NETWORK.ON,
      storage: STORAGE.AVAILABLE,
      signIn: SIGN_IN.SUCCEEDS,
      clockScan: CLOCK_SCAN.RESULT,
      aiResult: AI_RESULT.RESULT,
      camera: CAMERA.ALLOWED,
      outsideShare: OUTSIDE_SHARE.SUCCEEDS,
    };
    assert.deepEqual(normalizeConditions({ network: 'slow', other: 'x' }), defaults);
    assert.deepEqual(normalizeConditions(null), defaults);
    assert.equal(conditionValue({ network: NETWORK.OFF }, CONDITION_ID.NETWORK), NETWORK.OFF);
    assert.throws(() => conditionValue({}, 'battery'), RangeError);
  });
});

describe('the test tasks and the test sets', () => {
  test('each test task is complete data', () => {
    for (const task of TEST_TASKS) {
      assert.match(task.taskId, /^(T(0[1-9]|1[0-7])(-[a-z]+)?|M2-10-sheet|M7-01-nickname|M7-02-message)$/, task.id);
      assert.equal(typeof task.isInPaths, 'boolean', task.id);
      assert.ok([...task.startEvents].every((type) => Object.values(APP_EVENT).includes(type)), task.id);
      assert.equal(task.startEvents.length > 0, task.timerStart === TIMER_START.START_EVENT, task.id);
      assert.ok(task.name && task.variant && task.instruction, task.id);
      assert.ok(isKnownSituation(task.situationId), task.id);
      assert.ok(isValidRoute(task.startRoute), task.id);
      assert.ok(Object.values(TIMER_START).includes(task.timerStart), task.id);
      assert.ok(task.endEvents.length > 0, task.id);
      assert.ok([...task.endEvents, ...task.stopEvents].every((type) => Object.values(APP_EVENT).includes(type)), task.id);
      assert.ok(task.startHandList === undefined || isValidHandListView(handListViewOf(task.startHandList)), task.id);
    }
    assert.equal(new Set(TEST_TASKS.map((task) => task.id)).size, TEST_TASKS.length);
  });

  test('the sets "All tasks" and "Path 1" to "Path 4" show (card POKER-35 added T14 and T15)', () => {
    assert.deepEqual(availableTestSets().map((set) => set.name), ['All tasks', 'Path 1', 'Path 2', 'Path 3', 'Path 4']);
    assert.deepEqual(TEST_SETS.map((set) => set.name), ['All tasks', 'Path 1', 'Path 2', 'Path 3', 'Path 4']);
  });

  test('a path shows only when the prototype has a test task for each of its tasks', () => {
    const withoutT05 = TEST_TASKS.filter((task) => task.taskId !== 'T05');
    assert.deepEqual(availableTestSets(withoutT05).map((set) => set.name), ['All tasks', 'Path 2', 'Path 3', 'Path 4']);
    const withoutT15 = TEST_TASKS.filter((task) => task.taskId !== 'T15');
    assert.deepEqual(availableTestSets(withoutT15).map((set) => set.name), ['All tasks', 'Path 1', 'Path 2', 'Path 3']);
  });

  test('"Path 4" records a hand and shares it (T14), then shares outside (T15) (Part 3, section 5.2)', () => {
    const tasks = testTasksOfSet(findTestSet('path-4'));
    assert.deepEqual(tasks.map((task) => [task.id, task.startRoute.page, task.startRoute.param, task.timeLimitSeconds]), [
      ['T14-after-record', 'P06', null, null],
      ['T15-system-share', 'P08', '19', null],
    ]);
    assert.deepEqual(tasks.map((task) => task.stopEvents), [
      [APP_EVENT.HAND_INPUT_LEFT, APP_EVENT.SHARE_PAGE_LEFT], [APP_EVENT.SHARE_PAGE_LEFT],
    ]);
  });

  test('T14 from the hand detail has the time limit of 30 seconds (D8, M7-04-R12); T15 has none', () => {
    const limitOf = (id) => TEST_TASKS.find((task) => task.id === id).timeLimitSeconds;
    assert.deepEqual([limitOf('T14-send'), limitOf('T15-copy-link'), limitOf('T15-system-share')], [30, null, null]);
  });

  test('no text of a task names "Skip", "Record hand", P07, or "Is this hand over?" (card POKER-71)', () => {
    for (const task of TEST_TASKS) {
      assert.doesNotMatch(`${task.name} ${task.variant} ${task.instruction}`, /\bSkip\b|Record hand|P07|Is this hand over/, task.id);
      assert.notEqual(task.startRoute.page, 'P07', task.id);
    }
  });

  test('no test task is about the export: the export is not in the product (card POKER-47)', () => {
    assert.equal(TEST_TASKS.some((task) => task.id === 'M8-02-export' || task.taskId.startsWith('M8-')), false);
    assert.equal(TEST_TASKS.some((task) => task.startRoute.page === 'P16'), false);
    assert.equal(TEST_TASKS.some((task) => /export|Save to Files/i.test(`${task.name} ${task.variant} ${task.instruction}`)), false);
  });

  test('"All tasks" has the 35 test tasks: T01 to T17 in their order, then the tasks with an ID of the prototype', () => {
    const tasks = testTasksOfSet(findTestSet('all'));
    assert.deepEqual(tasks.map((task) => task.id), [
      'T01-default', 'T01-buy-in-chips', 'T02-scan', 'T03-structure', 'T03-not-in-structure', 'T04-next-level',
      'T04-after-end', 'T05-setup', 'T06-bust', 'T06-seat-filled', 'T07-bar', 'T07-page', 'T08-fold',
      'T09-example-1', 'T09-example-2', 'T09-example-3', 'T10-continue', 'T10-in-place',
      'T10-shorthand', 'T10-past-hand', 'T10-not-recorded', 'T11-snapshot', 'T12-review', 'T12-missing', 'T13-generate',
      'T14-send', 'T14-after-record', 'T15-system-share', 'T15-copy-link', 'T16-generate', 'T17-generate',
      'M2-10-sheet', 'M7-01-nickname', 'M7-02-message', 'T08-cards',
    ]);
    // Each PRD task T01 to T17 has a test task, but the automatic change of the Level (T04 has "Next level" only).
    const prdTaskIds = new Set(tasks.map((task) => task.taskId).filter((taskId) => /^T\d{2}$/.test(taskId)));
    assert.deepEqual([...prdTaskIds], Array.from({ length: 17 }, (_, index) => `T${String(index + 1).padStart(2, '0')}`));
  });

  test('T16 and T17 start on P03 of the ended tournament, have no time limit, and stop at the back control (Part 3, 5.2)', () => {
    const tasks = TEST_TASKS.filter((task) => task.taskId === 'T16' || task.taskId === 'T17');
    assert.deepEqual(tasks.map((task) => [task.id, task.startRoute.page, task.startRoute.param, task.situationId, task.timeLimitSeconds]), [
      ['T16-generate', 'P03', 'tournament-2026-11-28', 'ended', null],
      ['T17-generate', 'P03', 'tournament-2026-11-28', 'ended', null],
    ]);
    assert.deepEqual(tasks.map((task) => [task.endEvents, task.stopEvents]), [
      [[APP_EVENT.TOURNAMENT_REVIEW_SHOWN], [APP_EVENT.TOURNAMENT_REVIEW_LEFT]],
      [[APP_EVENT.POST_MESSAGE_SHOWN], [APP_EVENT.RESULT_CARD_LEFT]],
    ]);
  });

  test('the friend request and the text message start at their pages and have no time limit (card POKER-34)', () => {
    const tasks = TEST_TASKS.filter((task) => task.taskId.startsWith('M7-'));
    assert.deepEqual(tasks.map((task) => [task.id, task.startRoute.page, task.situationId, task.isInPaths, task.timeLimitSeconds]), [
      ['M7-01-nickname', 'P02', 'ended', false, null],
      ['M7-02-message', 'P13', 'in-progress', false, null],
    ]);
    assert.deepEqual(tasks.map((task) => task.endEvents), [[APP_EVENT.FRIEND_REQUEST_SENT], [APP_EVENT.CHAT_MESSAGE_SENT]]);
  });

  test('T12 and T13 start at their entries, have no time limit, and stop when the player leaves the page (Part 3, 5.2)', () => {
    const tasks = TEST_TASKS.filter((task) => task.taskId === 'T12' || task.taskId === 'T13');
    assert.deepEqual(tasks.map((task) => [task.id, task.startRoute.page, task.startRoute.param, task.situationId]), [
      ['T12-review', 'P08', '19', 'in-progress'],
      ['T12-missing', 'P08', '28', 'in-progress'],
      ['T13-generate', 'P06', null, 'break'],
    ]);
    for (const task of tasks) {
      assert.equal(task.timeLimitSeconds, null, task.id);
      assert.equal(task.timerStart, TIMER_START.FIRST_ACTION, task.id);
    }
    assert.deepEqual(tasks.map((task) => task.stopEvents), [
      [APP_EVENT.AI_REVIEW_LEFT], [APP_EVENT.AI_REVIEW_LEFT], [APP_EVENT.STAGE_REVIEW_LEFT],
    ]);
  });

  test('"Path 1" has its four tasks: T01, T02, T05, and T09 (main page, section 9.2)', () => {
    assert.deepEqual(testTasksOfSet(findTestSet('path-1')).map((task) => task.id), ['T01-default', 'T02-scan', 'T05-setup', 'T09-example-1']);
  });

  test('the tasks of P05 start on P06, have no time limit, and stop when the player leaves P05', () => {
    for (const task of TEST_TASKS.filter((candidate) => /^T0[567]$/.test(candidate.taskId))) {
      assert.equal(task.startRoute.page, 'P06', task.id);
      assert.equal(task.timeLimitSeconds, null, task.id);
      assert.deepEqual(task.stopEvents, [APP_EVENT.TABLE_PAGE_LEFT], task.id);
      assert.doesNotThrow(() => applyChanges(createSessionData(task.situationId), task.startChanges), task.id);
    }
  });

  test('"Path 3" has T02 and T04 with "Next level" (main page, section 9.2; Part 1, section 7.2)', () => {
    assert.deepEqual(testTasksOfSet(findTestSet('path-3')).map((task) => task.id), ['T02-scan', 'T04-next-level']);
  });

  test('the tasks of P04 start on P06, have no time limit, and stop when the player leaves P04', () => {
    for (const task of TEST_TASKS.filter((candidate) => /^(T0[234]|M2-10)/.test(candidate.taskId))) {
      assert.equal(task.startRoute.page, 'P06', task.id);
      assert.equal(task.timeLimitSeconds, null, task.id);
      assert.deepEqual(task.stopEvents, [APP_EVENT.CLOCK_PAGE_LEFT], task.id);
      assert.doesNotThrow(() => applyChanges(createSessionData(task.situationId), task.startChanges), task.id);
    }
  });

  test('T11 has the time limit of 30 seconds (decision D8); the T10 tasks have no limit (P2-C22)', () => {
    const limits = Object.fromEntries(TEST_TASKS.map((task) => [task.id, task.timeLimitSeconds]));
    assert.equal(limits['T11-snapshot'], 30);
    assert.deepEqual([limits['T10-in-place'], limits['T10-shorthand'], limits['T10-past-hand']], [null, null, null]);
  });

  test('"Path 2" has T08 and T09 with example hand 1 (Part 2, section 4.3)', () => {
    assert.deepEqual(testTasksOfSet(findTestSet('path-2')).map((task) => task.id), ['T08-fold', 'T09-example-1']);
  });

  test('a task of the prototype is only in "All tasks"', () => {
    const path1 = testTasksOfSet(findTestSet('path-1'));
    // T01 with a Buy-in and starting chips is only in "All tasks"; Path 1 has T01 with the default values.
    assert.ok(!path1.some((task) => task.id === 'T01-buy-in-chips'));
  });

  test('T01 starts on P02 of the situation "Ended" and has no time limit (Part 1, section 7.2)', () => {
    for (const task of TEST_TASKS.filter((candidate) => candidate.taskId === 'T01')) {
      assert.equal(task.situationId, 'ended', task.id);
      assert.equal(task.startRoute.page, 'P02', task.id);
      assert.equal(task.timeLimitSeconds, null, task.id);
      assert.deepEqual(task.endEvents, [APP_EVENT.TOURNAMENT_STARTED], task.id);
    }
    const [withValues] = TEST_TASKS.filter((task) => task.id === 'T01-buy-in-chips');
    assert.equal(matchesExpected(withValues, createAppEvent(APP_EVENT.TOURNAMENT_STARTED, { buyIn: 500, startChips: 20000 })), true);
    assert.equal(matchesExpected(withValues, createAppEvent(APP_EVENT.TOURNAMENT_STARTED, { buyIn: 500, startChips: null })), false);
  });

  test('the expected result compares the event type and each expected detail', () => {
    const [t08, t09] = TEST_TASKS;
    assert.equal(matchesExpected(t08, createAppEvent(APP_EVENT.ONE_TAP_RECORDED, { kind: 'fold' })), true);
    assert.equal(matchesExpected(t08, createAppEvent(APP_EVENT.ONE_TAP_RECORDED, { kind: 'hand' })), false);
    assert.equal(matchesExpected(t09, createAppEvent(APP_EVENT.HAND_SAVED, { text: t09.reference })), true);
    assert.equal(matchesExpected(t09, createAppEvent(APP_EVENT.HAND_SAVED, { text: 'AKo' })), false);
    assert.equal(matchesExpected({ ...t09, expected: null }, createAppEvent(APP_EVENT.HAND_SAVED, { text: 'AKo' })), null);
    const t11 = TEST_TASKS.find((task) => task.id === 'T11-snapshot');
    assert.equal(matchesExpected(t11, createAppEvent(APP_EVENT.SNAPSHOT_SAVED, { chips: 21300 })), true);
    assert.equal(matchesExpected(t11, createAppEvent(APP_EVENT.SNAPSHOT_SAVED, { chips: 21000 })), false);
    const inPlace = TEST_TASKS.find((task) => task.id === 'T10-in-place');
    assert.equal(matchesExpected(inPlace, createAppEvent(APP_EVENT.RESULT_ADDED, { recordId: 26, outcome: 'lost' })), true);
  });
});
