/**
 * The state transitions of the page P15 (Hand card and share) and of the
 * result strip on P08. All functions are pure: each takes the state of the
 * prototype and returns a new state. The page code counts each tap on a
 * control of the App as a user action before it calls them. A tap on an
 * example of a system screen is not a user action of the App.
 *
 * T14 (M7-04): "Share" on P08, then "Send to Mika". The card goes into the
 * chat, and P08 shows "Sent to Mika" with "Go to chat". T15 (M7-05): "Share",
 * then "System share (image and link)". The App makes the image card and the
 * link, then shows an example of the system share sheet. A target of the sheet
 * goes back to P08 with "Shared". The close control of the sheet stays on P15:
 * the link stays active until "Stop sharing" (P3-Q9).
 *
 * Sources: "Poker PRD Part 3", M7-03 to M7-07, section 5.2 (T14, T15, and
 * the interruptions), and the drafts P15-card-share-v2-1 to -5.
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
import { hasHandContent, toggleShownField } from './share-fields.js';
import {
  openShareSheetOf, pageShownFieldsOf, selectedFriendOf, SHARE_SHEET, SHARE_STRIP, sharedRecordOf, shareViewOf,
  withShareSheet,
} from './share-view.js';
import { isSocialNetworkOn } from './social-state.js';
import { FRIENDS_SCREEN } from './social-view.js';
import { clockTimeText } from './structure.js';

/** The ID of the typed field of the note in the measurement. */
export const NOTE_FIELD_ID = 'shareNote';

const NO_VIEW = Object.freeze({ fields: null, friend: null, sheet: null, strip: null });

/**
 * "Edit" (M7-07-R4) or "Edit the shown fields" (P15-H): the switches of the 10 fields in the lower half (P15-B).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openFieldsSheet(state) {
  const fields = pageShownFieldsOf(state);
  return { ...state, shareView: { ...withShareSheet(state.shareView, { kind: SHARE_SHEET.FIELDS }), fields } };
}

/**
 * A switch of a field (M7-07-R5): the card changes at once. The App keeps the change only with a send.
 * @param {object} state - the state
 * @param {string} field - a SHARE_FIELD value
 * @returns {object} the new state; the same state with no open switches
 */
export function toggleField(state, field) {
  if (!openShareSheetOf(state.shareView, SHARE_SHEET.FIELDS)) {
    return state;
  }
  return { ...state, shareView: { ...shareViewOf(state.shareView), fields: toggleShownField(pageShownFieldsOf(state), field) } };
}

/**
 * "Done", "Cancel", or the close control of a panel or a dialog of P15.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeShareSheet(state) {
  return { ...state, shareView: withShareSheet(state.shareView, null) };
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
  const share = withNote(state.data.share, located.tournament.id, located.record.handNumber, text);
  const kept = share === state.data.share ? state : { ...state, data: { ...state.data, share } };
  return registerKeyPress(kept, NOTE_FIELD_ID, nowMs);
}

/**
 * "Send to Mika" (M7-04-R4, R5): the card of the shown fields goes into the chat with the friend, and the note goes
 * after it as a text message. Without a network, or while the hand waits for the parse, the card waits (M7-04-R9).
 * The App keeps the selection (M7-07-R3) and goes back to the page before P15. P08 shows "Sent to Mika" (P15-N).
 * A later change of the record does not change the card (M7-03-R9).
 * @param {object} state - the state
 * @param {string} noteText - the text in the box of the note
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the App cannot send (no friend or no hand content)
 */
export function sendHandCard(state, noteText, nowMs) {
  const located = sharedRecordOf(state);
  const nickname = selectedFriendOf(state);
  const fields = pageShownFieldsOf(state);
  if (!located || !nickname || !hasHandContent(fields)) {
    return state;
  }
  const { tournament, record } = located;
  const send = { time: clockTimeText(nowMs), isNetworkOn: isSocialNetworkOn(state) };
  const sent = sendCardMessage(state.data.social, nickname, shareCardFromRecord(record, tournament, fields), send);
  const note = noteTextOf(noteText);
  // The note goes directly after the card: while the card waits, the note waits (M7-04-R5, M7-04-A5).
  const noteSend = { ...send, keepsUnsentText: true, followsMessageId: sent.message.id };
  const withNoteMessage = note ? sendTextMessage(sent.social, nickname, note, noteSend) : null;
  const social = withNoteMessage ? withNoteMessage.social : sent.social;
  const share = withNote(withCardRecipient(withRememberedFields(state.data.share, fields), nickname), tournament.id, record.handNumber, '');
  const event = createAppEvent(APP_EVENT.HAND_CARD_SENT, {
    handNumber: record.handNumber,
    nickname,
    status: sent.message.status,
    hasNote: note !== null,
    text: `Hand ${record.handNumber} to ${nickname}`,
  });
  const strip = { handNumber: record.handNumber, kind: SHARE_STRIP.SENT, nickname };
  const back = goBack({ ...state, data: { ...state.data, social, share } });
  return reportEvent({ ...back, shareView: { ...NO_VIEW, strip } }, event, nowMs);
}

/**
 * "System share (image and link)" (M7-05-R1, R6): "Making the image and the link…" with "Cancel" (P15-J). The link
 * needs a network (M7-05-R5).
 * @param {object} state - the state
 * @param {string} linkId - the ID of the new link: letters and digits that nobody can guess (M7-06-R7)
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state with no network or no hand content
 */
export function startSystemShare(state, linkId, nowMs) {
  if (!sharedRecordOf(state) || !isSocialNetworkOn(state) || !hasHandContent(pageShownFieldsOf(state))) {
    return state;
  }
  return { ...state, shareView: withShareSheet(state.shareView, { kind: SHARE_SHEET.PROGRESS, startedAtMs: nowMs, linkId }) };
}

/**
 * The close control of the example of the system share sheet: the App stays on P15 (M7-05-R7). The link stays
 * active until "Stop sharing" (P3-Q9). For the usage data, it is "Share cancelled" (G4), and for T15 an abandon (G1).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function closeSystemShare(state, nowMs) {
  const located = sharedRecordOf(state);
  if (!openShareSheetOf(state.shareView, SHARE_SHEET.SYSTEM_SHARE) || !located) {
    return closeShareSheet(state);
  }
  const event = createAppEvent(APP_EVENT.SYSTEM_SHARE_CLOSED, { handNumber: located.record.handNumber, text: '' });
  return reportEvent(closeShareSheet(state), event, nowMs);
}

/**
 * A target of the example of the system share sheet: the share is complete. The App goes back to the page before
 * P15, and P08 shows "Shared" (P15-O, M7-05-R7).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state with no open share sheet
 */
export function shareToTarget(state, nowMs) {
  const located = sharedRecordOf(state);
  if (!openShareSheetOf(state.shareView, SHARE_SHEET.SYSTEM_SHARE) || !located) {
    return state;
  }
  const { handNumber } = located.record;
  const event = createAppEvent(APP_EVENT.HAND_CARD_SHARED, { handNumber, text: `Hand ${handNumber} by system share` });
  const strip = { handNumber, kind: SHARE_STRIP.SHARED, nickname: null };
  return reportEvent({ ...goBack(state), shareView: { ...NO_VIEW, strip } }, event, nowMs);
}

/**
 * The control of the prototype on the example of the system share sheet: it opens the share page of the new link
 * (P17), as a person who gets the link sees it.
 * @param {object} state - the state
 * @returns {object} the new state; the same state with no open share sheet
 */
export function openSharePage(state) {
  const sheet = openShareSheetOf(state.shareView, SHARE_SHEET.SYSTEM_SHARE);
  return sheet ? navigateTo(state, createRoute(PAGE_ID.SHARE_PAGE, sheet.linkId)) : state;
}

/**
 * "Stop sharing" (M7-05-R8): the confirmation (P15-M).
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the hand has no active link
 */
export function openStopConfirm(state) {
  const located = sharedRecordOf(state);
  if (!located || !activeLinkOf(state.data.share, located.tournament.id, located.record.handNumber)) {
    return state;
  }
  return { ...state, shareView: withShareSheet(state.shareView, { kind: SHARE_SHEET.STOP_CONFIRM }) };
}

/**
 * "Stop sharing" in the confirmation: all the links of the hand stop at once (M7-05-R8, M7-06-R8). The share page
 * then shows "Sharing has stopped" (P17-B).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function confirmStopSharing(state) {
  const located = sharedRecordOf(state);
  if (!located || !openShareSheetOf(state.shareView, SHARE_SHEET.STOP_CONFIRM)) {
    return state;
  }
  const share = withLinksStopped(state.data.share, located.tournament.id, located.record.handNumber);
  return closeShareSheet({ ...state, data: { ...state.data, share } });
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
 * not stay (Part 3, section 5.2, the interruptions of T14 and T15).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveSharePage(state, nowMs) {
  const { sheet } = shareViewOf(state.shareView);
  if (sheet) {
    return sheet.kind === SHARE_SHEET.SYSTEM_SHARE ? closeSystemShare(state, nowMs) : closeShareSheet(state);
  }
  const located = sharedRecordOf(state);
  const left = { ...goBack(state), shareView: { ...NO_VIEW } };
  if (!located) {
    return left;
  }
  const event = createAppEvent(APP_EVENT.SHARE_PAGE_LEFT, { handNumber: located.record.handNumber, text: '' });
  return reportEvent(left, event, nowMs);
}

/**
 * "Go to chat" of the result strip on P08 (M7-04-R4): the chat with the friend (P14).
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the strip has no friend
 */
export function goToChatFromStrip(state) {
  const { strip } = shareViewOf(state.shareView ?? null);
  if (!strip || !strip.nickname || !findFriend(state.data.social, strip.nickname)) {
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
  return located ? noteOf(state.data.share, located.tournament.id, located.record.handNumber) : '';
}
