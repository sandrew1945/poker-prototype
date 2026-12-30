/**
 * The transitions of the segment "Clock sync" of the page P04 ("Poker PRD
 * Part 1", M2-01 to M2-03, M2-08-R11 to R13, M2-09; drafts P04-clock-sync-v2-1
 * to -4), "Confirm the Level now" of the segment "Structure" (P04-W), and the
 * undo strip below the status bar (SB-11).
 *
 * - The shutter key starts the simulated scan (P04-F). The condition "Clock
 *   scan" gives its result. "Enter manually" is available at each step (M2-01-R6).
 *   A reading then continues in the background. The App does not use its result
 *   after a newer input of the player (M2-09-R7; clock-view.js).
 * - "Confirm and start timer" saves the values, starts the countdown, and goes
 *   back to the page from which the player came (M2-02-R6, M2-03-R8).
 * - "Next level" saves at once and goes back; the page before shows the undo
 *   bar (M2-08-R11, R12). After the last Level, it opens the manual input of
 *   the next Level (R13; draft P04-L).
 *
 * Each function gets the state after the tap and returns the new state. The
 * page reads the typed texts from the boxes and gives them to the function.
 * All functions are pure.
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { formatBlinds } from './amount.js';
import { goBack, readCondition, reportEvent } from './app-state.js';
import { applyClockSync, goToNextItem, SYNC_METHOD, undoNextItem } from './clock.js';
import {
  checkManualForm, manualFormFor, readResultField, resultConfirmError, resultFieldInputText, scanSync,
} from './clock-sync.js';
import { CLOCK_PANEL, CLOCK_READING_MS, CLOCK_SCREEN, CLOCK_SEGMENT, clockViewOf, SCAN_PHASE } from './clock-view.js';
import { CLOCK_SCAN, CONDITION_ID, isNetworkOn } from './conditions.js';
import { anteTypeOf } from './forced-bets.js';
import { activeTournament } from './situations.js';
import { levelNumberOf } from './structure.js';
import { ITEM_STATE, itemsWithState } from './structure-edit.js';
import { CLOCK_STATUS } from './tournament-status.js';

/** The box of the manual input that gets the input focus after "Next level" at the end of the structure (P04-L). */
export const MANUAL_FOCUS_FIELD = 'smallBlind';

/**
 * Gives the tournament of P04: the tournament in progress.
 * @param {object} state - the state
 * @returns {object | null} the tournament, or null
 */
export function clockTournament(state) {
  return activeTournament(state.data);
}

/**
 * Changes fields of the page state of P04.
 * @param {object} state - the state
 * @param {object} changes - the fields
 * @returns {object} the new state
 */
export function withClockView(state, changes) {
  return { ...state, clockView: { ...clockViewOf(state.clockView), ...changes } };
}

/**
 * Puts a changed tournament in progress into the state.
 * @param {object} state - the state
 * @param {object} tournament - the tournament
 * @returns {object} the new state
 */
export function withClockTournament(state, tournament) {
  return { ...state, data: { ...state.data, tournament } };
}

/**
 * Tells if the scan of the clock is possible: a network and the camera (M2-01-R7, R9; drafts P04-G, P04-I).
 * @param {object} state - the state
 * @returns {boolean} true if the page shows the camera and the shutter key
 */
export function canScanClock(state) {
  return isNetworkOn(state.conditions) && readCondition(state, CONDITION_ID.CLOCK_SCAN) !== CLOCK_SCAN.NO_CAMERA;
}

/**
 * Gives the texts of the manual input: the texts of the page state, or the values of the tournament.
 * @param {object} state - the state
 * @param {number} nowMs - the present time
 * @returns {object} the form (clock-sync.js, manualFormFor)
 */
export function currentManualForm(state, nowMs) {
  const view = clockViewOf(state.clockView);
  return view.manual ?? manualFormFor(clockTournament(state), null, nowMs);
}

/**
 * Shows a segment: "Clock sync" or "Structure". The typed texts of the manual input stay.
 * @param {object} state - the state
 * @param {string} segment - a CLOCK_SEGMENT value
 * @param {object | null} manualTexts - the texts of the boxes of the manual input, or null if they do not show
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function selectClockSegment(state, segment, manualTexts, nowMs) {
  if (!Object.values(CLOCK_SEGMENT).includes(segment)) {
    return state;
  }
  const manual = manualTexts ? { ...currentManualForm(state, nowMs), ...manualTexts } : clockViewOf(state.clockView).manual;
  return withClockView(state, { segment, screen: CLOCK_SCREEN.MAIN, manual, focusField: null, panel: null, levelEdit: null });
}

/**
 * The shutter key: the App reads the photo (draft P04-F). The time of the photo is the time of the tap (M2-01-R3).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the scan is not possible
 */
export function pressShutter(state, nowMs) {
  if (!canScanClock(state)) {
    return state;
  }
  const clockScan = {
    phase: SCAN_PHASE.READING,
    outcome: readCondition(state, CONDITION_ID.CLOCK_SCAN),
    photoAtMs: nowMs,
    readyAtMs: nowMs + CLOCK_READING_MS,
    values: null,
    marks: null,
    editingField: null,
    editingText: '',
    fieldError: null,
  };
  return withClockView(state, { clockScan, backgroundScan: null, showsOldScanNotice: false, manualError: null, focusField: null });
}

/**
 * "Enter manually" during the reading or on the result (M2-01-R6, M2-02-R10): the
 * manual input shows at once. After a result, it has the values of the result. A
 * reading continues in the background.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function enterManuallyFromScan(state, nowMs) {
  const { clockScan } = clockViewOf(state.clockView);
  const hasValues = clockScan && clockScan.phase === SCAN_PHASE.RESULT;
  const manual = hasValues ? manualFormFor(clockTournament(state), null, nowMs, clockScan.values) : null;
  const isReading = clockScan && clockScan.phase === SCAN_PHASE.READING && Number.isFinite(clockScan.readyAtMs);
  const backgroundScan = isReading ? { photoAtMs: clockScan.photoAtMs, readyAtMs: clockScan.readyAtMs } : null;
  return withClockView(state, { clockScan: null, backgroundScan, manual, manualError: null, focusField: null });
}

/**
 * "Retake": the camera shows again (M2-01-R8, M2-02-R10).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function retakeClockScan(state) {
  return withClockView(state, { clockScan: null, manual: null, manualError: null, focusField: null });
}

/**
 * A tap on a field of the result: the player changes it in place (M2-02-R3; draft P04-J). The value of
 * the field that was in the edit is saved first.
 * @param {object} state - the state
 * @param {string} field - a RESULT_FIELD value
 * @param {string} editingText - the text of the box of the field in the edit, or ""
 * @returns {object} the new state
 */
export function editResultField(state, field, editingText) {
  const { clockScan } = clockViewOf(state.clockView);
  if (!clockScan || clockScan.phase !== SCAN_PHASE.RESULT) {
    return state;
  }
  const { scan, error } = commitResultEdit(clockScan, editingText, clockTournament(state));
  if (error || scan.editingField === field) {
    return withClockView(state, { clockScan: scan });
  }
  const opened = { ...scan, editingField: field, editingText: resultFieldInputText(field, scan.values[field]), fieldError: null };
  return withClockView(state, { clockScan: opened });
}

/**
 * "Confirm and start timer" on the result (M2-02-R2, R5, R6). SB and BB are necessary, and the BB must
 * not be less than the SB (M2-05-R5).
 * @param {object} state - the state
 * @param {string} editingText - the text of the box of the field in the edit, or ""
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state: the page before P04 with the new clock; the same page with the message
 *   if a value is missing or not correct
 */
export function confirmScan(state, editingText, nowMs) {
  const { clockScan } = clockViewOf(state.clockView);
  const tournament = clockTournament(state);
  if (!clockScan || clockScan.phase !== SCAN_PHASE.RESULT || !tournament) {
    return state;
  }
  const { scan, error } = commitResultEdit(clockScan, editingText, tournament);
  if (error || resultConfirmError(scan.values) !== null) {
    return withClockView(state, { clockScan: scan });
  }
  const photoAtMs = Number.isFinite(scan.photoAtMs) ? scan.photoAtMs : nowMs;
  const synced = applyClockSync(tournament, scanSync(tournament, { values: scan.values, photoAtMs }), nowMs);
  return finishSync(state, synced, SYNC_METHOD.SCAN, nowMs);
}

/**
 * The keys "–" and "+" of the manual input: the Level changes, and a Level of the structure
 * fills in its blinds (M2-03-R3). The typed blinds do not stay.
 * @param {object} state - the state
 * @param {number} delta - -1 or 1
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function stepManualLevel(state, delta, nowMs) {
  const form = currentManualForm(state, nowMs);
  const levelNumber = Math.max(1, form.levelNumber + delta);
  return withClockView(state, { manual: manualFormFor(clockTournament(state), levelNumber, nowMs), manualError: null, focusField: null });
}

/**
 * "Confirm and start timer" of the manual input (M2-03-R8; A5). The page shows the message of a missing
 * or wrong value, and the typed texts stay.
 * @param {object} state - the state
 * @param {{ timeText: string, smallBlindText: string, bigBlindText: string, anteText: string,
 *   isBigBlindSuggested: boolean, isAnteSuggested: boolean }} texts - the texts of the boxes
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function confirmManual(state, texts, nowMs) {
  const tournament = clockTournament(state);
  if (!tournament) {
    return state;
  }
  const form = { ...currentManualForm(state, nowMs), ...texts };
  const { sync, error } = checkManualForm(form, nowMs, anteTypeOf(tournament));
  if (error) {
    return withClockView(state, { manual: form, manualError: error, focusField: null });
  }
  return finishSync(state, applyClockSync(tournament, sync, nowMs), SYNC_METHOD.MANUAL, nowMs);
}

/**
 * A tap on the row of the current Level: the panel "Confirm the Level now" with the values of now (M2-05-R4; draft P04-W).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if no Level runs now
 */
export function openCurrentLevel(state, nowMs) {
  const tournament = clockTournament(state);
  const isLevelNow = tournament && itemsWithState(tournament).some((item) => item.level && item.state === ITEM_STATE.NOW);
  if (!isLevelNow) {
    return state;
  }
  return withCurrentLevelPanel(state, manualFormFor(tournament, levelNumberOf(tournament.level), nowMs), null);
}

/**
 * The player selects a different Level in the panel "Confirm the Level now": the boxes get the values of the Level,
 * as in the manual input (M2-03-R3).
 * @param {object} state - the state
 * @param {string} levelId - the Level
 * @param {number} nowMs - the time of the selection
 * @returns {object} the new state
 */
export function selectCurrentLevel(state, levelId, nowMs) {
  const { panel } = clockViewOf(state.clockView);
  const levelNumber = levelNumberOf(levelId);
  if (!panel || panel.kind !== CLOCK_PANEL.CURRENT_LEVEL || !Number.isInteger(levelNumber)) {
    return state;
  }
  return withCurrentLevelPanel(state, manualFormFor(clockTournament(state), levelNumber, nowMs), null);
}

/**
 * "Confirm" of the panel "Confirm the Level now": the same as "Confirm and start timer" of the manual input (M2-05-R4).
 * @param {object} state - the state
 * @param {{ timeText: string, smallBlindText: string, bigBlindText: string, anteText: string }} texts - the texts of the boxes
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state: the page before P04 with the new clock, or the panel with its message
 */
export function confirmCurrentLevel(state, texts, nowMs) {
  const tournament = clockTournament(state);
  const { panel } = clockViewOf(state.clockView);
  if (!tournament || !panel || panel.kind !== CLOCK_PANEL.CURRENT_LEVEL) {
    return state;
  }
  const form = { ...panel.manual, ...texts };
  const { sync, error } = checkManualForm(form, nowMs, anteTypeOf(tournament));
  if (error) {
    return withCurrentLevelPanel(state, form, error.text);
  }
  return finishSync(state, applyClockSync(tournament, sync, nowMs), SYNC_METHOD.MANUAL, nowMs);
}

/**
 * "Next level" (M2-08-R11 to R13).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state: the page before P04 with the undo bar, or the manual input of the next
 *   Level when the structure has no next item (draft P04-L)
 */
export function tapNextLevel(state, nowMs) {
  const tournament = clockTournament(state);
  if (!tournament) {
    return state;
  }
  const { tournament: changed, manualLevelNumber } = goToNextItem(tournament, nowMs);
  if (manualLevelNumber !== null) {
    const manual = manualFormFor(tournament, manualLevelNumber, nowMs);
    return withClockView(state, { manual, manualError: null, focusField: MANUAL_FOCUS_FIELD, clockScan: null });
  }
  if (changed === tournament) {
    return state;
  }
  const shown = goBack(withClockTournament(state, changed));
  const text = changed.clock.status === CLOCK_STATUS.BREAK ? 'Break' : `${changed.level} · ${formatBlinds(changed.blinds)}`;
  return reportEvent(shown, createAppEvent(APP_EVENT.LEVEL_ADVANCED, { level: changed.level, text }), nowMs);
}

/**
 * "Undo" of the strip below the status bar (M2-08-R12; SB-11).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function undoLevelChange(state, nowMs) {
  const tournament = clockTournament(state);
  if (!tournament) {
    return state;
  }
  const changed = undoNextItem(tournament, nowMs);
  return changed === tournament ? state : withClockTournament(state, changed);
}

/**
 * The back control of P04: the page before P04 shows. In the test mode, a task of P04 stops.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveClockPage(state, nowMs) {
  return reportEvent(goBack(state), createAppEvent(APP_EVENT.CLOCK_PAGE_LEFT, { text: '' }), nowMs);
}

// ---- Helpers -----------------------------------------------------------------

function withCurrentLevelPanel(state, manual, error) {
  const panel = { kind: CLOCK_PANEL.CURRENT_LEVEL, afterLevelId: null, minutesText: '', milestone: null, timeText: '', manual, error };
  return withClockView(state, { panel });
}

/** Saves the value of the field in the edit. A wrong value stays in the edit with its message. */
function commitResultEdit(scan, editingText, tournament) {
  if (!scan.editingField) {
    return { scan, error: null };
  }
  const field = scan.editingField;
  const { value, error } = readResultField(field, editingText, anteTypeOf(tournament ?? {}));
  if (error) {
    return { scan: { ...scan, editingText, fieldError: error }, error };
  }
  // A value that the player typed has no mark "Check" or "From structure".
  const marks = Object.fromEntries(Object.entries(scan.marks ?? {}).filter(([key]) => key !== field));
  return {
    scan: { ...scan, values: { ...scan.values, [field]: value }, marks, editingField: null, editingText: '', fieldError: null },
    error: null,
  };
}

function finishSync(state, tournament, method, nowMs) {
  const shown = goBack(withClockTournament(state, tournament));
  const { blinds, level } = tournament;
  const event = createAppEvent(APP_EVENT.CLOCK_SYNCED, {
    method,
    level,
    smallBlind: blinds.smallBlind,
    bigBlind: blinds.bigBlind,
    ante: blinds.ante,
    text: `${level} · ${formatBlinds(blinds)}`,
  });
  return reportEvent(shown, event, nowMs);
}
