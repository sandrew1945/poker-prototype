/**
 * The English texts of the page P04 (Clock and structure). The texts come
 * from the tables of the texts below the new drafts P04-clock-sync-v2-1 to -4
 * and P04-structure-v2-1 to -6 ("Poker PRD Part 1", section 7.3). The drafts
 * give no text for some messages and for the simulated system pages; the cards
 * POKER-31 and POKER-70 record these texts. All functions are pure.
 */
import { formatBlinds } from './amount.js';
import { MILESTONE } from './milestones.js';

/** The number of the new Levels that a preview shows (draft P04-V: "L8 becomes L7, L9 becomes L8, ..."). */
const PREVIEW_LEVELS = 2;

export const CLOCK_TEXT = Object.freeze({
  TITLE: 'Clock and structure',
  SEGMENT_CLOCK: 'Clock sync',
  SEGMENT_STRUCTURE: 'Structure',
  SCAN_LABEL: 'Scan the clock',
  CAMERA_HINT: 'Point at the tournament clock',
  SHUTTER: 'Shutter',
  MANUAL_LABEL: 'Enter manually',
  LEVEL: 'Level',
  LEVEL_DOWN: '–',
  LEVEL_UP: '+',
  TIME_LEFT_FIELD: 'Time left (mm:ss)',
  TIME_PLACEHOLDER: 'mm:ss',
  SMALL_BLIND: 'SB',
  BIG_BLIND: 'BB',
  ANTE: 'Ante',
  CONFIRM: 'Confirm and start timer',
  NEXT_LEVEL: 'Next level',
  READING: 'Reading the clock…',
  PHOTO: 'Photo',
  ENTER_MANUALLY: 'Enter manually',
  RESULT_TITLE: 'Clock result',
  TIMER_NOTE: 'The timer counts from this time.',
  FROM_STRUCTURE: 'From structure',
  CHECK: 'Check',
  UNKNOWN: 'Unknown',
  RETAKE: 'Retake',
  SUGGESTED_NOTE: 'Suggested value. You can change it.',
  SUGGESTED_BIG_BLIND_TAG: '2 × SB',
  PRESET_ANTE_TAG: '= BB',
  EACH_PLAYER_NOTE: 'Each player: type the Ante.',
  OLD_SCAN_LINES: Object.freeze(['The scan is older than your input.', 'The App did not use it.']),
  NO_NETWORK_TITLE: 'No network',
  NO_NETWORK_LINES: Object.freeze(['The clock scan is not available.', 'Enter the values manually.']),
  FAILED_TITLE: 'The scan failed',
  FAILED_LINES: Object.freeze(['The App kept the values that it found.', 'Scan again, or enter the other values.']),
  NO_CAMERA_TITLE: 'No camera access',
  NO_CAMERA_LINES: Object.freeze(['The clock scan needs the camera.', 'Enter the values manually.']),
  BREAK: 'Break',
});

/** The labels of the fields of the result (draft P04-B). */
export const RESULT_LABELS = Object.freeze({
  levelNumber: 'Level',
  timeLeftMs: 'Time left',
  smallBlind: 'SB',
  bigBlind: 'BB',
  ante: 'Ante',
  nextBlinds: 'Next blinds',
  averageStack: 'Average stack',
  playersLeft: 'Players left',
  entries: 'Entries',
  placesPaid: 'Places paid',
  nextBreakMs: 'Next break',
});

/** The tag of a necessary field that is "Unknown" (draft P04-K: "Enter the BB"). */
export const REQUIRED_TAGS = Object.freeze({ smallBlind: 'Enter the SB', bigBlind: 'Enter the BB' });

export const STRUCTURE_TEXT = Object.freeze({
  SOURCE: 'Source',
  SOURCE_NAMES: Object.freeze({ default: 'Default structure', sheet: 'Structure sheet', past: 'Past tournament' }),
  CUSTOM_NAMES: Object.freeze({
    default: 'Custom (changed from the default)',
    sheet: 'Custom (changed from the structure sheet)',
    past: 'Custom (changed from a past tournament)',
  }),
  DEFAULT_NOTE: 'The default structure is not the official structure.',
  SCAN_SHEET: 'Scan sheet',
  CHOOSE_IMAGE: 'Choose image',
  USE_PAST: 'Use a past structure',
  COLUMNS: Object.freeze(['Level', 'SB', 'BB', 'Ante', 'Min']),
  NOW: 'Now',
  UNKNOWN: 'Unknown',
  BREAK: 'Break',
  ADD_LEVEL: '+ Level',
  ADD_BREAK: '+ Break',
  SAME_DURATION: 'Same duration',
  MILESTONES: 'Milestones',
  REGISTRATION_CLOSES: 'Registration closes',
  NOT_SET: 'Not set',
  EDIT: 'Edit',
  NOT_RECORDED: 'Not recorded',
  NOT_LATER: 'Not later than this time',
  CHANGE_LOG: 'Change log',
  DURATION: 'Duration (min)',
  SAVE: 'Save',
  CANCEL: 'Cancel',
  CLOSE: 'Close',
  APPLY: 'Apply',
  CHANGE_OF_STRUCTURE: 'Change of the structure',
  ADD_BEFORE: 'Add a level before',
  DELETE: 'Delete this level',
  DELETE_LATER: 'Delete this level and all later levels',
  THIS_TOURNAMENT_ONLY: 'Changes apply to this tournament only.',
  HANDS_DO_NOT_CHANGE: 'Hands that you recorded do not change.',
  VALUES_DO_NOT_CHANGE: 'Blinds, durations, and breaks do not change.',
  CURRENT_LEVEL_TITLE: 'Confirm the Level now',
  CONFIRM: 'Confirm',
  LOG_NOTE: 'Each change shows the numbers from before the change.',
  ADD_BREAK_TITLE: 'Add a break',
  AFTER: 'After',
  DELETE_BREAK: 'Delete this break',
  SAME_DURATION_FIELD: 'Duration of each later level (min)',
  TIME_FIELD: 'Time (hh:mm)',
  NO_NETWORK_TITLE: 'No network',
  SHEET_NO_NETWORK_LINES: Object.freeze(['The structure sheet scan is not available.', 'Use a past structure, or change the levels.']),
  SHEET_TITLE: 'Structure sheet',
  SHEET_IMAGE: 'Sheet',
  READING_SHEET: 'Reading the structure sheet…',
  LEAVE_NOTE: 'You can leave this page.',
  NO_CHANGE_NOTE: 'The structure does not change until you confirm.',
  SHEET_RESULT_TITLE: 'Structure sheet result',
  ADD_IMAGE: '+ Add image',
  ADD_ROW: '+ Add row',
  USE_THIS: 'Use this structure',
  DISCARD: 'Discard',
  DELETE_ROW: 'Delete this row',
  PAST_LIST_LABEL: 'Your tournaments with a structure',
  PAST_KINDS: Object.freeze({ sheet: 'Structure sheet', changed: 'Custom' }),
  PAST_NOTES: Object.freeze(['The App copies the structure of the tournament.', 'The past tournament does not change.']),
  NO_PAST: 'No past tournament has a structure sheet or a custom structure.',
  NO_CHANGES: 'No changes yet.',
  DELETED: 'Deleted',
  CAMERA_TOOL: 'Simulated camera of the phone',
  CAMERA_HINT: 'Point at the structure sheet',
  PICKER_TOOL: 'Simulated photo library of the phone',
  SAMPLE_IMAGE: 'Photo of a structure sheet',
});

/** The titles of the panel of the time of a milestone. */
export const MILESTONE_TITLES = Object.freeze({
  [MILESTONE.REGISTRATION]: 'Registration closed',
  [MILESTONE.IN_THE_MONEY]: 'In the money',
});

/**
 * Formats the time of a photo, for example "Photo taken at 14:32:05" (M2-01-R3).
 * @param {number} timeMs - the time stamp
 * @returns {string} the text
 */
export function photoTakenText(timeMs) {
  const date = new Date(timeMs);
  const parts = [date.getHours(), date.getMinutes(), date.getSeconds()].map((part) => String(part).padStart(2, '0'));
  return `Photo taken at ${parts.join(':')}`;
}

/**
 * Gives the title of the edit of a Level: "Edit L7", "New L7" for a new Level before L7 (draft P04-Y), or "Add L11"
 * for "+ Level".
 * @param {{ levelId: string | null, beforeLevelId: string | null }} levelEdit - the edit (clock-view.js)
 * @param {string} lastNewId - the ID of a new last Level
 * @returns {string} the title
 */
export function levelEditTitle({ levelId, beforeLevelId }, lastNewId) {
  if (levelId !== null) {
    return `Edit ${levelId}`;
  }
  return beforeLevelId === null ? `Add ${lastNewId}` : `New ${beforeLevelId}`;
}

/**
 * Gives the preview of the new numbers (M2-06-R2; draft P04-V).
 * @param {{ from: string, to: string }[]} newNumbers - the old and the new IDs (newNumbersOf() in structure-edit.js)
 * @returns {string} for example "Preview: L8 becomes L7, L9 becomes L8, ..."
 */
export function previewText(newNumbers) {
  if (newNumbers.length === 0) {
    return 'Preview: the numbers of the levels do not change.';
  }
  const parts = newNumbers.slice(0, PREVIEW_LEVELS).map(({ from, to }) => `${from} becomes ${to}`);
  return `Preview: ${parts.join(', ')}${newNumbers.length > PREVIEW_LEVELS ? ', ...' : ''}`;
}

/**
 * Gives the position of a new Level (draft P04-Y), for example "After the break, before 400/800/800".
 * @param {{ isAfterBreak: boolean, levelBefore: object | null, levelAfter: object }} position - the Levels before and
 *   after the new Level, and if a break is before it
 * @returns {string} the text
 */
export function newLevelPositionText({ isAfterBreak, levelBefore, levelAfter }) {
  const nextBlinds = formatBlinds(levelAfter);
  if (levelBefore === null) {
    return `Before ${nextBlinds}`;
  }
  return `After ${isAfterBreak ? 'the break' : formatBlinds(levelBefore)}, before ${nextBlinds}`;
}

/**
 * The note that a change of a later Level does not start the clock again (M2-05-R10).
 * @param {string | null} levelId - the Level now, or null during a break
 * @returns {string} for example "The clock of L5 does not start again."
 */
export function clockContinuesText(levelId) {
  return `The clock of ${levelId ?? 'the break'} does not start again.`;
}

/**
 * Gives the text of an item for "Registration closes", for example "End of L4".
 * @param {{ kind: string, levelId: string }} item - a Level or a break
 * @returns {string} the text
 */
export function endOfItemText(item) {
  return item.kind === 'break' ? `End of the break after ${item.levelId}` : `End of ${item.levelId}`;
}

/**
 * Counts the changes of the change log, for example "3 changes".
 * @param {number} count - the number of entries
 * @returns {string} the text
 */
export function changesCountText(count) {
  return count === 1 ? '1 change' : `${count} changes`;
}

/**
 * The summary of a structure sheet result, for example "10 levels · 1 break".
 * @param {{ levels: number, breaks: number }} summary - the counts
 * @returns {string} the text
 */
export function sheetSummaryText({ levels, breaks }) {
  const levelText = levels === 1 ? '1 level' : `${levels} levels`;
  const breakText = breaks === 1 ? '1 break' : `${breaks} breaks`;
  return `${levelText} · ${breakText}`;
}

/**
 * The text of the source of a copied structure (draft P04-S).
 * @param {string} name - the name of the past tournament
 * @param {string} date - its date
 * @returns {string} for example "Copied from Main Event Day 1 (2026-11-16)"
 */
export function copiedFromText(name, date) {
  return `Copied from ${name} (${date})`;
}

/**
 * The note of "Same duration" (draft P04-P).
 * @param {string} levelId - the first later Level
 * @returns {string} for example "For L6 and all later levels. Breaks do not change."
 */
export function sameDurationNote(levelId) {
  return `For ${levelId} and all later levels. Breaks do not change.`;
}
