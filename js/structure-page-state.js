/**
 * The transitions of the segment "Structure" of the page P04 ("Poker PRD
 * Part 1", M2-04 to M2-06, M2-08-R16, R17, and M2-10; drafts
 * P04-structure-v2-1 to -6): the edit of a Level, a new Level before a Level,
 * the breaks, "Same duration", the milestones, the change log, the simulated
 * scan of a structure sheet, and the use of a past structure.
 *
 * The delete of a Level has no confirmation (P1-Q32): the page shows a preview
 * of the new numbers (M2-06-R2). Each function gets the state after the tap and
 * returns the new state. All functions are pure.
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { reportEvent } from './app-state.js';
import { clockTournament, withClockTournament, withClockView } from './clock-page-state.js';
import { CLOCK_PANEL, CLOCK_SCREEN, CLOCK_SEGMENT, clockViewOf, SCAN_PHASE, SHEET_READING_MS } from './clock-view.js';
import { isNetworkOn } from './conditions.js';
import { anteTypeOf } from './forced-bets.js';
import {
  changeMilestoneTime, MILESTONE, milestonesOf, readDayTime, recordInTheMoney, recordRegistrationClosed, setRegistrationCloses,
} from './milestones.js';
import { breakAfter, findLevel, levelMinutesOf } from './structure.js';
import {
  addBreak, addLevel, changeBreak, changeLevel, checkLevelTexts, checkMinutesText, deleteBreak, deleteLevel,
  deleteLevelAndLater, firstLaterLevelId, insertLevelBefore, isLaterBreak, isLaterLevel, isSheetStructure,
  levelsForNewBreak, pastStructureTournaments, replaceStructure, setSameDuration, SOURCE_KIND, structureForAnteType,
} from './structure-edit.js';
import { addSheetRow, canUseSheet, deleteSheetRow, editSheetValue, SHEET_TEXT, structureOfSheet } from './structure-sheet.js';
import { upcomingLevel } from './tournament.js';

/** The changes of the structure of the draft P04-V. "Add before" opens the page of draft P04-Y. */
export const LEVEL_CHANGE = Object.freeze({ ADD_BEFORE: 'addBefore', DELETE: 'delete', DELETE_LATER: 'deleteLater' });

/** The default duration in "Add a break" (draft P04-O). */
const DEFAULT_BREAK_MINUTES_TEXT = '15';
/** The message of a wrong time of a milestone. */
export const MILESTONE_TIME_TEXT = 'Type the time as hh:mm, for example 15:32.';

const LEVEL_DELETES = Object.freeze({
  [LEVEL_CHANGE.DELETE]: deleteLevel,
  [LEVEL_CHANGE.DELETE_LATER]: deleteLevelAndLater,
});

// ---- Levels ----------------------------------------------------------------

/**
 * A tap on a row of a later Level: the edit of the Level (draft P04-V). A Level that is over does not open
 * (M2-05-R4). The current Level has its own panel (openCurrentLevel() in clock-page-state.js).
 * @param {object} state - the state
 * @param {string} levelId - the Level
 * @returns {object} the new state
 */
export function openLevelEdit(state, levelId) {
  const tournament = clockTournament(state);
  if (!tournament || !isLaterLevel(tournament, levelId)) {
    return state;
  }
  const level = findLevel(tournament.structure, levelId);
  const texts = {
    smallBlind: String(level.smallBlind),
    bigBlind: String(level.bigBlind),
    ante: level.ante === null ? '' : String(level.ante),
    minutes: String(levelMinutesOf(tournament.structure, level)),
  };
  return withLevelEdit(state, { levelId, beforeLevelId: null, texts });
}

/**
 * "+ Level": the same boxes as the edit, with no changes of the structure (draft P04-U). The
 * duration is the duration of the last Level.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openAddLevel(state) {
  const tournament = clockTournament(state);
  if (!tournament) {
    return state;
  }
  const last = tournament.structure.levels.at(-1);
  const minutes = last ? levelMinutesOf(tournament.structure, last) : tournament.structure.levelMinutes;
  return withLevelEdit(state, { levelId: null, beforeLevelId: null, texts: newLevelTexts(minutes) });
}

/**
 * "Add a level before" of the edit of a Level: the page of a new Level (draft P04-Y). The duration is the duration of
 * the Level after it.
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the page does not show the edit of a later Level
 */
export function openInsertLevel(state) {
  const tournament = clockTournament(state);
  const { levelEdit } = clockViewOf(state.clockView);
  if (!tournament || !levelEdit || !isLaterLevel(tournament, levelEdit.levelId)) {
    return state;
  }
  const { structure } = tournament;
  const minutes = levelMinutesOf(structure, findLevel(structure, levelEdit.levelId));
  return withLevelEdit(state, { levelId: null, beforeLevelId: levelEdit.levelId, texts: newLevelTexts(minutes) });
}

/**
 * "Cancel" and the back control of an edit of a Level. From the page of a new Level before L7 (P04-Y), the edit of L7
 * shows again. From the other pages, the structure shows.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeLevelEdit(state) {
  const { levelEdit } = clockViewOf(state.clockView);
  return levelEdit && levelEdit.beforeLevelId !== null ? openLevelEdit(state, levelEdit.beforeLevelId) : backToStructure(state);
}

/**
 * "Save" of the edit of a Level or of a new Level (M2-05-R2, R5, R7). A wrong value shows its message (P04-Q).
 * @param {object} state - the state
 * @param {{ smallBlind: string, bigBlind: string, ante: string, minutes: string }} texts - the typed texts
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function saveLevelEdit(state, texts, nowMs) {
  const tournament = clockTournament(state);
  const { levelEdit } = clockViewOf(state.clockView);
  if (!tournament || !levelEdit) {
    return state;
  }
  const { values } = checkLevelTexts(texts, anteTypeOf(tournament));
  if (!values) {
    return withClockView(state, { levelEdit: { ...levelEdit, texts } });
  }
  return backToStructure(withClockTournament(state, withSavedLevel(tournament, levelEdit, values, nowMs)));
}

/**
 * "Add a level before", "Delete this level", or "Delete this level and all later levels" (M2-05-R2, M2-06-R2). A delete
 * has no confirmation.
 * @param {object} state - the state
 * @param {string} change - a LEVEL_CHANGE value
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function changeStructureLevel(state, change, nowMs) {
  const tournament = clockTournament(state);
  const { levelEdit } = clockViewOf(state.clockView);
  if (change === LEVEL_CHANGE.ADD_BEFORE) {
    return openInsertLevel(state);
  }
  const transition = LEVEL_DELETES[change];
  if (!tournament || !levelEdit || levelEdit.levelId === null || !transition) {
    return state;
  }
  return backToStructure(withClockTournament(state, transition(tournament, levelEdit.levelId, nowMs)));
}

/**
 * Goes back from a page of the segment "Structure" (P04-V, P04-Z, P04-T, the simulated camera) to the structure.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function backToStructure(state) {
  return withClockView(state, { segment: CLOCK_SEGMENT.STRUCTURE, screen: CLOCK_SCREEN.MAIN, levelEdit: null, panel: null });
}

// ---- Breaks and "Same duration" ------------------------------------------------

/**
 * A tap on the row of a later break: its duration and "Delete this break".
 * @param {object} state - the state
 * @param {string} afterLevelId - the Level before the break
 * @returns {object} the new state
 */
export function openBreakEdit(state, afterLevelId) {
  const tournament = clockTournament(state);
  if (!tournament || !isLaterBreak(tournament, afterLevelId)) {
    return state;
  }
  const minutesText = String(breakAfter(tournament.structure, afterLevelId).minutes);
  return withPanel(state, CLOCK_PANEL.BREAK_EDIT, { afterLevelId, minutesText });
}

/**
 * "Save" of the duration of a break.
 * @param {object} state - the state
 * @param {string} minutesText - the typed duration
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function saveBreakEdit(state, minutesText, nowMs) {
  const tournament = clockTournament(state);
  const { panel } = clockViewOf(state.clockView);
  if (!tournament || !panel || panel.kind !== CLOCK_PANEL.BREAK_EDIT) {
    return state;
  }
  const { minutes, error } = checkMinutesText(minutesText);
  if (error) {
    return withClockView(state, { panel: { ...panel, minutesText, error } });
  }
  return closeClockPanel(withClockTournament(state, changeBreak(tournament, panel.afterLevelId, minutes, nowMs)));
}

/**
 * "Delete this break". No confirmation.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function deleteBreakOfPanel(state, nowMs) {
  const tournament = clockTournament(state);
  const { panel } = clockViewOf(state.clockView);
  if (!tournament || !panel || panel.kind !== CLOCK_PANEL.BREAK_EDIT) {
    return state;
  }
  return closeClockPanel(withClockTournament(state, deleteBreak(tournament, panel.afterLevelId, nowMs)));
}

/**
 * "+ Break": the panel "Add a break" (draft P04-O). The first Level of the list is selected.
 * @param {object} state - the state
 * @returns {object} the new state; the same state if no Level can get a break
 */
export function openAddBreak(state) {
  const tournament = clockTournament(state);
  const [first] = tournament ? levelsForNewBreak(tournament) : [];
  return first ? withPanel(state, CLOCK_PANEL.ADD_BREAK, { afterLevelId: first, minutesText: DEFAULT_BREAK_MINUTES_TEXT }) : state;
}

/**
 * "Save" of "Add a break".
 * @param {object} state - the state
 * @param {string} afterLevelId - the selected Level
 * @param {string} minutesText - the typed duration
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function saveNewBreak(state, afterLevelId, minutesText, nowMs) {
  const tournament = clockTournament(state);
  const { panel } = clockViewOf(state.clockView);
  if (!tournament || !panel || panel.kind !== CLOCK_PANEL.ADD_BREAK) {
    return state;
  }
  const { minutes, error } = checkMinutesText(minutesText);
  if (error || !levelsForNewBreak(tournament).includes(afterLevelId)) {
    return withClockView(state, { panel: { ...panel, afterLevelId, minutesText, error } });
  }
  return closeClockPanel(withClockTournament(state, addBreak(tournament, afterLevelId, minutes, nowMs)));
}

/**
 * "Same duration": the panel of draft P04-P.
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the structure has no later Level
 */
export function openSameDuration(state) {
  const tournament = clockTournament(state);
  return tournament && firstLaterLevelId(tournament) ? withPanel(state, CLOCK_PANEL.SAME_DURATION, {}) : state;
}

/**
 * "Apply" of "Same duration" (M2-05-R3).
 * @param {object} state - the state
 * @param {string} minutesText - the typed duration
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function applySameDuration(state, minutesText, nowMs) {
  const tournament = clockTournament(state);
  const { panel } = clockViewOf(state.clockView);
  if (!tournament || !panel || panel.kind !== CLOCK_PANEL.SAME_DURATION) {
    return state;
  }
  const { minutes, error } = checkMinutesText(minutesText);
  if (error) {
    return withClockView(state, { panel: { ...panel, minutesText, error } });
  }
  return closeClockPanel(withClockTournament(state, setSameDuration(tournament, minutes, nowMs)));
}

/**
 * Closes the panel over P04-C ("Cancel", "×", or a tap on the dark page).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeClockPanel(state) {
  return withClockView(state, { panel: null });
}

// ---- Milestones -------------------------------------------------------------

/**
 * A tap on "Registration closes": the list of the Levels and the breaks (M2-08-R16).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openRegistrationList(state) {
  return withPanel(state, CLOCK_PANEL.REGISTRATION, {});
}

/**
 * Selects the Level or the break at whose end the registration closes.
 * @param {object} state - the state
 * @param {string} itemKey - the key of the item, or "" for no setting
 * @returns {object} the new state
 */
export function selectRegistrationItem(state, itemKey) {
  const tournament = clockTournament(state);
  if (!tournament) {
    return state;
  }
  return closeClockPanel(withClockTournament(state, setRegistrationCloses(tournament, itemKey === '' ? null : itemKey)));
}

/**
 * The keys "Registration closed" and "In the money": the App saves the time of the tap (M2-08-R16, R17).
 * @param {object} state - the state
 * @param {string} milestone - a MILESTONE value
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function recordMilestoneNow(state, milestone, nowMs) {
  const tournament = clockTournament(state);
  if (!tournament) {
    return state;
  }
  const changed =
    milestone === MILESTONE.REGISTRATION
      ? recordRegistrationClosed(tournament, nowMs)
      : recordInTheMoney(tournament, nowMs, upcomingLevel(tournament).level);
  return withClockTournament(state, changed);
}

/**
 * "Edit" of the time of a milestone.
 * @param {object} state - the state
 * @param {string} milestone - a MILESTONE value
 * @returns {object} the new state
 */
export function openMilestoneEdit(state, milestone) {
  const tournament = clockTournament(state);
  if (!tournament || !Object.values(MILESTONE).includes(milestone)) {
    return state;
  }
  const milestones = milestonesOf(tournament);
  const time = milestone === MILESTONE.REGISTRATION ? milestones.registrationClosedAt : milestones.inTheMoneyAt;
  return withPanel(state, CLOCK_PANEL.MILESTONE_TIME, { milestone, timeText: time ?? '' });
}

/**
 * "Save" of the time of a milestone. A text that is not a clock time shows a message.
 * @param {object} state - the state
 * @param {string} timeText - the typed time
 * @returns {object} the new state
 */
export function saveMilestoneTime(state, timeText) {
  const tournament = clockTournament(state);
  const { panel } = clockViewOf(state.clockView);
  if (!tournament || !panel || panel.kind !== CLOCK_PANEL.MILESTONE_TIME) {
    return state;
  }
  const time = readDayTime(timeText);
  if (time === null) {
    return withClockView(state, { panel: { ...panel, timeText, error: MILESTONE_TIME_TEXT } });
  }
  return closeClockPanel(withClockTournament(state, changeMilestoneTime(tournament, panel.milestone, time)));
}

// ---- Change log and past structures -------------------------------------------

/**
 * The row "Change log": the page of draft P04-Z.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openChangeLog(state) {
  return withClockView(state, { screen: CLOCK_SCREEN.CHANGE_LOG, panel: null });
}

/**
 * "Use a past structure": the list of draft P04-T.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openPastList(state) {
  return withClockView(state, { screen: CLOCK_SCREEN.PAST_LIST, panel: null });
}

/**
 * A tap on a past tournament: the App copies its structure at once and shows P04-C (M2-10-R11). The past
 * tournament does not change.
 * @param {object} state - the state
 * @param {string} tournamentId - the ID of the past tournament
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function copyPastStructure(state, tournamentId, nowMs) {
  const tournament = clockTournament(state);
  const past = tournament ? pastStructureTournaments(state.data, tournament.id).find((candidate) => candidate.id === tournamentId) : null;
  if (!past) {
    return state;
  }
  const source = { kind: SOURCE_KIND.PAST, copiedFromName: past.name, copiedFromDate: past.date };
  const structure = structureForAnteType(past.structure, anteTypeOf(tournament), isSheetStructure(past));
  const copied = replaceStructure(tournament, structure, source, nowMs);
  return reportReplaced(backToStructure(withClockTournament(state, copied)), SOURCE_KIND.PAST, nowMs);
}

// ---- Structure sheet ---------------------------------------------------------------

/**
 * "Scan sheet" or "Choose image": the simulated camera or photo library of the phone (M2-10-R1). Without
 * a network, the scan of a structure sheet is not available (M2-10-R10; draft P04-S).
 * @param {object} state - the state
 * @param {string} screen - CLOCK_SCREEN.SHEET_CAMERA or CLOCK_SCREEN.SHEET_PICKER
 * @returns {object} the new state
 */
export function openSheetCapture(state, screen) {
  const isCapture = screen === CLOCK_SCREEN.SHEET_CAMERA || screen === CLOCK_SCREEN.SHEET_PICKER;
  if (!isCapture || !isNetworkOn(state.conditions)) {
    return state;
  }
  return withClockView(state, { screen, panel: null });
}

/**
 * The shutter key of the simulated camera, or a tap on the sample image: the App reads the structure
 * sheet (draft P04-R). A second image adds its rows to the result (M2-10-R4).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function takeSheetImage(state, nowMs) {
  const { sheet } = clockViewOf(state.clockView);
  const next = {
    phase: SCAN_PHASE.READING,
    readyAtMs: nowMs + SHEET_READING_MS,
    imageCount: (sheet ? sheet.imageCount : 0) + 1,
    rows: sheet ? sheet.rows : [],
    editing: null,
    error: null,
  };
  return withClockView(state, { segment: CLOCK_SEGMENT.STRUCTURE, screen: CLOCK_SCREEN.MAIN, sheet: next, panel: null });
}

/**
 * A tap on a value of the result: the player changes it in place (M2-10-R6). The value in the edit is saved first.
 * @param {object} state - the state
 * @param {number} index - the index of the row
 * @param {string} field - a SHEET_FIELD value
 * @param {string} editingText - the text of the box in the edit, or ""
 * @returns {object} the new state
 */
export function editSheetCell(state, index, field, editingText) {
  const committed = committedSheet(state, editingText);
  if (!committed || committed.error) {
    return committed ? withClockView(state, { sheet: committed }) : state;
  }
  const row = committed.rows[index];
  if (!row) {
    return withClockView(state, { sheet: committed });
  }
  const value = row[field];
  const editing = { index, field, text: value === null || value === undefined ? '' : String(value) };
  return withClockView(state, { sheet: { ...committed, editing } });
}

/**
 * The key "×" of a row: the App deletes the row.
 * @param {object} state - the state
 * @param {number} index - the index of the row
 * @param {string} editingText - the text of the box in the edit, or ""
 * @returns {object} the new state
 */
export function deleteSheetRowAt(state, index, editingText) {
  const committed = committedSheet(state, editingText, index);
  if (!committed) {
    return state;
  }
  return withClockView(state, { sheet: { ...committed, rows: deleteSheetRow(committed.rows, index), editing: null, error: null } });
}

/**
 * "+ Add row": a Level row with unknown blinds.
 * @param {object} state - the state
 * @param {string} editingText - the text of the box in the edit, or ""
 * @returns {object} the new state
 */
export function addSheetRowAt(state, editingText) {
  const committed = committedSheet(state, editingText);
  if (!committed || committed.error) {
    return committed ? withClockView(state, { sheet: committed }) : state;
  }
  return withClockView(state, { sheet: { ...committed, rows: addSheetRow(committed.rows), error: null } });
}

/**
 * "+ Add image": the simulated camera for one more image of the same structure (M2-10-R4).
 * @param {object} state - the state
 * @param {string} editingText - the text of the box in the edit, or ""
 * @returns {object} the new state
 */
export function addSheetImage(state, editingText) {
  const committed = committedSheet(state, editingText);
  if (!committed || committed.error) {
    return committed ? withClockView(state, { sheet: committed }) : state;
  }
  return openSheetCapture(withClockView(state, { sheet: committed }), CLOCK_SCREEN.SHEET_CAMERA);
}

/**
 * "Use this structure" (M2-10-R6, R8): each Level needs an SB and a BB. The App shows P04-C with the
 * source "Structure sheet".
 * @param {object} state - the state
 * @param {string} editingText - the text of the box in the edit, or ""
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function useSheetStructure(state, editingText, nowMs) {
  const tournament = clockTournament(state);
  const committed = committedSheet(state, editingText);
  if (!tournament || !committed || committed.error) {
    return committed ? withClockView(state, { sheet: committed }) : state;
  }
  if (!canUseSheet(committed.rows)) {
    return withClockView(state, { sheet: { ...committed, error: SHEET_TEXT.MISSING_BLINDS } });
  }
  const replaced = replaceStructure(tournament, structureOfSheet(committed.rows, anteTypeOf(tournament)), { kind: SOURCE_KIND.SHEET }, nowMs);
  const shown = backToStructure(withClockView(withClockTournament(state, replaced), { sheet: null }));
  return reportReplaced(shown, SOURCE_KIND.SHEET, nowMs);
}

/**
 * "Discard": the result goes, and the structure does not change (M2-10-R7).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function discardSheet(state) {
  return backToStructure(withClockView(state, { sheet: null }));
}

// ---- Helpers ---------------------------------------------------------------

function withLevelEdit(state, levelEdit) {
  return withClockView(state, { screen: CLOCK_SCREEN.LEVEL_EDIT, levelEdit, panel: null });
}

function newLevelTexts(minutes) {
  return { smallBlind: '', bigBlind: '', ante: '', minutes: String(minutes) };
}

/** Saves the values of an edit: a change of a Level, a new Level before a Level, or a new last Level. */
function withSavedLevel(tournament, { levelId, beforeLevelId }, values, nowMs) {
  if (levelId !== null) {
    return changeLevel(tournament, levelId, values, nowMs);
  }
  return beforeLevelId === null ? addLevel(tournament, values, nowMs) : insertLevelBefore(tournament, beforeLevelId, values, nowMs);
}

function withPanel(state, kind, fields) {
  const panel = { kind, afterLevelId: null, minutesText: '', milestone: null, timeText: '', manual: null, error: null, ...fields };
  return withClockView(state, { panel });
}

/**
 * Saves the value in the edit of the result. A wrong value stays in the edit with its message. A value
 * of a row that the player deletes is not saved.
 */
function committedSheet(state, editingText, deletedIndex = null) {
  const { sheet } = clockViewOf(state.clockView);
  if (!sheet || sheet.phase !== SCAN_PHASE.RESULT) {
    return null;
  }
  if (!sheet.editing || sheet.editing.index === deletedIndex) {
    return { ...sheet, editing: null, error: null };
  }
  const { index, field } = sheet.editing;
  const { rows, error } = editSheetValue(sheet.rows, index, field, editingText);
  if (error) {
    return { ...sheet, editing: { ...sheet.editing, text: editingText }, error };
  }
  return { ...sheet, rows, editing: null, error: null };
}

function reportReplaced(state, source, nowMs) {
  const text = source === SOURCE_KIND.SHEET ? 'Structure sheet' : 'Past tournament';
  return reportEvent(state, createAppEvent(APP_EVENT.STRUCTURE_REPLACED, { source, text }), nowMs);
}
