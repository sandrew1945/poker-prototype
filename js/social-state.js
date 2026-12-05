/**
 * The state transitions that the pages P13 (Friends) and P14 (Chat) share:
 * the panels and the dialogs of a person (the menu, the block, the report,
 * and "Report received"). All functions are pure: each takes the state of the
 * prototype and returns a new state. The page code counts each tap as a user
 * action before it calls them.
 *
 * Block and report need a network (M7-08-R14): without a network, the
 * controls are not available, and these transitions change nothing.
 *
 * Sources: "Poker PRD Part 3", M7-08-R1 to R8, and the drafts P13-friends-v2-1,
 * -5, P14-chat-v2-1, and -3.
 */
import { readCondition } from './app-state.js';
import { findFriend, findMessage, setMuted } from './chat.js';
import { CONDITION_ID, NETWORK } from './conditions.js';
import { blockPerson, isReportReason, sendReport } from './friends.js';
import { createRoute, currentRoute, routesEqual } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { cardMessageIdOf, MENU_SOURCE, openSheetOf, SHEET_KIND, withSheet, withSocialSheetClosed } from './social-view.js';
import { clockTimeText } from './structure.js';

const FRIEND_LIST_ROUTE = createRoute(PAGE_ID.FRIENDS);

/**
 * Tells if the simulated phone has a network connection.
 * @param {object} state - the state
 * @returns {boolean} true if the condition "Network" is on
 */
export function isSocialNetworkOn(state) {
  return readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON;
}

/**
 * Gives a state with new social data.
 * @param {object} state - the state
 * @param {object} social - the new social data
 * @returns {object} the new state; the same state if the data did not change
 */
export function withSocial(state, social) {
  return social === state.data.social ? state : { ...state, data: { ...state.data, social } };
}

/**
 * Opens the menu of a person: "Block" and "Report" (P13-C, P14-B; P3-Q33). In the chat, the menu also has
 * "Mute messages" (M7-08-R9).
 * @param {object} state - the state
 * @param {string} nickname - the nickname of the person
 * @param {string} source - a MENU_SOURCE value
 * @returns {object} the new state
 */
export function openPersonMenu(state, nickname, source) {
  if (!Object.values(MENU_SOURCE).includes(source)) {
    return state;
  }
  return { ...state, socialView: withSheet(state.socialView, { kind: SHEET_KIND.MENU, nickname, source }) };
}

/**
 * The close control of a panel or a dialog, "Cancel", "Not now", or a tap on the dark page around it.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeSocialSheet(state) {
  return { ...state, socialView: withSocialSheetClosed(state.socialView ?? null) };
}

/**
 * "Block" in the menu: the confirmation (P13-D, P14-H; M7-08-A1).
 * @param {object} state - the state
 * @returns {object} the new state; the same state with no menu or no network
 */
export function openBlockConfirm(state) {
  const menu = openSheetOf(state.socialView, SHEET_KIND.MENU);
  if (!menu || !isSocialNetworkOn(state)) {
    return state;
  }
  const sheet = { kind: SHEET_KIND.CONFIRM_BLOCK, nickname: menu.nickname, isFromChat: menu.source === MENU_SOURCE.CHAT };
  return { ...state, socialView: withSheet(state.socialView, sheet) };
}

/**
 * "Block" in the confirmation (M7-08-R2, R3): the person goes to the block list. In the chat of that person, the
 * App shows the friend list, because the chat shows no new content.
 * @param {object} state - the state
 * @returns {object} the new state; the same state with no confirmation or no network
 */
export function confirmBlock(state) {
  const confirmation = openSheetOf(state.socialView, SHEET_KIND.CONFIRM_BLOCK);
  return confirmation ? blockAndClose(state, confirmation.nickname) : state;
}

/**
 * "Report" in the menu (M7-08-R5): the report of the person (P13-M).
 * @param {object} state - the state
 * @returns {object} the new state; the same state with no menu or no network
 */
export function openPersonReport(state) {
  const menu = openSheetOf(state.socialView, SHEET_KIND.MENU);
  if (!menu || !isSocialNetworkOn(state)) {
    return state;
  }
  return openReport(state, menu.nickname, null);
}

/**
 * Opens the report of a person or of one message of a friend (P13-M, P14-G; M7-08-R5, P3-Q37).
 * @param {object} state - the state
 * @param {string} nickname - the nickname of the person
 * @param {string | null} messageId - the ID of the reported message, or null for a report of the person
 * @returns {object} the new state
 */
export function openReport(state, nickname, messageId) {
  const sheet = { kind: SHEET_KIND.REPORT, nickname, messageId, reason: null, details: '' };
  return { ...state, socialView: withSheet(state.socialView, sheet) };
}

/**
 * Selects the reason of the report. The typed details stay.
 * @param {object} state - the state
 * @param {string} reason - a REPORT_REASON value
 * @param {string} details - the typed details
 * @returns {object} the new state; the same state with no report or an unknown reason
 */
export function selectReportReason(state, reason, details) {
  const report = openSheetOf(state.socialView, SHEET_KIND.REPORT);
  if (!report || !isReportReason(reason)) {
    return state;
  }
  return { ...state, socialView: withSheet(state.socialView, { ...report, reason, details: keptDetails(details) }) };
}

/**
 * "Send report" (M7-08-R6, R7): the report goes to the operator, and the App shows "Report received" with the
 * question about a block (P13-N).
 * @param {object} state - the state
 * @param {string} details - the typed details
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state with no reason or no network
 */
export function submitReport(state, details, nowMs) {
  const report = openSheetOf(state.socialView, SHEET_KIND.REPORT);
  if (!report || !isReportReason(report.reason) || !isSocialNetworkOn(state)) {
    return state;
  }
  const social = sendReport(state.data.social, {
    nickname: report.nickname,
    messageId: report.messageId,
    reason: report.reason,
    details,
    time: clockTimeText(nowMs),
  });
  const sheet = { kind: SHEET_KIND.REPORT_RECEIVED, nickname: report.nickname };
  return { ...withSocial(state, social), socialView: withSheet(state.socialView, sheet) };
}

/**
 * "Block <nickname>" after a report (P13-N, M7-08-R6).
 * @param {object} state - the state
 * @returns {object} the new state; the same state with no question or no network
 */
export function blockAfterReport(state) {
  const question = openSheetOf(state.socialView, SHEET_KIND.REPORT_RECEIVED);
  return question ? blockAndClose(state, question.nickname) : state;
}

/**
 * "Mute messages" in the menu of the chat (M7-08-R9): the switch saves at once.
 * @param {object} state - the state
 * @returns {object} the new state; the same state with no chat menu or no network
 */
export function toggleMute(state) {
  const menu = openSheetOf(state.socialView, SHEET_KIND.MENU);
  const friend = menu ? findFriend(state.data.social, menu.nickname) : null;
  if (!friend || !isSocialNetworkOn(state)) {
    return state;
  }
  return withSocial(state, setMuted(state.data.social, friend.nickname, !friend.isMuted));
}

/**
 * Keeps the typed details of a report in the page state, so a new content of the page shows them again.
 * @param {string} details - the typed details
 * @returns {string} the details, cut at the limit of the page state
 */
export function keptDetails(details) {
  return String(details ?? '').slice(0, 300);
}

function blockAndClose(state, nickname) {
  if (!isSocialNetworkOn(state)) {
    return state;
  }
  const blocked = closeSocialSheet(withSocial(state, blockPerson(state.data.social, nickname)));
  return isOnChatOf(state, nickname) ? leaveToFriendList(blocked) : blocked;
}

/** The chat of the person, or the full record of a card in this chat, is the current page. */
function isOnChatOf(state, nickname) {
  const route = currentRoute(state.trail);
  if (route.page !== PAGE_ID.CHAT) {
    return false;
  }
  const messageId = cardMessageIdOf(route.param);
  if (messageId === null) {
    return route.param === nickname;
  }
  const found = findMessage(state.data.social, messageId);
  return Boolean(found) && found.friend.nickname === nickname;
}

/** Goes back to the friend list in the trail, or opens it in the place of the current page. */
function leaveToFriendList(state) {
  const index = state.trail.findLastIndex((route) => routesEqual(route, FRIEND_LIST_ROUTE));
  const trail = index >= 0 ? state.trail.slice(0, index + 1) : [...state.trail.slice(0, -1), FRIEND_LIST_ROUTE];
  return { ...state, trail };
}
