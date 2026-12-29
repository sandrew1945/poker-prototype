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
 * - handDetail: the panel and the dialog of the page P08, or null (hand-detail-view.js).
 * - handList: the segment of the page P09, or null (hand-list-model.js).
 * - chipsInput: the input of the page P10, or null (chips-view.js).
 * - chipNotice: the result strip and the question after "Save snapshot", or null (chips-view.js).
 * - accountView, tournamentListView, tournamentInfoView: the page states of P01, P02, and P03, or null (part1-views.js).
 * - clockView: the page state of P04, or null (clock-view.js).
 * - tableView: the page state of P05, or null (table-view.js).
 * - stageView: the page state of P12, or null (stage-view.js).
 * - socialView: the page state of P13 and P14, or null (social-view.js).
 * - shareView: the page state of P15 and the result strip of P08 after a share, or null (share-view.js).
 * - test: the test session, or null.
 *
 * The AI results of P11 and P12 are in the tournament (hand-review.js,
 * stage-review.js). Their requests continue on each page: tickAppState()
 * keeps them current (ai-request.js). The friends and the chats of P13 and
 * P14 are in "social" of the session data (social-data.js). A message that
 * waits for the network goes when the network is back: tickAppState() sends it.
 * The share data of P15 and P17 are in "share" of the session data
 * (share-data.js). tickAppState() continues "Making the image and the link…" of P15.
 *
 * Sources: "Poker PRD Part 2", M4-04, M4-09, M4-10, and section 4.3 (the
 * interruption rules), "Poker PRD Part 3", M8-01-R7 (a save that failed), and
 * the measurement rules of the card POKER-13.
 */
import { isAiRequestPending } from './ai-request.js';
import { APP_EVENT, createAppEvent, DRAFT_SOURCE, FOLD_RESULT_TEXT } from './app-events.js';
import { applyCardKey, isCompleteHoleCards } from './card-keys.js';
import { deliverQueuedMessages, findFriend, findMessage, hasDeliverableMessages } from './chat.js';
import { createChipsInput, enterChipsInput, isValidChipNotice, isValidChipsInput } from './chips-view.js';
import { keepClockCurrent } from './clock.js';
import { advanceClockView, clockViewOf, isValidClockView, withClockViewClosed } from './clock-view.js';
import {
  CONDITION_ID, conditionValue, defaultConditions, isNetworkOn, normalizeConditions, STORAGE, withCondition,
} from './conditions.js';
import { isObject } from './data-utils.js';
import { isShareableRecord } from './hand-card.js';
import { isValidShareData } from './share-data.js';
import { advanceShareProgress, isValidShareView, shareViewOf, withShareSheetClosed } from './share-view.js';
import { isValidTableView, tableViewOf } from './table-view.js';
import {
  createEntry, findKey, isBlankText, pressKey, removeSelection, replaceEntryText, textForSave,
} from './keyboard.js';
import { clockTimeText } from './labels.js';
import { addKeyPress, addTap, startAtEvent, startMeasurement } from './measurement.js';
import {
  createRoute, currentRoute, HOME_ROUTE, isValidTrail, popRoute, pushRoute, RESULTS_ROUTE, routesEqual, TASK_ROUTE,
} from './navigation.js';
import { createDetailView, isValidDetailView } from './hand-detail-view.js';
import { HAND_LIST_SEGMENT, handListViewOf, isValidHandListView } from './hand-list-model.js';
import { findStandardRecord, missingItemsOf } from './hand-record.js';
import { handNumberOf } from './hand-numbers.js';
import { advanceHandReviews, handReviewOf, isValidHandReviews } from './hand-review.js';
import { findAppPage, isAppPageId, isToolPageId, PAGE_ID, TOOL_PAGE_ID } from './page-map.js';
import { advancePostResultsOfData, isPostResultPending, isValidPostResults, postResultOf, POST_RESULT_KIND } from './post-tournament-ai.js';
import { endedTournamentOf, isValidPostView, postViewOf, readPostTournamentParam } from './post-tournament-route.js';
import { isValidPartOneViews, listedPartOneViews, withPartOneViewsClosed } from './part1-views.js';
import { parsedRecord } from './record-facts.js';
import { buildTaskRow, TASK_RESULT } from './results.js';
import { findTestSet, findTestTask, matchesExpected, testTasksOfSet } from './session-plan.js';
import { activeTournament, createSessionData, findSituation, isKnownSituation } from './situations.js';
import { isValidSocialData } from './social-data.js';
import {
  cardMessageIdOf, isFriendsScreen, isValidSocialView, socialViewOf, withSocialSheetClosed,
} from './social-view.js';
import {
  advanceStageRequest, findSavedReview, isValidStageReviewData, stageFocus, stageRequestFor,
} from './stage-review.js';
import { isValidStageView, stageViewOf, withSheetClosed } from './stage-view.js';
import { applyChanges, LISTED_DRAFT_KIND } from './state-list.js';
import {
  buildHandContext, clearContinuation, findRecord, foldRecordText, pastHandContext, RECORD_KIND, recordFold,
  saveNewHand, savePastHand, setCardKeysOpen, setFoldCards, undoLastFold, updateHand,
} from './tournament.js';
import { TAG_ID, tagsOf, toggleTag } from './tags.js';
import { findTournament, NEW_TOURNAMENT_PARAM } from './tournaments.js';

/**
 * Version 14 (card POKER-65): a record has a fixed internal number and tags, the balance is not a stored value, and
 * there is no "Skip".
 * Version 13 (card POKER-53): P16 is not in the product (card POKER-47), so the state has no page state "exportView",
 * and no route of P16. A state of version 12 is not used: the prototype starts at its home page.
 * Version 12 (card POKER-36): the facts of the ended tournament and the AI results of P18 and P19, the page state
 * "postView" of P18, and the sample references of the key hands (sample-data/sample-refs.js).
 */
export const STATE_VERSION = 14;

export const MODE = Object.freeze({ FREE: 'free', TEST: 'test' });

/** The ID of the only typed field of P07: the shorthand box. */
export const SHORTHAND_FIELD_ID = 'shorthand';

/** The ID of the typed field of the card keys of P06 (M4-04-R13). */
export const FOLD_CARDS_FIELD_ID = 'foldCards';

/** The IDs of the typed fields of P10: "Chips now" and the box of the edit panel (P10-D). */
export const CHIPS_FIELD_ID = Object.freeze({ CHIPS_NOW: 'chipsNow', SNAPSHOT_EDIT: 'snapshotEdit' });

const HAND_INPUT_ROUTE = createRoute(PAGE_ID.HAND_INPUT);
const HAND_LIST_ROUTE = createRoute(PAGE_ID.HAND_LIST);
const LIVE_MAIN_ROUTE = createRoute(PAGE_ID.LIVE_MAIN);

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
    handDetail: null,
    handList: null,
    chipsInput: null,
    chipNotice: null,
    accountView: null,
    tournamentListView: null,
    tournamentInfoView: null,
    clockView: null,
    tableView: null,
    stageView: null,
    socialView: null,
    shareView: null,
    postView: null,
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
 * Opens a page. The current page goes into the trail. The card keys of P06
 * close, because the player tapped a different control (M4-04-R13). A panel
 * of P08 closes. The result strip of a snapshot goes. P10 opens with the input
 * (drafts P10-F and P10-I, note). The panels and the dialogs of P01 to P03 close.
 * @param {object} state - the state
 * @param {object} route - the route of the page
 * @returns {object} the new state
 */
export function navigateTo(state, route) {
  const closed = withPartOneViewsClosed(withCardKeysClosed(state));
  const isNewStageReview = route.page === PAGE_ID.STAGE_REVIEW && route.param === null;
  const opened = {
    ...closed,
    handDetail: null,
    chipNotice: null,
    clockView: withClockViewClosed(state.clockView),
    tableView: null,
    // P12 opens with the default stage; a different page keeps the stage for the back control (stage-view.js).
    stageView: isNewStageReview ? null : withSheetClosed(state.stageView ?? null),
    socialView: withSocialSheetClosed(state.socialView ?? null),
    // P15 opens with a new page state; a different page keeps it for the back control, with no panel.
    shareView: route.page === PAGE_ID.HAND_CARD_SHARE ? null : withShareSheetClosed(state.shareView ?? null),
    // The scroll of a listed state of P18 applies only when the state opens (P18-C).
    postView: null,
    trail: pushRoute(state.trail, route),
  };
  if (route.page === PAGE_ID.CHIPS) {
    return { ...opened, chipsInput: enterChipsInput(opened.chipsInput) };
  }
  if (route.page === PAGE_ID.HAND_LIST) {
    return { ...opened, handList: { ...handListViewOf(opened.handList), focusRecordId: null } };
  }
  return opened;
}

/**
 * Opens P09 ("Hands" on P06, or "Complete" on the card "To complete" of a
 * break). The card opens the segment "To complete" (draft P06-C). "Hands"
 * opens the segment that P09 showed last (Part 2, section 4.3, T10).
 * @param {object} state - the state
 * @param {string | null} segment - a HAND_LIST_SEGMENT value, or null for the last segment
 * @returns {object} the new state
 */
export function openHandList(state, segment) {
  const opened = navigateTo(state, HAND_LIST_ROUTE);
  return segment ? { ...opened, handList: { ...handListViewOf(opened.handList), segment } } : opened;
}

/**
 * Shows a segment of P09 ("All" or "To complete").
 * @param {object} state - the state
 * @param {string} segment - a HAND_LIST_SEGMENT value
 * @returns {object} the new state; the same state if the segment is not known
 */
export function selectHandListSegment(state, segment) {
  if (!Object.values(HAND_LIST_SEGMENT).includes(segment)) {
    return state;
  }
  return { ...state, handList: { segment, focusRecordId: null } };
}

/**
 * The back control: goes to the page from which the player came. If the
 * player came from no page, it opens the parent page of the page map. On a
 * first-level page of the free mode, it opens the home page of the prototype.
 * The card keys of P06 close, and the panels and the dialogs of P01 to P03 close.
 * @param {object} currentState - the state
 * @returns {object} the new state
 */
export function goBack(currentState) {
  const state = {
    ...withPartOneViewsClosed(withCardKeysClosed(currentState)),
    handDetail: null,
    chipNotice: null,
    clockView: withClockViewClosed(currentState.clockView),
    tableView: null,
    stageView: withSheetClosed(currentState.stageView ?? null),
    socialView: withSocialSheetClosed(currentState.socialView ?? null),
    shareView: withShareSheetClosed(currentState.shareView ?? null),
  };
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
    // A page that is not in the page map, for example P16 (card POKER-47), is not available.
    return isToolPageId(route.page) && isToolRouteAvailable(state, route.page);
  }
  if (!state.data || (state.mode === MODE.TEST && !isMeasuring(state))) {
    return false;
  }
  if (route.page === PAGE_ID.HAND_INPUT) {
    return state.draft !== null && activeTournament(state.data) !== null;
  }
  if (route.page === PAGE_ID.LIVE_MAIN || route.page === PAGE_ID.CLOCK) {
    return activeTournament(state.data) !== null;
  }
  if (route.page === PAGE_ID.HAND_DETAIL) {
    return Boolean(state.data.tournament) && findRecord(state.data.tournament, Number(route.param)) !== null;
  }
  if (route.page === PAGE_ID.HAND_LIST || route.page === PAGE_ID.CHIPS) {
    return Boolean(state.data.tournament);
  }
  if (route.page === PAGE_ID.AI_HAND_REVIEW) {
    // P11 opens from "AI review" of P08, which starts the request (M6-01-R1, R9).
    const { tournament } = state.data;
    const recordId = Number(route.param);
    return Boolean(tournament) && findRecord(tournament, recordId) !== null && handReviewOf(tournament, recordId) !== null;
  }
  if (route.page === PAGE_ID.STAGE_REVIEW) {
    const { tournament } = state.data;
    return Boolean(tournament) && (route.param === null || findSavedReview(tournament, route.param) !== null);
  }
  if (route.page === PAGE_ID.TOURNAMENT_INFO) {
    return route.param === NEW_TOURNAMENT_PARAM || findTournament(state.data, route.param) !== null;
  }
  if (route.page === PAGE_ID.FRIENDS) {
    return Boolean(state.data.social) && isFriendsScreen(route.param);
  }
  if (route.page === PAGE_ID.CHAT) {
    return isChatRouteAvailable(state.data.social, route.param);
  }
  if (route.page === PAGE_ID.HAND_CARD_SHARE) {
    // P15 shares a record with content (M7-03-R10).
    const { tournament } = state.data;
    const record = tournament ? findRecord(tournament, Number(route.param)) : null;
    return Boolean(record && isShareableRecord(record) && state.data.share);
  }
  if (route.page === PAGE_ID.SHARE_PAGE) {
    // A link that is not correct shows "Sharing has stopped" (P17-B).
    return route.param !== null && Boolean(state.data.share);
  }
  if (route.page === PAGE_ID.TOURNAMENT_REVIEW || route.page === PAGE_ID.RESULT_CARD) {
    return isPostTournamentRouteAvailable(state.data, route);
  }
  return true;
}

/**
 * P18 and P19 show an ended tournament (M6-04-R1, M6-05-R1). A saved stage review of P18 (P18-J) must exist in
 * the tournament (M6-04-R11).
 */
function isPostTournamentRouteAvailable(data, route) {
  const { tournamentId, reviewId } = readPostTournamentParam(route.param);
  const tournament = endedTournamentOf(data, tournamentId);
  if (!tournament || (reviewId && route.page !== PAGE_ID.TOURNAMENT_REVIEW)) {
    return false;
  }
  return !reviewId || findSavedReview(tournament, reviewId) !== null;
}

/** P14 shows the chat with a friend, or the full record of a card message (social-view.js). */
function isChatRouteAvailable(social, param) {
  if (!social || param === null) {
    return false;
  }
  const messageId = cardMessageIdOf(param);
  if (messageId === null) {
    return findFriend(social, param) !== null;
  }
  const found = findMessage(social, messageId);
  return Boolean(found && found.message.card);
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
 * Opens a state of the tool "State list": its situation, its conditions, its
 * data changes, for P07 the input of the page, for P08 the panel or the dialog,
 * for P09 the segment, for P10 the input, the notice after "Save snapshot"
 * (also the question after a bust, P03-E), and the page states of P01 to P03.
 * @param {object} listedState - the state of the list (see state-list.js)
 * @returns {object} the new state, at the page of the listed state
 */
export function openListedState(listedState) {
  const free = startFreeSession(listedState.situationId);
  const changed = {
    ...free,
    data: applyChanges(free.data, listedState.changes),
    conditions: normalizeConditions({ ...free.conditions, ...listedState.conditions }),
    handList: listedState.handList ? handListViewOf(listedState.handList) : null,
    chipsInput: listedState.chipsInput ? createChipsInput(listedState.chipsInput) : null,
    chipNotice: listedState.chipNotice ? { ...listedState.chipNotice, isDialogOpen: Boolean(listedState.chipNotice.isDialogOpen) } : null,
    ...listedPartOneViews(listedState),
    clockView: listedState.clockView ? clockViewOf(listedState.clockView) : null,
    tableView: listedState.tableView ? tableViewOf(listedState.tableView) : null,
    stageView: listedState.stageView ? stageViewOf(listedState.stageView) : null,
    socialView: listedState.socialView ? socialViewOf(listedState.socialView) : null,
    shareView: listedState.shareView ? shareViewOf(listedState.shareView) : null,
    postView: listedState.postView ? postViewOf(listedState.postView) : null,
  };
  const withDraft = listedState.draft ? { ...changed, draft: createListedDraft(changed.data.tournament, listedState.draft) } : changed;
  const session = listedState.detail
    ? { ...withDraft, handDetail: createDetailView(Number(listedState.route.param), listedState.detail) }
    : withDraft;
  return { ...session, trail: startTrail(session, listedState.route) };
}

/**
 * Makes the input of P07 for a listed state.
 * @param {object} tournament - the tournament of the listed state
 * @param {{ kind: string, time: string, text?: string, recordId?: number, afterRecordId?: number,
 *   tags?: string[], usesSystemKeyboard?: boolean, isPickerOpen?: boolean, hasSaveFailed?: boolean }} spec
 *   the input; hasSaveFailed shows the notice of a save that failed (SF-1)
 * @returns {object} the draft
 * @throws {RangeError} if the kind is not known or the record does not exist
 */
export function createListedDraft(tournament, spec) {
  const draft = listedDraftBase(tournament, spec);
  const text = spec.text ?? draft.text;
  return {
    ...draft,
    ...createEntry(text),
    tags: tagsOf(spec),
    usesSystemKeyboard: Boolean(spec.usesSystemKeyboard),
    hasSaveFailed: Boolean(spec.hasSaveFailed),
  };
}

function listedDraftBase(tournament, spec) {
  if (spec.kind === LISTED_DRAFT_KIND.NEW) {
    return newHandDraft(tournament, spec.time);
  }
  if (spec.kind === LISTED_DRAFT_KIND.RECORD) {
    return recordDraft(requireRecord(tournament, spec.recordId));
  }
  if (spec.kind === LISTED_DRAFT_KIND.PAST_HAND) {
    const after = spec.afterRecordId ? requireRecord(tournament, spec.afterRecordId) : tournament.records.at(-1);
    return pastHandDraft(tournament, after, spec.time, Boolean(spec.isPickerOpen));
  }
  throw new RangeError(`Unknown kind of a listed draft "${spec.kind}".`);
}

function requireRecord(tournament, recordId) {
  const record = findRecord(tournament, recordId);
  if (!record) {
    throw new RangeError(`No record has the internal number ${recordId}.`);
  }
  return record;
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
 * conditions and the page state of P09 of the task, shows its start page,
 * and starts the measurement.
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
    data: applyChanges(createSessionData(task.situationId), task.startChanges ?? []),
    conditions: normalizeConditions({ ...defaultConditions(), ...task.conditions }),
    draft: null,
    handDetail: null,
    handList: task.startHandList ? handListViewOf(task.startHandList) : null,
    chipsInput: null,
    chipNotice: null,
    accountView: null,
    tournamentListView: null,
    tournamentInfoView: null,
    clockView: null,
    tableView: task.startTableView ? tableViewOf(task.startTableView) : null,
    stageView: null,
    socialView: null,
    shareView: null,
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
 * mode, an event in the end condition of the current task ends the task. A
 * task that waits for its start event uses only that event (TIMER_START.START_EVENT).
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
  const { measurement } = state.test;
  if (measurement.isWaitingForStartEvent) {
    const isStart = (task.startEvents ?? []).includes(event.type);
    return isStart ? withMeasurement(state, startAtEvent(measurement, nowMs)) : state;
  }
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
 * Records a fold with no input with one tap (P06, "Fold"), and reports the event. The hand is "not recorded".
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function tapFold(state, nowMs) {
  const tournament = recordFold(state.data.tournament, { time: clockTimeText(nowMs) });
  const event = createAppEvent(APP_EVENT.ONE_TAP_RECORDED, { kind: RECORD_KIND.FOLD, text: FOLD_RESULT_TEXT });
  // The result strip of the new record takes the place of the strip of a snapshot.
  return reportEvent({ ...withTournament(state, tournament), chipNotice: null }, event, nowMs);
}

/**
 * Deletes the last fold ("Undo").
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function undoFold(state) {
  return withTournament(state, undoLastFold(state.data.tournament));
}

/**
 * Opens or closes the card keys after a fold with no input ("+ Add cards", P06-C18).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function toggleCardKeys(state) {
  const { tournament } = state.data;
  return withTournament(state, setCardKeysOpen(tournament, tournament.cardKeysRecordId === null));
}

/**
 * Closes the card keys of P06. A tap on a different control of P06 uses it (M4-04-R13).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeCardKeys(state) {
  return withCardKeysClosed(state);
}

/**
 * Applies one card key to the fold record and saves the hole cards at once
 * (P06-C19, M4-04-R13). The key press counts in the typed field of the card
 * keys. When the hole cards are complete, for example "72o", the page reports
 * the event FOLD_CARDS_ADDED.
 * @param {object} state - the state
 * @param {string} keyId - the ID of the card key
 * @param {number} nowMs - the time of the key press
 * @returns {object} the new state; the same state if the card keys are not open
 */
export function pressCardKey(state, keyId, nowMs) {
  const { tournament } = state.data;
  const recordId = tournament.cardKeysRecordId;
  const record = recordId === null ? null : findRecord(tournament, recordId);
  if (!record) {
    return state;
  }
  const holeCards = applyCardKey(record.holeCards ?? '', keyId);
  const pressed = registerKeyPress(withTournament(state, setFoldCards(tournament, holeCards)), FOLD_CARDS_FIELD_ID, nowMs);
  if (!isCompleteHoleCards(holeCards)) {
    return pressed;
  }
  const event = createAppEvent(APP_EVENT.FOLD_CARDS_ADDED, { recordId, text: foldRecordText(holeCards) });
  return reportEvent(pressed, event, nowMs);
}

/**
 * Opens P07 for a new hand ("Record hand"). The context is the context at this tap (M4-08-R2).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function openNewDraft(state, nowMs) {
  const draft = newHandDraft(state.data.tournament, clockTimeText(nowMs));
  return navigateTo({ ...state, draft }, HAND_INPUT_ROUTE);
}

/**
 * Opens P07 for the Draft of the continuation bar ("Continue"). The text is still there.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function openContinuationDraft(state, nowMs) {
  const recordId = state.data.tournament.continuationRecordId;
  return recordId === null ? state : openRecordDraft(state, recordId, DRAFT_SOURCE.CONTINUATION_BAR, nowMs);
}

/**
 * A tap on a row of the last records (P06-C9, M4-04-R12): a Draft opens P07
 * with its text and the caret at the end. A different record opens P08.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the record
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function openLastRecord(state, recordId, nowMs) {
  const record = findRecord(state.data.tournament, recordId);
  if (!record) {
    return state;
  }
  if (isOpenableDraft(record)) {
    return openRecordDraft(state, recordId, DRAFT_SOURCE.LAST_RECORDS, nowMs);
  }
  return navigateTo(state, createRoute(PAGE_ID.HAND_DETAIL, recordId));
}

/**
 * Opens P07 for a past hand: a hand that has no record (M4-10-R15). The entry
 * is on P09; the card for P09 adds it. The tool "State list" also opens it.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the tournament has no record
 */
export function openPastHandDraft(state, nowMs) {
  const { tournament } = state.data;
  const lastRecord = tournament.records.at(-1);
  if (!lastRecord) {
    return state;
  }
  const draft = pastHandDraft(tournament, lastRecord, clockTimeText(nowMs), false);
  return navigateTo({ ...state, draft }, HAND_INPUT_ROUTE);
}

/**
 * Opens P07 from P08 with the text of a record: "Complete" or "Edit text"
 * (M4-10-R6, M4-03-R10). The caret is at the end. A hand that is not recorded opens
 * with an empty box (M4-10-R14). After "Save", P07 goes back to P08.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the record
 * @returns {object} the new state; the same state if P07 cannot show, for example after the end of the tournament
 */
export function openRecordInput(state, recordId) {
  const tournament = activeTournament(state.data);
  const record = tournament ? findRecord(tournament, recordId) : null;
  if (!record) {
    return state;
  }
  return navigateTo({ ...state, draft: recordDraft(record) }, HAND_INPUT_ROUTE);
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
 * Sets or removes the gold star "Key hand" of the hand (P07-C3).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function toggleKeyHand(state) {
  return state.draft ? { ...state, draft: { ...state.draft, tags: toggleTag(state.draft.tags, TAG_ID.KEY_HAND) } } : state;
}

/**
 * Changes between the poker keyboard and the system keyboard ("ABC" and
 * "Poker keys"; M4-02-R6, P2-Q32). The text stays.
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
 * Opens or closes the record list of a past hand: a tap on the context bar ("Change", P07-J).
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the input is not a past hand
 */
export function togglePastHandPicker(state) {
  const { draft } = state;
  if (!draft || !draft.pastHand) {
    return state;
  }
  return { ...state, draft: { ...draft, pastHand: { ...draft.pastHand, isPickerOpen: !draft.pastHand.isPickerOpen } } };
}

/**
 * Puts the past hand after a different record (P07-J, M4-10-R15). One tap
 * completes the selection. The Level and the blinds come from that record (M4-10-R16).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the selected record
 * @returns {object} the new state; the same state if the input is not a past hand
 */
export function selectPastHandAnchor(state, recordId) {
  const { draft } = state;
  const record = draft && draft.pastHand ? findRecord(state.data.tournament, recordId) : null;
  if (!record) {
    return state;
  }
  const pastHand = { afterRecordId: recordId, isPickerOpen: false };
  return { ...state, draft: { ...draft, pastHand, context: pastHandContext(record, draft.context.time) } };
}

/**
 * Saves the hand ("Save"), and reports the event. A new hand or a Draft shows
 * the page before P07 again (M4-09-R4); a past hand shows P09 (M4-10-R15).
 * With the condition "Phone storage: Full", the save fails: P07 shows the
 * notice SF-1, and the input and "Save" stay (M8-01-R7).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the box is empty
 */
export function saveDraft(state, nowMs) {
  const { draft } = state;
  if (!draft || isBlankText(draft.text)) {
    return state;
  }
  if (isStorageFull(state)) {
    return { ...state, draft: { ...draft, hasSaveFailed: true } };
  }
  const text = textForSave(draft.text);
  const saved = withTournament({ ...state, draft: null }, storeDraft(state.data.tournament, draft, text, true));
  const shown = draft.pastHand ? showHandListAfterPastHand(saved, draft.recordId) : leaveHandInput(saved);
  return reportEvent(shown, createAppEvent(APP_EVENT.HAND_SAVED, { recordId: draft.recordId, text }), nowMs);
}

/**
 * Leaves P07 with the back control. If the box is not empty, the App saves the
 * input as a Draft. A new hand also shows the continuation bar (M4-09-R8, R10).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveDraft(state, nowMs) {
  const { state: closed, text } = closeDraftWithAutoSave(state);
  return reportEvent(closed, createAppEvent(APP_EVENT.HAND_INPUT_LEFT, { text }), nowMs);
}

// ---- Clock ---------------------------------------------------------------------

/**
 * Keeps the time-based parts of the state current (the shell calls it at each
 * change and each second): the local clock of the tournament in progress
 * (M2-07, M2-08: the countdown and the automatic change of the Level), the
 * parse of the hands that wait for the network (M4-03, M5-05-R6), and the
 * simulated readings of P04. It is not a user action.
 * @param {object} state - the state
 * @param {number} nowMs - the present time
 * @returns {object} the new state; the same state if nothing changed
 */
export function tickAppState(state, nowMs) {
  const tournament = activeTournament(state.data);
  const kept = tournament ? keepClockCurrent(tournament, nowMs) : null;
  const withClock = kept && kept !== tournament ? withTournament(state, kept) : state;
  const withAi = deliverChatMessages(reportShownAiResult(advanceAiResults(withParsedHands(withClock), nowMs), nowMs));
  const withShare = advanceShareProgress(withAi, nowMs);
  if (!withShare.clockView) {
    return withShare;
  }
  const view = advanceClockView(withShare.clockView, activeTournament(withShare.data), nowMs);
  return view === withShare.clockView ? withShare : { ...withShare, clockView: view };
}

/**
 * Gives the input of an AI request: the time, the condition "Network", and the value of the condition
 * "AI result" (ai-request.js). The pages P11 and P12 use it.
 * @param {object} state - the state
 * @param {number} nowMs - the present time
 * @returns {{ nowMs: number, isNetworkOn: boolean, outcome: string }} the input
 */
export function aiRequestInput(state, nowMs) {
  const outcome = conditionValue(state.conditions, CONDITION_ID.AI_RESULT);
  return { nowMs, isNetworkOn: isNetworkOn(state.conditions), outcome };
}

/**
 * "Back to main screen" of P11 and P12 (M6-01-R17): the App shows P06. The trail goes back to P06 if P06 is in
 * it; else P06 opens.
 * @param {object} state - the state
 * @returns {object} the new state; the same state if P06 cannot show (no tournament in progress)
 */
export function returnToLiveMain(state) {
  if (!isRouteAvailable(state, LIVE_MAIN_ROUTE)) {
    return state;
  }
  const index = state.trail.findLastIndex((route) => routesEqual(route, LIVE_MAIN_ROUTE));
  if (index === -1) {
    return navigateTo(state, LIVE_MAIN_ROUTE);
  }
  return { ...goBack(state), trail: state.trail.slice(0, index + 1) };
}

/** The messages that wait for the network go when the network is back, with no action of the player (M7-02-R5, A3). */
function deliverChatMessages(state) {
  const social = state.data ? state.data.social : null;
  if (!social || !isNetworkOn(state.conditions) || !hasDeliverableMessages(social)) {
    return state;
  }
  return { ...state, data: { ...state.data, social: deliverQueuedMessages(social) } };
}

/** The AI requests of the tournament continue on each page (M6-01-R10, M6-02-R13). */
function advanceAiResults(state, nowMs) {
  if (!state.data) {
    return state;
  }
  const input = aiRequestInput(state, nowMs);
  // The AI summary and the message of an ended tournament continue on each page too (M6-04-R4, M6-07-R9).
  const withPost = advancePostResultsOfData(state.data, input);
  const after = withPost === state.data ? state : { ...state, data: withPost };
  const tournament = after.data.tournament;
  if (!tournament) {
    return after;
  }
  const next = advanceStageRequest(advanceHandReviews(tournament, input), input);
  return next === tournament ? after : withTournament(after, next);
}

/**
 * Reports the event of an AI result that shows on the current page: the review of the hand on P11 (T12), or
 * the summary and the advice of the selected stage on P12 (T13).
 */
function reportShownAiResult(state, nowMs) {
  if (!isMeasuring(state)) {
    return state;
  }
  const route = currentRoute(state.trail);
  const { tournament } = state.data;
  if (route.page === PAGE_ID.AI_HAND_REVIEW) {
    const recordId = Number(route.param);
    const entry = handReviewOf(tournament, recordId);
    if (!entry || !entry.review) {
      return state;
    }
    const text = `AI review of hand ${handNumberOf(tournament, recordId)}`;
    return reportEvent(state, createAppEvent(APP_EVENT.AI_REVIEW_SHOWN, { recordId, text }), nowMs);
  }
  if (route.page === PAGE_ID.STAGE_REVIEW && route.param === null) {
    const { selection } = stageViewOf(state.stageView);
    const focus = stageFocus(tournament, selection);
    if (!focus || !focus.shownReview || isAiRequestPending(stageRequestFor(tournament, focus.stage))) {
      return state;
    }
    const text = `Stage review ${focus.shownReview.levelsText}`;
    return reportEvent(state, createAppEvent(APP_EVENT.STAGE_REVIEW_SHOWN, { stageKind: selection.kind, text }), nowMs);
  }
  if (route.page === PAGE_ID.TOURNAMENT_REVIEW || route.page === PAGE_ID.RESULT_CARD) {
    return reportShownPostResult(state, route, nowMs);
  }
  return state;
}

/** The AI summary on P18 (T16) or the message on P19 (T17) shows on the page. */
function reportShownPostResult(state, route, nowMs) {
  const { tournamentId, reviewId } = readPostTournamentParam(route.param);
  const tournament = endedTournamentOf(state.data, tournamentId);
  const isReview = route.page === PAGE_ID.TOURNAMENT_REVIEW;
  const kind = isReview ? POST_RESULT_KIND.SUMMARY : POST_RESULT_KIND.MESSAGE;
  const entry = tournament && !reviewId ? postResultOf(tournament, kind) : null;
  if (!entry || !entry.result || isPostResultPending(tournament, kind)) {
    return state;
  }
  const event = isReview
    ? createAppEvent(APP_EVENT.TOURNAMENT_REVIEW_SHOWN, { text: `AI summary of ${tournament.name}` })
    : createAppEvent(APP_EVENT.POST_MESSAGE_SHOWN, { text: `Message of ${tournament.name}` });
  return reportEvent(state, event, nowMs);
}

// ---- Reload and storage ----------------------------------------------------

/**
 * Applies the interruption rules after the page opens again (Part 2, section 4.3):
 * an input that is not empty becomes a Draft. A current test task ends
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
  if (value.handDetail !== null && !isValidDetailView(value.handDetail)) {
    return false;
  }
  if (!isValidPageViews(value) || !isValidAiResults(value.data) || !isValidSocialOf(value.data)) {
    return false;
  }
  if (!isValidShareOf(value.data)) {
    return false;
  }
  if (currentRoute(value.trail).page === PAGE_ID.HAND_INPUT && value.draft === null) {
    return false;
  }
  return value.mode === MODE.TEST ? isValidTest(value.test, value.data) : value.test === null;
}

// ---- Helpers ---------------------------------------------------------------

/** The page states of P01 to P05, P09, P10, P12 to P15, P18, and the notice after "Save snapshot". */
function isValidPageViews(value) {
  return (
    (value.handList === null || isValidHandListView(value.handList)) &&
    (value.chipsInput === null || isValidChipsInput(value.chipsInput)) &&
    (value.chipNotice === null || isValidChipNotice(value.chipNotice)) &&
    (value.clockView === null || isValidClockView(value.clockView)) &&
    (value.tableView === null || isValidTableView(value.tableView)) &&
    (value.stageView === null || isValidStageView(value.stageView)) &&
    (value.socialView === null || isValidSocialView(value.socialView)) &&
    (value.shareView === null || isValidShareView(value.shareView)) &&
    (value.postView === null || isValidPostView(value.postView)) &&
    isValidPartOneViews(value)
  );
}

/** The friends and the chats of a session (social-data.js). The storage is not trusted. */
function isValidSocialOf(data) {
  return !isObject(data) || isValidSocialData(data.social);
}

/** The share data of a session (share-data.js). The storage is not trusted. */
function isValidShareOf(data) {
  return !isObject(data) || isValidShareData(data.share);
}

/** The AI results of the tournaments (hand-review.js, stage-review.js, post-tournament-ai.js). The storage is not trusted. */
function isValidAiResults(data) {
  if (!isObject(data)) {
    return true;
  }
  const past = Array.isArray(data.pastTournaments) ? data.pastTournaments : [];
  if (!past.every((candidate) => isObject(candidate) && isValidPostResults(candidate))) {
    return false;
  }
  const { tournament } = data;
  if (!isObject(tournament)) {
    return true;
  }
  return (
    isValidHandReviews(tournament.handReviews) &&
    isValidStageReviewData(tournament.stageReviews, tournament.stageRequest) &&
    isValidPostResults(tournament)
  );
}

/**
 * Tells if the simulated phone storage is full (condition "Phone storage", M8-01-R7).
 * @param {object} state - the state
 * @returns {boolean} true if a save fails
 */
export function isStorageFull(state) {
  return conditionValue(state.conditions, CONDITION_ID.STORAGE) === STORAGE.FULL;
}

function isValidDraft(draft) {
  if (!isObject(draft) || typeof draft.text !== 'string' || !isObject(draft.context) || !Array.isArray(draft.history) || !Array.isArray(draft.tags)) {
    return false;
  }
  return draft.pastHand === null || (isObject(draft.pastHand) && Number.isInteger(draft.pastHand.afterRecordId));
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

/**
 * With a network, each hand that waits for the parse gets the standard record of the sample data (record-facts.js). A
 * text that the sample data do not have keeps the mark "To parse".
 */
function withParsedHands(state) {
  const tournament = state.data ? state.data.tournament : null;
  if (!tournament || !Array.isArray(tournament.records) || !isNetworkOn(state.conditions)) {
    return state;
  }
  const records = tournament.records.map(parsedRecord);
  const hasNewParse = records.some((record, index) => record !== tournament.records[index]);
  return hasNewParse ? withTournament(state, { ...tournament, records }) : state;
}

function withMeasurement(state, measurement) {
  return { ...state, test: { ...state.test, measurement } };
}

function withCardKeysClosed(state) {
  const tournament = state.data ? state.data.tournament : null;
  if (!tournament || tournament.cardKeysRecordId === null || tournament.cardKeysRecordId === undefined) {
    return state;
  }
  return withTournament(state, setCardKeysOpen(tournament, false));
}

/** Only a Draft of a saved hand opens P07 from P06. */
function isOpenableDraft(record) {
  return record.kind === RECORD_KIND.HAND && record.isDraft;
}

function newHandDraft(tournament, time) {
  return {
    ...createEntry(),
    recordId: tournament.currentRecordId,
    context: buildHandContext(tournament, time),
    tags: [],
    continuesRecordId: null,
    usesSystemKeyboard: false,
    pastHand: null,
  };
}

/** The input of a saved hand: its text, the caret at the end, and its own context (M4-10-R7). */
function recordDraft(record) {
  return {
    ...createEntry(record.text),
    recordId: record.id,
    context: record.context,
    tags: tagsOf(record),
    continuesRecordId: record.id,
    usesSystemKeyboard: false,
    pastHand: null,
  };
}

function pastHandDraft(tournament, recordBefore, time, isPickerOpen) {
  return {
    ...createEntry(),
    recordId: tournament.nextRecordId,
    context: pastHandContext(recordBefore, time),
    tags: [],
    continuesRecordId: null,
    usesSystemKeyboard: false,
    pastHand: { afterRecordId: recordBefore.id, isPickerOpen },
  };
}

/**
 * Opens P07 for a Draft and reports the event DRAFT_OPENED. The continuation
 * bar of this Draft goes away (Part 2, section 4.3).
 */
function openRecordDraft(state, recordId, source, nowMs) {
  const { tournament } = state.data;
  const record = findRecord(tournament, recordId);
  if (!record || !isOpenableDraft(record)) {
    return state;
  }
  const shown = tournament.continuationRecordId === recordId ? clearContinuation(tournament) : tournament;
  const opened = navigateTo(withTournament({ ...state, draft: recordDraft(record) }, shown), HAND_INPUT_ROUTE);
  return reportEvent(opened, createAppEvent(APP_EVENT.DRAFT_OPENED, { recordId, source }), nowMs);
}

/** Puts the input into the tournament: with "Save" (isSave) or as a Draft. */
function storeDraft(tournament, draft, text, isSave) {
  const { tags } = draft;
  if (draft.continuesRecordId !== null) {
    return updateHand(tournament, draft.continuesRecordId, { text, tags, isSave });
  }
  if (draft.pastHand) {
    const { afterRecordId } = draft.pastHand;
    const marks = isSave ? pastHandMarks(text) : { isDraft: true, isToParse: false };
    return savePastHand(tournament, { text, tags, afterRecordId, ...marks, time: draft.context.time });
  }
  return saveNewHand(tournament, { text, tags, context: draft.context, isDraft: !isSave });
}

/**
 * The marks of a past hand after "Save" (M4-10-R16, P2-Q22): it is a Draft when
 * it has missing items. The prototype finds them in the standard record of the
 * text. A text with no standard record waits for the parse: it is a Draft with
 * the mark "To parse", as the drafts P09-D and P08-I show "Added later" and "Draft".
 */
function pastHandMarks(text) {
  const standard = findStandardRecord(text);
  if (!standard) {
    return { isDraft: true, isToParse: true };
  }
  return { isDraft: missingItemsOf(standard, { text }).length > 0, isToParse: false };
}

/** P07 returns to the page before it. Without one, it returns to P06. */
function leaveHandInput(state) {
  return currentRoute(state.trail).page === PAGE_ID.HAND_INPUT ? goBack(state) : state;
}

/**
 * After the save of a past hand, the App shows P09 in the place of P07 (M4-10-R15).
 * The list shows the new row (draft P09-D).
 */
function showHandListAfterPastHand(state, recordId) {
  const trail = currentRoute(state.trail).page === PAGE_ID.HAND_INPUT ? popRoute(state.trail) : state.trail;
  const handList = { ...handListViewOf(state.handList), focusRecordId: recordId };
  return { ...state, handList, trail: pushRoute(trail, HAND_LIST_ROUTE) };
}

function closeDraftWithAutoSave(state) {
  const { draft } = state;
  if (!draft) {
    return { state: leaveHandInput(state), text: '' };
  }
  const text = textForSave(draft.text);
  const tournament = isBlankText(text) ? state.data.tournament : storeDraft(state.data.tournament, draft, text, false);
  return { state: leaveHandInput(withTournament({ ...state, draft: null }, tournament)), text };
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
  return { ...state, trail: [isLastTask ? RESULTS_ROUTE : TASK_ROUTE], draft: null, chipNotice: null, test };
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
