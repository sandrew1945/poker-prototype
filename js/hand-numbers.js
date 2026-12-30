/**
 * The two numbers of a record.
 *
 * - "id" is the fixed internal number. It never changes, and no other record gets it. The routes, the sent cards, the
 *   share links, the table events, the snapshots, and the saved AI results use it. The pages do not show it.
 * - "handNumber" is the display number. The App calculates it from the order of the hands, from 1. An insert moves the
 *   later display numbers up, and a delete moves them down.
 *
 * The current hand has no record, but it has an internal number (tournament.currentRecordId). Thus a table event before
 * the current hand stays with that hand after an insert. tournament.nextRecordId is the next free internal number: the
 * hand after the current hand gets it, and a table event can wait for that hand (table-events.js).
 *
 * Sources: "Poker PRD Part 2", M4-10-R15, R16, R18, R19, and the answer O12 of POKER-54. All functions are pure.
 */

const HAND_REFERENCE_PATTERN = /#(\d+)/g;
const DELETED_HAND_TEXT = 'a deleted hand';

/**
 * Calculates the display numbers from the order of the records.
 * @param {object[]} records - the records, in the order of the hands
 * @returns {object[]} the records with their display numbers; a record with a correct number does not change
 */
export function withHandNumbers(records) {
  return records.map((record, index) => (record.handNumber === index + 1 ? record : { ...record, handNumber: index + 1 }));
}

/**
 * Gives the display number of the current hand: the hand after the last record.
 * @param {{ records: object[] }} tournament - the tournament
 * @returns {number} for example 28
 */
export function currentHandNumber(tournament) {
  return tournament.records.length + 1;
}

/**
 * Gives the display number of a hand by its internal number.
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of a record, of the current hand, or of the hand after it
 * @returns {number | null} the display number, or null if the hand is deleted
 */
export function handNumberOf(tournament, recordId) {
  const record = tournament.records.find((candidate) => candidate.id === recordId);
  if (record) {
    return record.handNumber;
  }
  if (recordId === tournament.currentRecordId) {
    return currentHandNumber(tournament);
  }
  return recordId === tournament.nextRecordId ? currentHandNumber(tournament) + 1 : null;
}

/**
 * Gives the internal number of a hand by the display number that the player typed.
 * @param {object} tournament - the tournament
 * @param {number} handNumber - the display number
 * @returns {number | null} the internal number, or null if no record and not the current hand has the display number
 */
export function recordIdOf(tournament, handNumber) {
  if (handNumber === currentHandNumber(tournament)) {
    return tournament.currentRecordId;
  }
  return tournament.records[handNumber - 1]?.id ?? null;
}

/**
 * Writes the display numbers of now into a saved AI text. The saved text names a hand by its internal number, for
 * example "#19" (Part 3, M6-02-R7: a saved AI result shows the hand numbers of now).
 * @param {string} text - the saved text
 * @param {object} tournament - the tournament of the hands
 * @returns {string} the text of the page
 */
export function withHandNumbersOfNow(text, tournament) {
  return text.replace(HAND_REFERENCE_PATTERN, (_, id) => {
    const handNumber = handNumberOf(tournament, Number(id));
    return handNumber === null ? DELETED_HAND_TEXT : `#${handNumber}`;
  });
}
