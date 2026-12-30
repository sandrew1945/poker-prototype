/**
 * "Share outside" (P15): the three methods "Copy link", "Save image", and "Open the system share", and their five results.
 * The App stays on the preview after each result (M7-05-R7, R12).
 *
 * - "Copy link" and "Open the system share" make the link (M7-05-R6), so they need a network (R5). They show the progress
 *   (P15-J), which the player can cancel. In one preview, they use the same link while the card does not change (R9).
 * - "Save image" makes no link and needs no network.
 * - A share is complete at "Link copied", "Image saved", or "Handed to the system". The App then keeps the selection of the
 *   shown fields (M7-07-R3) and gives the event HAND_CARD_SHARED.
 *
 * The prototype copies nothing, saves nothing, and opens no system page: the condition "Share outside" gives the result.
 *
 * The functions with a transition give { state, event }: the new state, and the App event for the measurement (or null). The
 * caller reports the event, because app-state.js uses this module on each tick. All functions are pure.
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { CONDITION_ID, conditionValue, isNetworkOn, OUTSIDE_SHARE } from './conditions.js';
import { shareCardFromRecord } from './hand-card.js';
import { findShareLink, withRememberedFields, withShareLink } from './share-data.js';
import { hasHandContent } from './share-fields.js';
import { SHARE_CHANNEL } from './share-route.js';
import {
  openShareSheetOf, pageSelectionOf, pageShownFieldsOf, SHARE_FAILURE, SHARE_METHOD, SHARE_RESULT, SHARE_SHEET, sharedRecordOf,
  shareViewOf, withShareSheet,
} from './share-view.js';
import { clockTimeText } from './structure.js';

/** How long the App shows "Making the image and the link…" (P15-J). The draft says: for a short time. */
export const SHARE_PROGRESS_MS = 1500;

/** The texts of a complete share in the test results. */
const EVENT_TEXTS = Object.freeze({
  [SHARE_RESULT.LINK_COPIED]: 'link copied',
  [SHARE_RESULT.IMAGE_SAVED]: 'image saved',
  [SHARE_RESULT.HANDED_TO_SYSTEM]: 'handed to the system',
});

/**
 * Tells if the player can use a method: the card has hand content (M7-07-R8), and the methods with a link have a network
 * (M7-05-R5).
 * @param {string} method - a SHARE_METHOD value
 * @param {{ hasContent: boolean, conditions: Record<string, string> }} page - the content and the conditions
 * @returns {boolean} true if the control is available
 */
export function isMethodAvailable(method, { hasContent, conditions }) {
  const isKnown = Object.values(SHARE_METHOD).includes(method);
  return isKnown && hasContent && (method === SHARE_METHOD.SAVE_IMAGE || isNetworkOn(conditions));
}

/**
 * A tap on a method, or "Retry" of the same method.
 * @param {object} state - the state
 * @param {{ method: string, linkId: string }} request - the SHARE_METHOD, and the ID of a new link: letters and digits that
 *   nobody can guess (M7-06-R7)
 * @param {number} nowMs - the time of the tap
 * @returns {{ state: object, event: object | null }} the result; the same state if the method is not available
 */
export function startOutsideShare(state, { method, linkId }, nowMs) {
  const located = outsideRecordOf(state);
  const hasContent = located !== null && hasHandContent(pageShownFieldsOf(state, located));
  if (!isMethodAvailable(method, { hasContent, conditions: state.conditions })) {
    return withoutEvent(state);
  }
  if (method === SHARE_METHOD.SAVE_IMAGE) {
    return doesFail(state) ? failed(state, method, SHARE_FAILURE.NO_PHOTO_ACCESS) : completed(state, located, method, SHARE_RESULT.IMAGE_SAVED);
  }
  const link = previewLinkOf(state, located);
  if (link) {
    return withLinkReady(state, located, method, link.id);
  }
  const sheet = { kind: SHARE_SHEET.PROGRESS, method, startedAtMs: nowMs, linkId };
  return withoutEvent({ ...state, shareView: withShareSheet(state.shareView, sheet) });
}

/**
 * Continues the progress (P15-J, M7-05-R6). After the short time, the App makes the link with the shown fields (M7-05-R2,
 * R4). With no network, or if the service makes no link, the result is "Failed" (R12). The shell calls it on each tick.
 * @param {object} state - the state
 * @param {number} nowMs - the present time
 * @returns {{ state: object, event: object | null }} the result; the same state if nothing changed
 */
export function advanceOutsideShare(state, nowMs) {
  const sheet = openShareSheetOf(state.shareView ?? null, SHARE_SHEET.PROGRESS);
  if (!sheet) {
    return withoutEvent(state);
  }
  if (sheet.startedAtMs === null) {
    return withoutEvent({ ...state, shareView: withShareSheet(state.shareView, { ...sheet, startedAtMs: nowMs }) });
  }
  if (nowMs - sheet.startedAtMs < SHARE_PROGRESS_MS) {
    return withoutEvent(state);
  }
  const located = outsideRecordOf(state);
  if (!located || doesFail(state) || !isNetworkOn(state.conditions)) {
    return failed(state, sheet.method, SHARE_FAILURE.NO_LINK);
  }
  return withLinkReady(withNewLink(state, located, sheet.linkId, nowMs), located, sheet.method, sheet.linkId);
}

/**
 * A target of the example of the system share sheet: the App gave the card to the phone. The result is "Handed to the
 * system" (M7-05-R12, R13).
 * @param {object} state - the state
 * @returns {{ state: object, event: object | null }} the result; the same state with no open share sheet
 */
export function handToSystem(state) {
  const located = outsideRecordOf(state);
  if (!located || !openShareSheetOf(state.shareView, SHARE_SHEET.SYSTEM_SHARE)) {
    return withoutEvent(state);
  }
  return completed(state, located, SHARE_METHOD.SYSTEM_SHARE, SHARE_RESULT.HANDED_TO_SYSTEM);
}

/**
 * "Cancel" of the progress, or the close control of the example of the system share sheet: the result is "Canceled"
 * (M7-05-R12). A link that the App made stays active until "Stop sharing" (P3-Q9).
 * @param {object} state - the state
 * @returns {{ state: object, event: object | null }} the result; the same state with no progress and no share sheet
 */
export function cancelOutsideShare(state) {
  const located = outsideRecordOf(state);
  const progress = openShareSheetOf(state.shareView, SHARE_SHEET.PROGRESS);
  if (!located || !(progress || openShareSheetOf(state.shareView, SHARE_SHEET.SYSTEM_SHARE))) {
    return withoutEvent(state);
  }
  const method = progress ? progress.method : SHARE_METHOD.SYSTEM_SHARE;
  const event = createAppEvent(APP_EVENT.SHARE_CANCELED, { recordId: located.record.id, method, text: '' });
  return { state: withResult(state, { kind: SHARE_RESULT.CANCELED, method, reason: null }), event };
}

/** The App made the link of this preview: a copy of the card with only the shown fields (M7-05-R4, M7-06-R4). */
function withNewLink(state, located, linkId, nowMs) {
  const link = {
    id: linkId,
    tournamentId: located.tournament.id,
    recordId: located.record.id,
    madeAt: clockTimeText(nowMs),
    card: outsideCardOf(state, located),
  };
  const data = { ...state.data, share: withShareLink(state.data.share, link) };
  return { ...state, data, shareView: { ...shareViewOf(state.shareView), linkId } };
}

/** The link is ready: "Copy link" is complete, and "Open the system share" shows the example of the share sheet (P15-K). */
function withLinkReady(state, located, method, linkId) {
  if (method === SHARE_METHOD.COPY_LINK) {
    return completed(state, located, method, SHARE_RESULT.LINK_COPIED);
  }
  return withoutEvent({ ...state, shareView: withShareSheet(state.shareView, { kind: SHARE_SHEET.SYSTEM_SHARE, linkId }) });
}

/** A share is complete: the App keeps the selection of the channel (M7-07-R3) and shows the result. */
function completed(state, { record, channel }, method, kind) {
  const share = withRememberedFields(state.data.share, channel, pageSelectionOf(state, channel));
  const event = createAppEvent(APP_EVENT.HAND_CARD_SHARED, {
    recordId: record.id,
    method,
    result: kind,
    text: `Hand ${record.handNumber}: ${EVENT_TEXTS[kind]}`,
  });
  return { state: withResult({ ...state, data: { ...state.data, share } }, { kind, method, reason: null }), event };
}

function failed(state, method, reason) {
  return withoutEvent(withResult(state, { kind: SHARE_RESULT.FAILED, method, reason }));
}

/** Shows one result (M7-05-R12). The sheet closes. */
function withResult(state, result) {
  return { ...state, shareView: { ...withShareSheet(state.shareView, null), result } };
}

function withoutEvent(state) {
  return { state, event: null };
}

function doesFail(state) {
  return conditionValue(state.conditions, CONDITION_ID.OUTSIDE_SHARE) === OUTSIDE_SHARE.FAILS;
}

/** The link of this preview, if it is active and its card is the card of the page (M7-05-R9); or null. */
function previewLinkOf(state, located) {
  const { linkId } = shareViewOf(state.shareView);
  const link = linkId ? findShareLink(state.data.share, linkId) : null;
  const isCurrent = link !== null && !link.isStopped && JSON.stringify(link.card) === JSON.stringify(outsideCardOf(state, located));
  return isCurrent ? link : null;
}

function outsideCardOf(state, located) {
  const nickname = state.data.account ? state.data.account.nickname : null;
  return shareCardFromRecord(located.record, located.tournament, pageShownFieldsOf(state, located), { nickname });
}

/** The hand of "Share outside", or null for "Send to friend" and for a different page. */
function outsideRecordOf(state) {
  const located = sharedRecordOf(state);
  return located && located.channel === SHARE_CHANNEL.OUTSIDE ? located : null;
}
