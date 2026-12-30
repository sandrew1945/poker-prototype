/**
 * The content of the page P09 (History): the statistics, the two segments, the filter, and the rows of the hands. The
 * model that ui/hand-list-view.js shows. The page has a second list, "Not recorded", for the first method of "Add a past
 * hand" (draft P09-K). The panels are in hand-list-panels.js. All functions are pure.
 *
 * The filter selects the rows of the segment "All" only: it does not change the numbers, the statistics, and the queue
 * "To complete" (M4-10-R21).
 *
 * Sources: "Poker PRD Part 2", M4-09-R11, M4-10-R1 to R5, R14 to R18, R21, M4-11-R12, M4-12-R16, M5-04, P2-Q58, the
 * layout L8, and the drafts P09-hand-list-v2-1 to -5.
 */
import { settleTournament } from './chip-balance.js';
import { buildHandListPanel } from './hand-list-panels.js';
import {
  filterText, HAND_LIST_TEXT, missingItemsText, notRecordedIntroText, recordedText, sharesText,
} from './hand-list-labels.js';
import { HAND_LIST_KIND, HAND_LIST_SEGMENT, handListViewOf } from './hand-list-view.js';
import { handStatusText } from './hand-status-labels.js';
import { missingItemTextsOf } from './record-facts.js';
import { optionNameOf } from './table-rules.js';
import { TAGS, tagsOf } from './tags.js';
import { countHands, draftQueue, isNotRecorded } from './tournament.js';
import { isInProgress } from './tournaments.js';

const TO_CALIBRATE_MARK = ' ?';
const PERCENT = 100;

/**
 * Gives a share as a whole percent, for example 33 for 9 of 27.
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
 * @returns {object} the model: { list, title, filter, statistics, segments, segment, intro, rows, emptyText,
 *   focusRecordId, addPastHand, panel }. "filter", "statistics", "segments", and "addPastHand" are null in the
 *   list "Not recorded", and "intro" is null in the history
 */
export function buildHandListModel(tournament, handList) {
  const view = handListViewOf(handList);
  const content = view.list === HAND_LIST_KIND.NOT_RECORDED ? buildNotRecordedList(tournament) : buildHistory(tournament, view);
  return { list: view.list, segment: view.segment, focusRecordId: view.focusRecordId, ...content, panel: buildHandListPanel(tournament, view) };
}

function buildHistory(tournament, { segment, tagFilter }) {
  const counts = countHands(tournament.records);
  const isQueue = segment === HAND_LIST_SEGMENT.TO_COMPLETE;
  const records = isQueue ? draftQueue(tournament) : filteredRecords(tournament.records, tagFilter);
  return {
    title: HAND_LIST_TEXT.TITLE,
    filter: buildFilter(tagFilter),
    statistics: buildStatistics(counts),
    segments: [
      { id: HAND_LIST_SEGMENT.ALL, text: `All ${counts.all}`, isSelected: !isQueue },
      { id: HAND_LIST_SEGMENT.TO_COMPLETE, text: `To complete ${counts.toComplete}`, isSelected: isQueue },
    ],
    intro: null,
    rows: buildRows(tournament, records, { showsLevel: isQueue, showsMissing: isQueue }),
    emptyText: emptyTextOf(counts, isQueue),
    // After the end of the tournament, P06 cannot show a hand.
    addPastHand: { text: HAND_LIST_TEXT.ADD_PAST_HAND, isEnabled: isInProgress(tournament) },
  };
}

/** The hands that are not recorded, the newest first (draft P09-K). */
function buildNotRecordedList(tournament) {
  const records = tournament.records.filter(isNotRecorded).reverse();
  return {
    title: HAND_LIST_TEXT.NOT_RECORDED_TITLE,
    filter: null,
    statistics: null,
    segments: null,
    intro: notRecordedIntroText(records.length),
    rows: buildRows(tournament, records, { showsLevel: true, showsMissing: false }),
    emptyText: HAND_LIST_TEXT.NO_HANDS_TO_COMPLETE,
    addPastHand: null,
  };
}

/** The newest hand is first. With a filter, a hand shows if it has one of the selected tags (M4-10-R21). */
function filteredRecords(records, tagFilter) {
  const shown = tagFilter.length === 0 ? records : records.filter((record) => tagsOf(record).some((tag) => tagFilter.includes(tag)));
  return [...shown].reverse();
}

function buildFilter(tagFilter) {
  const selected = TAGS.filter((tag) => tagFilter.includes(tag.id));
  return { text: filterText(selected.map((tag) => tag.label)), colors: selected.map((tag) => tag.color) };
}

function emptyTextOf(counts, isQueue) {
  if (isQueue) {
    return HAND_LIST_TEXT.NO_HANDS_TO_COMPLETE;
  }
  return counts.all === 0 ? HAND_LIST_TEXT.NO_HANDS : HAND_LIST_TEXT.NO_HANDS_WITH_TAGS;
}

/**
 * The texts of the statistics (M5-04-R1 to R3, R5, R8).
 * @param {object} counts - the counts (tournament.js, countHands)
 * @returns {{ recorded: string, shares: string, note: string }} the texts
 */
export function buildStatistics(counts) {
  return {
    recorded: recordedText(counts),
    shares: sharesText(percentOf(counts.recorded, counts.all), percentOf(counts.complete, counts.recorded)),
    note: HAND_LIST_TEXT.NOT_COUNTED,
  };
}

function buildRows(tournament, records, options) {
  const settlements = new Map(settleTournament(tournament).entries.map(({ record, settlement }) => [record.id, settlement]));
  return records.map((record) => buildRow(record, settlements.get(record.id), { ...options, playerCount: tournament.playerCount }));
}

/**
 * One row (M4-10-R4, M4-11-R12, layout L8): the number, the time, the Level, the position, the status with the number of
 * BB, the text or "not recorded", the marks, the tags with their text, and the missing items.
 * @param {object} record - the record
 * @param {object} settlement - the settlement of the hand
 * @param {{ playerCount: number, showsLevel: boolean, showsMissing: boolean }} options - the number of players for a
 *   record that has none, true to show the Level, and true to show the missing items (the queue "To complete")
 * @returns {object} the row: { recordId, number, time, level, isLevelUnsure, position, status, isStatusUnsure, text,
 *   isNotRecorded, marks, tags, missing, isPastHand }
 */
export function buildRow(record, settlement, { playerCount, showsLevel, showsMissing }) {
  const { context } = record;
  const isPastHand = Boolean(record.isPastHand);
  return {
    recordId: record.id,
    number: `#${record.handNumber}`,
    // The App does not know when a past hand occurred (M4-10-R16).
    time: isPastHand ? null : context.time,
    level: showsLevel || isPastHand ? context.level ?? HAND_LIST_TEXT.LEVEL_UNKNOWN : null,
    isLevelUnsure: isPastHand && !record.isContextConfirmed,
    position: rowPosition(record, playerCount),
    status: handStatusText(settlement, context.blinds ? context.blinds.bigBlind : null),
    isStatusUnsure: settlement.isUnsure,
    text: isNotRecorded(record) ? HAND_LIST_TEXT.NOT_RECORDED : record.text,
    isNotRecorded: isNotRecorded(record),
    marks: rowMarks(record),
    tags: TAGS.filter((tag) => tagsOf(record).includes(tag.id)).map(({ label, color }) => ({ label, color })),
    missing: showsMissing ? missingItemsText(missingItemTextsOf(record)) : null,
    isPastHand,
  };
}

/** A list of all positions uses MP1 to MP3 (Part 1, section 4.3, P1-C17), as the drafts of P09 do. */
function rowPosition(record, playerCount) {
  const { heroPosition } = record.context;
  if (!heroPosition) {
    return HAND_LIST_TEXT.POSITION_UNKNOWN;
  }
  const name = optionNameOf(heroPosition, record.context.playerCount ?? playerCount);
  return isPositionToCalibrate(record) ? `${name}${TO_CALIBRATE_MARK}` : name;
}

/** The marks in the order of the drafts. A color is not sufficient: each mark is a text (M4-11-R12). */
function rowMarks(record) {
  return [
    record.isPastHand ? HAND_LIST_TEXT.ADDED_LATER : null,
    record.isDraft ? HAND_LIST_TEXT.DRAFT : null,
    record.isToParse ? HAND_LIST_TEXT.TO_PARSE : null,
    isPositionToCalibrate(record) ? HAND_LIST_TEXT.TO_CALIBRATE : null,
  ].filter((mark) => mark !== null);
}

function isPositionToCalibrate(record) {
  return Boolean(record.isPositionToCalibrate || record.context.isPositionToCalibrate);
}
