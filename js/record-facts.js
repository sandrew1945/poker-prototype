/**
 * The facts of one record that the pages P09 (Hand list) and P10 (Chips) use:
 * the content, the missing items of a Draft, and the known net result.
 *
 * The prototype has no AI parse (POKER-24, B6). The "parse" finds the standard
 * record of a text (hand-record.js) or the parse facts of a sample text
 * (sample-data/records.js). All functions are pure.
 *
 * Sources: "Poker PRD Part 2", M4-10-R1, R4 (missing items), M5-03-R1, R2, R7
 * (the ledger), and M5-04-R4 (a hand with content).
 */
import { editsOf, findBySampleRef, MISSING_ITEM, resolveStandardRecord, standardRecordOf } from './hand-record.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { RECORD_KIND } from './tournament.js';

/** The text of each missing item in a row of the queue (draft P09-B). */
const MISSING_ITEM_TEXTS = Object.freeze({
  [MISSING_ITEM.HOLE_CARDS]: 'hole cards',
  [MISSING_ITEM.ACTIONS]: 'actions after pre-flop',
  [MISSING_ITEM.RESULT]: 'result',
});

/**
 * Tells if a record has content: a text of the player (M5-04-R4). A one-tap
 * fold or skip with no text has no content.
 * @param {object} record - the record
 * @returns {boolean} true for a hand with a text
 */
export function hasContent(record) {
  return Boolean(record.text) || record.kind === RECORD_KIND.HAND;
}

/**
 * Finds the parse facts of a sample text that has no standard record. Parse facts with a sample reference belong
 * to one sample record only (parseFactsOf), so this function does not give them.
 * @param {string} text - the text of the record
 * @param {object[]} [facts] - the parse facts
 * @returns {object | null} the facts, or null
 */
export function findParseFacts(text, facts = SAMPLE_DATA.parseFacts) {
  const trimmed = typeof text === 'string' ? text.trim() : '';
  return trimmed ? facts.find((candidate) => !candidate.sampleRef && candidate.text === trimmed) ?? null : null;
}

/**
 * Finds the parse facts of a record of a tournament: the facts of its sample reference, else the facts of its text.
 * @param {object} record - the record
 * @param {object[]} [facts] - the parse facts
 * @returns {object | null} the facts, or null
 */
export function parseFactsOf(record, facts = SAMPLE_DATA.parseFacts) {
  return findBySampleRef(record, facts) ?? findParseFacts(record.text, facts);
}

/**
 * Gives the texts of the missing items of a record (M4-10-R4), for example
 * ["actions after pre-flop", "result"].
 * @param {object} record - the record
 * @returns {string[] | null} the texts; null when the prototype does not know them (no parse)
 */
export function missingItemTextsOf(record) {
  const standard = standardRecordOf(record);
  if (standard) {
    return resolveStandardRecord(standard, record).missingItems.map((item) => MISSING_ITEM_TEXTS[item]);
  }
  const facts = parseFactsOf(record);
  return facts && facts.missingItemTexts ? [...facts.missingItemTexts] : null;
}

/**
 * Gives the known net result of a record (M5-03-R1): the net that the player
 * typed, the net of the standard record, or the net of the parse facts. A
 * record with no known net does not count in the ledger (M5-03-R2).
 * @param {object} record - the record
 * @returns {{ net: number, isUnsure: boolean } | null} the net in chips and true if it comes from a field
 *   that is not sure (M5-03-R7); null if the net is not known
 */
export function knownNetOf(record) {
  const edits = editsOf(record);
  if (edits.net !== null) {
    return { net: edits.net, isUnsure: false };
  }
  const standard = standardRecordOf(record);
  if (standard) {
    return standardNet(resolveStandardRecord(standard, record));
  }
  const facts = parseFactsOf(record);
  return facts && Number.isFinite(facts.net) ? { net: facts.net, isUnsure: Boolean(facts.isNetUnsure) } : null;
}

function standardNet(resolved) {
  if (!resolved.actual || !Number.isFinite(resolved.actual.net)) {
    return null;
  }
  const isUnsure = Boolean(resolved.showdown && resolved.showdown.decision.isUnsure);
  return { net: resolved.actual.net, isUnsure };
}
