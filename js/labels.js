/**
 * The English text of the pages P06 and P07. The text comes from the tables of
 * the texts below the new drafts P06-live-main-v2-1 to -4 and
 * P07-hand-input-v2-1 to -4 ("Poker PRD Part 2", section 4.4). All functions are pure.
 *
 * The text with no network is the text of P06-F in the draft P06-live-main-v2-4
 * (card POKER-49): the App saves each record on the phone first, and syncs the
 * data to the account later (card POKER-47, D2).
 */
import { formatChipsWithBigBlinds } from './amount.js';
import { shortPositionName } from './positions.js';
import { formatBlinds } from './status-bar.js';
import { clockTimeText, findLevel } from './structure.js';
import { notRecordedText } from './hand-status-labels.js';
import { balanceOf } from './chip-balance.js';
import { tagLabelsOf } from './tags.js';
import { isNotRecorded, RECORD_KIND, upcomingLevel } from './tournament.js';

export const LIVE_TEXT = Object.freeze({
  LAST_RECORDS: 'Last records',
  NO_RECORDS: 'No records yet',
  OFFLINE: 'No network. Records are saved on this phone and sync later.',
  DRAFT: 'Draft',
  TO_PARSE: 'To parse',
  HANDS: 'Hands',
});

/** The notice of a save that failed on P07 (SF-1; "Poker PRD Part 3", M8-01-R7). */
export const SAVE_FAILED_TEXT = Object.freeze({
  TITLE: 'Not saved: the phone storage is full',
  LINES: Object.freeze(['Your text is still here. Make space on the phone. Then tap Save again.']),
});

const PARSE_WAITS_TEXT = 'Parse waits for the network.';
const PENDING_TEXT = 'Pending';
const PAST_HAND_TITLE = 'Past hand';
const SEPARATOR = ' · ';
const TO_CALIBRATE_MARK = ' ?';
const UNKNOWN = Object.freeze({
  LEVEL: 'Level unknown',
  BLINDS: 'Blinds unknown',
  POSITION: 'Position unknown',
  CHIPS: 'Chips unknown',
});

/** The clock time of a time stamp, for example "14:41". It is in structure.js with the other clock times. */
export { clockTimeText };

/**
 * The parts of a context: Level, blinds, position, and chips. An unknown value
 * shows as "unknown" (M4-08-R4). The chips show the BB number (M5-02-R11).
 * @param {{ level: string | null, blinds: object | null, heroPosition: string | null,
 *   isPositionToCalibrate?: boolean }} context - the context
 * @param {number | null} chips - the start chips of the hand (chip-balance.js), or null if they are not known
 * @returns {string[]} for example ["L5", "200/400/400", "CO", "24,000 (60BB)"]
 */
export function contextParts(context, chips) {
  return [
    context.level ?? UNKNOWN.LEVEL,
    context.blinds ? formatBlinds(context.blinds) : UNKNOWN.BLINDS,
    positionText(context.heroPosition, Boolean(context.isPositionToCalibrate)),
    chipsText(chips, context.blinds ? context.blinds.bigBlind : null),
  ];
}

/**
 * The title of the next-hand card of P06 (P06-C7).
 * @param {number} handNumber - the number of the next hand
 * @returns {string} for example "Next: hand 28"
 */
export function nextHandTitleText(handNumber) {
  return `Next: hand ${handNumber}`;
}

/**
 * The context of the next hand on P06 (P06-C7, M4-08-R8). When the Level is
 * not known, the card has no part for the blinds (draft P06-D). The context
 * bar of P07 keeps "Blinds unknown" (draft P07-H). While a hand is pending, the chips are the last confirmed chips
 * with the mark "Pending" (P2-Q40).
 * @param {object} tournament - the tournament
 * @returns {string} for example "L5 · 200/400/400 · CO · 24,400 (61BB)"
 */
export function nextHandContextText(tournament) {
  const context = {
    ...upcomingLevel(tournament),
    heroPosition: tournament.heroPosition,
    isPositionToCalibrate: Boolean(tournament.table && tournament.table.isPositionToCalibrate),
  };
  const balance = balanceOf(tournament);
  const parts = contextParts(context, balance.chips);
  const known = context.level === null ? parts.filter((part) => part !== UNKNOWN.BLINDS) : parts;
  return [...known, ...(balance.isPending ? [PENDING_TEXT] : [])].join(SEPARATOR);
}

/**
 * The context bar of P07 (P07-C4).
 * @param {object} context - the context of the hand
 * @param {number | null} chips - the start chips of the hand, or null if they are not known
 * @returns {string} for example "16:17 · L5 · 200/400/400 · CO · 24,400 (61BB)"
 */
export function handContextText(context, chips) {
  return [context.time, ...contextParts(context, chips)].join(SEPARATOR);
}

/**
 * The context bar of P07 for a past hand (P07-I, M4-10-R15).
 * @param {number} afterHandNumber - the display number of the record that the past hand goes after
 * @returns {string} for example "Past hand · after hand 27"
 */
export function pastHandContextText(afterHandNumber) {
  return `${PAST_HAND_TITLE}${SEPARATOR}after hand ${afterHandNumber}`;
}

/**
 * The counts of the session on P06 (P06-C8).
 * @param {{ recorded: number, notRecorded: number, toComplete: number }} counts - the counts (countHands)
 * @returns {string} for example "Recorded 9 · Not recorded 18 · To complete 2"
 */
export function countsText(counts) {
  return `Recorded ${counts.recorded}${SEPARATOR}Not recorded ${counts.notRecorded}${SEPARATOR}To complete ${counts.toComplete}`;
}

/**
 * The text of the control "Hands" (P06-C12). It shows the number of Drafts if there are Drafts.
 * @param {number} draftCount - the number of hands to complete
 * @returns {string} for example "Hands · 3", or "Hands"
 */
export function handsButtonText(draftCount) {
  return draftCount > 0 ? `${LIVE_TEXT.HANDS}${SEPARATOR}${draftCount}` : LIVE_TEXT.HANDS;
}

/**
 * The text of a record: its text, or the status of a hand that is not recorded (M4-04-R16).
 * @param {object} record - the record
 * @param {object} settlement - the settlement of the hand (settlement.js)
 * @returns {string} for example "Lose -2BB - not recorded", "72o f", or "AKo r2bb BB c"
 */
export function recordDescription(record, settlement) {
  return isNotRecorded(record) ? notRecordedText(settlement, bigBlindOf(record)) : record.text;
}

/**
 * The texts of one row of the last records (P06-C9).
 * @param {object} record - the record
 * @param {object} settlement - the settlement of the hand
 * @returns {{ head: string, main: string, tag: string }} for example "#22 · 16:05", "QQ ai", "Draft"
 */
export function recentRecordText(record, settlement) {
  return {
    head: `#${record.handNumber}${SEPARATOR}${record.context.time}`,
    main: recordDescription(record, settlement),
    tag: recordTag(record),
  };
}

/**
 * The texts of one row of the record list of a past hand (P07-J).
 * @param {object} record - the record
 * @param {object} settlement - the settlement of the hand
 * @returns {{ head: string, main: string }} for example "#12 · 15:20 · L3" and "Fold - not recorded"
 */
export function pickerRecordText(record, settlement) {
  const level = record.context.level ?? UNKNOWN.LEVEL;
  return {
    head: `#${record.handNumber}${SEPARATOR}${record.context.time}${SEPARATOR}${level}`,
    main: recordDescription(record, settlement),
  };
}

/**
 * The text of the record result strip (P06-C10; M4-04-R6, M4-09-R4).
 * @param {object} lastResult - the last result of the tournament
 * @param {{ record: object, settlement: object, isNetworkOn: boolean }} hand - the record of the result, its
 *   settlement, and false when the phone has no network (draft P06-F)
 * @returns {string} for example "Hand 27: Fold - not recorded", "Hand 27: 72o f", or "Hand 28 saved."
 */
export function resultBarText(lastResult, { record, settlement, isNetworkOn }) {
  if (lastResult.kind !== RECORD_KIND.HAND) {
    return `Hand ${record.handNumber}: ${recordDescription(record, settlement)}`;
  }
  const saved = `Hand ${record.handNumber} saved.`;
  return isNetworkOn ? saved : `${saved} ${PARSE_WAITS_TEXT}`;
}

/**
 * The title of the continuation bar (P06-C6).
 * @param {number} handNumber - the number of the Draft
 * @returns {string} for example "Hand 28 · Draft · saved automatically"
 */
export function continuationTitleText(handNumber) {
  return `Hand ${handNumber}${SEPARATOR}${LIVE_TEXT.DRAFT}${SEPARATOR}saved automatically`;
}

/**
 * The title of P07 (M4-08-R8, M4-10-R15).
 * @param {number} handNumber - the number of the hand
 * @param {boolean} isPastHand - true for a past hand
 * @returns {string} for example "Hand 28" or "Past hand"
 */
export function inputTitleText(handNumber, isPastHand) {
  return isPastHand ? PAST_HAND_TITLE : `Hand ${handNumber}`;
}

/**
 * The title of the card "To complete" during a break (draft P06-C).
 * @param {number} count - the number of Drafts
 * @returns {string} for example "To complete: 3 hands"
 */
export function toCompleteTitleText(count) {
  return `To complete: ${count} ${count === 1 ? 'hand' : 'hands'}`;
}

/**
 * The first hand of the queue on the card "To complete" (draft P06-C).
 * @param {object} record - the first Draft of the queue
 * @returns {string} for example "First: #20 · A? r BB c / K72 · Key hand"
 */
export function firstToCompleteText(record) {
  return [`First: #${record.handNumber}`, record.text, ...tagLabelsOf(record)].join(SEPARATOR);
}

/**
 * The texts of the card "Last snapshot" during a break (draft P06-C). The BB
 * number uses the BB at the time of the snapshot.
 * @param {{ time: string, levelId: string, chips: number }} snapshot - the last snapshot
 * @param {object} structure - the structure of the tournament
 * @returns {{ title: string, detail: string }} for example "Last snapshot: 24,000 (60BB)" and "16:02 · L5"
 */
export function lastSnapshotTexts(snapshot, structure) {
  const bigBlind = findLevel(structure, snapshot.levelId).bigBlind;
  return {
    title: `Last snapshot: ${formatChipsWithBigBlinds(snapshot.chips, bigBlind)}`,
    detail: `${snapshot.time}${SEPARATOR}${snapshot.levelId}`,
  };
}

function bigBlindOf(record) {
  return record.context.blinds ? record.context.blinds.bigBlind : null;
}

function recordTag(record) {
  if (record.isDraft) {
    return LIVE_TEXT.DRAFT;
  }
  return record.isToParse ? LIVE_TEXT.TO_PARSE : '';
}

/** The positions UTG+1 to UTG+3 show as "MP" (Part 1, section 4.3, P1-C17). */
function positionText(position, isToCalibrate) {
  if (position === null) {
    return UNKNOWN.POSITION;
  }
  return `${shortPositionName(position)}${isToCalibrate ? TO_CALIBRATE_MARK : ''}`;
}

function chipsText(chips, bigBlind) {
  return chips === null ? UNKNOWN.CHIPS : formatChipsWithBigBlinds(chips, bigBlind);
}
