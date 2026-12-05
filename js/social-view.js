/**
 * The page state of P13 (Friends) and P14 (Chat) in the state of the
 * prototype: "socialView". The browser keeps it, so it is not trusted: it has a check.
 *
 * Shape: { addTab, searchText, searchResult, isCameraNoticeShown, sheet }
 * - addTab: the method of "+ Add friend" (ADD_TAB; drafts P13-B, P13-G, P13-K).
 * - searchText and searchResult: the nickname of the last "Find" and its result (friends.js, SEARCH_RESULT).
 * - isCameraNoticeShown: "No camera permission" shows on the tab "QR code" (P13-I).
 * - sheet: the panel or the dialog over the page, or null. { kind, nickname, ... } with kind = SHEET_KIND:
 *   - MENU: the menu of a person (P13-C, P14-B). source: MENU_SOURCE.
 *   - CONFIRM_BLOCK: the confirmation of a block (P13-D, P14-H).
 *   - REPORT: the report of a person or of a message (P13-M, P14-G). messageId, reason, details.
 *   - REPORT_RECEIVED: "Report received" and the question about a block (P13-N).
 *   - PLAYER: the player of a QR code or of an invite link (P13-J).
 *   - SHARE: the system share sheet of the invite link (an example of a system screen).
 *   - LOCK_SCREEN: the lock screen of the phone with system notifications (P13-P, an example of a system screen).
 *   - HANDS: the list "Recent hands" after "+ Hand" (P14-D).
 *
 * A different page and the back control close the sheet. All functions are pure.
 */
import { isObject } from './data-utils.js';

export const ADD_TAB = Object.freeze({ NICKNAME: 'nickname', QR_CODE: 'qrCode', INVITE_LINK: 'inviteLink' });

export const SHEET_KIND = Object.freeze({
  MENU: 'menu',
  CONFIRM_BLOCK: 'confirmBlock',
  REPORT: 'report',
  REPORT_RECEIVED: 'reportReceived',
  PLAYER: 'player',
  SHARE: 'share',
  LOCK_SCREEN: 'lockScreen',
  HANDS: 'hands',
});

/**
 * The screens of P13 and the parameter of their route: "#/P13" the friend list (P13-A), "#/P13/add" "+ Add friend",
 * "#/P13/scan" the scan of a QR code (P13-H), and "#/P13/blocked" the block list (P13-O).
 */
export const FRIENDS_SCREEN = Object.freeze({ LIST: null, ADD: 'add', SCAN: 'scan', BLOCKED: 'blocked' });

/**
 * The start of the route parameter of P14 for the full record of a card message, for example "#/P14/card-Mika-5".
 * A nickname has no "-" (M10-03), so a chat route "#/P14/Mika" is never a card route.
 */
export const CARD_ROUTE_PREFIX = 'card-';

/** Where the menu of a person opened: a friend of the list, a friend request, or the chat. */
export const MENU_SOURCE = Object.freeze({ FRIEND: 'friend', REQUEST: 'request', CHAT: 'chat' });

const SHEETS_WITH_PERSON = Object.freeze([
  SHEET_KIND.MENU, SHEET_KIND.CONFIRM_BLOCK, SHEET_KIND.REPORT, SHEET_KIND.REPORT_RECEIVED, SHEET_KIND.PLAYER,
]);
const MAX_TEXT_LENGTH = 300;

/**
 * Gives the page state with a value for each field.
 * @param {object | null} view - the page state, or null
 * @returns {object} the page state
 */
export function socialViewOf(view) {
  if (!isValidSocialView(view)) {
    return { addTab: ADD_TAB.NICKNAME, searchText: '', searchResult: null, isCameraNoticeShown: false, sheet: null };
  }
  return { ...view };
}

/**
 * Shows a sheet over the page.
 * @param {object | null} view - the page state
 * @param {object} sheet - the sheet: { kind, ... }
 * @returns {object} the new page state
 */
export function withSheet(view, sheet) {
  return { ...socialViewOf(view), sheet };
}

/**
 * Closes the sheet. A different page and the back control use it.
 * @param {object | null} view - the page state, or null
 * @returns {object | null} the page state with no sheet, or null
 */
export function withSocialSheetClosed(view) {
  return isObject(view) ? { ...socialViewOf(view), sheet: null } : null;
}

/**
 * Gives the open sheet of a kind.
 * @param {object | null} view - the page state
 * @param {string} kind - a SHEET_KIND value
 * @returns {object | null} the sheet, or null if no sheet of this kind is open
 */
export function openSheetOf(view, kind) {
  const { sheet } = socialViewOf(view);
  return sheet && sheet.kind === kind ? sheet : null;
}

/**
 * Makes sure that a page state from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the page state can be used
 */
export function isValidSocialView(value) {
  if (!isObject(value) || !Object.values(ADD_TAB).includes(value.addTab)) {
    return false;
  }
  if (typeof value.searchText !== 'string' || value.searchText.length > MAX_TEXT_LENGTH || typeof value.isCameraNoticeShown !== 'boolean') {
    return false;
  }
  const isResultValid =
    value.searchResult === null ||
    (isObject(value.searchResult) && typeof value.searchResult.kind === 'string' && typeof value.searchResult.nickname === 'string');
  return isResultValid && (value.sheet === null || isValidSheet(value.sheet));
}

function isValidSheet(sheet) {
  if (!isObject(sheet) || !Object.values(SHEET_KIND).includes(sheet.kind)) {
    return false;
  }
  if (SHEETS_WITH_PERSON.includes(sheet.kind) && typeof sheet.nickname !== 'string') {
    return false;
  }
  if (sheet.kind === SHEET_KIND.MENU && !Object.values(MENU_SOURCE).includes(sheet.source)) {
    return false;
  }
  if (sheet.kind === SHEET_KIND.REPORT) {
    const isMessageValid = sheet.messageId === null || typeof sheet.messageId === 'string';
    const isReasonValid = sheet.reason === null || typeof sheet.reason === 'string';
    return isMessageValid && isReasonValid && typeof sheet.details === 'string' && sheet.details.length <= MAX_TEXT_LENGTH;
  }
  return true;
}

/**
 * Tells if a route parameter is a screen of P13.
 * @param {string | null} param - the parameter of the route
 * @returns {boolean} true for a screen of P13
 */
export function isFriendsScreen(param) {
  return Object.values(FRIENDS_SCREEN).includes(param);
}

/**
 * Gives the route parameter of the full record of a card message.
 * @param {string} messageId - the ID of the message
 * @returns {string} for example "card-Mika-5"
 */
export function cardRouteParam(messageId) {
  return `${CARD_ROUTE_PREFIX}${messageId}`;
}

/**
 * Gives the ID of the card message of a route parameter of P14.
 * @param {string | null} param - the parameter of the route
 * @returns {string | null} the ID of the message, or null if the route is a chat
 */
export function cardMessageIdOf(param) {
  return typeof param === 'string' && param.startsWith(CARD_ROUTE_PREFIX) ? param.slice(CARD_ROUTE_PREFIX.length) : null;
}
