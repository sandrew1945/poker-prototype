/**
 * The page state of P15 (Hand card and share) in the state of the prototype:
 * "shareView". The browser keeps it, so it is not trusted: it has a check. The
 * two pages of P15, "Send to friend" and "Share outside" (share-route.js), use
 * the same shape. One visit of a page of P15 is one preview.
 *
 * Shape: { fields, friend, sheet, strip, linkId, result }
 * - fields: the selection of the shown fields on this page, or null for the
 *   selection of the last share of the channel (M7-07-R3). The App keeps a change
 *   only with a share (Part 3, section 5.2, the interruptions of T14).
 * - friend: the friend that the player selected, or null for the friend that
 *   the App selects (M7-04-R2, R10).
 * - sheet: the panel or the dialog over the page, or null. { kind } with kind = SHARE_SHEET:
 *   - FIELDS: the switches of the shown fields (P15-Z).
 *   - FRIENDS: the list of all friends (P15-F).
 *   - PROGRESS: "Making the image and the link…" (P15-J). method (SHARE_METHOD),
 *     startedAtMs (null: the next tick starts the time), and linkId, the ID of the new link.
 *   - SYSTEM_SHARE: an example of the system share sheet (P15-K). linkId.
 *   - STOP_CONFIRM: the confirmation of "Stop sharing" (P15-M).
 * - strip: the result strip on P08 after a send (P15-AD), or null: { recordId, nickname }.
 * - linkId: the ID of the link that the App made in this preview, or null. The next share of the same preview uses it
 *   again (M7-05-R9).
 * - result: the result of the last share outside, or null (M7-05-R12): { kind (SHARE_RESULT), method (SHARE_METHOD),
 *   reason (SHARE_FAILURE, or null) }. A new result replaces the old one.
 *
 * A different page and the back control close the sheet and remove the strip.
 * The time of PROGRESS continues on each tick of the shell (share-outside.js).
 * All functions are pure.
 */
import { isObject } from './data-utils.js';
import { isHeroInHand, isShareableRecord } from './hand-card.js';
import { currentRoute, previousRoute } from './navigation.js';
import { cardFriendChoices, isValidLinkId, rememberedFieldsOf } from './share-data.js';
import { isValidShownFields, shownFieldsOfShare } from './share-fields.js';
import { readShareRouteParam } from './share-route.js';
import { findRecord } from './tournament.js';

export const SHARE_SHEET = Object.freeze({
  FIELDS: 'fields',
  FRIENDS: 'friends',
  PROGRESS: 'progress',
  SYSTEM_SHARE: 'systemShare',
  STOP_CONFIRM: 'stopConfirm',
});

/** The three methods of "Share outside" (M7-05-R1). */
export const SHARE_METHOD = Object.freeze({ COPY_LINK: 'copyLink', SAVE_IMAGE: 'saveImage', SYSTEM_SHARE: 'systemShare' });

/** The five results of "Share outside" (M7-05-R12). "Handed to the system" does not mean that the other person got it (R13). */
export const SHARE_RESULT = Object.freeze({
  LINK_COPIED: 'linkCopied',
  IMAGE_SAVED: 'imageSaved',
  HANDED_TO_SYSTEM: 'handedToSystem',
  CANCELED: 'canceled',
  FAILED: 'failed',
});

/** The reasons of the result FAILED (M7-05-R12). */
export const SHARE_FAILURE = Object.freeze({ NO_LINK: 'noLink', NO_PHOTO_ACCESS: 'noPhotoAccess' });

/** The IDs of the pages P15 and P14 in the routes. */
const SHARE_PAGE_ID = 'P15';
const CHAT_PAGE_ID = 'P14';
const MAX_NICKNAME_LENGTH = 40;

const EMPTY_VIEW = Object.freeze({ fields: null, friend: null, sheet: null, strip: null, linkId: null, result: null });

/**
 * Gives the page state with a value for each field.
 * @param {object | null} view - the page state, or null
 * @returns {{ fields: string[] | null, friend: string | null, sheet: object | null, strip: object | null,
 *   linkId: string | null, result: object | null }} the page state
 */
export function shareViewOf(view) {
  return isValidShareView(view) ? { ...view } : { ...EMPTY_VIEW };
}

/**
 * Gives the page state of P08 after a send: the result strip "Sent to Mika" (P15-AD).
 * @param {{ recordId: number, nickname: string }} strip - the hand and the friend
 * @returns {object} the page state
 */
export function shareViewWithStrip(strip) {
  return { ...EMPTY_VIEW, strip };
}

/**
 * Shows a sheet over the page.
 * @param {object | null} view - the page state
 * @param {object | null} sheet - the sheet: { kind, ... }, or null to close it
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
  if (!isObject(value)) {
    return false;
  }
  const { fields, friend, sheet, strip, linkId, result } = value;
  return (
    (fields === null || isValidShownFields(fields)) &&
    (friend === null || isNickname(friend)) &&
    (sheet === null || isValidSheet(sheet)) &&
    (strip === null || isValidStrip(strip)) &&
    (linkId === null || isValidLinkId(linkId)) &&
    (result === null || isValidResult(result))
  );
}

/**
 * Gives the hand and the channel of the current route of P15.
 * @param {object} state - the state of the prototype
 * @returns {{ tournament: object, record: object, channel: string, isHeroIn: boolean } | null} the record that the player can
 *   share, the SHARE_CHANNEL, and false for a hand that Hero did not play; or null
 */
export function sharedRecordOf(state) {
  const route = currentRoute(state.trail);
  const tournament = state.data ? state.data.tournament : null;
  const target = route.page === SHARE_PAGE_ID ? readShareRouteParam(route.param) : null;
  if (!tournament || !target) {
    return null;
  }
  const record = findRecord(tournament, target.recordId);
  return record && isShareableRecord(record)
    ? { tournament, record, channel: target.channel, isHeroIn: isHeroInHand(record) }
    : null;
}

/**
 * Gives the selection of the page: that of the player on the page, or that of the last share of the channel (M7-07-R3).
 * It can have fields that the hand does not have (M7-03-R17), so that the App also keeps them for the next hand.
 * @param {object} state - the state of the prototype
 * @param {string} channel - the SHARE_CHANNEL of the page
 * @returns {string[]} the fields of the selection
 */
export function pageSelectionOf(state, channel) {
  return shareViewOf(state.shareView ?? null).fields ?? rememberedFieldsOf(state.data.share, channel);
}

/**
 * Gives the shown fields of the page: the fields of the selection that the hand has and that the channel can show.
 * @param {object} state - the state of the prototype
 * @param {{ channel: string, isHeroIn: boolean }} located - the result of sharedRecordOf()
 * @returns {string[]} the shown fields
 */
export function pageShownFieldsOf(state, located) {
  return shownFieldsOfShare(pageSelectionOf(state, located.channel), located);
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
    const isTimeValid = sheet.startedAtMs === null || Number.isFinite(sheet.startedAtMs);
    return isTimeValid && isValidLinkId(sheet.linkId) && isMethod(sheet.method);
  }
  return sheet.kind === SHARE_SHEET.SYSTEM_SHARE ? isValidLinkId(sheet.linkId) : true;
}

function isValidStrip(strip) {
  return isObject(strip) && Number.isInteger(strip.recordId) && isNickname(strip.nickname);
}

function isValidResult(result) {
  if (!isObject(result) || !Object.values(SHARE_RESULT).includes(result.kind) || !isMethod(result.method)) {
    return false;
  }
  return result.kind === SHARE_RESULT.FAILED ? Object.values(SHARE_FAILURE).includes(result.reason) : result.reason === null;
}

function isMethod(value) {
  return Object.values(SHARE_METHOD).includes(value);
}

function isNickname(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_NICKNAME_LENGTH;
}
