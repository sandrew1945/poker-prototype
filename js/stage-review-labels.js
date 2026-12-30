/**
 * The English texts of the page P12 (Stage review). The texts come from the
 * tables of the texts below the drafts P12-stage-review-v2-1 to -6 ("Poker PRD
 * Part 3", section 5.3). A text of the prototype that is not in a draft has
 * the mark "prototype". All functions are pure.
 *
 * A text that names a hand uses the internal number of the hand ("#25"). The model writes the display number of now
 * (withHandNumbersOfNow in hand-numbers.js).
 */
import { formatChips } from './amount.js';
import { chipsWithDepthText, depthText } from './chips-labels.js';
import { chipChangeParts, signedChipsText } from './hand-status-labels.js';
import { STAGE_KIND } from './stage-data.js';
import { formatBlinds } from './status-bar.js';

const SEPARATOR = ' - ';
const RANGE = ' to ';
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
  BALANCE_NOW: 'Balance now',
  PENDING: 'Pending',
  BLINDS: 'Blinds',
  NEXT_LEVEL: 'Next level',
  HANDS: 'Hands',
  COVERAGE: 'Coverage',
  BALANCE_THEN: 'Balance then',
  COMPLETENESS: 'Completeness',
  UNEXPLAINED: 'Unexplained',
  PLAYERS: 'Players',
  AVG_STACK: 'Avg stack',
  CHIPS: 'Chips',
  NOTABLE_HANDS: 'Notable hands',
  NO_NOTABLE_HANDS: 'No notable hands in this stage',
  AI_SUMMARY_AND_ADVICE: 'AI summary and advice',
  NOT_MADE_YET: 'Not made yet. The App makes them when you ask.',
  GENERATE_REVIEW: 'Generate review',
  GENERATING: 'Generating summary and advice…',
  DATA_NO_NETWORK: 'The data above do not need the network.',
  CAN_RECORD_NOW: 'You can record hands and chips now.',
  KEEPS_REQUEST: 'The App keeps your request. It makes the summary and the advice when the network is back.',
  DATA_STAY: 'The data stay on the page.',
  COULD_NOT_MAKE: 'The App could not make the summary and the advice.',
  NO_HANDS_TO_ANALYZE: 'No hands to analyze',
  ONLY_NOT_RECORDED: 'This stage has only hands that are not recorded.',
  NO_HANDS: 'This stage has no hands.',
  NO_SUMMARY_MADE: 'The App did not make an AI summary and advice.',
  RECORD_CHIPS: 'Record chips',
  EARLIER_REVIEWS: 'Earlier reviews of this tournament',
  VIEW: 'View',
  AI_SUMMARY: 'AI summary',
  ADVICE: 'Advice for the next stage',
  NEXT_LEVEL_UNKNOWN: 'Next level: unknown',
  STRUCTURE_ENDED: 'The structure in the App has ended.',
  NO_SNAPSHOT_IN_STAGE: 'No chip snapshot in this stage',
  /** Prototype: the prompt of a tournament with no chip snapshot (M6-03-R9). */
  NO_SNAPSHOT: 'No chip snapshot',
  BALANCE_IS_PENDING: 'The balance is pending.',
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
 * The times of a stage, for example "15:30 to now" or "14:00 to 16:00".
 * @param {{ from: string, to: string | null }} stage - the stage
 * @returns {string} the text
 */
export function stageTimeText(stage) {
  return `${stage.from}${RANGE}${stage.to ?? 'now'}`;
}

/**
 * The Levels of a stage, for example "L4 to L6" or "L4".
 * @param {object[]} levels - the Levels of the stage
 * @returns {string} the text; "—" with no Level
 */
export function levelsText(levels) {
  if (levels.length === 0) {
    return NO_VALUE;
  }
  const first = levels[0].id;
  const last = levels.at(-1).id;
  return first === last ? first : `${first}${RANGE}${last}`;
}

/**
 * The line below the stage control, for example "15:30 to now - L4 to L5 - after the review of 15:30" (P12-M)
 * or "14:00 to 14:30 - L1" (P12-R).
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
 * The line above the AI summary, for example "Since last review - 15:30 to now - L4 to L5" (P12-O) or
 * "L10 - 18:45 to 19:15" (P12-L).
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
 * The row "Blinds", for example "L4 150/300/300 to L5 200/400/400".
 * @param {object[]} levels - the Levels of the stage
 * @returns {string} the text
 */
export function blindsRowText(levels) {
  if (levels.length === 0) {
    return NO_VALUE;
  }
  const first = levelBlindsText(levels[0]);
  return levels.length === 1 ? first : `${first}${RANGE}${levelBlindsText(levels.at(-1))}`;
}

/**
 * The balance with the BB depth of the next Level (M6-03-R3). A pending balance names the last hand in it.
 * @param {{ chips: number, isPending: boolean, confirmedAfterId: number | null }} balance - the balance (stage-data.js)
 * @param {number} bigBlind - the BB of the next Level
 * @returns {string} for example "24,400 = 41BB", or "23,200 = 39BB, after #25" for a pending balance
 */
export function nextDepthText(balance, bigBlind) {
  const depth = `${formatChips(balance.chips)} = ${depthText(balance.chips, bigBlind)}`;
  return balance.isPending ? `${depth}, ${confirmedAfterText(balance.confirmedAfterId)}` : depth;
}

/**
 * The row "Balance now" (M6-02-R3).
 * @param {object} balance - the balance (stage-data.js)
 * @returns {{ value: string, detail: string | null }} for example "24,400 (61BB)"; or "Pending" and
 *   "Last confirmed, after #25: 23,200 (58BB)"; or "—" with no snapshot
 */
export function balanceNowTexts(balance) {
  if (balance.chips === null) {
    return { value: NO_VALUE, detail: null };
  }
  const chips = chipsWithDepthText(balance.chips, balance.bigBlind);
  return balance.isPending
    ? { value: STAGE_REVIEW_TEXT.PENDING, detail: `Last confirmed, ${confirmedAfterText(balance.confirmedAfterId)}: ${chips}` }
    : { value: chips, detail: null };
}

/**
 * A balance at an earlier time (P12-K, P18-P, P18-K, P19-J).
 * @param {object} balance - the balance (stage-data.js)
 * @returns {string} for example "24,400 (61BB)", or "Last confirmed 23,200 (58BB), after #25"; "—" with no snapshot
 */
export function earlierBalanceText(balance) {
  if (balance.chips === null) {
    return NO_VALUE;
  }
  const chips = chipsWithDepthText(balance.chips, balance.bigBlind);
  return balance.isPending ? `Last confirmed ${chips}, ${confirmedAfterText(balance.confirmedAfterId)}` : chips;
}

/**
 * The balance in the conditions of an AI result (M6-02-R8, M6-04-R7).
 * @param {string} label - the label of a settled balance, for example "Balance"
 * @param {object} balance - the balance (stage-data.js)
 * @returns {string | null} for example "Balance 24,400 (61BB)", or "Last confirmed 23,200 (58BB), after #25 - 1 hand
 *   pending"; null with no snapshot
 */
export function balanceConditionText(label, balance) {
  if (balance.chips === null) {
    return null;
  }
  const text = earlierBalanceText(balance);
  return balance.isPending ? `${text}${SEPARATOR}${countText(balance.pendingIds.length, 'hand')} pending` : `${label} ${text}`;
}

/**
 * The row "Next level", for example "L6 300/600/600 - 24,400 = 41BB". With no balance, only the Level.
 * @param {object | null} level - the next Level, or null if it is not known
 * @param {object} balance - the balance (stage-data.js)
 * @returns {string} the text
 */
export function nextLevelRowText(level, balance) {
  if (!level) {
    return 'unknown';
  }
  const text = levelBlindsText(level);
  return balance.chips === null ? text : `${text}${SEPARATOR}${nextDepthText(balance, level.bigBlind)}`;
}

/**
 * The numbers of hands, for example "Recorded 7 - Not recorded 2".
 * @param {{ recorded: number, notRecorded: number }} counts - the counts of the stage
 * @returns {string} the text
 */
export function recordedCountsText(counts) {
  return `Recorded ${counts.recorded}${SEPARATOR}Not recorded ${counts.notRecorded}`;
}

/**
 * The row "Hands", for example "Recorded 7 - Not recorded 2 - Coverage 78%".
 * @param {object} counts - the counts of the stage
 * @param {number | null} coverage - the record coverage in percent
 * @returns {string} the text
 */
export function handsRowText(counts, coverage) {
  return `${recordedCountsText(counts)}${SEPARATOR}Coverage ${percentText(coverage)}`;
}

/**
 * The row "Completeness", for example "71% - To complete 2".
 * @param {object} counts - the counts of the stage
 * @param {number | null} completeness - the information completeness in percent
 * @returns {string} the text
 */
export function completenessRowText(counts, completeness) {
  return `${percentText(completeness)}${SEPARATOR}${toCompleteText(counts.toComplete)}`;
}

/**
 * The row "Unexplained" (M5-03): the sum of the intervals of the stage. One interval has its BB (P2-Q26); the sum
 * of more intervals has only chips, because the intervals have different BB (P3-Q40).
 * @param {object[]} intervals - the intervals of the stage
 * @returns {string} for example "+1,600 (+4BB) - 15:31 to 16:08", or "— - needs two chip snapshots"
 */
export function unexplainedRowText(intervals) {
  if (intervals.length === 0) {
    return `${NO_VALUE}${SEPARATOR}needs two chip snapshots`;
  }
  const total = intervals.reduce((sum, interval) => sum + interval.unexplained, 0);
  const range = `${intervals[0].from.time}${RANGE}${intervals.at(-1).to.time}`;
  const value = intervals.length === 1 ? chipChangeText(total, intervals[0].bigBlind) : signedChipsText(total);
  return `${value}${SEPARATOR}${range}`;
}

/**
 * The row "Players" (M6-02-R4), for example "148 / 412 left - 54 paid - 94 to the money", or "- in the money" after ITM.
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
 * The row "Avg stack" (M6-02-R4), for example "31,200 - synced 15:58".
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
 * The row "Chips" of a saved review (P12-K, P18-P), and of a stage with one snapshot (P12-R).
 * @param {{ chips: number, bigBlind: number | null, time: string, isStartingChips?: boolean }[]} snapshots - the
 *   snapshots of the stage
 * @returns {string} for example "20,000 (200BB) to 21,500 (143BB)" or "20,000 (200BB) at 14:00, start chips"
 */
export function chipsRowText(snapshots) {
  if (snapshots.length === 0) {
    return NO_VALUE;
  }
  const text = (snapshot) => chipsWithDepthText(snapshot.chips, snapshot.bigBlind);
  const [first] = snapshots;
  if (snapshots.length > 1) {
    return `${text(first)}${RANGE}${text(snapshots.at(-1))}`;
  }
  return `${text(first)} at ${first.time}${first.isStartingChips ? ', start chips' : ''}`;
}

/**
 * The conditions of a stage review (M6-02-R8): the hands, the recorded hands, the Drafts, and the chip snapshots; then
 * the balance and the players left of the last clock sync. A pending balance has the number of the pending hands and no
 * players (draft P12-Q).
 * @param {{ counts: object, snapshotCount: number, balance: object,
 *   players: { playersLeft: number, time: string } | null }} facts - the counts of the stage, the snapshots of the
 *   stage, the balance (stage-data.js), and the players left with the time of the sync
 * @returns {string[]} for example ["9 hands - 7 recorded - 2 Drafts - 2 chip snapshots",
 *   "Balance 24,400 (61BB) - 148 players left (synced 15:58)"]
 */
export function conditionLines({ counts, snapshotCount, balance, players }) {
  const snapshots = snapshotCount === 0 ? '0 chip snapshots in this stage' : countText(snapshotCount, 'chip snapshot');
  const first = [countText(counts.all, 'hand'), `${counts.recorded} recorded`, countText(counts.toComplete, 'Draft'), snapshots];
  const second = [
    balanceConditionText('Balance', balance),
    players && !balance.isPending ? `${players.playersLeft} players left (synced ${players.time})` : null,
  ].filter((part) => part !== null);
  return [first, second].filter((parts) => parts.length > 0).map((parts) => parts.join(SEPARATOR));
}

/**
 * The line of the new data after a saved review (P12-Q).
 * @param {{ settled: number, records: number, snapshots: number }} newData - the counts
 * @returns {string} for example "1 hand settled - 1 new hand" or "1 new chip snapshot"
 */
export function newDataText({ settled, records, snapshots }) {
  return [
    settled > 0 ? `${countText(settled, 'hand')} settled` : null,
    records > 0 ? countText(records, 'new hand') : null,
    snapshots > 0 ? countText(snapshots, 'new chip snapshot') : null,
  ]
    .filter((part) => part !== null)
    .join(SEPARATOR);
}

/**
 * The number of Drafts, also as the key that opens them on P09, for example "To complete 2".
 * @param {number} count - the Drafts
 * @returns {string} the text
 */
export function toCompleteText(count) {
  return `To complete ${count}`;
}

/**
 * The line of a notable hand, for example "QQ - MP2".
 * @param {string | null} cards - the hole cards at the start of the text
 * @param {object} context - the context of the record
 * @returns {string} the text
 */
export function notableHandLineText(cards, context) {
  return [cards ?? NO_VALUE, context.heroPosition ?? NO_VALUE].join(SEPARATOR);
}

/**
 * The row of an earlier review, for example "15:30 - L1 to L3".
 * @param {object} review - the saved review
 * @returns {string} the text
 */
export function earlierReviewText(review) {
  return `${review.generatedAt}${SEPARATOR}${review.levelsText}`;
}

/**
 * The title strip of an opened earlier review (P12-K), for example "Saved review - 15:30 - L1 to L3".
 * @param {object} review - the saved review
 * @returns {string} the text
 */
export function savedReviewTitleText(review) {
  return `Saved review${SEPARATOR}${earlierReviewText(review)}`;
}

/**
 * The last snapshot before a stage with no snapshot (P12-L), for example "Last: 18:20 - 41,000 (26BB)".
 * @param {{ time: string, chips: number, bigBlind: number | null }} snapshot - the last snapshot
 * @returns {string} the text
 */
export function lastSnapshotLineText(snapshot) {
  return `Last: ${snapshot.time}${SEPARATOR}${chipsWithDepthText(snapshot.chips, snapshot.bigBlind)}`;
}

/**
 * A whole percent, for example "78%", or "—" with no value.
 * @param {number | null} value - the percent
 * @returns {string} the text
 */
export function percentText(value) {
  return value === null ? NO_VALUE : `${value}%`;
}

/** The last hand of a pending balance. "#25" is the internal number of the hand (see the top of this module). */
function confirmedAfterText(recordId) {
  return recordId === null ? 'before the first hand' : `after #${recordId}`;
}

function chipChangeText(chips, bigBlind) {
  const { chipsText, bigBlindsText } = chipChangeParts(chips, bigBlind);
  return `${chipsText} ${bigBlindsText}`;
}

/**
 * A number of things, for example "9 hands" or "1 hand".
 * @param {number} count - the number
 * @param {string} noun - the noun for one thing
 * @returns {string} the text
 */
export function countText(count, noun) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
