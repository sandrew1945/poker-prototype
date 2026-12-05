/**
 * The English texts of the pages after a tournament: P18 (Tournament review)
 * and P19 (Result card). The texts come from the drafts
 * P18-tournament-review-v2-1 to -4 and P19-result-card-v2-1 to -3 and the
 * tables of the texts below them ("Poker PRD Part 3", section 5.3). A text of
 * the prototype that is not in a draft has the mark "Prototype". All functions are pure.
 */
import { formatChips } from './amount.js';
import { chipsWithDepthText, signedBigBlindsText, signedChipsText } from './chips-labels.js';

const SEPARATOR = ' · ';
const MINUTES_PER_HOUR = 60;

export const POST_TEXT = Object.freeze({
  UNKNOWN: 'Unknown',
  DASH: '—',
  // P18
  REVIEW_TITLE: 'Tournament review',
  RESULT_CARD: 'Result card',
  RESULT: 'Result',
  DURATION: 'Duration',
  LEVELS_PLAYED: 'Levels played',
  CHIP_CURVE: 'Chip curve',
  REGISTRATION_CLOSED_SHORT: 'Reg. closed',
  ITM: 'ITM',
  NO_CHIP_SNAPSHOT: 'No chip snapshot',
  RECORD_COVERAGE: 'Record coverage',
  INFORMATION_COMPLETENESS: 'Information completeness',
  NO_HAND_WITH_CONTENT: 'No hand with content',
  UNEXPLAINED: 'Unexplained difference',
  MILESTONES: 'Milestones',
  REGISTRATION_CLOSED: 'Registration closed',
  FROM_CLOCK_SYNC: 'From the clock sync',
  NO_CLOCK_SYNC: 'No clock sync',
  ENTRIES: 'Entries',
  PLACES_PAID: 'Places paid',
  PLAYERS_LEFT: 'Players left',
  AVG_STACK: 'Avg stack',
  KEY_HANDS: 'Key hands',
  NO_KEY_HANDS: 'No key hands',
  ALL_IN: 'All-in',
  IMPORTANT: 'Important',
  DRAFT: 'Draft',
  NET_UNKNOWN: 'Net result unknown',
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
  ONLY_FOLDS_AND_SKIPS: 'This tournament has only one-tap folds and skips.',
  /** Prototype: a past sample tournament has no records (README, "Sample data of P01, P02, and P03"). */
  NO_RECORDS: 'This tournament has no records.',
  SUMMARY_NEEDS_HAND: 'The summary needs a hand with hole cards or actions.',
  RECORD_CHANGED: 'Record changed',
  SUMMARY_FROM_OLD_RECORDS: 'The summary below is from the old records.',
  REGENERATE: 'Regenerate',
  STAGE_REVIEWS: 'Stage reviews of this tournament',
  NONE: 'None',
  /** Prototype: the AI part of a tournament with no sample summary (card POKER-36). */
  NO_SAMPLE_SUMMARY: 'The prototype has no sample review for this tournament.',
  SUMMARY_NO_RECORD_LIMIT: 'Hands with no record are not in the analysis.',
  // P18-J
  STAGE_REVIEW: 'Stage review',
  READ_ONLY: 'Read only',
  // P19
  CARD_TITLE: 'Result card',
  LEVELS: 'Levels',
  HANDS_RECORDED: 'Hands recorded',
  WITH_CONTENT: 'With content',
  COVERAGE: 'Coverage',
  CHIP_TREND: 'Chip trend',
  START: 'Start',
  HIGHEST: 'Highest',
  LAST: 'Last',
  IMPORTANT_STAGES: 'Important stages',
  POST_MESSAGE: 'Post-tournament message',
  MESSAGE_INTRO: 'A short message about this tournament, from your records.',
  GENERATE_MESSAGE: 'Generate message',
  TOURNAMENT_REVIEW: 'Tournament review',
  GENERATING_MESSAGE: 'Generating message…',
  MESSAGE_WAIT_LINES: Object.freeze(['You can read the card or leave this page.', 'The message is saved when it is complete.']),
  MESSAGE_NEEDS_NETWORK: 'The message needs a network connection.',
  MESSAGE_REQUEST_SAVED: 'Your request is saved. The message is made when the network is back.',
  MESSAGE_TIMED_OUT: 'The message was not complete in 60 seconds.',
  MESSAGE_NOT_MADE: 'Message not made',
  MESSAGE_FAILED: 'The message failed. Your data did not change.',
  NO_DATA_FOR_MESSAGE: 'No data for a message',
  NO_MESSAGE_DATA: 'This tournament has no hand with hole cards or actions, and no chip snapshot.',
  MESSAGE_FROM_OLD_RECORDS: 'The message is from the old records.',
  MESSAGE_NO_RECORD_LIMIT: 'Hands with no record are not in this message.',
  /** Prototype: the message area of a tournament with no sample message (card POKER-36). */
  NO_SAMPLE_MESSAGE: 'The prototype has no sample message for this tournament.',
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
 * The line below the duration on P18, for example "Duration · 14:00–23:20".
 * @param {string | null} startTime - the start time
 * @param {string | null} endTime - the end time
 * @returns {string} the text
 */
export function durationLabelText(startTime, endTime) {
  return startTime && endTime ? `${POST_TEXT.DURATION}${SEPARATOR}${startTime}–${endTime}` : POST_TEXT.DURATION;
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
 * The counts below the record coverage, for example "Recorded 87 · Skipped 15".
 * @param {{ recorded: number, skipped: number }} counts - the counts
 * @returns {string} the text
 */
export function recordedSkippedText(counts) {
  return `Recorded ${counts.recorded}${SEPARATOR}Skipped ${counts.skipped}`;
}

/**
 * The counts below the information completeness, for example "No missing items 22 of 32".
 * @param {{ noMissingItems: number, hands: number }} counts - the counts
 * @returns {string} the text
 */
export function noMissingItemsText(counts) {
  return counts.hands === 0 ? POST_TEXT.NO_HAND_WITH_CONTENT : `No missing items ${counts.noMissingItems} of ${counts.hands}`;
}

/**
 * The line of the kinds of records, for example "One-tap folds 55 · Hands 32 · To complete 10".
 * @param {{ oneTapFolds: number, hands: number, toComplete: number }} counts - the counts
 * @returns {string} the text
 */
export function recordKindsText(counts) {
  return [`One-tap folds ${counts.oneTapFolds}`, `Hands ${counts.hands}`, `To complete ${counts.toComplete}`].join(SEPARATOR);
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
 * The interval with the largest unexplained difference, for example "Largest: 22:40 to 23:05, −22,000 (−1.4BB)".
 * @param {{ from: string, to: string, chips: number, bigBlind: number | null }} largest - the interval
 * @returns {string} the text
 */
export function largestIntervalText(largest) {
  return `Largest: ${largest.from} to ${largest.to}, ${signedChipsText(largest.chips)} (${signedBigBlindsText(largest.chips, largest.bigBlind)})`;
}

/**
 * The value of the milestone "Registration closed", for example "16:00 · end of L4".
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
 * The value of the milestone "ITM", for example "21:10 · L14".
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
 * The label of the average stack with its BB, for example "Avg stack · 57BB".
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
 * The net result of a key hand, for example "Net −310,000 (−19.4BB)".
 * @param {number} net - the net in chips
 * @param {number | null} bigBlind - the BB of the hand
 * @returns {string} the text
 */
export function keyHandNetText(net, bigBlind) {
  return `Net ${signedChipsText(net)} (${signedBigBlindsText(net, bigBlind)})`;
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
 * The conditions of the AI summary (M6-04-R7), for example "102 records · 32 hands with content · 10 Drafts" and
 * "12 chip snapshots · Registration closed 16:00 · ITM 21:10".
 * @param {object} facts - the facts of tournament-facts.js
 * @returns {string[]} the two lines
 */
export function summaryConditionLines(facts) {
  const { counts, milestones } = facts;
  const records = counts.recorded + counts.skipped;
  const first = [`${records} records`, `${counts.hands} hands with content`, `${counts.toComplete} Drafts`].join(SEPARATOR);
  const second = [snapshotCountText(facts.snapshots.length)];
  if (milestones.registration) {
    second.push(`${POST_TEXT.REGISTRATION_CLOSED} ${milestones.registration.time}`);
  }
  if (milestones.itm) {
    second.push(`${POST_TEXT.ITM} ${milestones.itm.time}`);
  }
  return [first, second.join(SEPARATOR)];
}

/**
 * The line of the conditions of the message (M6-07-R7), for example "Based on 102 records and 12 chip snapshots.".
 * @param {object} facts - the facts of tournament-facts.js
 * @returns {string} the text
 */
export function messageBasisText(facts) {
  const records = facts.counts.recorded + facts.counts.skipped;
  return `Based on ${records} records and ${snapshotCountText(facts.snapshots.length)}.`;
}

/**
 * The row of a saved stage review on P18, for example "Review 2 · 17:06".
 * @param {number} number - the number of the review in the tournament, from 1
 * @param {string} generatedAt - the time of the review
 * @returns {string} the text
 */
export function stageReviewRowText(number, generatedAt) {
  return `Review ${number}${SEPARATOR}${generatedAt}`;
}

/**
 * The stage of a saved review, for example "15:30 to 17:06 · L4 to L6".
 * @param {{ from: string, to: string | null }} stage - the stage
 * @param {string} levels - the Levels, for example "L4 to L6"
 * @returns {string} the text
 */
export function stageRangeText(stage, levels) {
  return `${stage.from} to ${stage.to ?? POST_TEXT.UNKNOWN}${SEPARATOR}${levels}`;
}

/**
 * The title of an opened stage review (P18-J), for example "Review 1 of 2 · Generated 15:30".
 * @param {number} number - the number of the review
 * @param {number} total - the number of the reviews of the tournament
 * @param {string} generatedAt - the time of the review
 * @returns {string} the text
 */
export function savedStageReviewTitle(number, total, generatedAt) {
  return `Review ${number} of ${total}${SEPARATOR}Generated ${generatedAt}`;
}

/**
 * The stage line of an opened stage review (P18-J), for example "Stage: 14:00 to 15:30 · L1 to L3".
 * @param {{ from: string, to: string | null }} stage - the stage
 * @param {string} levels - the Levels
 * @returns {string} the text
 */
export function savedStageLineText(stage, levels) {
  return `Stage: ${stageRangeText(stage, levels)}`;
}

/**
 * The saved rating of an opened stage review (P18-J), for example "Your rating: Useful".
 * @param {string} ratingText - "Useful" or "Not useful"
 * @returns {string} the text
 */
export function savedRatingText(ratingText) {
  return `Your rating: ${ratingText}`;
}

/**
 * The date and the game of a result card, for example "2026-11-28 · NLH MTT".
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
 * The label of the highest or the last snapshot, for example "Highest · 22:40".
 * @param {string} label - "Highest" or "Last"
 * @param {{ time: string | null } | null} snapshot - the snapshot
 * @returns {string} the text
 */
export function trendLabelText(label, snapshot) {
  return snapshot && snapshot.time ? `${label}${SEPARATOR}${snapshot.time}` : label;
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
 * The row of an important stage, for example "16:00 · Registration closed".
 * @param {string} time - the time of the milestone
 * @param {string} name - the name of the milestone
 * @returns {string} the text
 */
export function importantStageText(time, name) {
  return `${time}${SEPARATOR}${name}`;
}

/**
 * The last snapshot before a milestone, for example "18,400 (61BB) at 15:31".
 * @param {{ chips: number, bigBlind: number | null, time: string } | null} snapshot - the snapshot
 * @returns {string} the text, or "—"
 */
export function stageSnapshotText(snapshot) {
  return snapshot ? `${chipsWithDepthText(snapshot.chips, snapshot.bigBlind)} at ${snapshot.time}` : POST_TEXT.DASH;
}

function snapshotCountText(count) {
  return `${count} ${count === 1 ? 'chip snapshot' : 'chip snapshots'}`;
}
