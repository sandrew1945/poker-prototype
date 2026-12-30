/**
 * The missing information of a hand: the opponents that are still in the hand, and the result. The box "Missing items" of
 * P08 (P08-S), the pop-up before an AI review or a share (P08-U to P08-W), and P11 after the parse (P11-O) show the same
 * rows. They list only the items that are missing in this hand, and the items that the player added.
 *
 * Sources: "Poker PRD Part 2", M4-10-R1, R6, and "Poker PRD Part 3", M6-01-R12, R23, M7-03-R16. All functions are pure.
 */
import { missingItemText, outcomeChoiceText } from './hand-detail-labels.js';
import { MISSING_ITEM, missingItemsOf, OUTCOME, standardRecordOf } from './hand-record.js';
import { heroKeyId } from './keyboard.js';
import { displayPositionNames } from './positions.js';
import { isWaitingForParse } from './settlement.js';

const OUTCOME_ORDER = Object.freeze([OUTCOME.WON, OUTCOME.LOST, OUTCOME.SPLIT]);
const VALUE_SEPARATOR = ', ';

/**
 * Gives the missing items that the App knows. Before the parse, it does not know them (P3-Q50).
 * @param {object} record - the record
 * @returns {string[]} MISSING_ITEM values; empty for a hand that waits for the parse
 */
export function knownMissingItemsOf(record) {
  return isWaitingForParse(record) ? [] : missingItemsOf(standardRecordOf(record), record);
}

/**
 * Builds the rows of the missing items.
 * @param {object} resolved - the standard record with the changes of the player (resolveStandardRecord)
 * @param {{ context: object, playerCount: number, openItem: string | null }} options - the context of the hand, the number
 *   of players when the context has none, and the item that shows its values in place
 * @returns {{ id: string, text: string, value: string | null, isOpen: boolean, choices: object[] }[]} the rows: "value" is
 *   the value of the player, or null while the item is missing; "choices" are the values of an open item
 */
export function buildMissingRows(resolved, { context, playerCount, openItem }) {
  return resolved.itemsNotInText.map((item) => {
    const isOpen = item === openItem;
    return {
      id: item,
      text: missingItemText(item),
      value: item === MISSING_ITEM.OPPONENTS ? opponentsText(resolved.opponents) : outcomeValueText(resolved.outcome),
      isOpen,
      choices: isOpen ? choicesOf(item, resolved, { context, playerCount }) : [],
    };
  });
}

function opponentsText(opponents) {
  return opponents.length > 0 ? opponents.join(VALUE_SEPARATOR) : null;
}

function outcomeValueText(outcome) {
  return outcome === null ? null : outcomeChoiceText(outcome);
}

/** The position keys give the opponents (POKER-61). Hero is not an opponent. */
function choicesOf(item, resolved, { context, playerCount }) {
  if (item === MISSING_ITEM.RESULT) {
    return OUTCOME_ORDER.map((outcome) => ({ outcome, text: outcomeChoiceText(outcome), isSelected: outcome === resolved.outcome }));
  }
  return opponentPositions(context, playerCount)
    .map((position) => ({ position, text: position, isSelected: resolved.opponents.includes(position) }));
}

/**
 * Gives the positions of the opponents of a hand.
 * @param {object} context - the context of the hand
 * @param {number} playerCount - the number of players when the context has none
 * @returns {string[]} the names of the position keys without the position of Hero
 */
export function opponentPositions(context, playerCount) {
  const count = context.playerCount ?? playerCount;
  const heroName = heroKeyId(context.heroPosition ?? null, count);
  return displayPositionNames(count).filter((name) => name !== heroName);
}
