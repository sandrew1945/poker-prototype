/**
 * The English texts of the page P11 (AI hand review) and of the states of the
 * key "AI review" of P08. The texts come from the tables of the texts below
 * the drafts P11-ai-hand-review-v2-1 to -6 ("Poker PRD Part 3", section 5.3).
 * A text of the prototype that is not in a draft has the mark "prototype".
 * All functions are pure.
 */

/** The new drafts of P11 have a hyphen between the parts of a line (POKER-63). */
const PART_SEPARATOR = ' - ';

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
  BOARD_UNKNOWN: 'Board: unknown',
  ALL_IN_UNKNOWN: 'Hero: all-in, amount unknown',
  MISSING_INFORMATION: 'Missing information',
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
 * The title of P11, for example "AI review - Hand 19".
 * @param {number} handNumber - the number of the hand
 * @returns {string} the title
 */
export function handReviewTitleText(handNumber) {
  return `AI review${PART_SEPARATOR}Hand ${handNumber}`;
}

/**
 * The first line of the summary of the hand, for example "Hand 19 - 16:01".
 * @param {number} handNumber - the number of the hand
 * @param {string} time - the time of the record
 * @returns {string} the text
 */
export function handSummaryTitleText(handNumber, time) {
  return `Hand ${handNumber}${PART_SEPARATOR}${time}`;
}

/**
 * The context condition of a review (M6-01-R4), for example "L5 - 200/400/400 - CO - 9 players - Hero 18,400 (46BB)".
 * @param {{ level: string, blinds: string, position: string, players: string }} parts - the context (labels.js)
 * @param {string | null} chipsText - the start chips, for example "18,400 (46BB)", or null if they are not known
 * @returns {string} the text
 */
export function reviewContextText({ level, blinds, position, players }, chipsText) {
  return [level, blinds, position, players, ...(chipsText === null ? [] : [`Hero ${chipsText}`])].join(PART_SEPARATOR);
}

/**
 * The context line of the summary (P11-M, P11-O): with the start chips, or with the number of players when the start chips
 * are not known.
 * @param {{ level: string, blinds: string, position: string, players: string }} parts - the context (labels.js)
 * @param {string | null} chipsText - the start chips, for example "23,200 (58BB)", or null
 * @returns {string} for example "L5 - 200/400/400 - SB - 23,200 (58BB)"
 */
export function summaryContextText({ level, blinds, position, players }, chipsText) {
  return [level, blinds, position, chipsText ?? players].join(PART_SEPARATOR);
}
