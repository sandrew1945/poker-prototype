/**
 * The social data of a session: the friends, their chats, the friend
 * requests, the block list, the reports, and the notification control of the
 * pages P13 (Friends) and P14 (Chat). They are "social" in the session data
 * (situations.js). The browser keeps them with the data of the free mode; the
 * reset of the prototype tools deletes the messages of the player.
 *
 * Shape: { friends, requests, sentRequests, blocked, reports, notifications }
 * (see friends.js and chat.js). The hand cards of the sample chats are copies
 * of the records of the sample tournament (hand-card.js).
 *
 * Source of the sample data: sample-data/social.js and the friends of
 * sample-data/part3.js. All functions are pure.
 */
import { isValidFriend, MESSAGE_FROM, MESSAGE_KIND } from './chat.js';
import { deepCopy, isObject } from './data-utils.js';
import { friendHandCard, handCardFromRecord, isValidHandCard } from './hand-card.js';
import { BLOCK_RELATION, isValidFriendsData, newFriend } from './friends.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { findRecord } from './tournament.js';

/** The sample chats of the drafts of P14 (sample-data/social.js, chatSets). */
export const CHAT_SET = Object.freeze({
  TEXT_AND_CARDS: 'textAndCards',
  NO_NETWORK: 'noNetwork',
  FRIEND_CARD: 'friendCard',
  AFTER_TOURNAMENT: 'afterTournament',
});

/**
 * Makes the social data of a session.
 * @param {{ hasSampleFriends: boolean, cardTournament: object | null }} input - false for a player with no friends
 *   (the situation "New player"); the sample tournament of the records of the own hand cards
 * @returns {object} the social data
 */
export function createSocialData({ hasSampleFriends, cardTournament }) {
  if (!hasSampleFriends) {
    return emptySocialData();
  }
  const { part3, social } = SAMPLE_DATA;
  const friends = part3.friends.map((sample) => ({
    ...newFriend(sample.nickname),
    isMuted: Boolean(sample.isMuted),
    unread: sample.unread,
    ...sampleMessagesOf(sample.nickname, social.chats[sample.nickname] ?? [], cardTournament),
  }));
  const blockedFriends = part3.blockedPlayers.map((nickname) => ({
    nickname,
    relation: social.blockedRelation,
    friend: social.blockedRelation === BLOCK_RELATION.FRIEND ? newFriend(nickname) : null,
    request: null,
    // The sample friend has no chat, so "Unblock" puts him at the end of the friend list.
    olderChats: [],
  }));
  return {
    ...emptySocialData(),
    friends,
    requests: part3.friendRequests.map((nickname) => ({ nickname, time: social.requestTime })),
    blocked: blockedFriends,
  };
}

/**
 * Makes the messages of a sample chat of the drafts of P14 for a friend. The tool "State list" uses them.
 * @param {string} nickname - the nickname of the friend
 * @param {string} chatSet - a CHAT_SET value
 * @param {object} cardTournament - the sample tournament of the records of the own hand cards
 * @returns {{ messages: object[], nextMessageNumber: number }} the messages and the number of the next message
 * @throws {RangeError} if the chat set is not known
 */
export function sampleChat(nickname, chatSet, cardTournament) {
  const specs = SAMPLE_DATA.social.chatSets[chatSet];
  if (!specs) {
    throw new RangeError(`No sample chat has the ID "${chatSet}".`);
  }
  return sampleMessagesOf(nickname, specs, cardTournament);
}

/**
 * Makes sure that the social data from the browser storage have the expected shape. The storage is not trusted.
 * @param {unknown} value - the value
 * @returns {boolean} true if the data can be used
 */
export function isValidSocialData(value) {
  if (!isObject(value) || !Array.isArray(value.friends) || !isValidFriendsData(value)) {
    return false;
  }
  // "Unblock" gives a blocked friend back with the chat, so a kept friend must be valid too.
  const isKeptFriendValid = (entry) => entry.friend === null || entry.friend === undefined || isValidFriend(entry.friend, isValidHandCard);
  return value.friends.every((friend) => isValidFriend(friend, isValidHandCard)) && value.blocked.every(isKeptFriendValid);
}

function emptySocialData() {
  return {
    friends: [],
    requests: [],
    sentRequests: [],
    blocked: [],
    reports: [],
    notifications: { allMessages: true, silentInTournament: true, isOffInSystem: false },
  };
}

function sampleMessagesOf(nickname, specs, cardTournament) {
  const messages = specs.map((spec, index) => sampleMessage(spec, `${nickname}-${index + 1}`, cardTournament));
  return { messages, nextMessageNumber: specs.length + 1 };
}

function sampleMessage(spec, id, cardTournament) {
  const isOwn = spec.from === MESSAGE_FROM.ME;
  return {
    id,
    from: spec.from,
    kind: spec.card ? MESSAGE_KIND.CARD : MESSAGE_KIND.TEXT,
    time: spec.time,
    dateLabel: spec.dateLabel ?? null,
    text: spec.card ? null : spec.text,
    card: spec.card ? sampleCard(spec.card, cardTournament) : null,
    status: isOwn ? spec.status : null,
  };
}

/** A card of the sample chats: a copy of a sample record, or the hand of a friend (sample-data/social.js). */
function sampleCard(cardKey, cardTournament) {
  const sample = SAMPLE_DATA.social.handCards[cardKey];
  if (!sample) {
    throw new RangeError(`No sample hand card has the key "${cardKey}".`);
  }
  if (sample.kind === 'friend') {
    return friendHandCard(sample);
  }
  const record = findRecord(cardTournament, sample.recordId);
  if (!record) {
    throw new RangeError(`The sample tournament has no record ${sample.recordId}.`);
  }
  return handCardFromRecord(recordAtSend(record, sample.recordAtSend), cardTournament, {
    isTournamentNameShown: sample.isTournamentNameShown,
    startChips: sample.recordAtSend ? sample.recordAtSend.chips : undefined,
  });
}

/** The record at the time of the send, when the sample data give values that differ from the record now (except the chips). */
function recordAtSend(record, values) {
  if (!values) {
    return record;
  }
  const { kind, text, chips, ...context } = values;
  return { ...deepCopy(record), kind, text, context: { ...record.context, ...context } };
}
