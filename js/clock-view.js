/**
 * The page state of P04 (Clock and structure) in the state of the prototype:
 * "clockView". The browser keeps it, so it is not trusted: it has a check.
 *
 * Shape: { segment, screen, manual, manualError, focusField, clockScan, backgroundScan, showsOldScanNotice,
 *   levelEdit, panel, sheet }
 * - segment: "clock" (Clock sync) or "structure" (Structure).
 * - screen: "main", or a page of the segment "Structure": "levelEdit" (P04-V, P04-Q, P04-Y, "+ Level"),
 *   "changeLog" (P04-Z), "pastList" (P04-T), or the simulated system pages "sheetCamera" and "sheetPicker".
 * - manual: the texts of the manual input (clock-sync.js, manualFormFor), or null for the values of the
 *   tournament. manualError: { field, text } or null. focusField: the box with the input focus (P04-L).
 * - clockScan: the scan of the clock, or null: { phase, outcome, photoAtMs, readyAtMs, values, marks,
 *   editingField, editingText, fieldError }. phase is "reading" (P04-F), "result" (P04-B, P04-J, P04-K),
 *   or "failed" (P04-H).
 * - backgroundScan: a reading that continues after "Enter manually", or null: { photoAtMs, readyAtMs }. When the player
 *   then confirms newer values, the App discards the result (M2-09-R7). The reading stays when the player leaves P04.
 *   A result never interrupts the manual input.
 * - showsOldScanNotice: true after the App discarded such a result (P04-AA), until the player leaves P04 (P1-Q49).
 * - levelEdit: { levelId, beforeLevelId, texts }: levelId null is a new Level, before "beforeLevelId" (P04-Y) or after
 *   the last Level ("+ Level"). The page shows the messages of the texts (P04-Q).
 * - panel: a panel over the structure, or null: { kind, afterLevelId, minutesText, milestone, timeText, manual, error }.
 *   manual: the texts of "Confirm the Level now" (P04-W), as in the manual input.
 * - sheet: the scan of a structure sheet, or null: { phase, readyAtMs, imageCount, rows, editing, error }.
 *   It stays when the player leaves P04 (M2-10-R7: "You can leave this page.").
 *
 * A time stamp that is null in a listed state starts at the first tick of the
 * shell. A reading with no readyAtMs stays on its page (listed states P04-F and P04-R).
 * All functions are pure.
 */
import { isOlderThanInput } from './clock.js';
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
  CURRENT_LEVEL: 'currentLevel',
});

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
  backgroundScan: null,
  showsOldScanNotice: false,
  levelEdit: null,
  panel: null,
  sheet: null,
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
 * Gives the page state after the player opens a page or goes back. The scan of a structure sheet stays. A reading of
 * the clock that is older than the input of the player stays, because the App tells the player when it discards the
 * result (P1-Q49). The message about it stays until the player saw it on P04.
 * @param {object | null} view - the page state, or null
 * @param {{ tournament: object | null, isOnClockPage: boolean }} context - the tournament in progress, and if the
 *   player leaves P04
 * @returns {object | null} the page state, or null
 */
export function withClockViewClosed(view, { tournament, isOnClockPage }) {
  if (!isObject(view)) {
    return null;
  }
  const kept = clockViewOf(view);
  const isReadingKept = kept.backgroundScan !== null && tournament !== null && isOlderThanInput(tournament, kept.backgroundScan.photoAtMs);
  const backgroundScan = isReadingKept ? kept.backgroundScan : null;
  const showsOldScanNotice = kept.showsOldScanNotice && !isOnClockPage;
  if (!kept.sheet && !backgroundScan && !showsOldScanNotice) {
    return null;
  }
  return { ...EMPTY_VIEW, sheet: kept.sheet, backgroundScan, showsOldScanNotice };
}

/**
 * Finishes the simulated readings that are due, and starts the times of a listed state.
 * - The scan of the clock gives its result (P04-B, P04-K) or the failure (P04-H) of its outcome.
 *   After a failure, the manual input gets the values that the App found (M2-01-R8).
 * - A reading in the background that is older than the input of the player ends with a message only (P04-AA, M2-09-R7).
 * - The scan of a structure sheet adds the rows of its image to the result (P04-E).
 * @param {object} view - the page state of P04
 * @param {object | null} tournament - the tournament in progress
 * @param {number} nowMs - the present time
 * @returns {object} the new page state; the same page state if nothing changed
 */
export function advanceClockView(view, tournament, nowMs) {
  const clockScan = advanceClockScan(view.clockScan, tournament, nowMs);
  const sheet = advanceSheet(view.sheet, nowMs);
  const isDiscarded = isOldResultReady(view.backgroundScan, tournament, nowMs);
  if (clockScan === view.clockScan && sheet === view.sheet && !isDiscarded) {
    return view;
  }
  const discarded = isDiscarded ? { backgroundScan: null, showsOldScanNotice: true } : {};
  return { ...view, clockScan, sheet, ...discarded, ...manualAfterFailedScan(view.clockScan, clockScan, tournament, nowMs) };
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
    (view.backgroundScan === null || isValidBackgroundScan(view.backgroundScan)) &&
    typeof view.showsOldScanNotice === 'boolean' &&
    (view.levelEdit === null || isValidLevelEdit(view.levelEdit)) &&
    (view.panel === null || isValidPanel(view.panel)) &&
    (view.sheet === null || isValidSheet(view.sheet))
  );
}

// ---- Helpers -------------------------------------------------------------------

/** Tells if a reading in the background gave its result, and if the player confirmed newer values (M2-09-R7). */
function isOldResultReady(scan, tournament, nowMs) {
  return Boolean(scan) && nowMs >= scan.readyAtMs && Boolean(tournament) && isOlderThanInput(tournament, scan.photoAtMs);
}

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
  if (!isObject(manual)) {
    return false;
  }
  const texts = [manual.timeText, manual.smallBlindText, manual.bigBlindText, manual.anteText];
  return (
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

function isValidBackgroundScan(scan) {
  return isObject(scan) && Number.isFinite(scan.photoAtMs) && Number.isFinite(scan.readyAtMs);
}

function isValidLevelEdit(edit) {
  return (
    isObject(edit) &&
    (edit.levelId === null || isText(edit.levelId)) &&
    (edit.beforeLevelId === null || (edit.levelId === null && isText(edit.beforeLevelId))) &&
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
    (panel.kind === CLOCK_PANEL.CURRENT_LEVEL ? isValidManual(panel.manual) : panel.manual === null) &&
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
