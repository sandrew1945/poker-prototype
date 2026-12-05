/**
 * The state transitions of the page P13 (Friends). All functions are pure:
 * each takes the state of the prototype and returns a new state. The page
 * code counts each tap as a user action before it calls them.
 *
 * A friend request, "Accept", "Decline", "Unblock", and the notification
 * settings need a network (M7-01-R12, M7-08-R14): without a network, the
 * controls are not available, and these transitions change nothing. The
 * prototype does not use the camera: the condition "Camera access" gives the
 * answer of the phone (P13-H, P13-I).
 *
 * Sources: "Poker PRD Part 3", M7-01, M7-08-R4, R9 to R13, and the drafts
 * P13-friends-v2-1 to -6.
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { goBack, navigateTo, readCondition, registerKeyPress, reportEvent } from './app-state.js';
import { markChatRead } from './chat.js';
import { CAMERA, CONDITION_ID } from './conditions.js';
import {
  acceptRequest, declineRequest, MAX_SEARCH_LENGTH, scannedPlayer, SEARCH_RESULT, searchPlayer, sendFriendRequest,
  setNotification, unblockPerson,
} from './friends.js';
import { createRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { NOTIFICATION_KIND } from './social-labels.js';
import { isSocialNetworkOn, withSocial } from './social-state.js';
import { ADD_TAB, FRIENDS_SCREEN, openSheetOf, SHEET_KIND, socialViewOf, withSheet } from './social-view.js';

/** The ID of the typed field of the search in the measurement. */
export const NICKNAME_FIELD_ID = 'friendNickname';

/** The method of a friend request in the event FRIEND_REQUEST_SENT. */
export const REQUEST_METHOD = Object.freeze({ NICKNAME: 'nickname', QR_CODE: 'qrCode' });

/**
 * "+ Add friend" (M7-01-R1): the page with the three methods. It opens with the method "Nickname" and an empty box.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openAddFriend(state) {
  const opened = navigateTo(state, createRoute(PAGE_ID.FRIENDS, FRIENDS_SCREEN.ADD));
  const view = { ...socialViewOf(opened.socialView), addTab: ADD_TAB.NICKNAME, searchText: '', searchResult: null, isCameraNoticeShown: false };
  return { ...opened, socialView: view };
}

/**
 * Shows a method of "+ Add friend": "Nickname", "QR code", or "Invite link".
 * @param {object} state - the state
 * @param {string} tab - an ADD_TAB value
 * @param {string} searchText - the typed nickname, which stays
 * @returns {object} the new state; the same state if the method is not known
 */
export function selectAddTab(state, tab, searchText) {
  if (!Object.values(ADD_TAB).includes(tab)) {
    return state;
  }
  const view = { ...socialViewOf(state.socialView), addTab: tab, searchText: keptSearchText(searchText), isCameraNoticeShown: false };
  return { ...state, socialView: view };
}

/**
 * Counts a key press in the box of the nickname (one typed field).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the key press
 * @returns {object} the new state
 */
export function countNicknameKey(state, nowMs) {
  return registerKeyPress(state, NICKNAME_FIELD_ID, nowMs);
}

/**
 * "Find" (M7-01-R3, R10): the search by the full nickname. The result shows below the box (P13-B, P13-E, P13-F).
 * @param {object} state - the state
 * @param {string} text - the typed nickname
 * @returns {object} the new state; the same state for an empty box
 */
export function findPlayer(state, text) {
  const result = searchPlayer(state.data.social, state.data.account ? state.data.account.nickname : '', text);
  if (!result) {
    return state;
  }
  return { ...state, socialView: { ...socialViewOf(state.socialView), searchText: keptSearchText(text), searchResult: result } };
}

/**
 * "Send friend request" of the search result (M7-01-R2, M7-01-A1). The key then shows "Request sent".
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state with no player found or no network
 */
export function sendRequestToFoundPlayer(state, nowMs) {
  const { searchResult } = socialViewOf(state.socialView);
  if (!searchResult || searchResult.kind !== SEARCH_RESULT.FOUND) {
    return state;
  }
  return sendRequest(state, searchResult.nickname, REQUEST_METHOD.NICKNAME, nowMs);
}

/**
 * "Send friend request" in the panel of a player from a QR code or an invite link (P13-J, M7-01-R4, R5).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state with no panel or no network
 */
export function sendRequestFromPanel(state, nowMs) {
  const panel = openSheetOf(state.socialView, SHEET_KIND.PLAYER);
  return panel ? sendRequest(state, panel.nickname, REQUEST_METHOD.QR_CODE, nowMs) : state;
}

/**
 * "Accept" of a friend request (M7-01-R6, R8): one tap.
 * @param {object} state - the state
 * @param {string} nickname - the nickname of the person
 * @returns {object} the new state; the same state with no network
 */
export function acceptFriendRequest(state, nickname) {
  return isSocialNetworkOn(state) ? withSocial(state, acceptRequest(state.data.social, nickname)) : state;
}

/**
 * "Decline" of a friend request (M7-01-R6, R7): one tap. The App does not tell the other person.
 * @param {object} state - the state
 * @param {string} nickname - the nickname of the person
 * @returns {object} the new state; the same state with no network
 */
export function declineFriendRequest(state, nickname) {
  return isSocialNetworkOn(state) ? withSocial(state, declineRequest(state.data.social, nickname)) : state;
}

/**
 * The row "Block list": the block list (P13-O, M7-08-R4).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openBlockList(state) {
  return navigateTo(state, createRoute(PAGE_ID.FRIENDS, FRIENDS_SCREEN.BLOCKED));
}

/**
 * "Unblock" (M7-08-R4, M7-08-A3).
 * @param {object} state - the state
 * @param {string} nickname - the nickname of the person
 * @returns {object} the new state; the same state with no network
 */
export function unblock(state, nickname) {
  return isSocialNetworkOn(state) ? withSocial(state, unblockPerson(state.data.social, nickname)) : state;
}

/**
 * A switch of the notification control (M7-08-R9, R12). It saves at once.
 * @param {object} state - the state
 * @param {string} setting - a NOTIFICATION_SETTING value
 * @returns {object} the new state; the same state with no network
 */
export function toggleNotification(state, setting) {
  if (!isSocialNetworkOn(state)) {
    return state;
  }
  const { notifications } = state.data.social;
  return withSocial(state, setNotification(state.data.social, setting, !notifications[setting]));
}

/**
 * "Scan a QR code" (M7-01-R4). With the camera permission, the scan view opens (P13-H). Without it, the tab
 * shows "No camera permission" (P13-I): the other two methods stay available.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function startScan(state) {
  if (readCondition(state, CONDITION_ID.CAMERA) === CAMERA.NONE) {
    return { ...state, socialView: { ...socialViewOf(state.socialView), isCameraNoticeShown: true } };
  }
  return navigateTo(state, createRoute(PAGE_ID.FRIENDS, FRIENDS_SCREEN.SCAN));
}

/**
 * A tap on the sample picture of the scan view: the simulated scan finds the player, and the panel of P13-J
 * shows on the page before the scan view.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function completeScan(state) {
  const back = goBack(state);
  return { ...back, socialView: withSheet(back.socialView, { kind: SHEET_KIND.PLAYER, nickname: scannedPlayer() }) };
}

/**
 * "Make invite link and share" (M7-01-R5): the App makes the link and opens the system share sheet. The prototype
 * shows an example of the sheet; it sends nothing.
 * @param {object} state - the state
 * @returns {object} the new state; the same state with no network
 */
export function shareInviteLink(state) {
  return isSocialNetworkOn(state) ? { ...state, socialView: withSheet(state.socialView, { kind: SHEET_KIND.SHARE }) } : state;
}

/**
 * A tap on a friend of the list: the chat (M7-01-R9). Its messages are read (M7-02-R7).
 * @param {object} state - the state
 * @param {string} nickname - the nickname of the friend
 * @returns {object} the new state
 */
export function openChat(state, nickname) {
  const opened = navigateTo(state, createRoute(PAGE_ID.CHAT, nickname));
  return withSocial(opened, markChatRead(opened.data.social, nickname));
}

/**
 * A tap on a system notification of the lock screen (P13-P): a message or a hand opens the chat of the friend
 * (M7-02-R8); a friend request shows the friend list.
 * @param {object} state - the state
 * @param {number} index - the index of the notification
 * @returns {object} the new state
 */
export function openNotification(state, index) {
  const notification = SAMPLE_DATA.social.lockScreen.notifications[index];
  const closed = { ...state, socialView: { ...socialViewOf(state.socialView), sheet: null } };
  if (!notification || notification.kind === NOTIFICATION_KIND.REQUEST) {
    return closed;
  }
  return openChat(closed, notification.nickname);
}

function sendRequest(state, nickname, method, nowMs) {
  if (!isSocialNetworkOn(state)) {
    return state;
  }
  const social = sendFriendRequest(state.data.social, nickname);
  if (social === state.data.social) {
    return state;
  }
  const event = createAppEvent(APP_EVENT.FRIEND_REQUEST_SENT, { nickname, method, text: `Friend request to ${nickname}` });
  return reportEvent(withSocial(state, social), event, nowMs);
}

function keptSearchText(text) {
  return String(text ?? '').slice(0, MAX_SEARCH_LENGTH);
}
