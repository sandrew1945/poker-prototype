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
 * - otherInput: the input of a hand of the history, or of a missed hand, on the page P06, or null (quick-input.js).
 * - handDetail: the panel and the dialog of the page P08, or null (hand-detail-view.js).
 * - handList: the page state of P09, or null (hand-list-view.js).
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
 * keeps them current (ai-request.js). The input of the current hand is in the
 * tournament (quick-input.js). The friends and the chats of P13 and
 * P14 are in "social" of the session data (social-data.js). A message that
 * waits for the network goes when the network is back: tickAppState() sends it.
 * The share data of P15 and P17 are in "share" of the session data
 * (share-data.js). tickAppState() continues "Making the image and the link…" of P15.
 *
 * The transitions of a page are in the state module of the page, for example quick-input-state.js for P06.
 *
 * Sources: "Poker PRD Part 2", M4-09, M4-10, and section 4.3 (the
 * interruption rules), "Poker PRD Part 3", M8-01-R7 (a save that failed), and
 * the measurement rules of the card POKER-13.
 */
import { isAiRequestPending } from './ai-request.js';
import { APP_EVENT, createAppEvent } from './app-events.js';
import { deliverQueuedMessages, findFriend, findMessage, hasDeliverableMessages, withParsedCards } from './chat.js';
import { reBuyPresetText } from './chips.js';
import { createChipsInput, enterChipsInput, isValidChipNotice, isValidChipsInput } from './chips-view.js';
import { keepClockCurrent } from './clock.js';
import { advanceClockView, clockViewOf, isValidClockView, withClockViewClosed } from './clock-view.js';
import {
  CONDITION_ID, conditionValue, defaultConditions, isNetworkOn, normalizeConditions, STORAGE, withCondition,
} from './conditions.js';
import { isObject } from './data-utils.js';
import { isShareableRecord, parsedHandCard } from './hand-card.js';
import { isValidShareData } from './share-data.js';
import { advanceOutsideShare } from './share-outside.js';
import { readShareRouteParam } from './share-route.js';
import { isValidShareView, shareViewOf, withShareSheetClosed } from './share-view.js';
import { isValidTableView, tableViewOf } from './table-view.js';
import { createEntry, textForSave } from './keyboard.js';
import { addKeyPress, addTap, startAtEvent, startMeasurement } from './measurement.js';
import {
  createRoute, currentRoute, HOME_ROUTE, isValidTrail, popRoute, pushRoute, RESULTS_ROUTE, routesEqual, TASK_ROUTE,
} from './navigation.js';
import { createDetailView, isValidDetailView } from './hand-detail-view.js';
import {
  enterHandList, HAND_LIST_SEGMENT, handListViewOf, isValidHandListView, withHandListPanelClosed,
} from './hand-list-view.js';
import { handNumberOf } from './hand-numbers.js';
import { advanceHandReviews, handReviewOf, isValidHandReviews } from './hand-review.js';
import { findAppPage, isAppPageId, isToolPageId, PAGE_ID, TOOL_PAGE_ID } from './page-map.js';
import { advancePostResultsOfData, isPostResultPending, isValidPostResults, postResultOf, POST_RESULT_KIND } from './post-tournament-ai.js';
import { endedTournamentOf, isValidPostView, postViewOf, readPostTournamentParam } from './post-tournament-route.js';
import { isValidPartOneViews, listedPartOneViews, withPartOneViewsClosed } from './part1-views.js';
import {
  createInput, currentInputOf, isValidInput, openedInput, otherInputParam, PAST_HAND_PARAM, pastHandInput, recordInput,
  withCurrentInput, withCurrentInputOpened, withEntry, withPanelsClosed, withQuickInputClosed,
} from './quick-input.js';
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
import { applyChanges } from './state-list.js';
import { LISTED_INPUT_KIND } from './state-list-records.js';
import { findRecord } from './tournament.js';
import { tagsOf } from './tags.js';
import { findTournament, NEW_TOURNAMENT_PARAM } from './tournaments.js';

/**
 * Version 20 (card POKER-71): the share data have one selection of the shown fields for each channel, and the channel of
 * each note. The page state of P15 has the link of the preview and the result of a share outside, and P08 has no strip
 * "Shared". A route of P15 can have the suffix "-outside". The record of a hand card has the status of Hero, the opponents,
 * and the items that the text does not give.
 * Version 19 (card POKER-70): the tournament has the list of its clock syncs ("clockSyncs"), and an Ante can be not known
 * (null). The page state of P04 has the reading in the background, the message about an old scan, the new Level before a
 * Level, and the panel of the current Level. A table can have the seats of the current hand while a change waits for the
 * next hand ("handSeats", "movedButtonSeat"), and the event "tableType". The page state of P05 has "startsFrom", the list of
 * the table types, and the change to a smaller table, and no "lastEventId".
 * Version 17 (card POKER-68): the page state of P09 has the filter, the list "Not recorded", and the panels. A snapshot
 * can have "isReBuy", and the tournament can have "isReBuySnapshotDue". The input of a missed hand has no record list.
 * Version 16 (card POKER-67): a record can have "startChips", and its edits can have "opponents". The page state of P08 has
 * the panels "result", "missing", and "tags", and no question about the end of a hand.
 * Version 15 (card POKER-66): the input of the current hand is in the tournament ("currentInput"), "otherInput" takes
 * the place of "draft", and P07 is not a page.
 * Version 14 (card POKER-65): a record has a fixed internal number and tags, the balance is not a stored value, and
 * there is no "Skip".
 * Version 13 (card POKER-53): P16 is not in the product (card POKER-47), so the state has no page state "exportView",
 * and no route of P16. A state of version 12 is not used: the prototype starts at its home page.
 * Version 12 (card POKER-36): the facts of the ended tournament and the AI results of P18 and P19, the page state
 * "postView" of P18, and the sample references of the key hands (sample-data/sample-refs.js).
 */
export const STATE_VERSION = 20;

export const MODE = Object.freeze({ FREE: 'free', TEST: 'test' });

/** The IDs of the typed fields of P10: "Correct the balance" and the box of the edit panel (P10-D). */
export const CHIPS_FIELD_ID = Object.freeze({ CHIPS_NOW: 'chipsNow', SNAPSHOT_EDIT: 'snapshotEdit' });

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
    otherInput: null,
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
 * Opens a page. The current page goes into the trail. The card keys and the
 * tag panel of P06 close, because the player tapped a different control
 * (M4-04-R13). The input of P06 stays (M4-09-R12). A panel of P08 closes. The
 * result strip of a snapshot goes. P06 opens with the poker keyboard (M4-01-R2).
 * P10 opens with the input (drafts P10-F and P10-I, note). P09 opens with all
 * the hands. The panels and the dialogs of P01 to P03 and of P09 close.
 * @param {object} state - the state
 * @param {object} route - the route of the page
 * @returns {object} the new state
 */
export function navigateTo(state, route) {
  const closed = withPartOneViewsClosed(withInputPanelsClosed(state));
  const isNewStageReview = route.page === PAGE_ID.STAGE_REVIEW && route.param === null;
  const opened = {
    ...closed,
    handDetail: null,
    handList: withHandListPanelClosed(state.handList),
    chipNotice: null,
    clockView: closedClockView(state),
    tableView: null,
    // P12 opens with the default stage; a different page keeps the stage for the back control (stage-view.js).
    stageView: isNewStageReview ? null : withSheetClosed(state.stageView ?? null),
    socialView: withSocialSheetClosed(state.socialView ?? null),
    // P15 opens with a new page state; a different page keeps it for the back control, with no panel.
    shareView: route.page === PAGE_ID.HAND_CARD_SHARE ? null : withShareSheetClosed(state.shareView ?? null),
    // The scroll of a listed state of P18 applies only when the state opens (P18-L).
    postView: null,
    trail: pushRoute(state.trail, route),
  };
  if (routesEqual(route, LIVE_MAIN_ROUTE)) {
    return withQuickInputOpened(opened);
  }
  if (route.page === PAGE_ID.CHIPS) {
    return { ...opened, chipsInput: enterChipsInput(opened.chipsInput, reBuyPresetText(opened.data?.tournament ?? null)) };
  }
  if (route.page === PAGE_ID.HAND_LIST) {
    return { ...opened, handList: enterHandList(opened.handList) };
  }
  return opened;
}

/** The page state of P04 after the player leaves the current page (clock-view.js). */
function closedClockView(state) {
  return withClockViewClosed(state.clockView, {
    tournament: state.data ? activeTournament(state.data) : null,
    isOnClockPage: currentPageRoute(state).page === PAGE_ID.CLOCK,
  });
}

/**
 * Opens P09 ("History" on P06, or "To complete" on the strip of a break). The
 * strip opens the segment "To complete" (draft P06-P). "History" opens the
 * segment that P09 showed last (Part 2, section 4.3, T10).
 * @param {object} state - the state
 * @param {string | null} segment - a HAND_LIST_SEGMENT value, or null for the last segment
 * @returns {object} the new state
 */
export function openHandList(state, segment) {
  const opened = navigateTo(state, HAND_LIST_ROUTE);
  return segment ? { ...opened, handList: { ...handListViewOf(opened.handList), segment } } : opened;
}

/**
 * Shows a segment of P09 ("All" or "To complete"). The queue "To complete" has no filter (M4-10-R21).
 * @param {object} state - the state
 * @param {string} segment - a HAND_LIST_SEGMENT value
 * @returns {object} the new state; the same state if the segment is not known
 */
export function selectHandListSegment(state, segment) {
  if (!Object.values(HAND_LIST_SEGMENT).includes(segment)) {
    return state;
  }
  const view = { ...handListViewOf(state.handList), segment, focusRecordId: null };
  return { ...state, handList: segment === HAND_LIST_SEGMENT.TO_COMPLETE ? { ...view, tagFilter: [] } : view };
}

/**
 * The back control: goes to the page from which the player came. If the
 * player came from no page, it opens the parent page of the page map. On a
 * first-level page of the free mode, it opens the home page of the prototype.
 * The panels of P06 and the panels and the dialogs of P01 to P03 close.
 * @param {object} currentState - the state
 * @returns {object} the new state
 */
export function goBack(currentState) {
  const state = {
    ...withPartOneViewsClosed(withInputPanelsClosed(currentState)),
    handDetail: null,
    chipNotice: null,
    clockView: closedClockView(currentState),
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
  const parentRoute = parentRouteOf(state, route);
  if (parentRoute) {
    return { ...state, trail: [parentRoute] };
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
  if (route.page === PAGE_ID.LIVE_MAIN) {
    return activeTournament(state.data) !== null && isInputRouteAvailable(state, route.param);
  }
  if (route.page === PAGE_ID.CLOCK) {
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
    const target = readShareRouteParam(route.param);
    const record = tournament && target ? findRecord(tournament, target.recordId) : null;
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

/** P06 with no parameter shows the current hand. A parameter names a different hand, which must have an input. */
function isInputRouteAvailable(state, param) {
  return param === null || (state.otherInput !== null && otherInputParam(state.otherInput) === param);
}

/**
 * P18 and P19 show an ended tournament (M6-04-R1, M6-05-R1). A saved stage review of P18 (P18-P) must exist in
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
 * before the start page, then the start page. Example: P02, P03, then P06.
 * Thus the back control of the start page and of the browser open the page
 * that the player sees before it in the App.
 * @param {object} state - the state of the new session
 * @param {object} route - the start route
 * @returns {object[]} the trail
 */
export function startTrail(state, route) {
  const parents = [];
  let parentRoute = parentRouteOf(state, route);
  while (parentRoute) {
    if (isRouteAvailable(state, parentRoute)) {
      parents.unshift(parentRoute);
    }
    parentRoute = parentRouteOf(state, parentRoute);
  }
  return [...parents, route];
}

/**
 * The route of the page before a page when the player came from no page: the parent of the page map, or null. A hand of
 * the history on P06 comes from its P08, and a missed hand comes from P09 (M4-10-R20).
 */
function parentRouteOf(state, route) {
  if (route.page === PAGE_ID.LIVE_MAIN && route.param !== null) {
    return route.param === PAST_HAND_PARAM ? HAND_LIST_ROUTE : createRoute(PAGE_ID.HAND_DETAIL, route.param);
  }
  const parentId = isAppPageId(route.page) ? findAppPage(route.page).parentId : null;
  if (parentId === null) {
    return null;
  }
  return parentId === PAGE_ID.TOURNAMENT_INFO ? tournamentInfoRouteOf(state) : createRoute(parentId);
}

/** The route of P03 has the ID of the tournament of the on-site pages. */
function tournamentInfoRouteOf(state) {
  return createRoute(PAGE_ID.TOURNAMENT_INFO, state.data?.tournament?.id ?? null);
}

/** Removes the current route and each route before it that cannot show now, for example a deleted hand. */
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
 * data changes, for P06 the input of the current hand or of a different hand, for P08 the panel or the dialog,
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
  const withInput = withListedInput(changed, listedState);
  const session = listedState.detail
    ? { ...withInput, handDetail: createDetailView(Number(listedState.route.param), listedState.detail) }
    : withInput;
  return { ...session, trail: startTrail(session, listedState.route) };
}

/** Gives a listed state of P06 its input: "input" for the current hand, or "otherInput" for a different hand. */
function withListedInput(state, { input = null, otherInput = null }) {
  const { tournament } = state.data;
  if (otherInput) {
    return { ...state, otherInput: createListedInput(tournament, otherInput) };
  }
  return input ? withTournament(state, withCurrentInput(tournament, createListedInput(tournament, input))) : state;
}

/**
 * Makes an input for a listed state.
 * @param {object} tournament - the tournament of the listed state
 * @param {{ kind: string, time: string, text?: string, recordId?: number, afterRecordId?: number,
 *   tags?: string[], usesSystemKeyboard?: boolean, isTagPanelOpen?: boolean, hasSaveFailed?: boolean }} spec
 *   the input; the kind is a LISTED_INPUT_KIND value
 * @returns {object} the input
 * @throws {RangeError} if the kind is not known or the record does not exist
 */
function createListedInput(tournament, spec) {
  const base = listedInputBase(tournament, spec);
  const withText = withEntry(tournament, base, createEntry(spec.text ?? base.text), spec.time);
  return {
    ...withText,
    tags: spec.tags ? tagsOf(spec) : base.tags,
    usesSystemKeyboard: Boolean(spec.usesSystemKeyboard),
    isTagPanelOpen: Boolean(spec.isTagPanelOpen),
    hasSaveFailed: Boolean(spec.hasSaveFailed),
  };
}

function listedInputBase(tournament, spec) {
  if (spec.kind === LISTED_INPUT_KIND.CURRENT) {
    return createInput();
  }
  if (spec.kind === LISTED_INPUT_KIND.RECORD) {
    return recordInput(requireRecord(tournament, spec.recordId));
  }
  if (spec.kind === LISTED_INPUT_KIND.PAST_HAND) {
    return pastHandInput(requireRecord(tournament, spec.afterRecordId), spec.time);
  }
  throw new RangeError(`Unknown kind of a listed input "${spec.kind}".`);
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
    otherInput: null,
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
  return { ...state, trail: [RESULTS_ROUTE], otherInput: null, test };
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
  const withShare = withOutsideShareAdvanced(withAi, nowMs);
  if (!withShare.clockView) {
    return withShare;
  }
  const view = advanceClockView(withShare.clockView, activeTournament(withShare.data), nowMs);
  return view === withShare.clockView ? withShare : { ...withShare, clockView: view };
}

/** Continues the progress of "Share outside" on P15 (share-outside.js), and reports a complete share. */
function withOutsideShareAdvanced(state, nowMs) {
  const { state: advanced, event } = advanceOutsideShare(state, nowMs);
  return event ? reportEvent(advanced, event, nowMs) : advanced;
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
 * Opens the quick input page: "Continue" on P02 and P03, "Start tournament", and "Back to quick input" on P11 and P12
 * (M6-01-R17). The page shows the current Draft, or the current hand, with the poker keyboard and the caret at the end
 * of the text (M4-01-R2, M4-09-R15). If the page is in the trail, the trail goes back to it. Else P03 is the page before
 * it, because its back control opens P03 (P06-C5).
 * @param {object} state - the state
 * @returns {object} the new state; the same state if P06 cannot show (no tournament in progress)
 */
export function openLiveMain(state) {
  if (!isRouteAvailable(state, LIVE_MAIN_ROUTE)) {
    return state;
  }
  const index = state.trail.findLastIndex((route) => routesEqual(route, LIVE_MAIN_ROUTE));
  if (index !== -1) {
    return withQuickInputOpened({ ...goBack(state), trail: state.trail.slice(0, index + 1) });
  }
  const infoRoute = tournamentInfoRouteOf(state);
  return navigateTo(navigateTo(state, infoRoute), LIVE_MAIN_ROUTE);
}

/**
 * Goes from the quick input page to P03 (P06-C5). P03 takes the place of P06 in the trail.
 * @param {object} state - the state, with a tournament in progress
 * @returns {object} the new state
 */
export function showTournamentInfo(state) {
  const infoRoute = tournamentInfoRouteOf(state);
  const before = state.trail.slice(0, -1);
  const trail = before.length === 0 ? startTrail(state, infoRoute) : pushRoute(before, infoRoute);
  return { ...goBack(state), trail };
}

/**
 * The messages that wait for the network go when the network is back, with no action of the player (M7-02-R5, A3). A card
 * that waits for the parse gets its content after the parse, and then it also goes (M7-03-R11, A14).
 */
function deliverChatMessages(state) {
  if (!state.data || !state.data.social || !isNetworkOn(state.conditions)) {
    return state;
  }
  const { social, tournament } = state.data;
  const parsed = withParsedCards(social, (card, text) => parsedHandCard(card, text, tournament));
  return hasDeliverableMessages(parsed) ? { ...state, data: { ...state.data, social: deliverQueuedMessages(parsed) } } : state;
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
 * Applies the interruption rules after the page opens again (Part 2, section 4.3): the number, the text, and the tags
 * of the quick input page stay, and the App makes no Draft (M4-09-R12, P2-Q39). The page opens again with the poker
 * keyboard (M4-01-R2, M4-09-R15). A current test task ends with the result "stopped" at the time of its last user action.
 * @param {object} state - the state that the browser kept
 * @returns {object} the new state
 */
export function recoverAfterReload(state) {
  if (isMeasuring(state)) {
    const { lastActivityAtMs } = state.test.measurement;
    const isExpected = currentTask(state).expected ? false : null;
    return finishTask(state, TASK_RESULT.STOPPED, shownInputText(state), isExpected, lastActivityAtMs);
  }
  if (state.mode === MODE.TEST) {
    return { ...state, otherInput: null, trail: [currentTask(state) ? TASK_ROUTE : RESULTS_ROUTE] };
  }
  const opened = withQuickInputOpened(state);
  return opened.otherInput ? { ...opened, otherInput: openedInput(opened.otherInput) } : opened;
}

/** The text that the player typed on the quick input page, for the results of a stopped test task. */
function shownInputText(state) {
  const route = currentRoute(state.trail);
  if (route.page !== PAGE_ID.LIVE_MAIN) {
    return '';
  }
  return textForSave((route.param === null ? currentInputOf(state.data.tournament) : state.otherInput).text);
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
  if (!isValidInputs(value)) {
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
  return value.mode === MODE.TEST ? isValidTest(value.test, value.data) : value.test === null;
}

// ---- Helpers ---------------------------------------------------------------

/** The input of the current hand, and the input of a different hand (quick-input.js). The storage is not trusted. */
function isValidInputs({ data, otherInput }) {
  const currentInput = data?.tournament?.currentInput ?? null;
  return [currentInput, otherInput].every((input) => input === null || isValidInput(input));
}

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

/** P06 opens in the input state: the poker keyboard, and the caret at the end of the text (M4-01-R2, M4-09-R15). */
function withQuickInputOpened(state) {
  const tournament = state.data ? state.data.tournament : null;
  const opened = tournament ? withCurrentInputOpened(tournament) : tournament;
  return opened === tournament ? state : withTournament(state, opened);
}

/** A tap on a different control closes the card keys, the tag panel, and the notice of a failed save (P06-C19, C21). */
function withInputPanelsClosed(state) {
  const tournament = state.data ? state.data.tournament : null;
  const closed = tournament ? withQuickInputClosed(tournament) : tournament;
  const withClosed = closed === tournament ? state : withTournament(state, closed);
  return withClosed.otherInput ? { ...withClosed, otherInput: withPanelsClosed(withClosed.otherInput) } : withClosed;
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
  return { ...state, trail: [isLastTask ? RESULTS_ROUTE : TASK_ROUTE], otherInput: null, chipNotice: null, test };
}
