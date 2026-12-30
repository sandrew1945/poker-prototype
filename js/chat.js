/**
 * The chats with the friends (M7-02, M7-04): the messages, their states, the
 * unread messages, the text that the player did not send, and "Mute messages".
 *
 * The data are in "social" of the session data (social-data.js). A friend is
 * { nickname, isMuted, unread, unsentText, nextMessageNumber, messages }. A
 * message is { id, from, kind, time, dateLabel, text, card, status }:
 * - from: MESSAGE_FROM. kind: MESSAGE_KIND. card: a hand card (hand-card.js) or null.
 * - status: MESSAGE_STATUS of an own message (M7-02-R4), or null for a message of the friend.
 * - id: unique in all chats: the nickname of the friend and a number, for example "Mika-5".
 * - textToParse: only on an own card that the player sent before the parse: the text of the hand at the send. The message
 *   keeps it until the card gets its content; the card itself never has it (M7-07-R6).
 * - followsMessageId: only on the note of a hand card (P15, M7-04-R5): the ID of the card that the note follows.
 *
 * The prototype has no chat server and no second user: the friend does not
 * answer, and a message that the player sends goes to no one. Without a
 * network, a message waits ("queued") and goes when the network is back
 * (M7-02-R5). A hand card that waits for the parse also waits (M7-04-R9).
 * The note of a hand card goes directly after its card: while the card waits,
 * the note also waits (M7-04-R5, M7-04-A5). All functions are pure: each
 * returns new data.
 */
import { isObject } from './data-utils.js';

export const MESSAGE_FROM = Object.freeze({ ME: 'me', FRIEND: 'friend' });
export const MESSAGE_KIND = Object.freeze({ TEXT: 'text', CARD: 'card' });
/** The states of an own message (M7-02-R4): sent, queued (waits for the network or the parse), not sent (failed). */
export const MESSAGE_STATUS = Object.freeze({ SENT: 'sent', QUEUED: 'queued', NOT_SENT: 'notSent' });

/** The maximum length of a text message. The input field has the same limit. */
export const MAX_MESSAGE_LENGTH = 500;

/**
 * Gives the text of a message that the player can send: the typed text without spaces at the start and at the end.
 * The text is not trusted: a text that is longer than the limit is cut.
 * @param {unknown} text - the typed text
 * @returns {string | null} the text, or null for an empty text
 */
export function messageTextOf(text) {
  const trimmed = String(text ?? '').trim().slice(0, MAX_MESSAGE_LENGTH);
  return trimmed === '' ? null : trimmed;
}

/**
 * Finds a friend.
 * @param {object} social - the social data
 * @param {string} nickname - the nickname
 * @returns {object | null} the friend, or null
 */
export function findFriend(social, nickname) {
  return social.friends.find((friend) => friend.nickname === nickname) ?? null;
}

/**
 * Finds a message of a chat by its ID.
 * @param {object} social - the social data
 * @param {string} messageId - the ID of the message
 * @returns {{ friend: object, message: object } | null} the message and its friend, or null
 */
export function findMessage(social, messageId) {
  for (const friend of social.friends) {
    const message = friend.messages.find((candidate) => candidate.id === messageId);
    if (message) {
      return { friend, message };
    }
  }
  return null;
}

/**
 * Sends a text message to a friend (M7-02-R1). With a network, the message is sent. Without a network, it
 * waits and goes when the network is back (M7-02-R5). The chat of the friend goes to the top of the friend
 * list (M7-01-R9), and the input field becomes empty.
 * @param {object} social - the social data
 * @param {string} nickname - the nickname of the friend
 * @param {unknown} text - the typed text
 * @param {{ time: string, isNetworkOn: boolean, keepsUnsentText?: boolean, followsMessageId?: string | null }} context
 *   the clock time of the send, the condition "Network", true to keep the text in the box of the chat, and for the
 *   note of a hand card (P15, M7-04-R5) the ID of its card: the note waits while the card waits
 * @returns {{ social: object, message: object } | null} the new data and the message; null for an empty text or no friend
 */
export function sendTextMessage(social, nickname, text, { time, isNetworkOn, keepsUnsentText = false, followsMessageId = null }) {
  const friend = findFriend(social, nickname);
  const messageText = messageTextOf(text);
  if (!friend || messageText === null) {
    return null;
  }
  const isCardWaiting = followsMessageId !== null && waitingMessageIds(friend.messages).has(followsMessageId);
  const message = {
    id: `${friend.nickname}-${friend.nextMessageNumber}`,
    from: MESSAGE_FROM.ME,
    kind: MESSAGE_KIND.TEXT,
    time,
    dateLabel: null,
    text: messageText,
    card: null,
    status: isNetworkOn && !isCardWaiting ? MESSAGE_STATUS.SENT : MESSAGE_STATUS.QUEUED,
    ...(followsMessageId !== null ? { followsMessageId } : {}),
  };
  const changed = {
    ...friend,
    unsentText: keepsUnsentText ? friend.unsentText : '',
    nextMessageNumber: friend.nextMessageNumber + 1,
    messages: [...friend.messages, message],
  };
  return { social: { ...social, friends: [changed, ...social.friends.filter((candidate) => candidate !== friend)] }, message };
}

/**
 * Sends a hand card to a friend (M7-04-R1, R4): the card goes into the chat as a message. With a network, the card
 * is sent. Without a network, or while the hand waits for the parse, it waits and goes later (M7-04-R9). The chat
 * of the friend goes to the top of the friend list (M7-01-R9).
 * @param {object} social - the social data
 * @param {string} nickname - the nickname of the friend
 * @param {object} card - the hand card (hand-card.js), a copy of the hand now (M7-03-R9)
 * @param {{ time: string, isNetworkOn: boolean, textToParse?: string }} context - the clock time of the send, the condition
 *   "Network", and the text of the hand, for a card that waits for the parse
 * @returns {{ social: object, message: object } | null} the new data and the message; null if the friend does not exist
 */
export function sendCardMessage(social, nickname, card, { time, isNetworkOn, textToParse }) {
  const friend = findFriend(social, nickname);
  if (!friend) {
    return null;
  }
  const message = {
    id: `${friend.nickname}-${friend.nextMessageNumber}`,
    from: MESSAGE_FROM.ME,
    kind: MESSAGE_KIND.CARD,
    time,
    dateLabel: null,
    text: null,
    card,
    status: isNetworkOn && !card.isParsing ? MESSAGE_STATUS.SENT : MESSAGE_STATUS.QUEUED,
    ...(card.isParsing && textToParse ? { textToParse } : {}),
  };
  const changed = { ...friend, nextMessageNumber: friend.nextMessageNumber + 1, messages: [...friend.messages, message] };
  return { social: { ...social, friends: [changed, ...social.friends.filter((candidate) => candidate !== friend)] }, message };
}

/**
 * "Send again" of a message that was not sent (M7-02-R4): one tap. With a network, the message is sent;
 * without one, it waits for the network (M7-02-R5).
 * @param {object} social - the social data
 * @param {string} nickname - the nickname of the friend
 * @param {string} messageId - the ID of the message
 * @param {boolean} isNetworkOn - the condition "Network"
 * @returns {object} the new data; the same data if the message was sent or does not exist
 */
export function sendAgain(social, nickname, messageId, isNetworkOn) {
  const status = isNetworkOn ? MESSAGE_STATUS.SENT : MESSAGE_STATUS.QUEUED;
  return changeOwnMessage(social, nickname, messageId, MESSAGE_STATUS.NOT_SENT, (message) => ({ ...message, status }));
}

/**
 * "Cancel" of a message or a hand card that waits (M7-02-R5, M7-04-R9): the App does not send it, and it goes
 * from the chat.
 * @param {object} social - the social data
 * @param {string} nickname - the nickname of the friend
 * @param {string} messageId - the ID of the message
 * @returns {object} the new data; the same data if the message does not wait
 */
export function cancelQueuedMessage(social, nickname, messageId) {
  const friend = findFriend(social, nickname);
  const message = friend ? friend.messages.find((candidate) => candidate.id === messageId) : null;
  if (!message || message.status !== MESSAGE_STATUS.QUEUED) {
    return social;
  }
  return withFriend(social, { ...friend, messages: friend.messages.filter((candidate) => candidate !== message) });
}

/**
 * Gives the queued hand cards their content after the parse of their hands (M7-03-R11, M7-04-R9). Then they can go. A sample
 * card has no text to parse: it stays in the queue (P14-A).
 * @param {object} social - the social data
 * @param {(card: object, text: string) => object} parseCard - gives the card after the parse of the text of the send, or the
 *   same card while the hand waits
 * @returns {object} the new data; the same data if no card changed
 */
export function withParsedCards(social, parseCard) {
  return withChangedMessages(social, (messages) => {
    const parsed = messages.map((message) => {
      if (!isCardInParseQueue(message) || !message.textToParse) {
        return message;
      }
      const { textToParse, ...rest } = message;
      const card = parseCard(message.card, textToParse);
      return card === message.card ? message : { ...rest, card };
    });
    return parsed.some((message, index) => message !== messages[index]) ? parsed : messages;
  });
}

/**
 * Sends the messages that wait for the network, when the network is back (M7-02-R5, M7-02-A3). The player does
 * nothing. A hand card that waits for the parse stays until withParsedCards() gives its content (M7-04-R9). The note of a
 * card that stays also stays: it goes only after its card (M7-04-R5, M7-04-A5).
 * @param {object} social - the social data
 * @returns {object} the new data; the same data if no message changed
 */
export function deliverQueuedMessages(social) {
  return withChangedMessages(social, deliveredMessages);
}

/**
 * Tells if a chat has a message that goes when the network is back.
 * @param {object} social - the social data
 * @returns {boolean} true if a message waits only for the network
 */
export function hasDeliverableMessages(social) {
  return social.friends.some((friend) => deliveredMessages(friend.messages) !== friend.messages);
}

/**
 * The player opened the chat: its messages are read (M7-02-R7).
 * @param {object} social - the social data
 * @param {string} nickname - the nickname of the friend
 * @returns {object} the new data
 */
export function markChatRead(social, nickname) {
  const friend = findFriend(social, nickname);
  return friend && friend.unread > 0 ? withFriend(social, { ...friend, unread: 0 }) : social;
}

/**
 * Keeps the text that the player typed and did not send (M7-02-R10). The text is not trusted: it is cut at the limit.
 * @param {object} social - the social data
 * @param {string} nickname - the nickname of the friend
 * @param {unknown} text - the typed text
 * @returns {object} the new data
 */
export function setUnsentText(social, nickname, text) {
  const friend = findFriend(social, nickname);
  const unsentText = String(text ?? '').slice(0, MAX_MESSAGE_LENGTH);
  return friend && friend.unsentText !== unsentText ? withFriend(social, { ...friend, unsentText }) : social;
}

/**
 * "Mute messages" of a friend (M7-08-R9). It stops only the system notifications: the unread count stays (R10).
 * @param {object} social - the social data
 * @param {string} nickname - the nickname of the friend
 * @param {boolean} isMuted - true to mute
 * @returns {object} the new data
 */
export function setMuted(social, nickname, isMuted) {
  const friend = findFriend(social, nickname);
  return friend ? withFriend(social, { ...friend, isMuted: Boolean(isMuted) }) : social;
}

/**
 * Gives the newest message of a chat (M7-01-R9).
 * @param {object} friend - the friend
 * @returns {object | null} the message, or null for a chat with no message
 */
export function lastMessageOf(friend) {
  return friend.messages.at(-1) ?? null;
}

/**
 * Counts the unread messages of all chats (M7-02-R7). A muted friend also counts (M7-08-R10).
 * @param {object} social - the social data
 * @returns {number} the count
 */
export function unreadCount(social) {
  return social.friends.reduce((total, friend) => total + friend.unread, 0);
}

/**
 * Makes sure that a friend from the browser storage has the expected shape. The storage is not trusted.
 * @param {unknown} value - the value
 * @param {(card: unknown) => boolean} isValidCard - the check of a hand card
 * @returns {boolean} true if the friend can be used
 */
export function isValidFriend(value, isValidCard) {
  if (!isObject(value) || typeof value.nickname !== 'string' || typeof value.isMuted !== 'boolean') {
    return false;
  }
  if (!Number.isInteger(value.unread) || value.unread < 0 || !Number.isInteger(value.nextMessageNumber)) {
    return false;
  }
  return typeof value.unsentText === 'string' && Array.isArray(value.messages) && value.messages.every((message) => isValidMessage(message, isValidCard));
}

function isValidMessage(value, isValidCard) {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.time !== 'string') {
    return false;
  }
  if (!Object.values(MESSAGE_FROM).includes(value.from) || !Object.values(MESSAGE_KIND).includes(value.kind)) {
    return false;
  }
  const isOwn = value.from === MESSAGE_FROM.ME;
  const isStatusValid = isOwn ? Object.values(MESSAGE_STATUS).includes(value.status) : value.status === null;
  const isContentValid = value.kind === MESSAGE_KIND.TEXT ? typeof value.text === 'string' : isValidCard(value.card);
  const areOptionalTextsValid = [value.followsMessageId, value.textToParse].every((text) => text === undefined || typeof text === 'string');
  return isStatusValid && isContentValid && areOptionalTextsValid;
}

/**
 * Changes the messages of each chat.
 * @param {object} social - the social data
 * @param {(messages: object[]) => object[]} change - gives the new messages of one chat, or the same list for no change
 * @returns {object} the new data; the same data if no chat changed
 */
function withChangedMessages(social, change) {
  const friends = social.friends.map((friend) => {
    const messages = change(friend.messages);
    return messages === friend.messages ? friend : { ...friend, messages };
  });
  return friends.some((friend, index) => friend !== social.friends[index]) ? { ...social, friends } : social;
}

/** Tells if a message is a hand card that waits for the parse of its hand. */
function isCardInParseQueue(message) {
  return message.status === MESSAGE_STATUS.QUEUED && Boolean(message.card && message.card.isParsing);
}

/**
 * The messages of one chat after the delivery, in their order. A message that waits only for the network goes. A
 * hand card that waits for the parse stays, and so does the note that follows a card that stays.
 * @param {object[]} messages - the messages of the chat
 * @returns {object[]} the new messages; the same list if no message goes
 */
function deliveredMessages(messages) {
  const stayingIds = new Set();
  let isChanged = false;
  const delivered = messages.map((message) => {
    if (message.status !== MESSAGE_STATUS.QUEUED) {
      return message;
    }
    if (isCardInParseQueue(message) || stayingIds.has(message.followsMessageId)) {
      stayingIds.add(message.id);
      return message;
    }
    isChanged = true;
    return { ...message, status: MESSAGE_STATUS.SENT };
  });
  return isChanged ? delivered : messages;
}

/** The IDs of the own messages that wait: queued for the network or for the parse. */
function waitingMessageIds(messages) {
  return new Set(messages.filter((message) => message.status === MESSAGE_STATUS.QUEUED).map((message) => message.id));
}

function changeOwnMessage(social, nickname, messageId, expectedStatus, change) {
  const friend = findFriend(social, nickname);
  const message = friend ? friend.messages.find((candidate) => candidate.id === messageId) : null;
  if (!message || message.status !== expectedStatus) {
    return social;
  }
  return withFriend(social, { ...friend, messages: friend.messages.map((candidate) => (candidate === message ? change(candidate) : candidate)) });
}

function withFriend(social, changed) {
  return { ...social, friends: social.friends.map((friend) => (friend.nickname === changed.nickname ? changed : friend)) };
}
