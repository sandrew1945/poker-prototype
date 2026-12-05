/**
 * The facts of a data export (P16; M8-02 to M8-06): the range and the
 * formats, the summary of the selected records, the rows of the list
 * "Selected hands", and the names of the files.
 *
 * Rules:
 * - A record has missing fields when it is a Draft, a one-tap fold with no
 *   hole cards, or a hand with missing items. A skip has no hand, so it has no
 *   missing field (the numbers of the draft P16-A: 19 of 28 records).
 * - A record has fields to check when it has a field that is not sure: an
 *   action with two readings, a pot or a decision that is not sure, or the
 *   context of a past hand that the player did not confirm (M8-02-R6, M8-06-R8).
 * - The name of a file has the date of the tournament and the range (M8-03-R11),
 *   for example "2026-11-28_full-tournament.txt" or "2026-11-28_3-hands.txt".
 *
 * The prototype makes no file: the previews are the sample texts of the
 * drafts (sample-data/export-files.js). All functions are pure.
 */
import { findStandardRecord, resolveStandardRecord } from './hand-record.js';
import { missingItemTextsOf } from './record-facts.js';
import { RECORD_KIND } from './tournament.js';

export const EXPORT_RANGE = Object.freeze({ FULL: 'full', SELECTED: 'selected' });

export const EXPORT_FORMAT = Object.freeze({ TXT: 'txt', JSON: 'json', CSV: 'csv' });

/** The formats in the order of the page (draft P16-A). */
export const EXPORT_FORMATS = Object.freeze([EXPORT_FORMAT.TXT, EXPORT_FORMAT.JSON, EXPORT_FORMAT.CSV]);

/** The maximum length of the start of a text in a row of the list (draft P16-B). */
const ROW_TEXT_LENGTH = 26;
const FOLD_ROW_TEXT = 'Fold (cards unknown)';
const SKIP_ROW_TEXT = 'Skip';

/**
 * Gives the records of a tournament. An ended sample tournament of the list of P02 has no records in the prototype.
 * @param {object} tournament - the tournament
 * @returns {object[]} the records, in the order of the tournament
 */
export function exportRecordsOf(tournament) {
  return Array.isArray(tournament.records) ? tournament.records : [];
}

/**
 * Gives the rows of the list "Selected hands" (M8-02-R3): the records of the tournament, the newest first.
 * @param {object} tournament - the tournament
 * @returns {object[]} the records
 */
export function listedRecordsOf(tournament) {
  return [...exportRecordsOf(tournament)].reverse();
}

/**
 * Tells if a record has missing fields (M8-02-R6, M8-06).
 * @param {object} record - the record
 * @returns {boolean} true for a Draft, a one-tap fold with no hole cards, or a hand with missing items
 */
export function hasMissingFields(record) {
  if (!record.text) {
    return record.kind === RECORD_KIND.FOLD;
  }
  if (record.isDraft) {
    return true;
  }
  const items = missingItemTextsOf(record);
  return Boolean(items && items.length > 0);
}

/**
 * Tells if a record has fields that are not sure (M8-02-R6, M8-06-R8).
 * @param {object} record - the record
 * @returns {boolean} true if a field of the record is not sure
 */
export function hasFieldsToCheck(record) {
  if (record.isPastHand && !record.isContextConfirmed) {
    return true;
  }
  const standard = record.text ? findStandardRecord(record.text) : null;
  if (!standard) {
    return false;
  }
  const resolved = resolveStandardRecord(standard, record);
  const isStreetUnsure = (street) => street.isPotUnsure || street.actions.some((action) => action.isUnsure);
  return resolved.streets.some(isStreetUnsure) || Boolean(resolved.showdown && resolved.showdown.decision.isUnsure);
}

/**
 * Gives the summary of the records of a range (M8-02-R6).
 * @param {object[]} records - the records of the range
 * @returns {{ recordCount: number, missingCount: number, checkCount: number }} the counts
 */
export function exportSummaryOf(records) {
  return {
    recordCount: records.length,
    missingCount: records.filter(hasMissingFields).length,
    checkCount: records.filter(hasFieldsToCheck).length,
  };
}

/**
 * Gives the records of a range: all the records, or the selected records in the order of the tournament.
 * @param {object} tournament - the tournament
 * @param {string} range - an EXPORT_RANGE value
 * @param {number[]} selectedHandNumbers - the numbers of the selected hands
 * @returns {object[]} the records
 */
export function rangeRecordsOf(tournament, range, selectedHandNumbers) {
  const records = exportRecordsOf(tournament);
  return range === EXPORT_RANGE.FULL ? records : records.filter((record) => selectedHandNumbers.includes(record.handNumber));
}

/**
 * Gives the names of the files of an export (M8-03-R11, M8-05-R6).
 * @param {object} tournament - the tournament
 * @param {{ range: string, selectedHandNumbers: number[], formats: string[] }} selection - the range, the selected
 *   hands, and the formats
 * @returns {string[]} the names, in the order of the formats
 */
export function exportFileNames(tournament, { range, selectedHandNumbers, formats }) {
  const base = `${tournament.date}_${rangeNameOf(range, selectedHandNumbers)}`;
  return EXPORT_FORMATS.filter((format) => formats.includes(format)).map((format) => `${base}.${format}`);
}

/**
 * Gives the text of a row of the list (M8-02-R3): the start of the text of the player, or the kind of a one-tap record.
 * @param {object} record - the record
 * @returns {string} for example "A♠K♦ r1k BTN c / K♥7♠2♦ …", "Fold (cards unknown)", or "Skip"
 */
export function recordStartText(record) {
  if (!record.text) {
    return record.kind === RECORD_KIND.SKIP ? SKIP_ROW_TEXT : FOLD_ROW_TEXT;
  }
  if (record.text.length <= ROW_TEXT_LENGTH) {
    return record.text;
  }
  const cut = record.text.slice(0, ROW_TEXT_LENGTH + 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut.slice(0, ROW_TEXT_LENGTH)).trimEnd()} …`;
}

function rangeNameOf(range, selectedHandNumbers) {
  if (range === EXPORT_RANGE.FULL) {
    return 'full-tournament';
  }
  return selectedHandNumbers.length === 1 ? `hand-${selectedHandNumbers[0]}` : `${selectedHandNumbers.length}-hands`;
}
