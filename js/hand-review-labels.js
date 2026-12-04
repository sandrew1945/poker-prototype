/**
 * The English texts of the page P11 (AI hand review) and of the states of the
 * key "AI review" of P08. The texts come from the tables of the texts below
 * the drafts P11-ai-hand-review-v2-1 to -4 ("Poker PRD Part 3", section 5.3).
 * A text of the prototype that is not in a draft has the mark "prototype".
 * All functions are pure.
 */

const SEPARATOR = ' · ';

export const HAND_REVIEW_TEXT = Object.freeze({
  GENERATING: 'Generating review…',
  CAN_LEAVE: 'You can leave this page. The App saves the review in this hand.',
  WILL_USE: 'The review will use',
  USED_DATA: Object.freeze([
    'The record of this hand and its marks',
    'The context: Level, blinds, position, players, stack depth',
    'Calculated values, for example the pot and the BB numbers',
    'The poker knowledge of a general AI model',
  ]),
  NOT_USED: 'Not used: your other hands and long-term data.',
  KEEPS_REQUEST: 'The App keeps this request. It makes the review when the network is back. No action is necessary.',
  NOT_ENOUGH_DATA: 'Not enough data',
  NO_CARDS_NO_ACTIONS: 'This record has no hole cards and no actions.',
  NO_REVIEW_MADE: 'The App did not make a review.',
  COMPLETE: 'Complete',
  COULD_NOT_MAKE: 'The App could not make the review.',
  RECORD_CHANGED: 'Record changed',
  EARLIER_RECORD: 'This review is for the earlier record.',
  REVIEW_AGAIN: 'Review again',
  CONCLUSION: 'Conclusion',
  PROBLEMS: 'Problems and directions',
  BACK_TO_HAND: 'Back to hand',
  BOARD: 'Board',
  BOARD_AND_RESULT_UNKNOWN: 'Board and result: unknown',
  /** Prototype: the board is not known, but the net result is. */
  BOARD_UNKNOWN: 'Board: unknown',
  DRAFT: 'Draft',
  /** Prototype: the result area of a hand with no sample review (card POKER-33). */
  NO_SAMPLE: 'The prototype has no sample review for this hand.',
  /** The limits that the App knows from the record (M6-01-R7). The first and the last are texts of the drafts. */
  LIMIT_DRAFT: 'This hand is a Draft.',
  /** Prototype: a hand with the mark "To calibrate". */
  LIMIT_TO_CALIBRATE: 'The position of Hero is to calibrate.',
  /** Prototype: a hand with the mark "Added later". */
  LIMIT_ADDED_LATER: 'This hand was added later.',
  LIMIT_THIS_HAND_ONLY: 'The review uses this hand only.',
  KEY_IN_PROGRESS: 'AI review · in progress',
  KEY_READY: 'AI review · ready',
});

/**
 * The title of P11, for example "AI review · Hand 19".
 * @param {number} handNumber - the number of the hand
 * @returns {string} the title
 */
export function handReviewTitleText(handNumber) {
  return `AI review${SEPARATOR}Hand ${handNumber}`;
}

/**
 * The first line of the summary of the hand, for example "Hand 19 · 16:01".
 * @param {number} handNumber - the number of the hand
 * @param {string} time - the time of the record
 * @returns {string} the text
 */
export function handSummaryTitleText(handNumber, time) {
  return `Hand ${handNumber}${SEPARATOR}${time}`;
}

/**
 * The context condition of a review (M6-01-R4), for example "L5 · 200/400/400 · CO · 9 players · Hero 18,400 (46BB)".
 * @param {string[]} contextParts - the Level, the blinds, the position, and the chips (labels.js, contextParts)
 * @param {number | null} playerCount - the number of players at the table
 * @returns {string} the text
 */
export function reviewContextText(contextParts, playerCount) {
  const [level, blinds, position, chips] = contextParts;
  const players = Number.isInteger(playerCount) ? [`${playerCount} players`] : [];
  return [level, blinds, position, ...players, `Hero ${chips}`].join(SEPARATOR);
}
