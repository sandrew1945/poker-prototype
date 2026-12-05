/**
 * The friends of the player (M7-01) and the block, the report, and the
 * notification control (M7-08).
 *
 * The data are in "social" of the session data (social-data.js):
 * - friends: the friends, the newest chat first (chat.js).
 * - requests: the friend requests that the player got: { nickname, time }.
 * - sentRequests: the nicknames to which the player sent a friend request.
 * - blocked: the blocked people: { nickname, relation, friend, request, olderChats }.
 *   relation is the relation before the block (BLOCK_RELATION); friend and
 *   request keep the data, so "Unblock" gives the relation back (M7-08-R4).
 *   olderChats: { nickname, lastMessageId } of each chat below the friend in
 *   the friend list at the time of the block. "Unblock" uses them to find the
 *   place of the friend in the list (M7-01-R9).
 * - reports: the reports that the player sent (M7-08-R6). The prototype has no
 *   operator: the reports stay in the browser.
 * - notifications: { allMessages, silentInTournament, isOffInSystem } (M7-08-R9, R12, R13).
 *
 * The prototype has no server and no second user. The search finds only the
 * sample player of Part 3 (Nina_P). Nobody accepts a request of the player.
 * All functions are pure: each returns new data.
 */
import { findFriend, lastMessageOf } from './chat.js';
import { isObject } from './data-utils.js';
import { SAMPLE_DATA } from './sample-data/index.js';

/** The result of the search of a nickname (M7-01-R3, R10; drafts P13-B, P13-E, P13-F). */
export const SEARCH_RESULT = Object.freeze({ FOUND: 'found', NONE: 'none', OWN: 'own', FRIEND: 'friend' });

/** The relation before a block (M7-08-R4). */
export const BLOCK_RELATION = Object.freeze({ FRIEND: 'friend', REQUEST: 'request', NONE: 'none' });

/** The reasons of a report (drafts P13-M and P14-G; P3-Q34). */
export const REPORT_REASON = Object.freeze({
  SPAM: 'spam',
  ABUSE: 'abuse',
  CHEATING: 'cheating',
  OTHER: 'other',
});

/** The switches of the notification control (M7-08-R9, R12). */
export const NOTIFICATION_SETTING = Object.freeze({ ALL_MESSAGES: 'allMessages', SILENT_IN_TOURNAMENT: 'silentInTournament' });

/** The maximum length of a typed nickname of the search. */
export const MAX_SEARCH_LENGTH = 40;
/** The maximum length of the details of a report. */
export const MAX_REPORT_DETAILS_LENGTH = 300;
/** The browser keeps the newest reports only. */
const MAX_KEPT_REPORTS = 20;

/**
 * Searches a player by the full nickname (M7-01-R3). The App shows no list of
 * nicknames and no partial matches. Upper and lower case letters are the same.
 * The own nickname and a friend give a message, not a player (M7-01-R10).
 * A person who blocked the player gives "no result", as a nickname that does not exist.
 * @param {object} social - the social data
 * @param {string} ownNickname - the nickname of the player
 * @param {unknown} text - the typed nickname; it is not trusted
 * @returns {{ kind: string, nickname: string } | null} the result, or null for an empty text
 */
export function searchPlayer(social, ownNickname, text) {
  const typed = String(text ?? '').trim().slice(0, MAX_SEARCH_LENGTH);
  if (typed === '') {
    return null;
  }
  const isSame = (nickname) => nickname.toLowerCase() === typed.toLowerCase();
  if (isSame(ownNickname)) {
    return { kind: SEARCH_RESULT.OWN, nickname: ownNickname };
  }
  const friend = social.friends.find((candidate) => isSame(candidate.nickname));
  if (friend) {
    return { kind: SEARCH_RESULT.FRIEND, nickname: friend.nickname };
  }
  const player = searchablePlayers().find(isSame);
  return player ? { kind: SEARCH_RESULT.FOUND, nickname: player } : { kind: SEARCH_RESULT.NONE, nickname: typed };
}

/**
 * Gives the player that a scan of a QR code finds (P13-H, P13-J). The prototype simulates the scan: the sample
 * picture is the code of the sample player of Part 3.
 * @returns {string} the nickname
 */
export function scannedPlayer() {
  return SAMPLE_DATA.part3.friendSearch.notFriend;
}

/**
 * Tells if the player sent a friend request to a person.
 * @param {object} social - the social data
 * @param {string} nickname - the nickname
 * @returns {boolean} true after "Send friend request"
 */
export function hasSentRequest(social, nickname) {
  return social.sentRequests.includes(nickname);
}

/**
 * "Send friend request" (M7-01-R2): the request goes to the other player. The App does not send a request to
 * a friend or to a person that the player blocked (M7-01-R10).
 * @param {object} social - the social data
 * @param {string} nickname - the nickname of the player
 * @returns {object} the new data; the same data if the App does not send the request
 */
export function sendFriendRequest(social, nickname) {
  const isAllowed = searchablePlayers().includes(nickname) && !findFriend(social, nickname) && !isBlocked(social, nickname);
  if (!isAllowed || hasSentRequest(social, nickname)) {
    return social;
  }
  return { ...social, sentRequests: [...social.sentRequests, nickname] };
}

/**
 * "Accept" (M7-01-R6, R8): the person becomes a friend, at the top of the friend list. The request goes.
 * @param {object} social - the social data
 * @param {string} nickname - the nickname of the person
 * @returns {object} the new data; the same data if no request has this nickname
 */
export function acceptRequest(social, nickname) {
  if (!social.requests.some((request) => request.nickname === nickname)) {
    return social;
  }
  return { ...withoutRequest(social, nickname), friends: [newFriend(nickname), ...social.friends] };
}

/**
 * "Decline" (M7-01-R6, R7): the request goes. The App does not tell the other person.
 * @param {object} social - the social data
 * @param {string} nickname - the nickname of the person
 * @returns {object} the new data
 */
export function declineRequest(social, nickname) {
  return withoutRequest(social, nickname);
}

/**
 * Blocks a person (M7-08-R2, R3): a friend goes from the friend list, a request goes, and the person goes to the
 * block list. The App does not tell the person.
 * @param {object} social - the social data
 * @param {string} nickname - the nickname
 * @returns {object} the new data; the same data if the person is blocked already
 */
export function blockPerson(social, nickname) {
  if (isBlocked(social, nickname)) {
    return social;
  }
  const friend = findFriend(social, nickname);
  const request = social.requests.find((candidate) => candidate.nickname === nickname) ?? null;
  const relation = friend ? BLOCK_RELATION.FRIEND : request ? BLOCK_RELATION.REQUEST : BLOCK_RELATION.NONE;
  const olderChats = friend ? olderChatsOf(social.friends, friend) : [];
  const entry = { nickname, relation, friend: friend ?? null, request, olderChats };
  return {
    ...withoutRequest(social, nickname),
    friends: social.friends.filter((candidate) => candidate !== friend),
    blocked: [...social.blocked, entry],
  };
}

/**
 * "Unblock" (M7-08-R4): the relation before the block comes back. A friend goes back to the friend list with the
 * chat, in the place that the time of the last message gives (M7-01-R9). A request goes back to the requests.
 * @param {object} social - the social data
 * @param {string} nickname - the nickname
 * @returns {object} the new data
 */
export function unblockPerson(social, nickname) {
  const entry = social.blocked.find((candidate) => candidate.nickname === nickname);
  if (!entry) {
    return social;
  }
  const unblocked = { ...social, blocked: social.blocked.filter((candidate) => candidate !== entry) };
  if (entry.relation === BLOCK_RELATION.FRIEND && entry.friend) {
    const index = unblockedFriendIndex(unblocked.friends, entry.olderChats);
    const { friends } = unblocked;
    return { ...unblocked, friends: [...friends.slice(0, index), entry.friend, ...friends.slice(index)] };
  }
  if (entry.relation === BLOCK_RELATION.REQUEST && entry.request) {
    return { ...unblocked, requests: [...unblocked.requests, entry.request] };
  }
  return unblocked;
}

/**
 * Tells if the player blocked a person.
 * @param {object} social - the social data
 * @param {string} nickname - the nickname
 * @returns {boolean} true if the person is in the block list
 */
export function isBlocked(social, nickname) {
  return social.blocked.some((entry) => entry.nickname === nickname);
}

/**
 * Tells if a report has a reason (M7-08-R6): the reason is necessary, the details are optional.
 * @param {unknown} reason - the selected reason
 * @returns {boolean} true for a known reason
 */
export function isReportReason(reason) {
  return Object.values(REPORT_REASON).includes(reason);
}

/**
 * "Send report" (M7-08-R5 to R8): the report goes to the operator of the product. The prototype has no operator:
 * the report stays in the browser. The App does not tell the reported person who made the report.
 * @param {object} social - the social data
 * @param {{ nickname: string, messageId: string | null, reason: string, details: unknown, time: string }} report
 *   the report; the details are typed text that is not trusted
 * @returns {object} the new data; the same data with no reason
 */
export function sendReport(social, { nickname, messageId, reason, details, time }) {
  if (!isReportReason(reason)) {
    return social;
  }
  const report = { nickname, messageId: messageId ?? null, reason, details: reportDetailsOf(details), time };
  return { ...social, reports: [...social.reports, report].slice(-MAX_KEPT_REPORTS) };
}

/**
 * Gives the details of a report that the App keeps: the typed text without spaces at the start and at the end,
 * cut at the limit.
 * @param {unknown} details - the typed text
 * @returns {string} the details
 */
export function reportDetailsOf(details) {
  return String(details ?? '').trim().slice(0, MAX_REPORT_DETAILS_LENGTH);
}

/**
 * Changes a switch of the notification control (M7-08-R9, R12). When the system settings of the phone turned the
 * notifications off, the switches do not change (M7-08-R13).
 * @param {object} social - the social data
 * @param {string} setting - a NOTIFICATION_SETTING value
 * @param {boolean} isOn - the new value
 * @returns {object} the new data
 */
export function setNotification(social, setting, isOn) {
  if (!Object.values(NOTIFICATION_SETTING).includes(setting) || social.notifications.isOffInSystem) {
    return social;
  }
  return { ...social, notifications: { ...social.notifications, [setting]: Boolean(isOn) } };
}

/**
 * The number on the entry "Friends" (M7-01-R13, M7-02-R7): the new friend requests and the unread messages.
 * @param {object | null} social - the social data, or null
 * @returns {number} the number; 0 shows no mark
 */
export function friendsBadgeCount(social) {
  if (!social) {
    return 0;
  }
  return social.requests.length + social.friends.reduce((total, friend) => total + friend.unread, 0);
}

/**
 * Makes a new friend with an empty chat.
 * @param {string} nickname - the nickname
 * @returns {object} the friend
 */
export function newFriend(nickname) {
  return { nickname, isMuted: false, unread: 0, unsentText: '', nextMessageNumber: 1, messages: [] };
}

/**
 * Makes sure that the data of the friends from the browser storage have the expected shape (except the chats).
 * @param {unknown} value - the social data
 * @returns {boolean} true if the requests, the block list, the reports, and the notifications can be used
 */
export function isValidFriendsData(value) {
  if (!isObject(value) || !Array.isArray(value.requests) || !Array.isArray(value.sentRequests) || !Array.isArray(value.blocked)) {
    return false;
  }
  const isRequestValid = (request) => isObject(request) && typeof request.nickname === 'string' && typeof request.time === 'string';
  const isBlockedValid = (entry) =>
    isObject(entry) && typeof entry.nickname === 'string' && Object.values(BLOCK_RELATION).includes(entry.relation);
  const { notifications } = value;
  const areNotificationsValid =
    isObject(notifications) &&
    typeof notifications.allMessages === 'boolean' &&
    typeof notifications.silentInTournament === 'boolean' &&
    typeof notifications.isOffInSystem === 'boolean';
  return (
    value.requests.every(isRequestValid) &&
    value.sentRequests.every((nickname) => typeof nickname === 'string') &&
    value.blocked.every(isBlockedValid) &&
    Array.isArray(value.reports) &&
    areNotificationsValid
  );
}

/** The players that the search can find: the sample player of Part 3 (M7-01-A1). */
function searchablePlayers() {
  return [SAMPLE_DATA.part3.friendSearch.notFriend];
}

/**
 * The chats below a friend in the friend list at the time of the block: the chats with older messages (M7-01-R9).
 * Each keeps the ID of its last message, so "Unblock" can see which chats got a new message after the block.
 */
function olderChatsOf(friends, friend) {
  return friends.slice(friends.indexOf(friend) + 1).map((older) => ({ nickname: older.nickname, lastMessageId: lastMessageIdOf(older) }));
}

/**
 * The place of an unblocked friend in the friend list: before the first chat that was older at the time of the block
 * and has no new message since then. A chat with a new message went to the top of the list, so it is newer now.
 * The block list comes from the browser storage, so the older chats are not trusted: with no valid list, the friend
 * goes to the end.
 */
function unblockedFriendIndex(friends, olderChats) {
  if (!Array.isArray(olderChats)) {
    return friends.length;
  }
  const isStillOlder = (friend) =>
    olderChats.some((older) => isObject(older) && older.nickname === friend.nickname && older.lastMessageId === lastMessageIdOf(friend));
  const index = friends.findIndex(isStillOlder);
  return index >= 0 ? index : friends.length;
}

function lastMessageIdOf(friend) {
  return lastMessageOf(friend)?.id ?? null;
}

function withoutRequest(social, nickname) {
  return { ...social, requests: social.requests.filter((request) => request.nickname !== nickname) };
}
