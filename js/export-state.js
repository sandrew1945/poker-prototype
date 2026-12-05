/**
 * The state transitions of the page P16 (Data export). All functions are
 * pure: each takes the state of the prototype and returns a new state. The
 * page code counts each tap on a control of the App as a user action before
 * it calls them. A tap on an example of a system screen is not a user action.
 *
 * The export needs no network and changes no data (M8-02-R8). The prototype
 * makes no file: "Save to Files" shows an example of the system file page,
 * then the result of the save (P16-G). With the condition "Phone storage:
 * Full", the save fails (P16-H, M8-05-R8).
 *
 * Sources: "Poker PRD Part 3", M8-02 to M8-06 and the drafts P16-export-v2-1 to -3.
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { goBack, isStorageFull, reportEvent } from './app-state.js';
import { currentRoute } from './navigation.js';
import { EXPORT_FORMATS, EXPORT_RANGE, exportFileNames, exportRecordsOf } from './export-data.js';
import { formatNamesText } from './export-labels.js';
import { EXPORT_RESULT, EXPORT_SHEET, exportViewOf } from './export-view.js';
import { findTournament } from './tournaments.js';

/**
 * Gives the tournament of the route of P16: the parameter is the ID of the tournament.
 * @param {object} state - the state
 * @returns {object | null} the tournament, or null
 */
export function exportTournamentOf(state) {
  return state.data ? findTournament(state.data, currentRoute(state.trail).param) : null;
}

/**
 * Tells if the player can save or share the files (M8-02-R7): a format is selected, and the range has a hand.
 * @param {object} view - the page state (export-view.js)
 * @param {object} tournament - the tournament
 * @returns {boolean} true if "Save to Files" and "System share" are available
 */
export function canExport(view, tournament) {
  if (view.formats.length === 0) {
    return false;
  }
  const numbers = exportRecordsOf(tournament).map((record) => record.handNumber);
  return view.range === EXPORT_RANGE.FULL || view.selected.some((handNumber) => numbers.includes(handNumber));
}

/**
 * A segment of the range: "Full tournament" or "Selected hands" (M8-02-R1).
 * @param {object} state - the state
 * @param {string} range - an EXPORT_RANGE value
 * @returns {object} the new state
 */
export function selectRange(state, range) {
  if (!Object.values(EXPORT_RANGE).includes(range)) {
    return state;
  }
  return withView(state, { range, result: null });
}

/**
 * A tap on a row of "Selected hands" (M8-02-R3): the hand is selected, or not selected.
 * @param {object} state - the state
 * @param {number} handNumber - the number of the hand
 * @returns {object} the new state
 */
export function toggleHand(state, handNumber) {
  const { selected } = exportViewOf(state.exportView);
  const next = selected.includes(handNumber) ? selected.filter((number) => number !== handNumber) : [...selected, handNumber];
  return withView(state, { selected: next, result: null });
}

/**
 * "Select all" (M8-02-R3).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function selectAllHands(state) {
  const tournament = exportTournamentOf(state);
  if (!tournament) {
    return state;
  }
  return withView(state, { selected: exportRecordsOf(tournament).map((record) => record.handNumber), result: null });
}

/**
 * A tap on a format (M8-03-R1, M8-04-R1): the player selects one format or more.
 * @param {object} state - the state
 * @param {string} format - an EXPORT_FORMAT value
 * @returns {object} the new state
 */
export function toggleFormat(state, format) {
  if (!EXPORT_FORMATS.includes(format)) {
    return state;
  }
  const { formats } = exportViewOf(state.exportView);
  const next = EXPORT_FORMATS.filter((candidate) => (candidate === format ? !formats.includes(format) : formats.includes(candidate)));
  return withView(state, { formats: next, result: null });
}

/**
 * "Preview" of a format: the example of the file (P16-D to P16-F; P3-Q35).
 * @param {object} state - the state
 * @param {string} format - an EXPORT_FORMAT value
 * @returns {object} the new state
 */
export function openPreview(state, format) {
  return EXPORT_FORMATS.includes(format) ? withView(state, { sheet: { kind: EXPORT_SHEET.PREVIEW, format } }) : state;
}

/**
 * The row "Format" of the range "Selected hands" (P16-B): the panel with the formats.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openFormats(state) {
  return withView(state, { sheet: { kind: EXPORT_SHEET.FORMATS } });
}

/**
 * The back control of a preview, "Done", or the close control of a panel.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeExportSheet(state) {
  return withView(state, { sheet: null });
}

/**
 * "Save to Files" or "Retry" (M8-05-R2, R8): the example of the system file page, where the player selects the place.
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the player cannot save
 */
export function saveToFiles(state) {
  return isExportable(state) ? withView(state, { sheet: { kind: EXPORT_SHEET.FILES }, result: null }) : state;
}

/**
 * "Save" of the example of the system file page. The save completes (P16-G, M8-05-R5), or it fails with the
 * condition "Phone storage: Full" (P16-H, M8-05-R8). The prototype saves no file.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function confirmSaveFiles(state, nowMs) {
  const tournament = exportTournamentOf(state);
  const view = exportViewOf(state.exportView);
  if (!tournament || !view.sheet || view.sheet.kind !== EXPORT_SHEET.FILES) {
    return state;
  }
  const selectedHandNumbers = selectedOf(view, tournament);
  const fileNames = exportFileNames(tournament, { range: view.range, selectedHandNumbers, formats: view.formats });
  if (isStorageFull(state)) {
    return withView(state, { sheet: null, result: { kind: EXPORT_RESULT.FAILED, fileNames } });
  }
  const saved = withView(state, { sheet: null, result: { kind: EXPORT_RESULT.SAVED, fileNames } });
  const event = createAppEvent(APP_EVENT.EXPORT_SAVED, {
    range: view.range,
    formatsText: formatNamesText(view.formats),
    fileCount: fileNames.length,
    text: fileNames.join(', '),
  });
  return reportEvent(saved, event, nowMs);
}

/**
 * "System share" (M8-05-R3): the example of the system share sheet with the files.
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the player cannot share
 */
export function openFilesShare(state) {
  return isExportable(state) ? withView(state, { sheet: { kind: EXPORT_SHEET.SHARE }, result: null }) : state;
}

/**
 * The back control of P16: it closes a panel first. Else the App goes back. A test task of the export then gets the
 * result "stopped".
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveExportPage(state, nowMs) {
  if (exportViewOf(state.exportView).sheet) {
    return closeExportSheet(state);
  }
  const left = { ...goBack(state), exportView: null };
  return reportEvent(left, createAppEvent(APP_EVENT.EXPORT_LEFT, { text: '' }), nowMs);
}

/**
 * Gives the selected hands that the tournament has, in the order of the tournament.
 * @param {object} view - the page state
 * @param {object} tournament - the tournament
 * @returns {number[]} the numbers of the hands
 */
export function selectedOf(view, tournament) {
  return exportRecordsOf(tournament)
    .map((record) => record.handNumber)
    .filter((handNumber) => view.selected.includes(handNumber));
}

function isExportable(state) {
  const tournament = exportTournamentOf(state);
  return Boolean(tournament) && canExport(exportViewOf(state.exportView), tournament);
}

function withView(state, changes) {
  return { ...state, exportView: { ...exportViewOf(state.exportView), ...changes } };
}
