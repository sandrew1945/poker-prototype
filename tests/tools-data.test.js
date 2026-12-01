import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { APP_EVENT, createAppEvent } from '../js/app-events.js';
import {
  CONDITION_ID, conditionValue, defaultConditions, isNetworkOn, NETWORK, normalizeConditions, withCondition,
} from '../js/conditions.js';
import { TIMER_START } from '../js/measurement.js';
import { isValidRoute } from '../js/navigation.js';
import {
  availableTestSets, findTestSet, matchesExpected, TEST_SETS, TEST_TASKS, testTasksOfSet,
} from '../js/session-plan.js';
import { createSessionData, isKnownSituation } from '../js/situations.js';
import { applyChanges, groupStates, STATE_LIST } from '../js/state-list.js';

describe('the tool "State list"', () => {
  test('has the six states of the status bar in one group', () => {
    const groups = groupStates();
    assert.deepEqual(groups.map((group) => group.title), ['Status bar']);
    assert.deepEqual(groups[0].states.map((state) => state.stateId), ['SB-1', 'SB-2', 'SB-5', 'SB-6', 'SB-7', 'SB-8']);
  });

  test('each state is data with a known route, a known situation, and changes that apply', () => {
    for (const state of STATE_LIST) {
      assert.ok(isValidRoute(state.route), state.stateId);
      assert.ok(isKnownSituation(state.situationId), state.stateId);
      assert.doesNotThrow(() => applyChanges(createSessionData(state.situationId), state.changes), state.stateId);
    }
  });

  test('a later card can add a state with data only', () => {
    const extra = { stateId: 'P10-F', name: 'No snapshot', group: 'P10', route: { page: 'P10', param: null } };
    const groups = groupStates([...STATE_LIST, { ...extra, situationId: 'in-progress', conditions: {}, changes: [] }]);
    assert.deepEqual(groups.map((group) => group.title), ['Status bar', 'P10 Chips']);
  });

  test('the data changes apply to a copy', () => {
    const data = createSessionData('in-progress');
    const changed = applyChanges(data, [{ path: 'tournament.clock.status', value: 'break' }]);
    assert.equal(changed.tournament.clock.status, 'break');
    assert.equal(data.tournament.clock.status, 'running');
    assert.throws(() => applyChanges(data, [{ path: 'tournament.missing.field', value: 1 }]), RangeError);
  });
});

describe('the conditions', () => {
  test('the condition "Network" has the values on and off; the default is on', () => {
    assert.deepEqual(defaultConditions(), { network: NETWORK.ON });
    assert.equal(isNetworkOn(defaultConditions()), true);
    assert.equal(isNetworkOn(withCondition(defaultConditions(), CONDITION_ID.NETWORK, NETWORK.OFF)), false);
  });

  test('values that are not known are not used', () => {
    assert.deepEqual(normalizeConditions({ network: 'slow', other: 'x' }), { network: NETWORK.ON });
    assert.deepEqual(normalizeConditions(null), { network: NETWORK.ON });
    assert.equal(conditionValue({ network: NETWORK.OFF }, CONDITION_ID.NETWORK), NETWORK.OFF);
    assert.throws(() => conditionValue({}, 'battery'), RangeError);
  });
});

describe('the test tasks and the test sets', () => {
  test('each test task is complete data', () => {
    for (const task of TEST_TASKS) {
      assert.match(task.taskId, /^T(0[1-9]|1[0-7])$/, task.id);
      assert.ok(task.name && task.variant && task.instruction, task.id);
      assert.ok(isKnownSituation(task.situationId), task.id);
      assert.ok(isValidRoute(task.startRoute), task.id);
      assert.ok(Object.values(TIMER_START).includes(task.timerStart), task.id);
      assert.ok(task.endEvents.length > 0, task.id);
      assert.ok([...task.endEvents, ...task.stopEvents].every((type) => Object.values(APP_EVENT).includes(type)), task.id);
    }
    assert.equal(new Set(TEST_TASKS.map((task) => task.id)).size, TEST_TASKS.length);
  });

  test('only the sets "All tasks" and "Path 2" show, because the prototype has only T08 and T09', () => {
    assert.deepEqual(availableTestSets().map((set) => set.name), ['All tasks', 'Path 2']);
    assert.deepEqual(TEST_SETS.map((set) => set.name), ['All tasks', 'Path 1', 'Path 2', 'Path 3', 'Path 4']);
  });

  test('a path shows when a later card adds a test task for each of its tasks', () => {
    const t02 = { ...TEST_TASKS[0], id: 'T02-scan', taskId: 'T02' };
    const t04 = { ...TEST_TASKS[0], id: 'T04-auto', taskId: 'T04' };
    const names = availableTestSets([...TEST_TASKS, t02, t04]).map((set) => set.name);
    assert.deepEqual(names, ['All tasks', 'Path 2', 'Path 3']);
    const all = testTasksOfSet(findTestSet('all'), [t04, ...TEST_TASKS, t02]);
    assert.deepEqual(all.map((task) => task.taskId), ['T02', 'T04', 'T08', 'T09', 'T09', 'T09']);
  });

  test('"Path 2" has T08 first, then the three T09 tasks', () => {
    assert.deepEqual(testTasksOfSet(findTestSet('path-2')).map((task) => task.id), [
      'T08-fold', 'T09-example-1', 'T09-example-2', 'T09-example-3',
    ]);
  });

  test('the expected result compares the event type and each expected detail', () => {
    const [t08, t09] = TEST_TASKS;
    assert.equal(matchesExpected(t08, createAppEvent(APP_EVENT.ONE_TAP_RECORDED, { kind: 'fold' })), true);
    assert.equal(matchesExpected(t08, createAppEvent(APP_EVENT.ONE_TAP_RECORDED, { kind: 'skip' })), false);
    assert.equal(matchesExpected(t09, createAppEvent(APP_EVENT.HAND_SAVED, { text: t09.reference })), true);
    assert.equal(matchesExpected(t09, createAppEvent(APP_EVENT.HAND_SAVED, { text: 'AKo' })), false);
    assert.equal(matchesExpected({ ...t09, expected: null }, createAppEvent(APP_EVENT.HAND_SAVED, { text: 'AKo' })), null);
  });
});
