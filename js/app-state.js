/**
 * The state of the prototype and its transitions. All functions are pure:
 * each takes a state and returns a new state. The page code (app.js) keeps
 * the state, saves it in the browser, and shows it.
 *
 * Shape of the state:
 * - mode: null (no session), "free", or "test".
 * - situationId and data: the sample situation and the session copy of its data.
 * - conditions: the simulated conditions, for example { network: "on" }.
 * - trail: the routes from which the player came, the current route last.
 * - draft: the input of the page P07, or null.
 * - test: the test session, or null.
 *
 * Sources: "Poker PRD Part 2", M4-04, M4-09, and section 4.3 (the interruption
 * rules), and the measurement rules of the card POKER-13.
 */
import { APP_EVENT, createAppEvent, oneTapResultText } from './app-events.js';
import { conditionValue, defaultConditions, normalizeConditions, withCondition } from './conditions.js';
import { isObject } from './data-utils.js';
import {
  createEntry, findKey, isBlankText, pressKey, removeSelection, replaceEntryText, textForSave,
} from './keyboard.js';
import { clockTimeText } from './labels.js';
import { addKeyPress, addTap, startMeasurement } from './measurement.js';
import {
  createRoute, currentRoute, HOME_ROUTE, isValidTrail, popRoute, pushRoute, RESULTS_ROUTE, routesEqual, TASK_ROUTE,
} from './navigation.js';
import { findAppPage, isAppPageId, PAGE_ID, TOOL_PAGE_ID } from './page-map.js';
import { buildTaskRow, TASK_RESULT } from './results.js';
import { findTestSet, findTestTask, matchesExpected, testTasksOfSet } from './session-plan.js';
import { activeTournament, createSessionData, findSituation, isKnownSituation } from './situations.js';
import { applyChanges } from './state-list.js';
import {
  buildHandContext, clearContinuation, findRecord, recordOneTap, saveNewHand, undoLastOneTap, updateHand,
} from './tournament.js';

export const STATE_VERSION = 2;

export const MODE = Object.freeze({ FREE: 'free', TEST: 'test' });

/** The ID of the only typed field of P07: the shorthand box. */
export const SHORTHAND_FIELD_ID = 'shorthand';

const HAND_INPUT_ROUTE = createRoute(PAGE_ID.HAND_INPUT);

/**
 * Makes the state at the first start: the home page of the prototype.
 * @returns {object} the state
 */
export function createInitialAppState() {
  return {
    version: STATE_VERSION,
    mode: null,
    situationId: null,
    data: null,
    conditions: defaultConditions(),
    trail: [HOME_ROUTE],
    draft: null,
    test: null,
  };
}

// ---- Navigation ------------------------------------------------------------

/**
 * Gives the current route.
 * @param {object} state - the state
 * @returns {{ page: string, param: string | null }} the route
 */
export function currentPageRoute(state) {
  return currentRoute(state.trail);
}

/**
 * Opens a page. The current page goes into the trail.
 * @param {object} state - the state
 * @param {object} route - the route of the page
 * @returns {object} the new state
 */
export function navigateTo(state, route) {
  return { ...state, trail: pushRoute(state.trail, route) };
}

/**
 * The back control: goes to the page from which the player came. If the
 * player came from no page, it opens the parent page of the page map. On a
 * first-level page of the free mode, it opens the home page of the prototype.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function goBack(state) {
  const trail = popToAvailableRoute(state, state.trail);
  if (trail !== null) {
    return { ...state, trail };
  }
  const route = currentRoute(state.trail);
  const parentId = isAppPageId(route.page) ? findAppPage(route.page).parentId : null;
  if (parentId) {
    return { ...state, trail: [createRoute(parentId)] };
  }
  if (state.mode === MODE.FREE && isAppPageId(route.page)) {
    return navigateTo(state, HOME_ROUTE);
  }
  if (!isAppPageId(route.page) && route.page !== TOOL_PAGE_ID.HOME && state.mode !== MODE.TEST) {
    return { ...state, trail: [HOME_ROUTE] };
  }
  return state;
}

/**
 * Tells if the prototype can show a route in the current state.
 * @param {object} state - the state
 * @param {object} route - the route
 * @returns {boolean} true if the page can show
 */
export function isRouteAvailable(state, route) {
  if (!isAppPageId(route.page)) {
    return isToolRouteAvailable(state, route.page);
  }
  if (!state.data || (state.mode === MODE.TEST && !isMeasuring(state))) {
    return false;
  }
  if (route.page === PAGE_ID.HAND_INPUT) {
    return state.draft !== null && activeTournament(state.data) !== null;
  }
  if (route.page === PAGE_ID.LIVE_MAIN) {
    return activeTournament(state.data) !== null;
  }
  return true;
}

/**
 * Gives the trail at the start of a session: the App pages of the page map
 * before the start page, then the start page. Example: P02, then P06 (rule R1).
 * Thus the back control of the start page and of the browser open the page
 * that the player sees before it in the App.
 * @param {object} state - the state of the new session
 * @param {object} route - the start route
 * @returns {object[]} the trail
 */
export function startTrail(state, route) {
  const parents = [];
  let parentId = isAppPageId(route.page) ? findAppPage(route.page).parentId : null;
  while (parentId) {
    const parentRoute = createRoute(parentId);
    if (isRouteAvailable(state, parentRoute)) {
      parents.unshift(parentRoute);
    }
    parentId = findAppPage(parentId).parentId;
  }
  return [...parents, route];
}

/** Removes the current route and each route before it that cannot show now, for example P07 without a draft. */
function popToAvailableRoute(state, trail) {
  let remaining = trail;
  while (remaining.length > 1) {
    remaining = popRoute(remaining);
    if (isRouteAvailable(state, currentRoute(remaining))) {
      return remaining;
    }
  }
  return null;
}

function isToolRouteAvailable(state, pageId) {
  if (state.mode === MODE.TEST) {
    if (isMeasuring(state)) {
      return false;
    }
    return pageId === TOOL_PAGE_ID.TASK ? currentTask(state) !== null : pageId === TOOL_PAGE_ID.RESULTS;
  }
  return pageId !== TOOL_PAGE_ID.TASK;
}

// ---- Free mode and prototype tools -----------------------------------------

/**
 * Starts the free mode with a sample situation: a new copy of its data.
 * @param {string} situationId - the ID of the situation
 * @returns {object} the state, at the start page of the situation
 */
export function startFreeSession(situationId) {
  const situation = findSituation(situationId);
  const session = { ...createInitialAppState(), mode: MODE.FREE, situationId, data: createSessionData(situationId) };
  return { ...session, trail: startTrail(session, situation.startRoute) };
}

/**
 * Sets the data of the free mode back to the sample data of its situation.
 * @param {object} state - the state
 * @returns {object} the new state, at the start page of the situation
 */
export function resetFreeSession(state) {
  return state.mode === MODE.FREE ? startFreeSession(state.situationId) : state;
}

/**
 * Opens a state of the tool "State list": its situation, its conditions, and its data changes.
 * @param {object} listedState - the state of the list (see state-list.js)
 * @returns {object} the new state, at the page of the listed state
 */
export function openListedState(listedState) {
  const free = startFreeSession(listedState.situationId);
  const session = {
    ...free,
    data: applyChanges(free.data, listedState.changes),
    conditions: normalizeConditions({ ...free.conditions, ...listedState.conditions }),
  };
  return { ...session, trail: startTrail(session, listedState.route) };
}

/**
 * Goes from a tool page back to the last App page of the free mode.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function returnToApp(state) {
  if (state.mode !== MODE.FREE) {
    return state;
  }
  const index = state.trail.findLastIndex((route) => isAppPageId(route.page) && isRouteAvailable(state, route));
  if (index >= 0) {
    return { ...state, trail: state.trail.slice(0, index + 1) };
  }
  return { ...state, trail: startTrail(state, findSituation(state.situationId).startRoute) };
}

/**
 * Sets the value of a condition.
 * @param {object} state - the state
 * @param {string} conditionId - the ID of the condition
 * @param {string} value - the value
 * @returns {object} the new state
 */
export function setCondition(state, conditionId, value) {
  return { ...state, conditions: withCondition(state.conditions, conditionId, value) };
}

/**
 * Reads the value of a condition. Each page uses this function.
 * @param {object} state - the state
 * @param {string} conditionId - the ID of the condition
 * @returns {string} the value
 */
export function readCondition(state, conditionId) {
  return conditionValue(state.conditions, conditionId);
}

/**
 * Ends the current session and shows the home page of the prototype.
 * @returns {object} the state
 */
export function closeSession() {
  return createInitialAppState();
}

/**
 * Ends the current session and shows the results page. The delete of all
 * results uses it, so that the next save does not keep the session again.
 * @returns {object} the state
 */
export function closeSessionOnResultsPage() {
  return { ...createInitialAppState(), trail: [RESULTS_ROUTE] };
}

// ---- Test mode -------------------------------------------------------------

/**
 * Starts a test session with a test set.
 * @param {{ sessionId: string, label: string, setId: string, nowMs: number }} session - the new session
 * @returns {object} the state, with the card of the first task
 * @throws {RangeError} if the set does not exist or has no test task
 */
export function startTestSession({ sessionId, label, setId, nowMs }) {
  const set = findTestSet(setId);
  const tasks = set ? testTasksOfSet(set) : [];
  if (tasks.length === 0) {
    throw new RangeError(`The test set "${setId}" has no test task.`);
  }
  return {
    ...createInitialAppState(),
    mode: MODE.TEST,
    trail: [TASK_ROUTE],
    test: {
      sessionId,
      label,
      setId,
      setName: set.name,
      taskIds: tasks.map((task) => task.id),
      startedAtMs: nowMs,
      finishedAtMs: null,
      hasEndedEarly: false,
      taskIndex: 0,
      measurement: null,
      rows: [],
    },
  };
}

/**
 * Gives the current task of the test session.
 * @param {object} state - the state
 * @returns {object | null} the test task, or null if no test task is current
 */
export function currentTask(state) {
  if (!state.test) {
    return null;
  }
  const testTaskId = state.test.taskIds[state.test.taskIndex];
  return testTaskId === undefined ? null : findTestTask(testTaskId);
}

/**
 * Tells if the prototype measures a task now.
 * @param {object} state - the state
 * @returns {boolean} true during a test task
 */
export function isMeasuring(state) {
  return Boolean(state.test && state.test.measurement);
}

/**
 * Starts the current task: makes the data of its situation, sets its
 * conditions, shows its start page, and starts the measurement.
 * @param {object} state - the state
 * @param {number} nowMs - the time when the start page shows
 * @returns {object} the new state
 */
export function beginCurrentTask(state, nowMs) {
  const task = currentTask(state);
  if (!task || isMeasuring(state) || !routesEqual(currentRoute(state.trail), TASK_ROUTE)) {
    return state;
  }
  const started = {
    ...state,
    situationId: task.situationId,
    data: createSessionData(task.situationId),
    conditions: normalizeConditions({ ...defaultConditions(), ...task.conditions }),
    draft: null,
    test: { ...state.test, measurement: startMeasurement(task.timerStart, nowMs) },
  };
  return { ...started, trail: startTrail(started, task.startRoute) };
}

/**
 * Ends the test session before the last task. The finished tasks stay in the results.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the end
 * @returns {object} the new state, with the results page
 */
export function endTestSessionEarly(state, nowMs) {
  if (!state.test) {
    return state;
  }
  const test = { ...state.test, measurement: null, finishedAtMs: nowMs, hasEndedEarly: true };
  return { ...state, trail: [RESULTS_ROUTE], draft: null, test };
}

/**
 * Records one tap on a control of an App page in the measurement. Each page uses this function.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function registerTap(state, nowMs) {
  if (!isMeasuring(state)) {
    return state;
  }
  return withMeasurement(state, addTap(state.test.measurement, nowMs));
}

/**
 * Records one key press in a typed field in the measurement. Each page uses this function.
 * @param {object} state - the state
 * @param {string} fieldId - the ID of the typed field
 * @param {number} nowMs - the time of the key press
 * @returns {object} the new state
 */
export function registerKeyPress(state, fieldId, nowMs) {
  if (!isMeasuring(state)) {
    return state;
  }
  return withMeasurement(state, addKeyPress(state.test.measurement, fieldId, nowMs));
}

/**
 * Reports an event of an App page. Each page uses this function. In the test
 * mode, an event in the end condition of the current task ends the task.
 * @param {object} state - the state
 * @param {object} event - the event (see app-events.js)
 * @param {number} nowMs - the time of the event
 * @returns {object} the new state
 */
export function reportEvent(state, event, nowMs) {
  if (!isMeasuring(state)) {
    return state;
  }
  const task = currentTask(state);
  if (task.endEvents.includes(event.type)) {
    return finishTask(state, TASK_RESULT.COMPLETED, event.text ?? '', matchesExpected(task, event), nowMs);
  }
  if (task.stopEvents.includes(event.type)) {
    return finishTask(state, TASK_RESULT.STOPPED, event.text ?? '', task.expected ? false : null, nowMs);
  }
  return state;
}

/**
 * Gives the session data that the results page keeps.
 * @param {object} state - the state
 * @returns {object | null} the session, or null outside a test session
 */
export function sessionSnapshot(state) {
  if (!state.test) {
    return null;
  }
  const { sessionId, label, setId, setName, startedAtMs, finishedAtMs, hasEndedEarly, rows } = state.test;
  return { id: sessionId, label, setId, setName, startedAtMs, finishedAtMs, hasEndedEarly, rows };
}

// ---- P06: on-site main screen ----------------------------------------------

/**
 * Records a fold, a skip, or a mark "played" (P06), and reports the event.
 * @param {object} state - the state
 * @param {string} kind - RECORD_KIND.FOLD, SKIP, or PLAYED
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function tapOneTapButton(state, kind, nowMs) {
  const tournament = recordOneTap(state.data.tournament, kind, clockTimeText(nowMs));
  const event = createAppEvent(APP_EVENT.ONE_TAP_RECORDED, { kind, text: oneTapResultText(kind) });
  return reportEvent(withTournament(state, tournament), event, nowMs);
}

/**
 * Deletes the last one-tap record (「撤销」).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function undoOneTap(state) {
  return withTournament(state, undoLastOneTap(state.data.tournament));
}

/**
 * Opens P07 for a new hand (「记一手」). The context is the context at this tap (M4-08-R2).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function openNewDraft(state, nowMs) {
  const { tournament } = state.data;
  const draft = {
    ...createEntry(),
    handNumber: tournament.nextHandNumber,
    context: buildHandContext(tournament, clockTimeText(nowMs)),
    isImportant: false,
    continuesHandNumber: null,
    usesSystemKeyboard: false,
  };
  return navigateTo({ ...state, draft }, HAND_INPUT_ROUTE);
}

/**
 * Opens P07 for the auto-saved hand of the continuation bar (「继续」). The text is still there.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openContinuationDraft(state) {
  const { tournament } = state.data;
  const handNumber = tournament.continuationHandNumber;
  const record = handNumber === null ? null : findRecord(tournament, handNumber);
  if (!record) {
    return state;
  }
  const draft = {
    ...createEntry(record.text),
    handNumber,
    context: record.context,
    isImportant: record.isImportant,
    continuesHandNumber: handNumber,
    usesSystemKeyboard: false,
  };
  return navigateTo(withTournament({ ...state, draft }, clearContinuation(tournament)), HAND_INPUT_ROUTE);
}

// ---- P07: hand input -------------------------------------------------------

/**
 * Applies one key of the poker keyboard to the shorthand box.
 * @param {object} state - the state
 * @param {string} keyId - the ID of the key
 * @param {{ start: number, end: number } | null} selection - the selection of the box, or null
 * @param {number} nowMs - the time of the key press
 * @returns {object} the new state
 */
export function pressDraftKey(state, keyId, selection, nowMs) {
  if (!state.draft) {
    return state;
  }
  const key = findKey(keyId, state.data.tournament.playerCount);
  const entry = pressKey(placeCaret(state.draft, selection), key);
  return registerKeyPress({ ...state, draft: { ...state.draft, ...entry } }, SHORTHAND_FIELD_ID, nowMs);
}

/**
 * Counts one key press of the system keyboard in the shorthand box.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the key press
 * @returns {object} the new state
 */
export function countSystemKeyPress(state, nowMs) {
  return state.draft ? registerKeyPress(state, SHORTHAND_FIELD_ID, nowMs) : state;
}

/**
 * Keeps the text that the system keyboard changed (M4-01-R8: each key press is stored).
 * @param {object} state - the state
 * @param {string} text - the text of the box
 * @param {number} caret - the caret position
 * @returns {object} the new state
 */
export function syncDraftText(state, text, caret) {
  if (!state.draft) {
    return state;
  }
  return { ...state, draft: { ...state.draft, ...replaceEntryText(entryOf(state.draft), text, caret) } };
}

/**
 * Sets or removes the mark 「重要」 of the hand (P07-C3).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function toggleImportant(state) {
  return state.draft ? { ...state, draft: { ...state.draft, isImportant: !state.draft.isImportant } } : state;
}

/**
 * Changes between the poker keyboard and the system keyboard (「ABC」, M4-02-R6).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function toggleSystemKeyboard(state) {
  if (!state.draft) {
    return state;
  }
  return { ...state, draft: { ...state.draft, usesSystemKeyboard: !state.draft.usesSystemKeyboard } };
}

/**
 * Saves the hand (「保存」), shows the page before P07 again (M4-09-R4), and reports the event.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the box is empty
 */
export function saveDraft(state, nowMs) {
  const { draft } = state;
  if (!draft || isBlankText(draft.text)) {
    return state;
  }
  const text = textForSave(draft.text);
  const { tournament } = state.data;
  const savedTournament =
    draft.continuesHandNumber === null
      ? saveNewHand(tournament, { text, isImportant: draft.isImportant, context: draft.context, isAutoSaved: false })
      : updateHand(tournament, draft.continuesHandNumber, { text, isImportant: draft.isImportant, showsResult: true });
  const saved = leaveHandInput(withTournament({ ...state, draft: null }, savedTournament));
  return reportEvent(saved, createAppEvent(APP_EVENT.HAND_SAVED, { text }), nowMs);
}

/**
 * Leaves P07 with the back control. If the box is not empty, the App saves the
 * input as a pending hand and shows the continuation bar (M4-09-R8).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveDraft(state, nowMs) {
  const { state: closed, text } = closeDraftWithAutoSave(state);
  return reportEvent(closed, createAppEvent(APP_EVENT.HAND_INPUT_LEFT, { text }), nowMs);
}

// ---- Reload and storage ----------------------------------------------------

/**
 * Applies the interruption rules after the page opens again (Part 2, section 4.3):
 * an input that is not empty becomes a pending hand. A current test task ends
 * with the result "stopped" at the time of its last user action.
 * @param {object} state - the state that the browser kept
 * @returns {object} the new state
 */
export function recoverAfterReload(state) {
  const endedAtMs = isMeasuring(state) ? state.test.measurement.lastActivityAtMs : null;
  const isOnHandInput = currentRoute(state.trail).page === PAGE_ID.HAND_INPUT;
  const { state: closed, text } = isOnHandInput ? closeDraftWithAutoSave(state) : { state, text: '' };
  if (endedAtMs !== null) {
    return finishTask(closed, TASK_RESULT.STOPPED, text, currentTask(closed).expected ? false : null, endedAtMs);
  }
  if (closed.mode === MODE.TEST) {
    return { ...closed, draft: null, trail: [currentTask(closed) ? TASK_ROUTE : RESULTS_ROUTE] };
  }
  return closed;
}

/**
 * Makes sure that a state from the browser storage has the expected shape.
 * The storage is not trusted: a state with a different shape, for example
 * of an older version, is not used.
 * @param {unknown} value - the value from the storage
 * @returns {boolean} true if the state can be used
 */
export function isValidAppState(value) {
  if (!isObject(value) || value.version !== STATE_VERSION || !isValidTrail(value.trail)) {
    return false;
  }
  if (![null, ...Object.values(MODE)].includes(value.mode) || !isObject(value.conditions)) {
    return false;
  }
  if (value.data !== null && !(isObject(value.data) && isKnownSituation(value.situationId))) {
    return false;
  }
  if (value.mode === MODE.FREE && value.data === null) {
    return false;
  }
  if (value.draft !== null && !isValidDraft(value.draft)) {
    return false;
  }
  if (currentRoute(value.trail).page === PAGE_ID.HAND_INPUT && value.draft === null) {
    return false;
  }
  return value.mode === MODE.TEST ? isValidTest(value.test, value.data) : value.test === null;
}

// ---- Helpers ---------------------------------------------------------------

function isValidDraft(draft) {
  return isObject(draft) && typeof draft.text === 'string' && isObject(draft.context) && Array.isArray(draft.history);
}

function isValidTest(test, data) {
  if (!isObject(test) || !Array.isArray(test.rows) || !Array.isArray(test.taskIds)) {
    return false;
  }
  if (!Number.isInteger(test.taskIndex) || !test.taskIds.every((id) => findTestTask(id) !== null)) {
    return false;
  }
  return test.measurement === null || (isObject(test.measurement) && isObject(data));
}

function withTournament(state, tournament) {
  return { ...state, data: { ...state.data, tournament } };
}

function withMeasurement(state, measurement) {
  return { ...state, test: { ...state.test, measurement } };
}

/** P07 returns to the page before it. Without one, it returns to P06. */
function leaveHandInput(state) {
  return currentRoute(state.trail).page === PAGE_ID.HAND_INPUT ? goBack(state) : state;
}

function closeDraftWithAutoSave(state) {
  const { draft } = state;
  if (!draft) {
    return { state: leaveHandInput(state), text: '' };
  }
  const text = textForSave(draft.text);
  const tournament = isBlankText(text) ? state.data.tournament : autoSaveDraft(state.data.tournament, draft, text);
  return { state: leaveHandInput(withTournament({ ...state, draft: null }, tournament)), text };
}

function autoSaveDraft(tournament, draft, text) {
  if (draft.continuesHandNumber !== null) {
    return updateHand(tournament, draft.continuesHandNumber, { text, isImportant: draft.isImportant, showsResult: false });
  }
  return saveNewHand(tournament, { text, isImportant: draft.isImportant, context: draft.context, isAutoSaved: true });
}

function finishTask(state, result, resultText, isExpected, endedAtMs) {
  const task = currentTask(state);
  const row = buildTaskRow(task, state.test.measurement, { result, resultText, matchesExpected: isExpected, endedAtMs });
  const taskIndex = state.test.taskIndex + 1;
  const isLastTask = taskIndex >= state.test.taskIds.length;
  const test = {
    ...state.test,
    taskIndex,
    measurement: null,
    rows: [...state.test.rows, row],
    finishedAtMs: isLastTask ? endedAtMs : null,
  };
  return { ...state, trail: [isLastTask ? RESULTS_ROUTE : TASK_ROUTE], draft: null, test };
}

function entryOf(draft) {
  return { text: draft.text, caret: draft.caret, history: draft.history };
}

function placeCaret(draft, selection) {
  const entry = entryOf(draft);
  if (!selection) {
    return entry;
  }
  if (selection.start !== selection.end) {
    return removeSelection(entry, selection.start, selection.end);
  }
  return replaceEntryText(entry, entry.text, selection.start);
}
