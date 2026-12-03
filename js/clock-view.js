/**
 * The page state of P04 (Clock and structure) in the state of the prototype:
 * "clockView". The browser keeps it, so it is not trusted: it has a check.
 *
 * Shape: { segment, screen, manual, manualError, focusField, clockScan, levelEdit, panel, sheet, scrollTarget }
 * - segment: "clock" (Clock sync) or "structure" (Structure).
 * - screen: "main", or a page of the segment "Structure": "levelEdit" (P04-D, P04-Q, "+ Level"),
 *   "changeLog" (P04-N), "pastList" (P04-T), or the simulated system pages "sheetCamera" and "sheetPicker".
 * - manual: the texts of the manual input (clock-sync.js, manualFormFor), or null for the values of the
 *   tournament. manualError: { field, text } or null. focusField: the box with the input focus (P04-L).
 * - clockScan: the scan of the clock, or null: { phase, outcome, photoAtMs, readyAtMs, values, marks,
 *   editingField, editingText, fieldError }. phase is "reading" (P04-F), "result" (P04-B, P04-J, P04-K),
 *   or "failed" (P04-H).
 * - levelEdit: { levelId, texts }: levelId null is "+ Level". The page shows the messages of the texts (P04-Q).
 * - panel: a panel over P04-C, or null: { kind, afterLevelId, minutesText, milestone, timeText, error }.
 * - sheet: the scan of a structure sheet, or null: { phase, readyAtMs, imageCount, rows, editing, error }.
 *   It stays when the player leaves P04 (M2-10-R7: "You can leave this page.").
 * - scrollTarget: "milestones" shows the lower part of P04-C (P04-M), or null.
 *
 * A time stamp that is null in a listed state starts at the first tick of the
 * shell. A reading with no readyAtMs stays on its page (listed states P04-F and P04-R).
 * All functions are pure.
 */
import { manualFormFor, SCAN_OUTCOME, scanResult } from './clock-sync.js';
import { isObject } from './data-utils.js';
import { mergeSheetRows, sheetImageRows, SHEET_ROW_KIND } from './structure-sheet.js';

export const CLOCK_SEGMENT = Object.freeze({ CLOCK: 'clock', STRUCTURE: 'structure' });
export const CLOCK_SCREEN = Object.freeze({
  MAIN: 'main',
  LEVEL_EDIT: 'levelEdit',
  CHANGE_LOG: 'changeLog',
  PAST_LIST: 'pastList',
  SHEET_CAMERA: 'sheetCamera',
  SHEET_PICKER: 'sheetPicker',
});
export const SCAN_PHASE = Object.freeze({ READING: 'reading', RESULT: 'result', FAILED: 'failed' });
export const CLOCK_PANEL = Object.freeze({
  ADD_BREAK: 'addBreak',
  BREAK_EDIT: 'breakEdit',
  SAME_DURATION: 'sameDuration',
  REGISTRATION: 'registration',
  MILESTONE_TIME: 'milestoneTime',
});
export const SCROLL_TARGET = Object.freeze({ MILESTONES: 'milestones' });

/** How long the simulated recognition takes (drafts P04-F and P04-R: "for a short time"). */
export const CLOCK_READING_MS = 1500;
export const SHEET_READING_MS = 2000;

/** The maximum length of a text that the page state keeps. */
const MAX_TEXT_LENGTH = 60;
const MAX_ROWS = 200;

const EMPTY_VIEW = Object.freeze({
  segment: CLOCK_SEGMENT.CLOCK,
  screen: CLOCK_SCREEN.MAIN,
  manual: null,
  manualError: null,
  focusField: null,
  clockScan: null,
  levelEdit: null,
  panel: null,
  sheet: null,
  scrollTarget: null,
});

/**
 * Gives the page state of P04 with a value for each field.
 * @param {object | null} view - the page state, or null
 * @returns {object} the page state
 */
export function clockViewOf(view) {
  return isObject(view) ? { ...EMPTY_VIEW, ...view } : { ...EMPTY_VIEW };
}

/**
 * Gives the page state after the player opens a page or goes back: only the scan of a structure sheet stays.
 * @param {object | null} view - the page state, or null
 * @returns {object | null} the page state, or null
 */
export function withClockViewClosed(view) {
  return isObject(view) && view.sheet ? { ...EMPTY_VIEW, sheet: view.sheet } : null;
}

/**
 * Finishes the simulated readings that are due, and starts the times of a listed state.
 * - The scan of the clock gives its result (P04-B, P04-K) or the failure (P04-H) of its outcome.
 *   After a failure, the manual input gets the values that the App found (M2-01-R8).
 * - The scan of a structure sheet adds the rows of its image to the result (P04-E).
 * @param {object} view - the page state of P04
 * @param {object | null} tournament - the tournament in progress
 * @param {number} nowMs - the present time
 * @returns {object} the new page state; the same page state if nothing changed
 */
export function advanceClockView(view, tournament, nowMs) {
  const clockScan = advanceClockScan(view.clockScan, tournament, nowMs);
  const sheet = advanceSheet(view.sheet, nowMs);
  if (clockScan === view.clockScan && sheet === view.sheet) {
    return view;
  }
  return { ...view, clockScan, sheet, ...manualAfterFailedScan(view.clockScan, clockScan, tournament, nowMs) };
}

/**
 * Makes sure that a page state of P04 from the browser storage has the expected shape.
 * @param {unknown} view - the value from the storage
 * @returns {boolean} true if the page state can be used
 */
export function isValidClockView(view) {
  if (!isObject(view)) {
    return false;
  }
  return (
    Object.values(CLOCK_SEGMENT).includes(view.segment) &&
    Object.values(CLOCK_SCREEN).includes(view.screen) &&
    (view.manual === null || isValidManual(view.manual)) &&
    (view.manualError === null || isValidError(view.manualError)) &&
    [null, 'smallBlind'].includes(view.focusField) &&
    (view.clockScan === null || isValidClockScan(view.clockScan)) &&
    (view.levelEdit === null || isValidLevelEdit(view.levelEdit)) &&
    (view.panel === null || isValidPanel(view.panel)) &&
    (view.sheet === null || isValidSheet(view.sheet)) &&
    [null, ...Object.values(SCROLL_TARGET)].includes(view.scrollTarget)
  );
}

// ---- Helpers -------------------------------------------------------------------

function advanceClockScan(scan, tournament, nowMs) {
  if (!scan) {
    return scan;
  }
  let next = scan;
  if (!Number.isFinite(scan.photoAtMs)) {
    next = { ...next, photoAtMs: nowMs };
  }
  const isDue = scan.phase === SCAN_PHASE.READING && Number.isFinite(scan.readyAtMs) && nowMs >= scan.readyAtMs;
  if (isDue && tournament) {
    const { values, marks } = scanResult(scan.outcome, tournament.structure);
    const phase = scan.outcome === SCAN_OUTCOME.FAILED ? SCAN_PHASE.FAILED : SCAN_PHASE.RESULT;
    next = { ...next, phase, readyAtMs: null, values, marks };
  }
  return next;
}

/**
 * The manual input of draft P04-H: when a reading ends with a failure, the boxes get the values that the
 * App found, and the time left that it did not find is empty (M2-01-R8). The typed texts do not stay.
 */
function manualAfterFailedScan(before, after, tournament, nowMs) {
  const hasFailedNow = Boolean(after) && after.phase === SCAN_PHASE.FAILED && before.phase !== SCAN_PHASE.FAILED;
  if (!hasFailedNow) {
    return {};
  }
  return { manual: manualFormFor(tournament, null, nowMs, after.values), manualError: null, focusField: null };
}

function advanceSheet(sheet, nowMs) {
  if (!sheet || sheet.phase !== SCAN_PHASE.READING || !Number.isFinite(sheet.readyAtMs) || nowMs < sheet.readyAtMs) {
    return sheet;
  }
  const imageRows = sheetImageRows(sheet.imageCount - 1);
  const rows = sheet.rows.length === 0 ? imageRows : mergeSheetRows(sheet.rows, imageRows);
  return { ...sheet, phase: SCAN_PHASE.RESULT, readyAtMs: null, rows, editing: null, error: null };
}

function isText(value) {
  return typeof value === 'string' && value.length <= MAX_TEXT_LENGTH;
}

function isNumberOrNull(value) {
  return value === null || Number.isFinite(value);
}

function isValidManual(manual) {
  const texts = [manual.timeText, manual.smallBlindText, manual.bigBlindText, manual.anteText];
  return (
    isObject(manual) &&
    Number.isInteger(manual.levelNumber) &&
    manual.levelNumber >= 1 &&
    texts.every(isText) &&
    (manual.prefilledTimeText === null || isText(manual.prefilledTimeText)) &&
    typeof manual.isBigBlindSuggested === 'boolean' &&
    typeof manual.isAnteSuggested === 'boolean'
  );
}

function isValidError(error) {
  return isObject(error) && isText(error.field) && typeof error.text === 'string';
}

function isValidClockScan(scan) {
  if (!isObject(scan) || !Object.values(SCAN_PHASE).includes(scan.phase) || !isText(scan.outcome)) {
    return false;
  }
  if (!isNumberOrNull(scan.photoAtMs) || !isNumberOrNull(scan.readyAtMs)) {
    return false;
  }
  const hasValues = scan.phase === SCAN_PHASE.READING || (isObject(scan.values) && isObject(scan.marks));
  return hasValues && (scan.editingField === null || isText(scan.editingField)) && isText(scan.editingText);
}

function isValidLevelEdit(edit) {
  return (
    isObject(edit) &&
    (edit.levelId === null || isText(edit.levelId)) &&
    isObject(edit.texts) &&
    ['smallBlind', 'bigBlind', 'ante', 'minutes'].every((field) => isText(edit.texts[field]))
  );
}

function isValidPanel(panel) {
  return (
    isObject(panel) &&
    Object.values(CLOCK_PANEL).includes(panel.kind) &&
    isText(panel.minutesText) &&
    isText(panel.timeText) &&
    (panel.afterLevelId === null || isText(panel.afterLevelId)) &&
    (panel.milestone === null || isText(panel.milestone)) &&
    (panel.error === null || typeof panel.error === 'string')
  );
}

function isValidSheet(sheet) {
  if (!isObject(sheet) || ![SCAN_PHASE.READING, SCAN_PHASE.RESULT].includes(sheet.phase)) {
    return false;
  }
  if (!isNumberOrNull(sheet.readyAtMs) || !Number.isInteger(sheet.imageCount) || !Array.isArray(sheet.rows)) {
    return false;
  }
  const isEditingValid = sheet.editing === null || (isObject(sheet.editing) && Number.isInteger(sheet.editing.index) && isText(sheet.editing.field) && isText(sheet.editing.text));
  return sheet.rows.length <= MAX_ROWS && sheet.rows.every(isValidSheetRow) && isEditingValid && (sheet.error === null || typeof sheet.error === 'string');
}

function isValidSheetRow(row) {
  if (!isObject(row) || !Array.isArray(row.checks) || !isNumberOrNull(row.minutes)) {
    return false;
  }
  if (row.kind === SHEET_ROW_KIND.BREAK) {
    return true;
  }
  return row.kind === SHEET_ROW_KIND.LEVEL && Number.isInteger(row.levelNumber) && [row.smallBlind, row.bigBlind, row.ante].every(isNumberOrNull);
}
