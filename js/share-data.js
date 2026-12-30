/**
 * The share data of a session: "share" in the session data (situations.js).
 * The pages P15 (Hand card and share) and P17 (Read-only share page) use them.
 *
 * Shape: { fields, cardRecipients, notes, links }
 * - fields: { friend, outside }: the selection of the last share of each channel
 *   (share-route.js; M7-07-R3), or null before the first share of the channel.
 *   Then the default of M7-07-R2 applies. A share of a channel does not change
 *   the selection of the other channel.
 * - cardRecipients: the nicknames of the friends that got a hand card, the
 *   friend that got the last card first (M7-04-R2).
 * - notes: the notes that the player typed on P15 and did not send:
 *   [{ channel, tournamentId, recordId, text }]. A note stays when the player
 *   goes back (Part 3, section 5.2, the interruptions of T14). The two pages of
 *   P15 do not have the same note: the note of "Send to friend" goes into the chat.
 * - links: the share links of "Share outside" (M7-05, M7-06):
 *   [{ id, tournamentId, recordId, madeAt, isStopped, card }]. "card" is the
 *   card of the share with only the shown fields (share-fields.js). After "Stop
 *   sharing", isStopped is true and card is null: the App deletes the copy.
 *
 * The prototype has no server: a link is not on the Internet, and the share
 * page is a route of the prototype (#/P17/<ID>). All functions are pure.
 */
import { MESSAGE_FROM } from './chat.js';
import { isObject } from './data-utils.js';
import { isValidHandCard } from './hand-card.js';
import { DEFAULT_SHOWN_FIELDS, isValidShownFields } from './share-fields.js';
import { SHARE_CHANNEL } from './share-route.js';
import { findRecord } from './tournament.js';
import { findTournament } from './tournaments.js';

/** The start of the address of a share link. The address is an example (draft P15-K). */
export const SHARE_ADDRESS_PREFIX = 'share.example/h/';

/** The maximum length of a note (M7-04-R5: one short sentence). The input field has the same limit. */
export const MAX_NOTE_LENGTH = 200;

/** An ID of a link: letters and digits, so it is a valid route parameter. */
const LINK_ID_PATTERN = /^[A-Za-z0-9]{4,16}$/;
const CLOCK_TIME_PATTERN = /^\d{2}:\d{2}$/;
const CHANNELS = Object.freeze(Object.values(SHARE_CHANNEL));

/**
 * Makes the share data of a session. The friends that got a hand card come from the own cards of the sample chats,
 * the newest card first.
 * @param {object} social - the social data of the session (social-data.js)
 * @returns {object} the share data
 */
export function createShareData(social) {
  const lastOwnCards = social.friends
    .map((friend) => ({ nickname: friend.nickname, time: lastOwnCardTime(friend) }))
    .filter((entry) => entry.time !== null)
    .sort((first, second) => second.time.localeCompare(first.time));
  const fields = Object.fromEntries(CHANNELS.map((channel) => [channel, null]));
  return { fields, cardRecipients: lastOwnCards.map((entry) => entry.nickname), notes: [], links: [] };
}

/**
 * Gives the selection of the next share of a channel: the last selection, or the default of the first share (M7-07-R2, R3).
 * @param {object} share - the share data
 * @param {string} channel - a SHARE_CHANNEL value
 * @returns {string[]} the fields of the selection
 */
export function rememberedFieldsOf(share, channel) {
  return [...(share.fields[channel] ?? DEFAULT_SHOWN_FIELDS)];
}

/**
 * Keeps the selection of a share as the default of the next share of the same channel (M7-07-R3, A10).
 * @param {object} share - the share data
 * @param {string} channel - a SHARE_CHANNEL value
 * @param {string[]} fields - the selection of the share
 * @returns {object} the new share data
 */
export function withRememberedFields(share, channel, fields) {
  return { ...share, fields: { ...share.fields, [channel]: [...fields] } };
}

/**
 * Puts a friend first in the list of the friends that got a hand card (M7-04-R2).
 * @param {object} share - the share data
 * @param {string} nickname - the friend that got the card
 * @returns {object} the new share data
 */
export function withCardRecipient(share, nickname) {
  return { ...share, cardRecipients: [nickname, ...share.cardRecipients.filter((candidate) => candidate !== nickname)] };
}

/**
 * Gives the friends in the order of the selection of P15 (M7-04-R2): the friends that got a hand card, the newest
 * card first, then the other friends in the order of the friend list.
 * @param {object} social - the social data
 * @param {object} share - the share data
 * @returns {string[]} the nicknames
 */
export function cardFriendChoices(social, share) {
  const friends = social.friends.map((friend) => friend.nickname);
  const recipients = share.cardRecipients.filter((nickname) => friends.includes(nickname));
  return [...recipients, ...friends.filter((nickname) => !recipients.includes(nickname))];
}

/**
 * Gives the note that the player typed for a hand and did not send.
 * @param {object} share - the share data
 * @param {{ channel: string, tournamentId: string, recordId: number }} place - the channel, the ID of the tournament, and the
 *   internal number of the hand
 * @returns {string} the note, or ""
 */
export function noteOf(share, place) {
  const entry = share.notes.find((candidate) => isNoteOf(candidate, place));
  return entry ? entry.text : '';
}

/**
 * Keeps the note of a hand. The text is not trusted: it is cut at the limit. An empty text removes the note.
 * @param {object} share - the share data
 * @param {{ channel: string, tournamentId: string, recordId: number }} place - the channel, the ID of the tournament, and the
 *   internal number of the hand
 * @param {unknown} text - the typed text
 * @returns {object} the new share data; the same data if the note did not change
 */
export function withNote(share, place, text) {
  const kept = String(text ?? '').slice(0, MAX_NOTE_LENGTH);
  if (kept === noteOf(share, place)) {
    return share;
  }
  const { channel, tournamentId, recordId } = place;
  const others = share.notes.filter((entry) => !isNoteOf(entry, place));
  return { ...share, notes: kept === '' ? others : [...others, { channel, tournamentId, recordId, text: kept }] };
}

/**
 * Gives the text of a note that the App sends: the text without spaces at the start and at the end.
 * @param {unknown} text - the typed text
 * @returns {string | null} the text, or null for an empty text
 */
export function noteTextOf(text) {
  const trimmed = String(text ?? '').trim().slice(0, MAX_NOTE_LENGTH);
  return trimmed === '' ? null : trimmed;
}

/**
 * Adds a share link (M7-05-R2). A new share of the same hand makes a new link (M7-05-R9).
 * @param {object} share - the share data
 * @param {{ id: string, tournamentId: string, recordId: number, madeAt: string, card: object }} link - the link
 * @returns {object} the new share data
 */
export function withShareLink(share, { id, tournamentId, recordId, madeAt, card }) {
  return { ...share, links: [...share.links, { id, tournamentId, recordId, madeAt, isStopped: false, card }] };
}

/**
 * "Stop sharing" (M7-05-R8, M7-06-R8): all the links of the hand stop at once, and the App deletes their copies.
 * @param {object} share - the share data
 * @param {string} tournamentId - the ID of the tournament
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new share data
 */
export function withLinksStopped(share, tournamentId, recordId) {
  const links = share.links.map((link) =>
    link.tournamentId === tournamentId && link.recordId === recordId ? { ...link, isStopped: true, card: null } : link,
  );
  return { ...share, links };
}

/**
 * Gives the newest link of a hand that is active.
 * @param {object} share - the share data
 * @param {string} tournamentId - the ID of the tournament
 * @param {number} recordId - the internal number of the hand
 * @returns {object | null} the link, or null if the hand has no active link
 */
export function activeLinkOf(share, tournamentId, recordId) {
  const links = share.links.filter(
    (link) => !link.isStopped && link.tournamentId === tournamentId && link.recordId === recordId,
  );
  return links.at(-1) ?? null;
}

/**
 * Finds a share link by its ID.
 * @param {object} share - the share data
 * @param {string} linkId - the ID of the link
 * @returns {object | null} the link, or null
 */
export function findShareLink(share, linkId) {
  return share.links.find((link) => link.id === linkId) ?? null;
}

/**
 * Gives the card that a share page shows (M7-06-R1, R8). The page shows no hand data when the player stopped the
 * share, deleted the hand or its tournament, or when the link is not correct (P17-B, M7-03-R14).
 * @param {object} data - the session data
 * @param {string} linkId - the ID of the link
 * @returns {{ link: object, card: object } | null} the link and its card, or null for a share that stopped
 */
export function sharedCardOf(data, linkId) {
  const link = data && data.share ? findShareLink(data.share, linkId) : null;
  if (!link || link.isStopped || !link.card) {
    return null;
  }
  const tournament = findTournament(data, link.tournamentId);
  const isRecordKept = Boolean(tournament && Array.isArray(tournament.records) && findRecord(tournament, link.recordId));
  return isRecordKept ? { link, card: link.card } : null;
}

/**
 * Gives the address of a share link.
 * @param {string} linkId - the ID of the link
 * @returns {string} for example "share.example/h/7Fq2x9"
 */
export function shareAddressText(linkId) {
  return `${SHARE_ADDRESS_PREFIX}${linkId}`;
}

/**
 * Tells if a value is a valid ID of a link.
 * @param {unknown} value - the value
 * @returns {boolean} true for 4 to 16 letters and digits
 */
export function isValidLinkId(value) {
  return typeof value === 'string' && LINK_ID_PATTERN.test(value);
}

/**
 * Makes sure that the share data from the browser storage have the expected shape. The storage is not trusted.
 * @param {unknown} value - the value
 * @returns {boolean} true if the data can be used
 */
export function isValidShareData(value) {
  if (!isObject(value) || !isObject(value.fields) || !CHANNELS.every((channel) => isValidSelection(value.fields[channel]))) {
    return false;
  }
  const areRecipientsValid =
    Array.isArray(value.cardRecipients) && value.cardRecipients.every((nickname) => typeof nickname === 'string');
  const areNotesValid = Array.isArray(value.notes) && value.notes.every(isValidNote);
  return areRecipientsValid && areNotesValid && Array.isArray(value.links) && value.links.every(isValidLink);
}

function lastOwnCardTime(friend) {
  const cards = friend.messages.filter((message) => message.from === MESSAGE_FROM.ME && message.card && !message.dateLabel);
  return cards.length > 0 ? cards.at(-1).time : null;
}

function isNoteOf(entry, { channel, tournamentId, recordId }) {
  return entry.channel === channel && entry.tournamentId === tournamentId && entry.recordId === recordId;
}

/** The selection of a channel: null before the first share. */
function isValidSelection(value) {
  return value === null || isValidShownFields(value);
}

function isValidNote(value) {
  return (
    isObject(value) &&
    CHANNELS.includes(value.channel) &&
    typeof value.tournamentId === 'string' &&
    Number.isInteger(value.recordId) &&
    typeof value.text === 'string' &&
    value.text.length <= MAX_NOTE_LENGTH
  );
}

function isValidLink(value) {
  if (!isObject(value) || !isValidLinkId(value.id) || typeof value.tournamentId !== 'string' || !Number.isInteger(value.recordId)) {
    return false;
  }
  if (typeof value.madeAt !== 'string' || !CLOCK_TIME_PATTERN.test(value.madeAt) || typeof value.isStopped !== 'boolean') {
    return false;
  }
  return value.isStopped ? value.card === null : isValidHandCard(value.card);
}
