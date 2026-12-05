/**
 * The page state of P15 (Hand card and share) in the state of the prototype:
 * "shareView". The browser keeps it, so it is not trusted: it has a check.
 *
 * Shape: { fields, friend, sheet, strip }
 * - fields: the shown fields that the player selects on this page, or null for
 *   the selection of the last share (M7-07-R3). The App keeps a change only
 *   with a send or a system share (Part 3, section 5.2, the interruptions of T14).
 * - friend: the friend that the player selected, or null for the friend that
 *   the App selects (M7-04-R2, R10).
 * - sheet: the panel or the dialog over the page, or null. { kind } with kind = SHARE_SHEET:
 *   - FIELDS: the switches of the shown fields (P15-B).
 *   - FRIENDS: the list of all friends (P15-F).
 *   - PROGRESS: "Making the image and the link…" (P15-J). startedAtMs (null:
 *     the next tick starts the time) and linkId, the ID of the new link.
 *   - SYSTEM_SHARE: an example of the system share sheet (P15-K). linkId.
 *   - STOP_CONFIRM: the confirmation of "Stop sharing" (P15-M).
 * - strip: the result strip on P08 after a send or a system share (P15-N,
 *   P15-O), or null: { handNumber, kind: SHARE_STRIP, nickname }.
 *
 * A different page and the back control close the sheet and remove the strip.
 * The time of PROGRESS continues on each tick of the shell (tickAppState).
 * All functions are pure.
 */
import { isObject } from './data-utils.js';
import { isShareableRecord, shareCardFromRecord } from './hand-card.js';
import { currentRoute, previousRoute } from './navigation.js';
import { cardFriendChoices, isValidLinkId, rememberedFieldsOf, withRememberedFields, withShareLink } from './share-data.js';
import { isValidShownFields } from './share-fields.js';
import { clockTimeText } from './structure.js';
import { findRecord } from './tournament.js';

export const SHARE_SHEET = Object.freeze({
  FIELDS: 'fields',
  FRIENDS: 'friends',
  PROGRESS: 'progress',
  SYSTEM_SHARE: 'systemShare',
  STOP_CONFIRM: 'stopConfirm',
});

export const SHARE_STRIP = Object.freeze({ SENT: 'sent', SHARED: 'shared' });

/** How long the App shows "Making the image and the link…" (P15-J). The draft says: for a short time. */
export const SHARE_PROGRESS_MS = 1500;

/** The IDs of the pages P15 and P14 in the routes. */
const SHARE_PAGE_ID = 'P15';
const CHAT_PAGE_ID = 'P14';
const MAX_NICKNAME_LENGTH = 40;

/**
 * Gives the page state with a value for each field.
 * @param {object | null} view - the page state, or null
 * @returns {{ fields: string[] | null, friend: string | null, sheet: object | null, strip: object | null }} the page state
 */
export function shareViewOf(view) {
  if (!isValidShareView(view)) {
    return { fields: null, friend: null, sheet: null, strip: null };
  }
  return { ...view };
}

/**
 * Shows a sheet over the page.
 * @param {object | null} view - the page state
 * @param {object} sheet - the sheet: { kind, ... }
 * @returns {object} the new page state
 */
export function withShareSheet(view, sheet) {
  return { ...shareViewOf(view), sheet };
}

/**
 * Closes the sheet and removes the result strip. A different page and the back control use it.
 * @param {object | null} view - the page state, or null
 * @returns {object | null} the page state, or null
 */
export function withShareSheetClosed(view) {
  return isObject(view) ? { ...shareViewOf(view), sheet: null, strip: null } : null;
}

/**
 * Gives the open sheet of a kind.
 * @param {object | null} view - the page state
 * @param {string} kind - a SHARE_SHEET value
 * @returns {object | null} the sheet, or null if no sheet of this kind is open
 */
export function openShareSheetOf(view, kind) {
  const { sheet } = shareViewOf(view);
  return sheet && sheet.kind === kind ? sheet : null;
}

/**
 * Makes sure that a page state from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the page state can be used
 */
export function isValidShareView(value) {
  if (!isObject(value) || !(value.fields === null || isValidShownFields(value.fields))) {
    return false;
  }
  if (!(value.friend === null || isNickname(value.friend))) {
    return false;
  }
  return (value.sheet === null || isValidSheet(value.sheet)) && (value.strip === null || isValidStrip(value.strip));
}

/**
 * Continues "Making the image and the link…" (P15-J, M7-05-R6). After the short time, the App makes the image card
 * and the share link with the shown fields (M7-05-R2, R4), keeps the selection (M7-07-R3), and opens the example of
 * the system share sheet (P15-K). The shell calls it on each tick.
 * @param {object} state - the state of the prototype
 * @param {number} nowMs - the present time
 * @returns {object} the new state; the same state if nothing changed
 */
export function advanceShareProgress(state, nowMs) {
  const sheet = openShareSheetOf(state.shareView ?? null, SHARE_SHEET.PROGRESS);
  if (!sheet) {
    return state;
  }
  if (sheet.startedAtMs === null) {
    return { ...state, shareView: withShareSheet(state.shareView, { ...sheet, startedAtMs: nowMs }) };
  }
  if (nowMs - sheet.startedAtMs < SHARE_PROGRESS_MS) {
    return state;
  }
  const located = sharedRecordOf(state);
  if (!located) {
    return { ...state, shareView: withShareSheet(state.shareView, null) };
  }
  const { tournament, record } = located;
  const view = shareViewOf(state.shareView);
  const fields = view.fields ?? rememberedFieldsOf(state.data.share);
  const nickname = state.data.account ? state.data.account.nickname : null;
  const card = shareCardFromRecord(record, tournament, fields, { nickname });
  const link = { id: sheet.linkId, tournamentId: tournament.id, handNumber: record.handNumber, madeAt: clockTimeText(nowMs), card };
  const share = withRememberedFields(withShareLink(state.data.share, link), fields);
  return {
    ...state,
    data: { ...state.data, share },
    shareView: withShareSheet(view, { kind: SHARE_SHEET.SYSTEM_SHARE, linkId: sheet.linkId }),
  };
}

/**
 * Gives the record of the current route of P15 and its tournament.
 * @param {object} state - the state of the prototype
 * @returns {{ tournament: object, record: object } | null} the record that the player can share, or null
 */
export function sharedRecordOf(state) {
  const route = currentRoute(state.trail);
  const tournament = state.data ? state.data.tournament : null;
  if (route.page !== SHARE_PAGE_ID || !tournament) {
    return null;
  }
  const record = findRecord(tournament, Number(route.param));
  return record && isShareableRecord(record) ? { tournament, record } : null;
}

/**
 * Gives the shown fields of the page: the selection on the page, or the selection of the last share (M7-07-R3).
 * @param {object} state - the state of the prototype
 * @returns {string[]} the shown fields
 */
export function pageShownFieldsOf(state) {
  return shareViewOf(state.shareView ?? null).fields ?? rememberedFieldsOf(state.data.share);
}

/**
 * Gives the friend that P15 selects: the friend that the player selected, the friend of the chat before P15 ("+ Hand"
 * of P14, M7-04-R10), or the friend that got the last hand card (M7-04-R2).
 * @param {object} state - the state of the prototype
 * @returns {string | null} the nickname, or null if the player has no friend or sent no hand card yet
 */
export function selectedFriendOf(state) {
  const { social, share } = state.data;
  const choices = cardFriendChoices(social, share);
  const { friend } = shareViewOf(state.shareView ?? null);
  if (friend && choices.includes(friend)) {
    return friend;
  }
  const before = previousRoute(state.trail);
  if (before && before.page === CHAT_PAGE_ID && choices.includes(before.param)) {
    return before.param;
  }
  const lastRecipient = share.cardRecipients.find((nickname) => choices.includes(nickname));
  return lastRecipient ?? null;
}

function isValidSheet(sheet) {
  if (!isObject(sheet) || !Object.values(SHARE_SHEET).includes(sheet.kind)) {
    return false;
  }
  if (sheet.kind === SHARE_SHEET.PROGRESS) {
    return isValidLinkId(sheet.linkId) && (sheet.startedAtMs === null || Number.isFinite(sheet.startedAtMs));
  }
  return sheet.kind === SHARE_SHEET.SYSTEM_SHARE ? isValidLinkId(sheet.linkId) : true;
}

function isValidStrip(strip) {
  if (!isObject(strip) || !Number.isInteger(strip.handNumber) || !Object.values(SHARE_STRIP).includes(strip.kind)) {
    return false;
  }
  return strip.nickname === null || isNickname(strip.nickname);
}

function isNickname(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_NICKNAME_LENGTH;
}
