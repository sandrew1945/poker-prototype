/**
 * The facts of one record that the pages P09 (Hand list) and P10 (Chips) use: the content and the missing items of a
 * Draft. The chip change of a hand is in settlement.js.
 *
 * The prototype has no AI parse (POKER-24, B6). The "parse" finds the standard record of a text (hand-record.js).
 * All functions are pure.
 *
 * Sources: "Poker PRD Part 2", M4-10-R1, R4 (missing items), and M5-04-R2 (a recorded hand).
 */
import { missingItemsOf, standardRecordOf } from './hand-record.js';
import { isNotRecorded, RECORD_KIND } from './tournament.js';

/**
 * Tells if a record has content: it has a text or hole cards (M5-04-R2). A fold with no input has no content: it is
 * "not recorded".
 * @param {object} record - the record
 * @returns {boolean} true for a recorded hand
 */
export function hasContent(record) {
  return !isNotRecorded(record);
}

/**
 * Gives the texts of the missing items of a record (M4-10-R4, layout L8), for example ["opponents", "result"].
 * @param {object} record - the record
 * @returns {string[] | null} the texts; null when the prototype does not know them (no parse)
 */
export function missingItemTextsOf(record) {
  const standard = standardRecordOf(record);
  return standard ? missingItemsOf(standard, record) : null;
}

/**
 * Gives a record after its parse, if the sample data have the standard record of its text. The mark "To parse" goes. A
 * hand with a missing item becomes a Draft (M4-09-R10); a usual fold never does (M4-04-R17).
 * @param {object} record - the record
 * @returns {object} the parsed record; the same record if it does not wait for the parse or has no standard record
 */
export function parsedRecord(record) {
  const standard = record.isToParse && !record.isParseFailed ? standardRecordOf(record) : null;
  if (!standard) {
    return record;
  }
  const isDraft = record.kind === RECORD_KIND.HAND && missingItemsOf(standard, record).length > 0;
  return { ...record, isToParse: false, isDraft };
}
