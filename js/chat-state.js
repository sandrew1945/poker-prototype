/**
 * The state transitions of the page P14 (Chat). All functions are pure:
 * each takes the state of the prototype and returns a new state. The page
 * code counts each tap as a user action before it calls them.
 *
 * Without a network, the player can still type and send: the message waits
 * and goes when the network is back (M7-02-R5). The text that the player did
 * not send stays in the box of the chat (M7-02-R10).
 *
 * Sources: "Poker PRD Part 3", M7-02, M7-04-R7 to R10, M7-08-R1, R5, R9, and
 * the drafts P14-chat-v2-1 to -3.
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { navigateTo, registerKeyPress, reportEvent } from './app-state.js';
import { cancelQueuedMessage, findMessage, MESSAGE_FROM, sendAgain, sendTextMessage, setUnsentText } from './chat.js';
import { ownRecordOf } from './hand-card.js';
import { REVIEW_TARGET } from './hand-detail-view.js';
import { requestReview } from './hand-request-state.js';
import { createRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { closeSocialSheet, isSocialNetworkOn, withSocial } from './social-state.js';
import { cardRouteParam, SHEET_KIND, withSheet } from './social-view.js';
import { clockTimeText } from './structure.js';

/** The ID of the typed field of a message in the measurement. */
export const MESSAGE_FIELD_ID = 'chatMessage';

/**
 * A key press in the box of the message: it counts in the typed field, and the App keeps the text (M7-02-R10).
 * @param {object} state - the state
 * @param {string} nickname - the friend of the chat
 * @param {string} text - the text in the box
 * @param {number} nowMs - the time of the key press
 * @returns {object} the new state
 */
export function typeMessage(state, nickname, text, nowMs) {
  const kept = withSocial(state, setUnsentText(state.data.social, nickname, text));
  return registerKeyPress(kept, MESSAGE_FIELD_ID, nowMs);
}

/**
 * "Send" (M7-02-R1): the text goes into the chat with the state "Sent", or "Queued" without a network (M7-02-R5).
 * An empty box sends nothing.
 * @param {object} state - the state
 * @param {string} nickname - the friend of the chat
 * @param {string} text - the text in the box
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state for an empty box
 */
export function sendMessage(state, nickname, text, nowMs) {
  const sent = sendTextMessage(state.data.social, nickname, text, { time: clockTimeText(nowMs), isNetworkOn: isSocialNetworkOn(state) });
  if (!sent) {
    return state;
  }
  // The usage data have no text of a chat (M7-02-R12): the event gives the number of characters only.
  const event = createAppEvent(APP_EVENT.CHAT_MESSAGE_SENT, {
    nickname,
    status: sent.message.status,
    text: `Message to ${nickname} (${sent.message.text.length} characters)`,
  });
  return reportEvent(withSocial(state, sent.social), event, nowMs);
}

/**
 * "Send again" of a message that was not sent (M7-02-R4): one tap.
 * @param {object} state - the state
 * @param {string} nickname - the friend of the chat
 * @param {string} messageId - the ID of the message
 * @returns {object} the new state
 */
export function sendMessageAgain(state, nickname, messageId) {
  return withSocial(state, sendAgain(state.data.social, nickname, messageId, isSocialNetworkOn(state)));
}

/**
 * "Cancel" of a message or a hand card that waits (M7-02-R5, M7-04-R9).
 * @param {object} state - the state
 * @param {string} nickname - the friend of the chat
 * @param {string} messageId - the ID of the message
 * @returns {object} the new state
 */
export function cancelMessage(state, nickname, messageId) {
  return withSocial(state, cancelQueuedMessage(state.data.social, nickname, messageId));
}

/**
 * "+ Hand" (M7-04-R10): the list "Recent hands" in the lower half of the page (P14-D).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openRecentHands(state) {
  return { ...state, socialView: withSheet(state.socialView, { kind: SHEET_KIND.HANDS }) };
}

/**
 * A tap on a hand of "Recent hands" (M7-04-R10, M7-04-A9): "Send to friend" of P15 with the friend selected. The friend is
 * the chat before P15 in the trail (share-view.js, selectedFriendOf). For a hand with a missing item, the pop-up "Missing
 * information" shows first on P14 (M7-03-R16).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the player cannot share the hand
 */
export function selectRecentHand(state, recordId, nowMs) {
  const requested = requestReview(state, recordId, REVIEW_TARGET.SEND_TO_FRIEND, nowMs);
  return requested === state ? state : closeSocialSheet(requested);
}

/**
 * "View full record" of a hand card. A card of a friend opens the full record that the player cannot change
 * (P14-E, M7-04-R7). An own card opens the own P08 (M7-04-R8). If the player deleted the record, the App shows the
 * card as the player sent it, with "Record deleted" (P14-F, M7-03-R14).
 * @param {object} state - the state
 * @param {string} messageId - the ID of the card message
 * @returns {object} the new state; the same state if no card has this ID
 */
export function openCardRecord(state, messageId) {
  const found = findMessage(state.data.social, messageId);
  if (!found || !found.message.card) {
    return state;
  }
  const record = found.message.from === MESSAGE_FROM.ME ? ownRecordOf(found.message.card, state.data.tournament) : null;
  if (record) {
    return navigateTo(state, createRoute(PAGE_ID.HAND_DETAIL, record.id));
  }
  return navigateTo(state, createRoute(PAGE_ID.CHAT, cardRouteParam(messageId)));
}
