/**
 * The standard record of a hand with its settlement: the content of P08, of the hand cards, and of the AI review.
 * The settlement gives the net result of Hero (settlement.js).
 *
 * Sources: "Poker PRD Part 2", M4-12-R6 to R8, R12, R18. All functions are pure.
 */
import { resolveStandardRecord, standardRecordOf } from './hand-record.js';
import { MISSING_DATA } from './settlement.js';

const NEEDS_CHECK_TEXT = 'The App does not settle this hand.';

/**
 * Gives the standard record of a hand with the changes of the player and with the net result of the settlement.
 * @param {object} record - the record
 * @param {object} settlement - the settlement of the hand (settlement.js)
 * @returns {object | null} the record of resolveStandardRecord(), or null if the sample data have none for the text;
 *   "actual" is { net, note, needsCheck }, or null while the hand has a missing item
 */
export function settledRecordOf(record, settlement) {
  const standard = standardRecordOf(record);
  if (!standard) {
    return null;
  }
  const resolved = resolveStandardRecord(standard, record);
  return { ...resolved, actual: actualOf(resolved, settlement) };
}

function actualOf(resolved, { net, missing }) {
  if (net !== null) {
    return { net, note: noteOf(resolved), needsCheck: null };
  }
  if (missing.includes(MISSING_DATA.CHECK)) {
    return { net: null, note: null, needsCheck: resolved.actual?.needsCheck ?? NEEDS_CHECK_TEXT };
  }
  return resolved.missingItems.length > 0 ? null : { net: null, note: null, needsCheck: null };
}

/** A net that comes from the system decision has the note of the decision, for example "Ranks only" (M4-12-R12). */
function noteOf(resolved) {
  return resolved.showdown && !resolved.playerResult ? resolved.showdown.decision.note ?? null : null;
}
