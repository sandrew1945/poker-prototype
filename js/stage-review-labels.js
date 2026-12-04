/**
 * The English texts of the page P12 (Stage review). The texts come from the
 * tables of the texts below the drafts P12-stage-review-v2-1 to -4 ("Poker PRD
 * Part 3", section 5.3). A text of the prototype that is not in a draft has
 * the mark "prototype". All functions are pure.
 */
import { formatChips } from './amount.js';
import { depthText, signedBigBlindsText, signedChipsText } from './chips-labels.js';
import { STAGE_KIND } from './stage-data.js';
import { formatBlinds } from './status-bar.js';

const SEPARATOR = ' · ';
const ARROW = ' → ';
const NO_VALUE = '—';

export const STAGE_REVIEW_TEXT = Object.freeze({
  TITLE: 'Stage review',
  SINCE_LAST_REVIEW: 'Since last review',
  TOURNAMENT_SO_FAR: 'Tournament so far',
  OTHER_STAGE: 'Other stage',
  SELECT_A_STAGE: 'Select a stage',
  ONE_LEVEL: 'One Level',
  SINCE_LAST_BREAK: 'Since last break',
  BEFORE_REGISTRATION: 'Before registration closed',
  AFTER_REGISTRATION: 'After registration closed',
  BEFORE_ITM: 'Before ITM',
  AFTER_ITM: 'After ITM',
  BLINDS: 'Blinds',
  NEXT_LEVEL: 'Next level',
  RECORDS: 'Records',
  COMPLETENESS: 'Completeness',
  UNEXPLAINED: 'Unexplained',
  PLAYERS: 'Players',
  AVG_STACK: 'Avg stack',
  CHIPS: 'Chips',
  KEY_HANDS: 'Key hands',
  NO_KEY_HANDS: 'No key hands in this stage',
  AI_SUMMARY_AND_ADVICE: 'AI summary and advice',
  NOT_MADE_YET: 'Not made yet. The App makes them when you ask.',
  GENERATE_REVIEW: 'Generate review',
  GENERATING: 'Generating summary and advice…',
  DATA_NO_NETWORK: 'The data above do not need the network.',
  CAN_RECORD_NOW: 'You can record chips or complete hands now.',
  KEEPS_REQUEST: 'The App keeps your request. It makes the summary and the advice when the network is back.',
  DATA_STAY: 'The data stay on the page.',
  COULD_NOT_MAKE: 'The App could not make the summary and the advice.',
  NO_HANDS_TO_ANALYZE: 'No hands to analyze',
  ONLY_FOLDS_AND_SKIPS: 'This stage has only one-tap folds and skips.',
  NO_SUMMARY_MADE: 'The App did not make an AI summary and advice.',
  RECORD_CHIPS: 'Record chips',
  EARLIER_REVIEWS: 'Earlier reviews of this tournament',
  VIEW: 'View',
  AI_SUMMARY: 'AI summary',
  ADVICE: 'Advice for the next stage',
  NEXT_LEVEL_UNKNOWN: 'Next level: unknown',
  STRUCTURE_ENDED: 'The structure in the App has ended.',
  NO_SNAPSHOT_IN_STAGE: 'No chip snapshot in this stage',
  RECORD_CHIPS_FIRST: 'You can record chips first.',
  NEW_DATA: 'New data',
  REGENERATE: 'Regenerate',
  READ_ONLY: 'Read only',
  CLOSE: 'Close',
  /** Prototype: the AI part of a stage with no sample review (card POKER-33). */
  NO_SAMPLE: 'The prototype has no sample review for this stage.',
  /** The limit that each stage review has (M6-02-R8). */
  NO_RECORD_LIMIT: 'Hands with no record are not in the analysis.',
  /** The label of the column of a break in the chip curve (draft P12-C). */
  BREAK_COLUMN: 'Break',
  IMPORTANT: 'Important',
  ALL_IN: 'All-in',
  /** Prototype: the label of the dark page behind the sheet, for a screen reader. */
  CLOSE_SHEET_LABEL: 'Close the sheet',
});

const NODE_LABELS = Object.freeze({
  [STAGE_KIND.SINCE_LAST_REVIEW]: STAGE_REVIEW_TEXT.SINCE_LAST_REVIEW,
  [STAGE_KIND.TOURNAMENT_SO_FAR]: STAGE_REVIEW_TEXT.TOURNAMENT_SO_FAR,
  [STAGE_KIND.SINCE_LAST_BREAK]: STAGE_REVIEW_TEXT.SINCE_LAST_BREAK,
  [STAGE_KIND.BEFORE_REGISTRATION]: STAGE_REVIEW_TEXT.BEFORE_REGISTRATION,
  [STAGE_KIND.AFTER_REGISTRATION]: STAGE_REVIEW_TEXT.AFTER_REGISTRATION,
  [STAGE_KIND.BEFORE_ITM]: STAGE_REVIEW_TEXT.BEFORE_ITM,
  [STAGE_KIND.AFTER_ITM]: STAGE_REVIEW_TEXT.AFTER_ITM,
});

/**
 * The name of a stage, for example "Since last review" or "L4".
 * @param {{ kind: string, levelId?: string | null }} stage - the stage or the selection
 * @returns {string} the name
 */
export function stageNameText(stage) {
  return stage.kind === STAGE_KIND.LEVEL ? stage.levelId : NODE_LABELS[stage.kind];
}

/**
 * The times of a stage, for example "15:30 to now" or "14:00–16:00".
 * @param {{ from: string, to: string | null }} stage - the stage
 * @returns {string} the text
 */
export function stageTimeText(stage) {
  return stage.to ? `${stage.from}–${stage.to}` : `${stage.from} to now`;
}

/**
 * The Levels of a stage, for example "L4–L6" or "L4".
 * @param {object[]} levels - the Levels of the stage
 * @returns {string} the text; "—" with no Level
 */
export function levelsText(levels) {
  if (levels.length === 0) {
    return NO_VALUE;
  }
  const first = levels[0].id;
  const last = levels.at(-1).id;
  return first === last ? first : `${first}–${last}`;
}

/**
 * The line below the stage control, for example "15:30 to now · L4–L6 · after the review of 15:30" (P12-C) or
 * "15:30–16:00 · L4" (P12-F).
 * @param {object} stage - the stage
 * @param {string} levels - the text of the Levels
 * @param {string | null} reviewTime - the time of the review at the start of the stage, or null
 * @returns {string} the text
 */
export function stageLineText(stage, levels, reviewTime) {
  const parts = [stageTimeText(stage), levels];
  if (reviewTime) {
    parts.push(`after the review of ${reviewTime}`);
  }
  return parts.join(SEPARATOR);
}

/**
 * The line above the AI summary, for example "Since last review · 15:30 to now · L4–L6" (P12-B) or
 * "L10 · 18:45–19:15" (P12-L).
 * @param {object} stage - the stage
 * @param {string} levels - the text of the Levels
 * @returns {string} the text
 */
export function resultHeadText(stage, levels) {
  const parts = [stageNameText(stage), stageTimeText(stage)];
  if (stage.kind !== STAGE_KIND.LEVEL) {
    parts.push(levels);
  }
  return parts.join(SEPARATOR);
}

/**
 * The text of a Level with its blinds, for example "L7 400/800/800".
 * @param {object} level - the Level
 * @returns {string} the text
 */
export function levelBlindsText(level) {
  return `${level.id} ${formatBlinds(level)}`;
}

/**
 * The row "Blinds", for example "L4 150/300/300 → L6 300/600/600".
 * @param {object[]} levels - the Levels of the stage
 * @returns {string} the text
 */
export function blindsRowText(levels) {
  if (levels.length === 0) {
    return NO_VALUE;
  }
  const first = levelBlindsText(levels[0]);
  return levels.length === 1 ? first : `${first}${ARROW}${levelBlindsText(levels.at(-1))}`;
}

/**
 * The chips with the BB depth of the next Level, for example "24,000 = 30BB" (M6-03-R3).
 * @param {number} chips - the chips
 * @param {number} bigBlind - the BB of the next Level
 * @returns {string} the text
 */
export function nextDepthText(chips, bigBlind) {
  return `${formatChips(chips)} = ${depthText(chips, bigBlind)}`;
}

/**
 * The row "Next level", for example "L7 400/800/800 · 24,000 = 30BB". Without chips, only the Level.
 * @param {{ level: object, chips: number | null } | null} next - the next Level, or null if it is not known
 * @returns {string} the text
 */
export function nextLevelRowText(next) {
  if (!next) {
    return 'unknown';
  }
  const level = levelBlindsText(next.level);
  return Number.isFinite(next.chips) ? `${level}${SEPARATOR}${nextDepthText(next.chips, next.level.bigBlind)}` : level;
}

/**
 * The row "Records", for example "Recorded 12 · Skipped 2 · Coverage 86%".
 * @param {object} counts - the counts of the stage
 * @param {number | null} coverage - the record coverage in percent
 * @returns {string} the text
 */
export function recordsRowText(counts, coverage) {
  return `Recorded ${counts.recorded}${SEPARATOR}Skipped ${counts.skipped}${SEPARATOR}Coverage ${percentText(coverage)}`;
}

/**
 * The row "Completeness", for example "50% · No missing items 3 of 6 · Drafts 3" or "— · No hands with content ·
 * Drafts 0" (P12-F).
 * @param {object} counts - the counts of the stage
 * @param {number | null} completeness - the information completeness in percent
 * @returns {string} the text
 */
export function completenessRowText(counts, completeness) {
  const middle = counts.hands > 0 ? `No missing items ${counts.noMissingItems} of ${counts.hands}` : 'No hands with content';
  return [percentText(completeness), middle, `Drafts ${counts.toComplete}`].join(SEPARATOR);
}

/**
 * The row "Unexplained" (M5-03): the sum of the intervals of the stage. One interval has its BB (P2-Q26); the sum
 * of more intervals has only chips, because the intervals have different BB (P3-Q40).
 * @param {object[]} intervals - the intervals of the stage
 * @returns {string} for example "−600 (−1.5BB) · 15:31 → 16:02", or "— · needs two chip snapshots"
 */
export function unexplainedRowText(intervals) {
  if (intervals.length === 0) {
    return `${NO_VALUE}${SEPARATOR}needs two chip snapshots`;
  }
  const total = intervals.reduce((sum, interval) => sum + interval.unexplained, 0);
  const range = `${intervals[0].from.time}${ARROW}${intervals.at(-1).to.time}`;
  const value =
    intervals.length === 1
      ? `${signedChipsText(total)} (${signedBigBlindsText(total, intervals[0].bigBlind)})`
      : signedChipsText(total);
  return `${value}${SEPARATOR}${range}`;
}

/**
 * The row "Players" (M6-02-R4), for example "148 / 412 left · 54 paid · 94 to the money", or "· in the money" after ITM.
 * @param {object | null} stats - the values of the last clock sync
 * @returns {string} the text
 */
export function playersRowText(stats) {
  if (!stats || !Number.isInteger(stats.playersLeft)) {
    return NO_VALUE;
  }
  const entries = Number.isInteger(stats.entries) ? stats.entries : NO_VALUE;
  const parts = [`${stats.playersLeft} / ${entries} left`];
  if (Number.isInteger(stats.placesPaid)) {
    const toMoney = stats.playersLeft - stats.placesPaid;
    parts.push(`${stats.placesPaid} paid`, toMoney > 0 ? `${toMoney} to the money` : 'in the money');
  }
  return parts.join(SEPARATOR);
}

/**
 * The row "Avg stack" (M6-02-R4), for example "31,200 · synced 15:58".
 * @param {object | null} stats - the values of the last clock sync
 * @param {string | null} syncTime - the clock time of the sync
 * @returns {string} the text
 */
export function averageStackRowText(stats, syncTime) {
  if (!stats || !Number.isFinite(stats.averageStack)) {
    return NO_VALUE;
  }
  return syncTime ? `${formatChips(stats.averageStack)}${SEPARATOR}synced ${syncTime}` : formatChips(stats.averageStack);
}

/**
 * The row "Chips" of a saved review (P12-K), for example "20,000 (200BB) → 21,500 (143BB)".
 * @param {{ chips: number, bigBlind: number | null }[]} snapshots - the snapshots of the stage
 * @returns {string} the text
 */
export function chipsRowText(snapshots) {
  if (snapshots.length === 0) {
    return NO_VALUE;
  }
  const text = (snapshot) => `${formatChips(snapshot.chips)} (${depthText(snapshot.chips, snapshot.bigBlind)})`;
  return snapshots.length === 1 ? text(snapshots[0]) : `${text(snapshots[0])}${ARROW}${text(snapshots.at(-1))}`;
}

/**
 * The conditions of a stage review (M6-02-R8): the records, the hands with content, the Drafts, the chip
 * snapshots, and the players left of the last clock sync.
 * @param {object} counts - the counts of the stage
 * @param {number} snapshotCount - the snapshots of the stage
 * @param {{ playersLeft: number, time: string } | null} players - the players left and the time of the sync
 * @returns {string[]} for example ["14 records · 6 hands with content · 3 Drafts",
 *   "2 chip snapshots · 148 players left (synced 15:58)"]
 */
export function conditionLines(counts, snapshotCount, players) {
  const records = counts.recorded + counts.skipped;
  const first = `${records} records${SEPARATOR}${counts.hands} hands with content${SEPARATOR}${counts.toComplete} Drafts`;
  const snapshots = snapshotCount === 0 ? '0 chip snapshots in this stage' : `${snapshotCount} chip snapshots`;
  const second = players ? `${snapshots}${SEPARATOR}${players.playersLeft} players left (synced ${players.time})` : snapshots;
  return [first, second];
}

/**
 * The line of the new data after a saved review (P12-J), for example "1 new record · 1 new chip snapshot".
 * @param {{ records: number, snapshots: number }} newData - the counts
 * @returns {string} the text
 */
export function newDataText(newData) {
  const parts = [];
  if (newData.records > 0) {
    parts.push(`${newData.records} new ${newData.records === 1 ? 'record' : 'records'}`);
  }
  if (newData.snapshots > 0) {
    parts.push(`${newData.snapshots} new ${newData.snapshots === 1 ? 'chip snapshot' : 'chip snapshots'}`);
  }
  return parts.join(SEPARATOR);
}

/**
 * The key "Complete" with the number of Drafts, for example "Complete · 3".
 * @param {number} count - the Drafts of the tournament
 * @returns {string} the text
 */
export function completeKeyText(count) {
  return `Complete${SEPARATOR}${count}`;
}

/**
 * The line of a key hand, for example "QQ · L5 · MP2".
 * @param {string | null} cards - the hole cards at the start of the text
 * @param {object} context - the context of the record
 * @returns {string} the text
 */
export function keyHandLineText(cards, context) {
  return [cards ?? NO_VALUE, context.level ?? NO_VALUE, context.heroPosition ?? NO_VALUE].join(SEPARATOR);
}

/**
 * The reason of a key hand: the marks, or the net result, for example "Important · All-in" or "+6,200 (+15.5BB)".
 * @param {{ isImportant: boolean, isAllIn: boolean, net: number | null }} hand - the key hand
 * @param {number | null} bigBlind - the BB of the hand
 * @returns {string} the text
 */
export function keyHandReasonText(hand, bigBlind) {
  const marks = [];
  if (hand.isImportant) {
    marks.push(STAGE_REVIEW_TEXT.IMPORTANT);
  }
  if (hand.isAllIn) {
    marks.push(STAGE_REVIEW_TEXT.ALL_IN);
  }
  if (marks.length > 0) {
    return marks.join(SEPARATOR);
  }
  return hand.net === null ? NO_VALUE : `${signedChipsText(hand.net)} (${signedBigBlindsText(hand.net, bigBlind)})`;
}

/**
 * The row of an earlier review, for example "15:30 · L1–L3".
 * @param {object} review - the saved review
 * @returns {string} the text
 */
export function earlierReviewText(review) {
  return `${review.generatedAt}${SEPARATOR}${review.levelsText}`;
}

/**
 * The title strip of an opened earlier review (P12-K), for example "Saved review · 15:30 · L1–L3".
 * @param {object} review - the saved review
 * @returns {string} the text
 */
export function savedReviewTitleText(review) {
  return `Saved review${SEPARATOR}${earlierReviewText(review)}`;
}

/**
 * The last snapshot before a stage with no snapshot (P12-L), for example "Last: 18:20 · 41,000 (26BB)".
 * @param {{ time: string, chips: number, bigBlind: number | null }} snapshot - the last snapshot
 * @returns {string} the text
 */
export function lastSnapshotLineText(snapshot) {
  return `Last: ${snapshot.time}${SEPARATOR}${formatChips(snapshot.chips)} (${depthText(snapshot.chips, snapshot.bigBlind)})`;
}

function percentText(value) {
  return value === null ? NO_VALUE : `${value}%`;
}
