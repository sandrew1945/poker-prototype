/**
 * The content of the page P09 (Hand list and queue): the statistics card, the
 * two segments, and the rows of the records. The model that
 * ui/hand-list-view.js shows. All functions are pure.
 *
 * The page state "handList" is { segment, focusHandNumber }: the segment that
 * shows ("all" or "toComplete") and the record that shows first after the
 * add of a past hand (draft P09-D). P09 keeps the last segment (Part 2,
 * section 4.3, T10). The browser keeps the page state, so it has a check.
 *
 * Sources: "Poker PRD Part 2", M4-09-R11, M4-10-R1 to R5, R15 to R18,
 * M4-11-R12, M5-04, and the drafts P09-hand-list-v2-1 and -2.
 */
import { isObject } from './data-utils.js';
import { recordDescription } from './labels.js';
import { displayPositionNames, positionsFor } from './positions.js';
import { hasContent, missingItemTextsOf } from './record-facts.js';
import { draftQueue, RECORD_KIND } from './tournament.js';

export const HAND_LIST_SEGMENT = Object.freeze({ ALL: 'all', TO_COMPLETE: 'toComplete' });

export const HAND_LIST_TEXT = Object.freeze({
  TITLE: 'Hands',
  EXPORT: 'Export',
  RECORD_COVERAGE: 'Record coverage',
  INFORMATION_COMPLETENESS: 'Information completeness',
  NOT_COUNTED: 'Hands that you did not record or skip are not counted.',
  NO_RECORDS: 'No records yet',
  NO_HANDS_TO_COMPLETE: 'No hands to complete',
  ADD_PAST_HAND: 'Add a past hand',
  ADDED_LATER: 'Added later',
  IMPORTANT: 'Important',
  DRAFT: 'Draft',
  TO_PARSE: 'To parse',
  TO_CALIBRATE: 'To calibrate',
  SHOWS_AFTER_PARSE: 'shows after the parse',
});

const SEPARATOR = ' · ';
const NO_VALUE = '—';
const TO_CALIBRATE_MARK = ' ?';
const UNKNOWN_LEVEL = 'Level unknown';
const PERCENT = 100;

/**
 * Gives the page state of P09, with a value for each field.
 * @param {object | null} handList - the page state, or null
 * @returns {{ segment: string, focusHandNumber: number | null }} the page state
 */
export function handListViewOf(handList) {
  const segment = isObject(handList) && Object.values(HAND_LIST_SEGMENT).includes(handList.segment)
    ? handList.segment
    : HAND_LIST_SEGMENT.ALL;
  const focusHandNumber = isObject(handList) && Number.isInteger(handList.focusHandNumber) ? handList.focusHandNumber : null;
  return { segment, focusHandNumber };
}

/**
 * Makes sure that a page state of P09 from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the page state can be used
 */
export function isValidHandListView(value) {
  return (
    isObject(value) &&
    Object.values(HAND_LIST_SEGMENT).includes(value.segment) &&
    (value.focusHandNumber === null || Number.isInteger(value.focusHandNumber))
  );
}

/**
 * Counts the records for the statistics card (M5-04-R2, R4, R5). A deleted
 * record is not in the list, so it does not count (M4-10-R18).
 * - recorded: one-tap folds and hands; skipped: skips.
 * - oneTapFolds: folds with no content; hands: records with content (M5-04-R4).
 * - toComplete: the Drafts (M4-10-R1).
 * - noMissingItems: hands that are not Drafts and whose completion did not stop (M4-10-R10).
 * @param {object[]} records - the records of the tournament
 * @returns {{ recorded: number, skipped: number, oneTapFolds: number, hands: number, noMissingItems: number,
 *   toComplete: number }} the counts
 */
export function countStatistics(records) {
  const counts = { recorded: 0, skipped: 0, oneTapFolds: 0, hands: 0, noMissingItems: 0, toComplete: 0 };
  for (const record of records) {
    const isSkip = record.kind === RECORD_KIND.SKIP && !hasContent(record);
    counts.recorded += isSkip ? 0 : 1;
    counts.skipped += isSkip ? 1 : 0;
    counts.oneTapFolds += record.kind === RECORD_KIND.FOLD && !hasContent(record) ? 1 : 0;
    counts.hands += hasContent(record) ? 1 : 0;
    counts.toComplete += record.isDraft ? 1 : 0;
    counts.noMissingItems += hasContent(record) && !record.isDraft && !record.isCompletionStopped ? 1 : 0;
  }
  return counts;
}

/**
 * Gives a share as a whole percent, for example 85 for 23 of 27.
 * @param {number} part - the part
 * @param {number} whole - the whole
 * @returns {number | null} the percent, or null when the whole is 0 (M5-04-R8)
 */
export function percentOf(part, whole) {
  return whole > 0 ? Math.round((part / whole) * PERCENT) : null;
}

/**
 * Builds the content of P09.
 * @param {object} tournament - the tournament
 * @param {object | null} handList - the page state
 * @returns {object} the model: { title, exportText, statistics, segments, segment, rows, emptyText,
 *   focusHandNumber, addPastHand: { text, isEnabled } }
 */
export function buildHandListModel(tournament, handList) {
  const view = handListViewOf(handList);
  const counts = countStatistics(tournament.records);
  const queue = draftQueue(tournament);
  const isQueue = view.segment === HAND_LIST_SEGMENT.TO_COMPLETE;
  const records = isQueue ? queue : [...tournament.records].reverse();
  return {
    title: HAND_LIST_TEXT.TITLE,
    exportText: HAND_LIST_TEXT.EXPORT,
    statistics: buildStatistics(counts),
    segments: [
      { id: HAND_LIST_SEGMENT.ALL, text: `All ${tournament.records.length}`, isSelected: !isQueue },
      { id: HAND_LIST_SEGMENT.TO_COMPLETE, text: `To complete ${queue.length}`, isSelected: isQueue },
    ],
    segment: view.segment,
    rows: records.map((record) => buildRow(record, tournament.playerCount, isQueue)),
    emptyText: isQueue ? HAND_LIST_TEXT.NO_HANDS_TO_COMPLETE : HAND_LIST_TEXT.NO_RECORDS,
    focusHandNumber: view.focusHandNumber,
    addPastHand: { text: HAND_LIST_TEXT.ADD_PAST_HAND, isEnabled: tournament.records.length > 0 },
  };
}

/**
 * The texts of the statistics card (M5-04-R1 to R3, R5, R8).
 * @param {object} counts - the counts of countStatistics()
 * @returns {object} the texts
 */
export function buildStatistics(counts) {
  const coverage = percentOf(counts.recorded, counts.recorded + counts.skipped);
  const completeness = percentOf(counts.noMissingItems, counts.hands);
  return {
    coverageLabel: HAND_LIST_TEXT.RECORD_COVERAGE,
    coverage: coverage === null ? NO_VALUE : `${coverage}%`,
    coverageDetail: `Recorded ${counts.recorded}${SEPARATOR}Skipped ${counts.skipped}`,
    completenessLabel: HAND_LIST_TEXT.INFORMATION_COMPLETENESS,
    completeness: completeness === null ? NO_VALUE : `${completeness}%`,
    completenessDetail: `No missing items ${counts.noMissingItems} of ${counts.hands}`,
    counts: `One-tap folds ${counts.oneTapFolds}${SEPARATOR}Hands ${counts.hands}${SEPARATOR}To complete ${counts.toComplete}`,
    note: HAND_LIST_TEXT.NOT_COUNTED,
  };
}

/**
 * The texts of one row (M4-10-R4, M4-11-R12): the number, the time, the Level,
 * the position, the text or the kind, the marks, and in the queue the missing items.
 * @param {object} record - the record
 * @param {number} playerCount - the number of players in the rotation
 * @param {boolean} isQueue - true in the segment "To complete"
 * @returns {object} the row: { handNumber, head, main, tags, missing, isPastHand }
 */
export function buildRow(record, playerCount, isQueue) {
  return {
    handNumber: record.handNumber,
    head: rowHeadText(record, playerCount),
    main: recordDescription(record),
    tags: rowTags(record),
    missing: isQueue ? missingText(record) : null,
    isPastHand: Boolean(record.isPastHand),
  };
}

function rowHeadText(record, playerCount) {
  const { context } = record;
  const level = context.level ?? UNKNOWN_LEVEL;
  if (record.isPastHand) {
    // A past hand has no time of its own and no known position (M4-10-R16).
    return `#${record.handNumber}${SEPARATOR}Added ${record.savedAt ?? context.time}${SEPARATOR}${level}`;
  }
  const parts = [`#${record.handNumber}`, context.time, level];
  if (context.heroPosition) {
    const mark = context.isPositionToCalibrate || record.isPositionToCalibrate ? TO_CALIBRATE_MARK : '';
    parts.push(`${listPositionName(context.heroPosition, playerCount)}${mark}`);
  }
  return parts.join(SEPARATOR);
}

/** The marks in the order of the drafts: Added later, Important, Draft, To parse, To calibrate. */
function rowTags(record) {
  const tags = [];
  if (record.isPastHand) {
    tags.push(HAND_LIST_TEXT.ADDED_LATER);
  }
  if (record.isImportant) {
    tags.push(HAND_LIST_TEXT.IMPORTANT);
  }
  if (record.isDraft) {
    tags.push(HAND_LIST_TEXT.DRAFT);
  }
  if (record.isToParse) {
    tags.push(HAND_LIST_TEXT.TO_PARSE);
  }
  if (record.isPositionToCalibrate || (record.context && record.context.isPositionToCalibrate)) {
    tags.push(HAND_LIST_TEXT.TO_CALIBRATE);
  }
  return tags;
}

/** The missing items of a Draft (M4-10-R4). Without a parse, they show after the parse. */
function missingText(record) {
  const items = missingItemTextsOf(record);
  const text = items && items.length > 0 ? items.join(', ') : HAND_LIST_TEXT.SHOWS_AFTER_PARSE;
  return `Missing: ${text}`;
}

/** A list of all positions uses MP1 to MP3 (Part 1, section 4.3, P1-C17), as the drafts of P09 do. */
function listPositionName(position, playerCount) {
  try {
    const index = positionsFor(playerCount).indexOf(position);
    return index === -1 ? position : displayPositionNames(playerCount)[index];
  } catch {
    return position;
  }
}
