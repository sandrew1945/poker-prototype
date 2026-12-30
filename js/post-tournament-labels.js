/**
 * The English texts of the pages after a tournament: P18 (Tournament review)
 * and P19 (Result card). The texts come from the drafts
 * P18-tournament-review-v2-1 to -6 and P19-result-card-v2-1 to -6 and the
 * tables of the texts below them ("Poker PRD Part 3", section 5.3). A text of
 * the prototype that is not in a draft has the mark "Prototype". All functions are pure.
 */
import { formatChips } from './amount.js';
import { chipsWithDepthText } from './chips-labels.js';
import { chipChangeParts } from './hand-status-labels.js';
import { balanceConditionText, countText as pluralText, earlierBalanceText } from './stage-review-labels.js';

const SEPARATOR = ' - ';
const MINUTES_PER_HOUR = 60;

export const POST_TEXT = Object.freeze({
  UNKNOWN: 'Unknown',
  DASH: '—',
  // P18
  REVIEW_TITLE: 'Tournament review',
  RESULT_CARD: 'Result card',
  RESULT: 'Result',
  DURATION: 'Duration',
  BALANCE_AT_THE_END: 'Balance at the end',
  CHIP_CURVE: 'Chip curve',
  REGISTRATION_CLOSED_SHORT: 'Reg. closed',
  ITM: 'ITM',
  NO_CHIP_SNAPSHOT: 'No chip snapshot',
  UNEXPLAINED: 'Unexplained difference',
  MILESTONES: 'Milestones',
  REGISTRATION_CLOSED: 'Registration closed',
  FROM_CLOCK_SYNC: 'From the clock sync',
  NO_CLOCK_SYNC: 'No clock sync',
  ENTRIES: 'Entries',
  PLACES_PAID: 'Places paid',
  PLAYERS_LEFT: 'Players left',
  AVG_STACK: 'Avg stack',
  NOTABLE_HANDS: 'Notable hands',
  NO_NOTABLE_HANDS: 'No notable hands',
  AI_SUMMARY: 'AI summary',
  NO_SUMMARY_YET: 'No AI summary yet',
  TAP_GENERATE_REVIEW: 'Tap Generate review to make it.',
  GENERATE_REVIEW: 'Generate review',
  GENERATING_REVIEW: 'Generating review…',
  REVIEW_WAIT_LINES: Object.freeze(['You can read the data or leave this page.', 'The review is saved when it is complete.']),
  REPEATED_PROBLEM: 'Repeated problem',
  FOR_NEXT_TOURNAMENT: 'For the next tournament',
  NEEDS_NETWORK: 'Needs network',
  SUMMARY_NEEDS_NETWORK: 'The AI summary needs a network connection.',
  SUMMARY_REQUEST_SAVED: 'Your request is saved. The review starts when the network is back.',
  TIMED_OUT: 'Timed out',
  REVIEW_TIMED_OUT: 'The review was not complete in 60 seconds.',
  RETRY: 'Retry',
  REVIEW_NOT_MADE: 'Review not made',
  REVIEW_FAILED: 'The review failed. Your data did not change.',
  NO_HANDS_TO_ANALYZE: 'No hands to analyze',
  ONLY_NOT_RECORDED: 'This tournament has only hands that are not recorded.',
  /** Prototype: a past sample tournament has no records (README, "Sample data of P01, P02, and P03"). */
  NO_RECORDS: 'This tournament has no records.',
  SUMMARY_NEEDS_HAND: 'The summary needs a hand with cards or actions.',
  RECORD_CHANGED: 'Record changed',
  SUMMARY_FROM_OLD_RECORDS: 'The summary below is from the old records.',
  REGENERATE: 'Regenerate',
  STAGE_REVIEWS: 'Stage reviews of this tournament',
  NONE: 'None',
  /** Prototype: the AI part of a tournament with no sample summary (card POKER-36). */
  NO_SAMPLE_SUMMARY: 'The prototype has no sample review for this tournament.',
  SUMMARY_NO_RECORD_LIMIT: 'Hands with no record are not in the analysis.',
  // P18-P
  STAGE_REVIEW: 'Stage review',
  READ_ONLY: 'Read only',
  // P19
  CARD_TITLE: 'Result card',
  LEVELS: 'Levels',
  RECORDED: 'Recorded',
  ALL_HANDS: 'All hands',
  COVERAGE: 'Coverage',
  CHIP_TREND: 'Chip trend',
  START: 'Start',
  HIGHEST: 'Highest',
  END: 'End',
  IMPORTANT_STAGES: 'Important stages',
  POST_MESSAGE: 'Post-tournament message',
  MESSAGE_DRAFT: 'Message (draft)',
  MESSAGE_INTRO: 'A short message about this tournament, from your records.',
  GENERATE_MESSAGE: 'Generate message',
  TOURNAMENT_REVIEW: 'Tournament review',
  GENERATING_MESSAGE: 'Generating message…',
  MESSAGE_WAIT_LINES: Object.freeze(['You can read the card or leave this page.', 'The message is saved when it is complete.']),
  MESSAGE_NEEDS_NETWORK: 'The message needs a network connection.',
  MESSAGE_REQUEST_SAVED: 'Your request is saved. The message is made when the network is back.',
  MESSAGE_TIMED_OUT: 'The message was not complete in 60 seconds.',
  MESSAGE_NOT_MADE: 'Message not made',
  MESSAGE_FAILED_LINES: Object.freeze(['The App could not make the message.', 'The result card did not change.']),
  NEW_MESSAGE_NOT_MADE: 'New message not made',
  TEXT_DID_NOT_CHANGE: 'Your text did not change.',
  EDIT_NOTE: 'You can edit the text. The App does not send it.',
  GENERATE_AGAIN: 'Generate again',
  COPY: 'Copy',
  COPIED: 'Copied',
  /** Prototype: the browser of the phone did not copy the text. */
  NOT_COPIED: 'Not copied. Select the text to copy it.',
  REPLACE_TITLE: 'Replace your text?',
  REPLACE_LINES: Object.freeze(['You changed this message.', 'The new message replaces your text.']),
  REPLACE: 'Replace',
  CANCEL: 'Cancel',
  NO_DATA_FOR_MESSAGE: 'No data for a message',
  NO_MESSAGE_DATA: 'This tournament has no hand with hole cards or actions, and no chip snapshot.',
  MESSAGE_FROM_OLD_RECORDS: 'The message is from the old records.',
  MESSAGE_NO_RECORD_LIMIT: 'Hands with no record are not in this message.',
});

/**
 * The duration of a tournament, for example "9 h 20 min" or "2 h 05 min".
 * @param {number | null} minutes - the minutes
 * @returns {string} the text, or "Unknown"
 */
export function durationText(minutes) {
  if (!Number.isFinite(minutes)) {
    return POST_TEXT.UNKNOWN;
  }
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  return `${hours} h ${String(minutes % MINUTES_PER_HOUR).padStart(2, '0')} min`;
}

/**
 * The line below the duration on P18, for example "14:00 to 23:20".
 * @param {string | null} startTime - the start time
 * @param {string | null} endTime - the end time
 * @returns {string} the text
 */
export function durationLabelText(startTime, endTime) {
  return startTime && endTime ? `${startTime} to ${endTime}` : POST_TEXT.DURATION;
}

/**
 * The Levels played, for example "L1 to L18".
 * @param {{ first: string, last: string } | null} levels - the first and the last Level
 * @returns {string} the text, or "Unknown"
 */
export function levelsPlayedText(levels) {
  if (!levels) {
    return POST_TEXT.UNKNOWN;
  }
  return levels.first === levels.last ? levels.first : `${levels.first} to ${levels.last}`;
}

/**
 * A whole percent, for example "85%".
 * @param {number | null} percent - the percent
 * @returns {string} the text, or "—"
 */
export function percentText(percent) {
  return Number.isFinite(percent) ? `${percent}%` : POST_TEXT.DASH;
}

/**
 * The two values of the records, for example "Coverage 37% - Completeness 69%".
 * @param {{ coverage: number | null, completeness: number | null }} facts - the facts of tournament-facts.js
 * @returns {string} the text
 */
export function coverageText({ coverage, completeness }) {
  return `${POST_TEXT.COVERAGE} ${percentText(coverage)}${SEPARATOR}Completeness ${percentText(completeness)}`;
}

/**
 * The line of all the hands and of the Drafts, for example "All 87 hands - To complete 10".
 * @param {{ all: number, toComplete: number }} counts - the counts
 * @returns {string} the text
 */
export function allHandsText(counts) {
  return `All ${counts.all} hands${SEPARATOR}To complete ${counts.toComplete}`;
}

/**
 * The number of the reconciliation intervals, for example "11 intervals".
 * @param {number} count - the number
 * @returns {string} the text
 */
export function intervalCountText(count) {
  return `${count} ${count === 1 ? 'interval' : 'intervals'}`;
}

/**
 * The interval with the largest unexplained difference, for example "Largest: 22:40 to 23:05, -22,000 (-1.4BB)".
 * @param {{ from: string, to: string, chips: number, bigBlind: number | null }} largest - the interval
 * @returns {string} the text
 */
export function largestIntervalText(largest) {
  const { chipsText, bigBlindsText } = chipChangeParts(largest.chips, largest.bigBlind);
  return `Largest: ${largest.from} to ${largest.to}, ${chipsText} ${bigBlindsText}`;
}

/**
 * The value of the milestone "Registration closed", for example "16:00 - end of L4".
 * @param {{ time: string, itemKey: string | null }} registration - the milestone
 * @returns {string} the text
 */
export function registrationValueText(registration) {
  const { itemKey } = registration;
  if (!itemKey) {
    return registration.time;
  }
  const item = itemKey.startsWith('break:') ? `end of the break after ${itemKey.slice('break:'.length)}` : `end of ${itemKey}`;
  return `${registration.time}${SEPARATOR}${item}`;
}

/**
 * The value of the milestone "ITM", for example "21:10 - L14".
 * @param {{ time: string, levelId: string | null }} itm - the milestone
 * @returns {string} the text
 */
export function itmValueText(itm) {
  return itm.levelId ? `${itm.time}${SEPARATOR}${itm.levelId}` : itm.time;
}

/**
 * The time of the last clock sync, for example "Last sync 23:02".
 * @param {string | null} time - the time
 * @returns {string} the text
 */
export function lastSyncText(time) {
  return time ? `Last sync ${time}` : 'Last sync';
}

/**
 * A count or a chip value of the clock sync, for example "412" or "915,556".
 * @param {number | null} value - the value
 * @returns {string} the text, or "Unknown"
 */
export function syncValueText(value) {
  return Number.isFinite(value) ? formatChips(value) : POST_TEXT.UNKNOWN;
}

/**
 * The label of the average stack with its BB, for example "Avg stack - 57BB".
 * @param {number | null} averageStack - the average stack
 * @param {number | null} bigBlind - the BB at the time of the sync
 * @returns {string} the text
 */
export function averageStackLabel(averageStack, bigBlind) {
  if (!Number.isFinite(averageStack) || !Number.isFinite(bigBlind) || bigBlind <= 0) {
    return POST_TEXT.AVG_STACK;
  }
  return `${POST_TEXT.AVG_STACK}${SEPARATOR}${Math.round(averageStack / bigBlind)}BB`;
}

/**
 * The line of the records that changed after an AI result, for example "#71 changed." or "#58 and #71 changed.".
 * @param {number[]} handNumbers - the numbers of the records
 * @returns {string | null} the text, or null if no record changed
 */
export function changedHandsText(handNumbers) {
  if (handNumbers.length === 0) {
    return null;
  }
  const numbers = handNumbers.map((number) => `#${number}`);
  const list = numbers.length === 1 ? numbers[0] : `${numbers.slice(0, -1).join(', ')}${numbers.length > 2 ? ',' : ''} and ${numbers.at(-1)}`;
  return `${list} changed.`;
}

/**
 * The conditions of the AI summary (M6-04-R7). A balance names a hand by its internal number (stage-review-labels.js).
 * @param {object} facts - the facts of tournament-facts.js
 * @returns {string[]} for example "87 hands - 32 recorded - 10 Drafts - 12 chip snapshots" and
 *   "Milestones 16:00 and 21:10 - Balance at the end 0 (0BB)"
 */
export function summaryConditionLines(facts) {
  const { counts, milestones } = facts;
  const first = [
    pluralText(counts.all, 'hand'), `${counts.recorded} recorded`, pluralText(counts.toComplete, 'Draft'),
    pluralText(facts.snapshots.length, 'chip snapshot'),
  ];
  const times = [milestones.registration, milestones.itm].filter((milestone) => milestone !== null).map((milestone) => milestone.time);
  const second = [
    times.length > 0 ? `${times.length === 1 ? 'Milestone' : POST_TEXT.MILESTONES} ${times.join(' and ')}` : null,
    balanceConditionText(POST_TEXT.BALANCE_AT_THE_END, facts.endBalance),
  ].filter((part) => part !== null);
  return [first, second].filter((parts) => parts.length > 0).map((parts) => parts.join(SEPARATOR));
}

/**
 * The line of the conditions of the message (M6-07-R7). A balance names a hand by its internal number.
 * @param {object} facts - the facts of tournament-facts.js
 * @returns {string} for example "Based on 32 recorded hands, 12 chip snapshots, and the balance at the end, 0 (0BB)."
 */
export function messageBasisText({ counts, snapshots, endBalance }) {
  const hands = pluralText(counts.recorded, 'recorded hand');
  const snapshotCount = pluralText(snapshots.length, 'chip snapshot');
  if (endBalance.chips === null) {
    return `Based on ${hands} and ${snapshotCount}.`;
  }
  const name = endBalance.isPending ? 'the last confirmed balance' : 'the balance at the end';
  return `Based on ${hands}, ${snapshotCount}, and ${name}, ${chipsWithDepthText(endBalance.chips, endBalance.bigBlind)}.`;
}

/**
 * The balance at the end of the tournament (M6-04-R2, M6-05-R2). It names a hand by its internal number.
 * @param {object} balance - the balance (tournament-facts.js)
 * @returns {string} for example "0 (0BB)", or "Last confirmed 23,200 (58BB), after #25"; "—" with no snapshot
 */
export function endBalanceText(balance) {
  return earlierBalanceText(balance);
}

/**
 * The row of a saved stage review on P18, for example "Review 2 - 16:17".
 * @param {number} number - the number of the review in the tournament, from 1
 * @param {string} generatedAt - the time of the review
 * @returns {string} the text
 */
export function stageReviewRowText(number, generatedAt) {
  return `Review ${number}${SEPARATOR}${generatedAt}`;
}

/**
 * The stage of a saved review, for example "15:30 to 16:17 - L4 to L5".
 * @param {{ from: string, to: string | null }} stage - the stage
 * @param {string} levels - the Levels, for example "L4 to L6"
 * @returns {string} the text
 */
export function stageRangeText(stage, levels) {
  return `${stage.from} to ${stage.to ?? POST_TEXT.UNKNOWN}${SEPARATOR}${levels}`;
}

/**
 * The title of an opened stage review (P18-P), for example "Review 1 of 2 - Generated 15:30".
 * @param {number} number - the number of the review
 * @param {number} total - the number of the reviews of the tournament
 * @param {string} generatedAt - the time of the review
 * @returns {string} the text
 */
export function savedStageReviewTitle(number, total, generatedAt) {
  return `Review ${number} of ${total}${SEPARATOR}Generated ${generatedAt}`;
}

/**
 * The stage line of an opened stage review (P18-P), for example "Stage: 14:00 to 15:30 - L1 to L3".
 * @param {{ from: string, to: string | null }} stage - the stage
 * @param {string} levels - the Levels
 * @returns {string} the text
 */
export function savedStageLineText(stage, levels) {
  return `Stage: ${stageRangeText(stage, levels)}`;
}

/**
 * The saved rating of an opened stage review (P18-P), for example "Your rating: Useful".
 * @param {string} ratingText - "Useful" or "Not useful"
 * @returns {string} the text
 */
export function savedRatingText(ratingText) {
  return `Your rating: ${ratingText}`;
}

/**
 * The date and the game of a result card, for example "2026-11-28 - NLH MTT".
 * @param {string | null} date - the date
 * @param {string | null} game - the game
 * @returns {string} the text
 */
export function cardDateLine(date, game) {
  return [date ?? POST_TEXT.UNKNOWN, game ?? POST_TEXT.UNKNOWN].join(SEPARATOR);
}

/**
 * A count of the result card, for example "87".
 * @param {number | null} value - the count
 * @returns {string} the text, or "Unknown"
 */
export function countText(value) {
  return Number.isFinite(value) ? formatChips(value) : POST_TEXT.UNKNOWN;
}

/**
 * The label of the highest snapshot or of the end, for example "Highest - 22:40" or "End - 23:20".
 * @param {string} label - "Highest" or "End"
 * @param {string | null} time - the clock time
 * @returns {string} the text
 */
export function trendLabelText(label, time) {
  return time ? `${label}${SEPARATOR}${time}` : label;
}

/**
 * A chip value of the trend with its BB, for example "20,000 (200BB)".
 * @param {{ chips: number, bigBlind: number | null } | null} item - the snapshot
 * @returns {string} the text, or "—"
 */
export function trendValueText(item) {
  return item ? chipsWithDepthText(item.chips, item.bigBlind) : POST_TEXT.DASH;
}

/**
 * The row of an important stage, for example "16:00 - Registration closed".
 * @param {string} time - the time of the milestone
 * @param {string} name - the name of the milestone
 * @returns {string} the text
 */
export function importantStageText(time, name) {
  return `${time}${SEPARATOR}${name}`;
}
