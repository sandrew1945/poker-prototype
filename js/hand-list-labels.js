/**
 * The English text of the page P09 (History), of its filter, and of the panel "Add a past hand". The text comes from the
 * tables of the texts below the drafts P09-hand-list-v2-1 to -5 ("Poker PRD Part 2", section 4.4, card POKER-61). A
 * text with the mark "prototype" is not in a draft. All functions are pure.
 */

export const HAND_LIST_TEXT = Object.freeze({
  TITLE: 'History',
  NOT_COUNTED: 'Hands that the App does not know are not counted.',
  NO_HANDS: 'No hands yet',
  NO_HANDS_TO_COMPLETE: 'No hands to complete',
  NO_HANDS_WITH_TAGS: 'No hands with these tags', // prototype
  ADD_PAST_HAND: 'Add a past hand',
  NOT_RECORDED: 'not recorded',
  NOT_RECORDED_TITLE: 'Not recorded',
  ADDED_LATER: 'Added later',
  DRAFT: 'Draft',
  TO_PARSE: 'To parse',
  TO_CALIBRATE: 'To calibrate',
  POSITION_UNKNOWN: 'position unknown',
  LEVEL_UNKNOWN: 'Level unknown',
  SHOWS_AFTER_PARSE: 'shows after the parse',
  // The filter (P09-I)
  FILTER_TITLE: 'Show hands with these tags',
  ALL_HANDS: 'All hands',
  // "Add a past hand" (P09-J)
  COMPLETE_HAND: '1. Complete a hand that is not recorded',
  INSERT_HAND: '2. Insert a hand that I missed',
  AFTER_HAND: 'After hand',
  PREVIEW: 'Preview',
  NEW_HAND: 'new hand',
  STAYS_WITH_HAND: 'Tags, shares, and reviews stay with their hand.',
  SENT_CARD: 'A sent card keeps its number.',
  CANCEL: 'Cancel',
  INSERT: 'Insert and write',
  CLOSE: 'Close',
});

const PART_SEPARATOR = ' - ';
const NO_VALUE = '—';

/**
 * The first line of the statistics (M5-04-R5).
 * @param {{ recorded: number, notRecorded: number }} counts - the counts (tournament.js, countHands)
 * @returns {string} for example "Recorded 9 - Not recorded 18"
 */
export function recordedText({ recorded, notRecorded }) {
  return [`Recorded ${recorded}`, `Not recorded ${notRecorded}`].join(PART_SEPARATOR);
}

/**
 * The second line of the statistics (M5-04-R2, R4). A value that is not known shows "—" (M5-04-R8).
 * @param {number | null} coverage - the record coverage in percent
 * @param {number | null} completeness - the information completeness in percent
 * @returns {string} for example "Coverage 33% - Completeness 78%"
 */
export function sharesText(coverage, completeness) {
  const percentText = (value) => (value === null ? NO_VALUE : `${value}%`);
  return [`Coverage ${percentText(coverage)}`, `Completeness ${percentText(completeness)}`].join(PART_SEPARATOR);
}

/**
 * The control of the filter with the selected tags.
 * @param {string[]} tagLabels - the texts of the selected tags
 * @returns {string} "Filter: all", "Filter: Key hand", or "Filter: 2 tags"
 */
export function filterText(tagLabels) {
  if (tagLabels.length > 1) {
    return `Filter: ${tagLabels.length} tags`; // prototype
  }
  return `Filter: ${tagLabels[0] ?? 'all'}`;
}

/**
 * The line of the missing items of a Draft (M4-10-R4).
 * @param {string[] | null} items - the texts of the items, or null before the parse
 * @returns {string} for example "Missing: opponents, result"
 */
export function missingItemsText(items) {
  return `Missing: ${items && items.length > 0 ? items.join(', ') : HAND_LIST_TEXT.SHOWS_AFTER_PARSE}`;
}

/**
 * The line above the list of the hands that are not recorded (P09-K).
 * @param {number} count - the number of the hands
 * @returns {string} for example "18 hands. Tap a hand to complete it."
 */
export function notRecordedIntroText(count) {
  return `${handsText(count)}. Tap a hand to complete it.`;
}

/**
 * The note of the first method of "Add a past hand" (P09-J).
 * @param {number} count - the number of the hands that are not recorded
 * @returns {string} for example "18 hands. The number does not change."
 */
export function completeHandNote(count) {
  return `${handsText(count)}. The number does not change.`;
}

/**
 * A range of display numbers in the preview.
 * @param {number} first - the first number
 * @param {number} last - the last number
 * @returns {string} for example "#13 to #27", or "#27" for one hand
 */
export function numberRangeText(first, last) {
  return first === last ? `#${first}` : `#${first} to #${last}`;
}

/**
 * The current hand in the preview.
 * @param {number} handNumber - the display number
 * @returns {string} for example "current hand 28"
 */
export function currentHandText(handNumber) {
  return `current hand ${handNumber}`;
}

function handsText(count) {
  return count === 1 ? '1 hand' : `${count} hands`;
}
