/**
 * The marks and the status of a notable hand (P12, P18, and P19). The section has the name "Notable hands", because
 * "Key hand" is the name of a tag.
 *
 * A mark is { text, color }: a tag of the player with the color of its star, or the reason "All-in" and the mark
 * "Draft" with no color. All functions are pure.
 *
 * Sources: "Poker PRD Part 3", M6-02-R6, and the drafts P12-M, P18-K, and P19-J. stage-data.js selects the hands.
 */
import { statusWithChangeText } from './hand-status-labels.js';
import { TAGS, tagsOf } from './tags.js';

const ALL_IN_MARK = Object.freeze({ text: 'All-in', color: null });
const DRAFT_MARK = Object.freeze({ text: 'Draft', color: null });

/**
 * Gives the marks of a notable hand: its tags, "All-in", and "Draft".
 * @param {{ record: object, isAllIn: boolean }} hand - the hand (keyHandsOf in stage-data.js)
 * @returns {{ text: string, color: string | null }[]} for example "Key hand" with the color "gold", and "Draft"
 */
export function notableHandMarks({ record, isAllIn }) {
  const selected = tagsOf(record);
  return [
    ...TAGS.filter((tag) => selected.includes(tag.id)).map(({ label, color }) => ({ text: label, color })),
    ...(isAllIn ? [ALL_IN_MARK] : []),
    ...(record.isDraft ? [DRAFT_MARK] : []),
  ];
}

/**
 * Gives the status of a notable hand with its chip change.
 * @param {{ record: object, settlement: object }} hand - the hand (keyHandsOf in stage-data.js)
 * @returns {string} for example "Win +1,200 (+3BB)" or "Pending"
 */
export function notableHandStatus({ record, settlement }) {
  return statusWithChangeText(settlement, record.context.blinds?.bigBlind ?? null);
}
