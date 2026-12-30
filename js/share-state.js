/**
 * The state transitions of the two pages of P15 (Hand card and share), "Send to friend" and "Share outside", and of the
 * result strip on P08. All functions are pure: each takes the state of the
 * prototype and returns a new state. The page code counts each tap on a
 * control of the App as a user action before it calls them. A tap on an
 * example of a system screen is not a user action of the App.
 *
 * T14 (M7-04): "Send to friend" on P08, then "Send to Mika". The card goes into the chat, and P08 shows "Sent to Mika" with
 * "Go to chat". T15 (M7-05): "Share outside" on P08, then one of the three methods (share-outside.js). The App stays on the
 * preview and shows one result.
 *
 * Sources: "Poker PRD Part 3", M7-03 to M7-07, section 5.2 (T14, T15, and
 * the interruptions), and the drafts P15-card-share-v2-4 to -10.
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { goBack, navigateTo, registerKeyPress, reportEvent } from './app-state.js';
import { findFriend, sendCardMessage, sendTextMessage } from './chat.js';
import { shareCardFromRecord } from './hand-card.js';
import { createRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import {
  activeLinkOf, noteOf, noteTextOf, withCardRecipient, withLinksStopped, withNote, withRememberedFields,
} from './share-data.js';
import { fieldsOfHand, hasHandContent, isFieldOfChannel, toggleShownField } from './share-fields.js';
import { cancelOutsideShare, handToSystem, startOutsideShare } from './share-outside.js';
import { SHARE_CHANNEL } from './share-route.js';
import {
  openShareSheetOf, pageSelectionOf, pageShownFieldsOf, selectedFriendOf, SHARE_RESULT, SHARE_SHEET, sharedRecordOf,
  shareViewOf, shareViewWithStrip, withShareSheet,
} from './share-view.js';
import { isSocialNetworkOn } from './social-state.js';
import { FRIENDS_SCREEN } from './social-view.js';
import { clockTimeText } from './structure.js';

/** The ID of the typed field of the note in the measurement. */
export const NOTE_FIELD_ID = 'shareNote';

/** The results after which T15 is complete (Part 3, section 5.2). */
const COMPLETE_RESULTS = Object.freeze([SHARE_RESULT.LINK_COPIED, SHARE_RESULT.IMAGE_SAVED, SHARE_RESULT.HANDED_TO_SYSTEM]);

/**
 * "Edit" (M7-07-R4) or "Edit the shown fields" (P15-H): the switches of the fields in the lower half (P15-Z).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openFieldsSheet(state) {
  return { ...state, shareView: withShareSheet(state.shareView, { kind: SHARE_SHEET.FIELDS }) };
}

/**
 * A switch of a field (M7-07-R5): the card changes at once. The App keeps the change only with a share.
 * @param {object} state - the state
 * @param {string} field - a SHARE_FIELD value
 * @returns {object} the new state; the same state with no open switches, and for a field that is not available
 */
export function toggleField(state, field) {
  const located = sharedRecordOf(state);
  if (!located || !openShareSheetOf(state.shareView, SHARE_SHEET.FIELDS)) {
    return state;
  }
  const { channel, isHeroIn } = located;
  if (!fieldsOfHand(isHeroIn).includes(field) || !isFieldOfChannel(field, channel)) {
    return state;
  }
  const fields = toggleShownField(pageSelectionOf(state, channel), field);
  return { ...state, shareView: { ...shareViewOf(state.shareView), fields } };
}

/**
 * "Done", "Cancel", or the close control of a panel or a dialog of P15. "Cancel" of the progress and the close control of
 * the example of the system share sheet give the result "Canceled" (M7-05-R12). The App stays on P15 (R7).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function closeShareSheet(state, nowMs) {
  const { state: canceled, event } = cancelOutsideShare(state);
  return event ? reportEvent(canceled, event, nowMs) : { ...state, shareView: withShareSheet(state.shareView, null) };
}

/**
 * A tap on a friend of the row "Send to" (M7-04-R3).
 * @param {object} state - the state
 * @param {string} nickname - the nickname of the friend
 * @returns {object} the new state; the same state if the person is not a friend
 */
export function selectFriend(state, nickname) {
  if (!findFriend(state.data.social, nickname)) {
    return state;
  }
  return { ...state, shareView: { ...shareViewOf(state.shareView), friend: nickname, sheet: null } };
}

/**
 * "All friends" (M7-04-R3): the list of all friends (P15-F).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openAllFriends(state) {
  return { ...state, shareView: withShareSheet(state.shareView, { kind: SHARE_SHEET.FRIENDS }) };
}

/**
 * A key press in the box of the note: it counts in the typed field, and the App keeps the text when the player goes
 * back (Part 3, section 5.2, the interruptions of T14).
 * @param {object} state - the state
 * @param {string} text - the text in the box
 * @param {number} nowMs - the time of the key press
 * @returns {object} the new state
 */
export function typeNote(state, text, nowMs) {
  const located = sharedRecordOf(state);
  if (!located) {
    return state;
  }
  const share = withNote(state.data.share, notePlaceOf(located), text);
  const kept = share === state.data.share ? state : { ...state, data: { ...state.data, share } };
  return registerKeyPress(kept, NOTE_FIELD_ID, nowMs);
}

/**
 * "Send to Mika" (M7-04-R4, R5): the card of the shown fields goes into the chat with the friend, and the note goes
 * after it as a text message. Without a network, or while the hand waits for the parse, the card waits (M7-04-R9).
 * The App keeps the selection of the channel (M7-07-R3) and goes back to the page before P15. P08 shows "Sent to Mika"
 * (P15-AD).
 * A later change of the record does not change the card (M7-03-R9).
 * @param {object} state - the state
 * @param {string} noteText - the text in the box of the note
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the App cannot send (no friend or no hand content)
 */
export function sendHandCard(state, noteText, nowMs) {
  const located = sharedRecordOf(state);
  if (!located || located.channel !== SHARE_CHANNEL.FRIEND) {
    return state;
  }
  const nickname = selectedFriendOf(state);
  const fields = pageShownFieldsOf(state, located);
  if (!nickname || !hasHandContent(fields)) {
    return state;
  }
  const { tournament, record, channel } = located;
  const send = { time: clockTimeText(nowMs), isNetworkOn: isSocialNetworkOn(state) };
  const card = shareCardFromRecord(record, tournament, fields);
  const sent = sendCardMessage(state.data.social, nickname, card, { ...send, textToParse: record.text });
  const note = noteTextOf(noteText);
  // The note goes directly after the card: while the card waits, the note waits (M7-04-R5, M7-04-A5).
  const noteSend = { ...send, keepsUnsentText: true, followsMessageId: sent.message.id };
  const withNoteMessage = note ? sendTextMessage(sent.social, nickname, note, noteSend) : null;
  const social = withNoteMessage ? withNoteMessage.social : sent.social;
  const kept = withRememberedFields(state.data.share, channel, pageSelectionOf(state, channel));
  const share = withNote(withCardRecipient(kept, nickname), notePlaceOf(located), '');
  const event = createAppEvent(APP_EVENT.HAND_CARD_SENT, {
    recordId: record.id,
    nickname,
    status: sent.message.status,
    hasNote: note !== null,
    text: `Hand ${record.handNumber} to ${nickname}`,
  });
  const back = goBack({ ...state, data: { ...state.data, social, share } });
  return reportEvent({ ...back, shareView: shareViewWithStrip({ recordId: record.id, nickname }) }, event, nowMs);
}

/**
 * "Copy link", "Save image", or "Open the system share" (M7-05-R1, R2), or "Retry" of the same method (R12).
 * @param {object} state - the state
 * @param {{ method: string, linkId: string }} request - the SHARE_METHOD value, and the ID of a new link
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the method is not available
 */
export function shareOutside(state, request, nowMs) {
  return withReportedEvent(startOutsideShare(state, request, nowMs), nowMs);
}

/**
 * A target of the example of the system share sheet: the App stays on the preview and shows "Handed to the system"
 * (M7-05-R7, R12, R13).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state with no open share sheet
 */
export function shareToTarget(state, nowMs) {
  return withReportedEvent(handToSystem(state), nowMs);
}

function withReportedEvent({ state, event }, nowMs) {
  return event ? reportEvent(state, event, nowMs) : state;
}

/**
 * The control of the prototype on "Share outside": it opens the share page of the newest link of the hand (P17), as a
 * person who gets the link sees it.
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the hand has no active link
 */
export function openSharePage(state) {
  const link = pageLinkOf(state);
  return link ? navigateTo(state, createRoute(PAGE_ID.SHARE_PAGE, link.id)) : state;
}

/** The newest active link of the hand of P15, or null. */
function pageLinkOf(state) {
  const located = sharedRecordOf(state);
  return located ? activeLinkOf(state.data.share, located.tournament.id, located.record.id) : null;
}

/**
 * "Stop sharing" (M7-05-R8): the confirmation (P15-M).
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the hand has no active link
 */
export function openStopConfirm(state) {
  return pageLinkOf(state) ? { ...state, shareView: withShareSheet(state.shareView, { kind: SHARE_SHEET.STOP_CONFIRM }) } : state;
}

/**
 * "Stop sharing" in the confirmation: all the links of the hand stop at once (M7-05-R8, M7-06-R8). The share page
 * then shows "Sharing has stopped" (P17-B). The status of the last share goes away, because
 * it can tell about a link that does not operate now.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function confirmStopSharing(state) {
  const located = sharedRecordOf(state);
  if (!located || !openShareSheetOf(state.shareView, SHARE_SHEET.STOP_CONFIRM)) {
    return state;
  }
  const share = withLinksStopped(state.data.share, located.tournament.id, located.record.id);
  return { ...state, data: { ...state.data, share }, shareView: { ...withShareSheet(state.shareView, null), result: null } };
}

/**
 * "Add friend" of a player with no friends (M7-04-R11): "+ Add friend" of P13.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openAddFriend(state) {
  return navigateTo(state, createRoute(PAGE_ID.FRIENDS, FRIENDS_SCREEN.ADD));
}

/**
 * The back control of P15. It closes a panel or a dialog first: "Cancel" of the progress, or the close control of
 * the share sheet. Else the App goes back and sends nothing. The note stays; the change of the shown fields does
 * not stay (Part 3, section 5.2, the interruptions of T14 and T15). A player who leaves before a complete share left the
 * task.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveSharePage(state, nowMs) {
  const { sheet, result } = shareViewOf(state.shareView);
  if (sheet) {
    return closeShareSheet(state, nowMs);
  }
  const located = sharedRecordOf(state);
  const left = { ...goBack(state), shareView: null };
  if (!located || (result && COMPLETE_RESULTS.includes(result.kind))) {
    return left;
  }
  const event = createAppEvent(APP_EVENT.SHARE_PAGE_LEFT, { recordId: located.record.id, text: '' });
  return reportEvent(left, event, nowMs);
}

/**
 * "Go to chat" of the result strip on P08 (M7-04-R4): the chat with the friend (P14).
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the strip shows no friend of the player
 */
export function goToChatFromStrip(state) {
  const { strip } = shareViewOf(state.shareView ?? null);
  if (!strip || !findFriend(state.data.social, strip.nickname)) {
    return state;
  }
  return navigateTo(state, createRoute(PAGE_ID.CHAT, strip.nickname));
}

/**
 * Gives the note of the hand of P15 that the player did not send.
 * @param {object} state - the state
 * @returns {string} the note, or ""
 */
export function pageNoteOf(state) {
  const located = sharedRecordOf(state);
  return located ? noteOf(state.data.share, notePlaceOf(located)) : '';
}

function notePlaceOf({ tournament, record, channel }) {
  return { channel, tournamentId: tournament.id, recordId: record.id };
}
