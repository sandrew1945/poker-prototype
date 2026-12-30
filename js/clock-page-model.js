/**
 * The content of the segment "Clock sync" of the page P04 (drafts
 * P04-clock-sync-v2-1 to -4 of "Poker PRD Part 1"): the scan or the manual
 * input (P04-A, P04-G, P04-H, P04-I, P04-L, P04-AA to P04-AC), the reading
 * (P04-F), and the result (P04-B, P04-J, P04-K). The model is plain data; the
 * view shows it. All functions are pure.
 */
import { formatBlinds } from './amount.js';
import { nextItemOf } from './clock.js';
import { CLOCK_TEXT, photoTakenText, REQUIRED_TAGS, RESULT_LABELS, STRUCTURE_TEXT } from './clock-labels.js';
import {
  FIELD_MARK, manualFormFor, missingRequiredField, readResultField, RESULT_FIELD, RESULT_FIELDS, resultConfirmError,
  resultFieldText, suggestedTexts,
} from './clock-sync.js';
import { CLOCK_SEGMENT, SCAN_PHASE } from './clock-view.js';
import { CLOCK_SCAN, CONDITION_ID, conditionValue, isNetworkOn } from './conditions.js';
import { ANTE_TYPE, anteTypeOf } from './forced-bets.js';
import { levelIdOf, levelNumberOf } from './structure.js';
import { CLOCK_STATUS } from './tournament-status.js';

/** The kinds of the content of the segment "Clock sync". */
export const CLOCK_PAGE_KIND = Object.freeze({ MAIN: 'clockMain', RESULT: 'clockResult' });

/** The kinds of the area of the scan at the top of P04-A. */
export const SCAN_AREA_KIND = Object.freeze({ CAMERA: 'camera', READING: 'reading', NOTICE: 'notice' });

/** The first fields of the result have a full row; the others have a half row (draft P04-B). */
const FULL_ROW_FIELDS = Object.freeze([
  RESULT_FIELD.LEVEL, RESULT_FIELD.TIME_LEFT, RESULT_FIELD.SMALL_BLIND, RESULT_FIELD.BIG_BLIND, RESULT_FIELD.ANTE, RESULT_FIELD.NEXT_BLINDS,
]);
/** The keyboard of a field: a time and the next blinds need more than digits. */
const FIELD_INPUT_MODES = Object.freeze({
  [RESULT_FIELD.TIME_LEFT]: 'decimal',
  [RESULT_FIELD.NEXT_BREAK]: 'decimal',
  [RESULT_FIELD.NEXT_BLINDS]: 'text',
});

/**
 * Gives the segment control of P04.
 * @param {string} selected - a CLOCK_SEGMENT value
 * @returns {{ id: string, label: string, isSelected: boolean }[]} the two segments
 */
export function segmentsModel(selected) {
  return [
    { id: CLOCK_SEGMENT.CLOCK, label: CLOCK_TEXT.SEGMENT_CLOCK, isSelected: selected === CLOCK_SEGMENT.CLOCK },
    { id: CLOCK_SEGMENT.STRUCTURE, label: CLOCK_TEXT.SEGMENT_STRUCTURE, isSelected: selected === CLOCK_SEGMENT.STRUCTURE },
  ];
}

/**
 * Makes the content of the segment "Clock sync".
 * @param {{ tournament: object, view: object, conditions: object, openedAtMs: number }} input - the tournament
 *   in progress, the page state (clock-view.js), the simulated conditions, and the time when the page opened
 *   (the time left of the manual input stays the same during one visit of the page)
 * @returns {object} the model
 */
export function buildClockModel({ tournament, view, conditions, openedAtMs }) {
  const scan = view.clockScan;
  if (scan && scan.phase === SCAN_PHASE.RESULT) {
    return resultModel(scan, openedAtMs);
  }
  const isReading = Boolean(scan && scan.phase === SCAN_PHASE.READING);
  return {
    kind: CLOCK_PAGE_KIND.MAIN,
    title: CLOCK_TEXT.TITLE,
    segments: segmentsModel(CLOCK_SEGMENT.CLOCK),
    oldScanLines: view.showsOldScanNotice ? [...CLOCK_TEXT.OLD_SCAN_LINES] : null,
    scanArea: scanAreaModel(scan, conditions, openedAtMs),
    manual: isReading ? null : manualModel(tournament, view, openedAtMs),
    nextLevel: isReading ? null : nextLevelModel(tournament),
    enterManuallyText: CLOCK_TEXT.ENTER_MANUALLY,
  };
}

/**
 * Gives the state of "Confirm and start timer" on the result (M2-02-R2, R5; draft P04-K). The text in the
 * box of the open field counts at once: after the player types the missing or the correct value, one tap
 * on the key confirms. A typed text that is not a correct value does not stop the key, because the tap
 * then shows the message of that value (confirmScan() in clock-page-state.js).
 * @param {object} scan - the scan of the clock in the phase "result" (clock-view.js)
 * @param {string} editingText - the text in the box of the open field, or "" if no field is open
 * @returns {{ confirmErrorText: string | null, isConfirmAvailable: boolean }} the message, and true if the key is available
 */
export function resultConfirmModel(scan, editingText) {
  const confirmError = typedConfirmError(scan, editingText);
  return { confirmErrorText: confirmError ? confirmError.text : null, isConfirmAvailable: confirmError === null };
}

// ---- Helpers -------------------------------------------------------------------

function scanAreaModel(scan, conditions, openedAtMs) {
  if (scan && scan.phase === SCAN_PHASE.READING) {
    return {
      kind: SCAN_AREA_KIND.READING,
      photoText: CLOCK_TEXT.PHOTO,
      readingText: CLOCK_TEXT.READING,
      photoTimeText: photoTakenText(Number.isFinite(scan.photoAtMs) ? scan.photoAtMs : openedAtMs),
    };
  }
  if (scan && scan.phase === SCAN_PHASE.FAILED) {
    return notice(CLOCK_TEXT.FAILED_TITLE, CLOCK_TEXT.FAILED_LINES, CLOCK_TEXT.RETAKE);
  }
  if (!isNetworkOn(conditions)) {
    return notice(CLOCK_TEXT.NO_NETWORK_TITLE, CLOCK_TEXT.NO_NETWORK_LINES);
  }
  if (conditionValue(conditions, CONDITION_ID.CLOCK_SCAN) === CLOCK_SCAN.NO_CAMERA) {
    return notice(CLOCK_TEXT.NO_CAMERA_TITLE, CLOCK_TEXT.NO_CAMERA_LINES);
  }
  return { kind: SCAN_AREA_KIND.CAMERA, label: CLOCK_TEXT.SCAN_LABEL, hint: CLOCK_TEXT.CAMERA_HINT, shutterLabel: CLOCK_TEXT.SHUTTER };
}

function notice(title, lines, retakeText = null) {
  return { kind: SCAN_AREA_KIND.NOTICE, title, lines: [...lines], retakeText };
}

function manualModel(tournament, view, openedAtMs) {
  const form = view.manual ?? manualFormFor(tournament, null, openedAtMs);
  const suggested = suggestedTexts(form);
  const isEachPlayer = anteTypeOf(tournament) === ANTE_TYPE.EACH_PLAYER;
  return {
    label: CLOCK_TEXT.MANUAL_LABEL,
    levelLabel: CLOCK_TEXT.LEVEL,
    levelText: levelIdOf(form.levelNumber),
    isDownAvailable: form.levelNumber > 1,
    timeLabel: CLOCK_TEXT.TIME_LEFT_FIELD,
    timePlaceholder: CLOCK_TEXT.TIME_PLACEHOLDER,
    timeText: form.timeText,
    prefilledTimeText: form.prefilledTimeText,
    smallBlindText: form.smallBlindText,
    bigBlindText: suggested.bigBlindText,
    anteText: suggested.anteText,
    isBigBlindSuggested: form.isBigBlindSuggested,
    isAnteSuggested: form.isAnteSuggested,
    note: isEachPlayer ? CLOCK_TEXT.EACH_PLAYER_NOTE : CLOCK_TEXT.SUGGESTED_NOTE,
    isEachPlayer,
    showsNote: isEachPlayer ? suggested.anteText === '' : form.isBigBlindSuggested || form.isAnteSuggested,
    bigBlindTag: CLOCK_TEXT.SUGGESTED_BIG_BLIND_TAG,
    anteTag: CLOCK_TEXT.PRESET_ANTE_TAG,
    labels: { smallBlind: CLOCK_TEXT.SMALL_BLIND, bigBlind: CLOCK_TEXT.BIG_BLIND, ante: CLOCK_TEXT.ANTE },
    error: view.manualError,
    focusField: view.focusField ?? endedFocusField(tournament, view),
    confirmText: CLOCK_TEXT.CONFIRM,
  };
}

/** After the end of the structure, P04 opens with the input focus in the empty SB of the next Level (M2-08-R13; P04-AB). */
function endedFocusField(tournament, view) {
  const isFirstInput = view.manual === null && view.clockScan === null;
  return isFirstInput && tournament.clock.status === CLOCK_STATUS.STRUCTURE_ENDED ? RESULT_FIELD.SMALL_BLIND : null;
}

/** The key "Next level" with the next item (draft P04-A: "L6 · 300/600/600"). Before the start, it is not available. */
function nextLevelModel(tournament) {
  const next = nextItemOf(tournament);
  const isSynced = tournament.clock.status !== CLOCK_STATUS.NOT_SYNCED;
  let detail = '';
  if (next && next.kind === 'level') {
    detail = `${next.level.id} · ${formatBlinds(next.level)}`;
  } else if (next) {
    detail = `${STRUCTURE_TEXT.BREAK}, ${next.minutes} min`;
  } else if (isSynced) {
    detail = levelIdOf(levelNumberOf(tournament.level) + 1);
  }
  return { label: CLOCK_TEXT.NEXT_LEVEL, detail, isAvailable: isSynced };
}

function resultModel(scan, openedAtMs) {
  const missing = missingRequiredField(scan.values);
  const confirmError = resultConfirmError(scan.values);
  // A BB that is less than the SB is a value to examine: the mark "Check" (M2-01-R5).
  const wrongField = confirmError && missing === null ? confirmError.field : null;
  const rows = RESULT_FIELDS.map((field) => {
    const value = scan.values[field];
    return {
      field,
      label: RESULT_LABELS[field],
      text: resultFieldText(field, value),
      mark: field === wrongField ? FIELD_MARK.CHECK : (scan.marks[field] ?? null),
      requiredTag: field === missing ? REQUIRED_TAGS[field] : null,
      isFull: FULL_ROW_FIELDS.includes(field),
      isEditing: scan.editingField === field,
      editingText: scan.editingField === field ? scan.editingText : '',
      inputMode: FIELD_INPUT_MODES[field] ?? 'numeric',
    };
  });
  return {
    kind: CLOCK_PAGE_KIND.RESULT,
    title: CLOCK_TEXT.RESULT_TITLE,
    photoText: CLOCK_TEXT.PHOTO,
    photoTimeText: photoTakenText(Number.isFinite(scan.photoAtMs) ? scan.photoAtMs : openedAtMs),
    timerNote: CLOCK_TEXT.TIMER_NOTE,
    rows,
    texts: { check: CLOCK_TEXT.CHECK, fromStructure: CLOCK_TEXT.FROM_STRUCTURE, unknown: CLOCK_TEXT.UNKNOWN },
    fieldError: scan.fieldError,
    ...resultConfirmModel(scan, scan.editingText),
    confirmText: CLOCK_TEXT.CONFIRM,
    retakeText: CLOCK_TEXT.RETAKE,
    enterManuallyText: CLOCK_TEXT.ENTER_MANUALLY,
  };
}

/** The reason why the result cannot be confirmed, with the typed text of the open field as its value. */
function typedConfirmError(scan, editingText) {
  if (!scan.editingField) {
    return resultConfirmError(scan.values);
  }
  const { value, error } = readResultField(scan.editingField, editingText);
  return error ? null : resultConfirmError({ ...scan.values, [scan.editingField]: value });
}
