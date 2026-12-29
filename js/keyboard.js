/**
 * The poker keyboard of the quick input page (P06): the keys and the text rules.
 *
 * Source: "Poker PRD Part 2", section 4.2 (the text of each key and the space
 * rules), M4-02 (the delete key, and the keys H and V), and the drafts
 * P07-hand-input-v2-1 to -3 and P06-quick-input-v2-1 (the English hints and the
 * position names). All functions are pure.
 */
import { displayPositionNames, positionsFor } from './positions.js';

/** The kind of a key gives its space rule (Part 2, section 4.2). */
export const KEY_KIND = Object.freeze({
  WORD_START: 'wordStart',
  CONTINUATION: 'continuation',
  DELETE: 'delete',
});

export const SPACE_KEY_ID = 'space';
export const DELETE_KEY_ID = 'delete';

const TRAILING_WHITESPACE = /\s$/;

function makeKey({ id, label = id, hint = '', text = id, kind, hasTrailingSpace = false }) {
  return Object.freeze({ id, label, hint, text, kind, hasTrailingSpace });
}

function wordStartKey(text, hint = '', hasTrailingSpace = false) {
  return makeKey({ id: text, hint, kind: KEY_KIND.WORD_START, hasTrailingSpace });
}

function continuationKey(text, hint = '') {
  return makeKey({ id: text, hint, kind: KEY_KIND.CONTINUATION });
}

/** Row K2: the action keys. */
const ACTION_KEYS = Object.freeze([
  wordStartKey('f', 'fold'),
  wordStartKey('x', 'check'),
  wordStartKey('c', 'call'),
  wordStartKey('b', 'bet'),
  wordStartKey('r', 'raise to'),
  wordStartKey('ai', 'all-in'),
  wordStartKey('/', 'street', true),
  wordStartKey('win'),
  wordStartKey('lose'),
]);

/** Row K3: the rank keys. */
const RANK_KEYS = Object.freeze(['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6'].map((rank) => continuationKey(rank)));

/** Row K4: the number and unit keys. */
const NUMBER_KEYS = Object.freeze([
  ...['5', '4', '3', '2', '1', '0', '.'].map((digit) => continuationKey(digit)),
  continuationKey('k', '×1000'),
  continuationKey('bb', 'BB'),
]);

const DELETE_KEY = makeKey({ id: DELETE_KEY_ID, label: '⌫', hint: 'delete', text: '', kind: KEY_KIND.DELETE });

/** Row K5: the suit keys, the category keys, and the delete key. */
const SUIT_KEYS = Object.freeze([
  continuationKey('♠'),
  continuationKey('♥'),
  continuationKey('♦'),
  continuationKey('♣'),
  continuationKey('s', 'suited'),
  continuationKey('o', 'offsuit'),
  continuationKey('?', 'unknown'),
  continuationKey('+', 'raise by'),
  DELETE_KEY,
]);

/**
 * Row K6: H is Hero at the position of the hand, and V is the main opponent (M4-02-R9, R10). They put their text into
 * the box with no change to "ABC".
 */
export const ROLE_KEYS = Object.freeze([wordStartKey('H', 'Hero', true), wordStartKey('V', 'opponent', true)]);

/** Row K6: the space key. "ABC" is a control, not a key. */
export const SPACE_KEY = makeKey({ id: SPACE_KEY_ID, label: 'space', text: ' ', kind: KEY_KIND.CONTINUATION });

/**
 * Gives the position keys (row K1) for a number of players. The names are
 * those of Part 1: UTG, MP1, MP2, LJ, HJ, CO, BTN, SB, BB at 9 players (P2-X3).
 * @param {number} playerCount - the number of players in the rotation
 * @returns {object[]} one word-start key with a trailing space for each position
 */
export function positionKeys(playerCount) {
  return displayPositionNames(playerCount).map((name) => wordStartKey(name, '', true));
}

/**
 * Gives the ID of the position key of Hero (M4-02-R4).
 * @param {string | null} heroPosition - Hero's position, for example "CO" or "UTG+1"; null if not known
 * @param {number} playerCount - the number of players in the rotation
 * @returns {string | null} the ID of the key, for example "MP1"; null if the position is not known
 */
export function heroKeyId(heroPosition, playerCount) {
  if (heroPosition === null) {
    return null;
  }
  const names = displayPositionNames(playerCount);
  const index = positionsFor(playerCount).indexOf(heroPosition);
  if (index >= 0) {
    return names[index];
  }
  return names.includes(heroPosition) ? heroPosition : null;
}

/**
 * Gives the rows K1 to K5 of the poker keyboard.
 * @param {number} playerCount - the number of players in the rotation
 * @returns {{ rowId: string, keys: object[] }[]} the five rows, from top to bottom
 */
export function keyboardRows(playerCount) {
  return [
    { rowId: 'K1', keys: positionKeys(playerCount) },
    { rowId: 'K2', keys: ACTION_KEYS },
    { rowId: 'K3', keys: RANK_KEYS },
    { rowId: 'K4', keys: NUMBER_KEYS },
    { rowId: 'K5', keys: SUIT_KEYS },
  ];
}

/**
 * Finds a key by its ID.
 * @param {string} keyId - the ID of the key
 * @param {number} playerCount - the number of players (for the position keys)
 * @returns {object} the key
 * @throws {RangeError} if no key has this ID
 */
export function findKey(keyId, playerCount) {
  const keys = [...keyboardRows(playerCount).flatMap((row) => row.keys), ...ROLE_KEYS, SPACE_KEY];
  const found = keys.find((candidate) => candidate.id === keyId);
  if (!found) {
    throw new RangeError(`Unknown key "${keyId}".`);
  }
  return found;
}

/**
 * Makes the entry of the shorthand box. The history keeps the text of each
 * key press, so the delete key can remove the text of the last key press.
 * @param {string} [text] - the start text
 * @param {number} [caret] - the caret position
 * @returns {{ text: string, caret: number, history: string[] }} the entry
 */
export function createEntry(text = '', caret = text.length) {
  return { text, caret: clampCaret(caret, text), history: [] };
}

/**
 * Applies one key press to the entry at the caret.
 * @param {{ text: string, caret: number, history: string[] }} entry - the current entry
 * @param {object} key - the pressed key
 * @returns {{ text: string, caret: number, history: string[] }} the new entry
 */
export function pressKey(entry, key) {
  if (key.kind === KEY_KIND.DELETE) {
    return deleteBeforeCaret(entry);
  }
  return insertAtCaret(entry, textToInsert(entry.text.slice(0, entry.caret), key));
}

/**
 * Gives the text that a key adds. Space rules 1 to 3 of Part 2, section 4.2.
 * @param {string} textBeforeCaret - the text before the caret
 * @param {object} key - the pressed key
 * @returns {string} the text to insert
 */
export function textToInsert(textBeforeCaret, key) {
  const needsLeadingSpace =
    key.kind === KEY_KIND.WORD_START && textBeforeCaret.length > 0 && !TRAILING_WHITESPACE.test(textBeforeCaret);
  const leadingSpace = needsLeadingSpace ? ' ' : '';
  const trailingSpace = key.hasTrailingSpace ? ' ' : '';
  return `${leadingSpace}${key.text}${trailingSpace}`;
}

/**
 * Replaces the text of the entry after a change that the poker keyboard did
 * not make, for example the system keyboard. The history stays.
 * @param {{ text: string, caret: number, history: string[] }} entry - the current entry
 * @param {string} text - the new text
 * @param {number} caret - the new caret position
 * @returns {{ text: string, caret: number, history: string[] }} the new entry
 */
export function replaceEntryText(entry, text, caret) {
  return { ...entry, text, caret: clampCaret(caret, text) };
}

/**
 * Removes a selected range before a key press inserts text.
 * @param {{ text: string, caret: number, history: string[] }} entry - the current entry
 * @param {number} start - the start of the selection
 * @param {number} end - the end of the selection
 * @returns {{ text: string, caret: number, history: string[] }} the entry with the caret at the start
 */
export function removeSelection(entry, start, end) {
  const safeStart = clampCaret(Math.min(start, end), entry.text);
  const safeEnd = clampCaret(Math.max(start, end), entry.text);
  const text = entry.text.slice(0, safeStart) + entry.text.slice(safeEnd);
  return { ...entry, text, caret: safeStart };
}

/**
 * Gives the text that the App saves. Space rule 4: remove the spaces at the end.
 * @param {string} text - the text of the shorthand box
 * @returns {string} the text to save
 */
export function textForSave(text) {
  return text.trimEnd();
}

/**
 * Tells if the shorthand box is empty. Then "Save + next" is not available (M4-09-R7).
 * @param {string} text - the text of the shorthand box
 * @returns {boolean} true if the text has no character other than white space
 */
export function isBlankText(text) {
  return text.trim().length === 0;
}

function insertAtCaret(entry, inserted) {
  const text = entry.text.slice(0, entry.caret) + inserted + entry.text.slice(entry.caret);
  return { text, caret: entry.caret + inserted.length, history: [...entry.history, inserted] };
}

/**
 * The delete key removes all the text of the last key press, with its spaces.
 * For other text, for example from the system keyboard, it removes one character.
 */
function deleteBeforeCaret(entry) {
  if (entry.caret === 0) {
    return entry;
  }
  const lastInserted = entry.history[entry.history.length - 1];
  const textBeforeCaret = entry.text.slice(0, entry.caret);
  if (lastInserted && textBeforeCaret.endsWith(lastInserted)) {
    return removeBeforeCaret(entry, lastInserted.length, entry.history.slice(0, -1));
  }
  return removeBeforeCaret(entry, lastCharacterLength(textBeforeCaret), entry.history);
}

function removeBeforeCaret(entry, length, history) {
  const start = entry.caret - length;
  const text = entry.text.slice(0, start) + entry.text.slice(entry.caret);
  return { text, caret: start, history };
}

/** A character outside the basic plane (for example an emoji) has two code units. */
function lastCharacterLength(text) {
  const characters = Array.from(text);
  return characters[characters.length - 1].length;
}

function clampCaret(caret, text) {
  if (!Number.isInteger(caret)) {
    return text.length;
  }
  return Math.min(Math.max(caret, 0), text.length);
}
