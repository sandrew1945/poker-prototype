/**
 * The standard record of a hand with its settlement: the content of P08, of the hand cards, and of the AI review.
 * The settlement gives the net result of Hero (settlement.js).
 *
 * Sources: "Poker PRD Part 2", M4-07-R6, M4-12-R6 to R8, R12, R18, and "Poker PRD Part 3", M7-03-R11, P3-Q50. All functions
 * are pure.
 */
import { withCalculatedAmounts } from './hand-actions.js';
import { resolveStandardRecord, standardRecordOf, STREET } from './hand-record.js';
import { heroAllInChips, isHeroAllInWithNoAmount, isWaitingForParse, MISSING_DATA } from './settlement.js';

const NEEDS_CHECK_TEXT = 'The App does not settle this hand.';

/**
 * Gives the standard record of a hand with the changes of the player and with the net result of the settlement.
 * @param {object} record - the record
 * @param {object} settlement - the settlement of the hand (settlement.js)
 * @param {number | null} [startChips] - the start chips of the hand, or null if they are not known. They give the amount
 *   of an all-in of Hero with no amount.
 * @returns {object | null} the record of resolveStandardRecord(), or null while the hand waits for the parse and if the
 *   sample data have none for the text;
 *   "actual" is { net, note, needsCheck }, or null while the hand has a missing item
 */
export function settledRecordOf(record, settlement, startChips = null) {
  const standard = isWaitingForParse(record) ? null : standardRecordOf(record);
  if (!standard) {
    return null;
  }
  const resolved = resolveStandardRecord(standard, record);
  const allInChips = heroAllInChips(record, resolved, startChips);
  const bigBlind = record.context?.blinds?.bigBlind ?? null;
  return {
    ...resolved,
    streets: allInChips === null ? resolved.streets : withAllInAmount(resolved.streets, allInChips, bigBlind),
    actual: actualOf(resolved, settlement),
  };
}

/** Writes the amount of the all-in of Hero. A call after it then also gets its amount. */
function withAllInAmount(streets, allInChips, bigBlind) {
  return streets.map((street) => {
    if (!street.actions.some(isHeroAllInWithNoAmount)) {
      return street;
    }
    const actions = street.actions.map((action) =>
      isHeroAllInWithNoAmount(action) ? { ...action, chips: allInChips, isAmountCalculated: true } : action);
    return { ...street, actions: withCalculatedAmounts(actions, street.street === STREET.PREFLOP ? bigBlind : 0) };
  });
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
