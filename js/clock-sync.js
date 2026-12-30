/**
 * The clock sync of the page P04 ("Poker PRD Part 1", M2-01 to M2-03, M2-09;
 * drafts P04-clock-sync-v2-1 to -4): the simulated scan of the tournament
 * clock, the fields of the result, and the manual input.
 *
 * The prototype has no camera and no recognition service. The condition
 * "Clock scan" gives the result of a scan: the sample result of the drafts,
 * the result with an unknown BB, a failed scan, or no camera access.
 *
 * A value that the App does not know is null ("Unknown"). The App does not
 * make up a value (M2-01-R4). The preset "Ante = BB" is only for the type
 * "BB Ante": with "Each player", an empty Ante is not known (M2-03-R4, P1-Q38).
 * All functions are pure.
 */
import { formatBlinds, formatChips, readTypedWholeNumber } from './amount.js';
import { currentLevelNumber, formatTimeLeft, MS_PER_MINUTE, SYNC_METHOD, timeLeftMs } from './clock.js';
import { CLOCK_SCAN } from './conditions.js';
import { ANTE_TYPE, anteTypeOf } from './forced-bets.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { blindsOf, findLevel, hasLevel, levelIdOf, levelMinutesOf, levelNumberOf } from './structure.js';
import { CLOCK_STATUS } from './tournament-status.js';

/** The values of the condition "Clock scan" (conditions.js). */
export const SCAN_OUTCOME = CLOCK_SCAN;

/** The fields of the result of a scan, in the order of the draft P04-B. */
export const RESULT_FIELD = Object.freeze({
  LEVEL: 'levelNumber',
  TIME_LEFT: 'timeLeftMs',
  SMALL_BLIND: 'smallBlind',
  BIG_BLIND: 'bigBlind',
  ANTE: 'ante',
  NEXT_BLINDS: 'nextBlinds',
  AVERAGE_STACK: 'averageStack',
  PLAYERS_LEFT: 'playersLeft',
  ENTRIES: 'entries',
  PLACES_PAID: 'placesPaid',
  NEXT_BREAK: 'nextBreakMs',
});

export const RESULT_FIELDS = Object.freeze(Object.values(RESULT_FIELD));

/** The marks of a field of the result (M2-01-R5, M2-02-R4, R13). */
export const FIELD_MARK = Object.freeze({ CHECK: 'check', FROM_STRUCTURE: 'fromStructure' });

/** The messages of a typed value of the clock sync. */
export const SYNC_CHECK_TEXT = Object.freeze({
  WHOLE_NUMBER: 'Type a whole number.',
  TIME: 'Type the time as mm:ss, for example 12:34.',
  BLINDS: 'Type the blinds as SB/BB/Ante, for example 300/600/600.',
  BIG_BLIND_LESS: 'BB must not be less than SB.',
});

/** The fields that a confirmation needs (M2-02-R5, M2-03-R2). */
export const REQUIRED_FIELD_TEXT = Object.freeze({
  [RESULT_FIELD.SMALL_BLIND]: 'Enter the SB. Then confirm.',
  [RESULT_FIELD.BIG_BLIND]: 'Enter the BB. Then confirm.',
});

const TIME_FIELDS = Object.freeze([RESULT_FIELD.TIME_LEFT, RESULT_FIELD.NEXT_BREAK]);
/** The fields of the result that must be more than 0, as in the manual input and the edit of a Level (M2-05-R5). */
const POSITIVE_FIELDS = Object.freeze([RESULT_FIELD.LEVEL, RESULT_FIELD.SMALL_BLIND, RESULT_FIELD.BIG_BLIND]);
const MAX_CHIPS = 999_999_999;
const MAX_TIME_MINUTES = 999;
const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
/** The BB that the App suggests is 2 × SB; the preset Ante is the BB (M2-03-R4, P1-C7). */
const BIG_BLIND_FACTOR = 2;

// ---- Scan ------------------------------------------------------------------

/**
 * Gives the result of the simulated scan (drafts P04-B, P04-K, P04-H). An Ante
 * that is not on the photo comes from the structure with the mark "From
 * structure" (M2-02-R13). The blinds of the next Level have the mark "Check".
 * @param {string} outcome - a SCAN_OUTCOME value
 * @param {object} structure - the structure of the tournament
 * @returns {{ values: object, marks: Record<string, string> }} the values (null: Unknown) and the marks
 */
export function scanResult(outcome, structure) {
  const sample = SAMPLE_DATA.part1.clockScan;
  const levelId = levelIdOf(sample.levelNumber);
  const values = {
    levelNumber: sample.levelNumber,
    timeLeftMs: readTimeText(sample.timeLeft),
    smallBlind: sample.smallBlind,
    bigBlind: sample.bigBlind,
    ante: hasLevel(structure, levelId) ? findLevel(structure, levelId).ante : null,
    nextBlinds: { ...sample.nextBlinds },
    averageStack: sample.averageStack,
    playersLeft: sample.playersLeft,
    entries: sample.entries,
    placesPaid: sample.placesPaid,
    nextBreakMs: readTimeText(sample.nextBreak),
  };
  const marks = { [RESULT_FIELD.NEXT_BLINDS]: FIELD_MARK.CHECK };
  if (values.ante !== null) {
    marks[RESULT_FIELD.ANTE] = FIELD_MARK.FROM_STRUCTURE;
  }
  if (outcome === SCAN_OUTCOME.UNKNOWN_BB) {
    // Draft P04-K: the BB, the places paid, and the next break are not on the photo.
    return { values: { ...values, bigBlind: null, placesPaid: null, nextBreakMs: null }, marks };
  }
  if (outcome === SCAN_OUTCOME.FAILED) {
    // Draft P04-H: the App found the Level and the blinds, and not the time left.
    return { values: { ...values, timeLeftMs: null }, marks };
  }
  return { values, marks };
}

/**
 * Reads a typed value of a field of the result (draft P04-J). An empty text is "Unknown".
 * @param {string} field - a RESULT_FIELD value
 * @param {string} text - the typed text
 * @param {string} [anteType] - an ANTE_TYPE value: the preset of the Ante of the next blinds comes from it
 * @returns {{ value: unknown, error: string | null }} the value (null: Unknown), or the message
 */
export function readResultField(field, text, anteType = ANTE_TYPE.BB_ANTE) {
  const trimmed = String(text ?? '').trim();
  if (trimmed === '') {
    return { value: null, error: null };
  }
  if (TIME_FIELDS.includes(field)) {
    const value = readTimeText(trimmed);
    return value === null ? { value: null, error: SYNC_CHECK_TEXT.TIME } : { value, error: null };
  }
  if (field === RESULT_FIELD.NEXT_BLINDS) {
    return readNextBlinds(trimmed, anteType);
  }
  const value = readWholeNumber(trimmed);
  const isValid = value !== null && (!POSITIVE_FIELDS.includes(field) || value >= 1);
  return isValid ? { value, error: null } : { value: null, error: SYNC_CHECK_TEXT.WHOLE_NUMBER };
}

/**
 * Gives the text of a value of the result, for example "12:34", "31,200", or "300/600/600".
 * @param {string} field - a RESULT_FIELD value
 * @param {unknown} value - the value, or null
 * @returns {string | null} the text, or null for "Unknown"
 */
export function resultFieldText(field, value) {
  if (value === null || value === undefined) {
    return null;
  }
  if (TIME_FIELDS.includes(field)) {
    return formatTimeLeft(value);
  }
  if (field === RESULT_FIELD.NEXT_BLINDS) {
    return formatBlinds(value);
  }
  return field === RESULT_FIELD.LEVEL ? String(value) : formatChips(value);
}

/**
 * Gives the text of a value in the box of the edit (draft P04-J): no thousands separators.
 * @param {string} field - a RESULT_FIELD value
 * @param {unknown} value - the value, or null
 * @returns {string} the text, or "" for "Unknown"
 */
export function resultFieldInputText(field, value) {
  if (value === null || value === undefined) {
    return '';
  }
  if (TIME_FIELDS.includes(field)) {
    return formatTimeLeft(value);
  }
  if (field === RESULT_FIELD.NEXT_BLINDS) {
    return [value.smallBlind, value.bigBlind, value.ante].filter((part) => part !== null).join('/');
  }
  return String(value);
}

/**
 * Gives the first field that the confirmation needs and that is "Unknown" (M2-02-R5).
 * @param {object} values - the values of the result
 * @returns {string | null} a RESULT_FIELD value, or null if the result can be confirmed
 */
export function missingRequiredField(values) {
  if (values.smallBlind === null) {
    return RESULT_FIELD.SMALL_BLIND;
  }
  return values.bigBlind === null ? RESULT_FIELD.BIG_BLIND : null;
}

/**
 * Gives the reason why the result cannot be confirmed: a missing SB or BB (M2-02-R5), or a BB that is
 * less than the SB. A confirmed result changes the Level of the structure (M2-02-R7), so it obeys the
 * rule of the manual input and of the edit of a Level (M2-05-R5).
 * @param {object} values - the values of the result
 * @returns {{ field: string, text: string } | null} the field and the message, or null if the result can be confirmed
 */
export function resultConfirmError(values) {
  const missing = missingRequiredField(values);
  if (missing !== null) {
    return { field: missing, text: REQUIRED_FIELD_TEXT[missing] };
  }
  return values.bigBlind < values.smallBlind ? { field: RESULT_FIELD.BIG_BLIND, text: SYNC_CHECK_TEXT.BIG_BLIND_LESS } : null;
}

/**
 * Makes the clock sync of a confirmed scan result (M2-02-R6). The countdown counts
 * from the time of the photo (M2-01-R3). An unknown Level is the current Level.
 * An unknown Ante gets the preset value (M2-03-R4).
 * @param {object} tournament - the tournament
 * @param {{ values: object, photoAtMs: number }} scan - the result and the time of the photo
 * @returns {object} the sync for applyClockSync()
 */
export function scanSync(tournament, { values, photoAtMs }) {
  return {
    method: SYNC_METHOD.SCAN,
    levelNumber: values.levelNumber ?? Math.max(currentLevelNumber(tournament), 1),
    blinds: { smallBlind: values.smallBlind, bigBlind: values.bigBlind, ante: values.ante ?? presetAnte(values.bigBlind, anteTypeOf(tournament)) },
    timeLeftMs: values.timeLeftMs,
    countsFromMs: photoAtMs,
    nextBlinds: values.nextBlinds,
    stats: {
      averageStack: values.averageStack,
      playersLeft: values.playersLeft,
      entries: values.entries,
      placesPaid: values.placesPaid,
      nextBreakMs: values.nextBreakMs,
    },
  };
}

// ---- Manual input ------------------------------------------------------------

/**
 * Makes the texts of the manual input for a Level (M2-03-R3 to R5; drafts P04-A and P04-L).
 * - The default Level is the current Level, or 1 before the start (R5). During a break, it is the Level after the
 *   break. After the end of the structure, it is the Level after the last one (M2-08-R13; draft P04-AB).
 * - A Level of the structure fills in its SB, BB, and Ante (R3). For a Level that is not in
 *   the structure, the boxes are empty: the App suggests the BB and the Ante after the SB (R4). With the type
 *   "Each player", the App does not suggest an Ante (draft P04-AC).
 * - The time left is the time left now for the current Level, and the full duration for a
 *   different Level of the structure. It is empty for a Level that is not in the structure.
 * @param {object} tournament - the tournament
 * @param {number | null} levelNumber - the Level, or null for the default Level
 * @param {number} nowMs - the present time
 * @param {object | null} [found] - the values that a failed scan found (M2-01-R8), or null
 * @returns {object} the form: { levelNumber, timeText, prefilledTimeText, smallBlindText, bigBlindText, anteText,
 *   isBigBlindSuggested, isAnteSuggested }
 */
export function manualFormFor(tournament, levelNumber, nowMs, found = null) {
  const number = levelNumber ?? found?.levelNumber ?? defaultLevelNumber(tournament);
  const levelId = levelIdOf(number);
  const timeText = defaultTimeText(tournament, number, nowMs);
  const base = { levelNumber: number, timeText, prefilledTimeText: timeText };
  if (found) {
    return {
      ...base,
      timeText: found.timeLeftMs === null ? '' : formatTimeLeft(found.timeLeftMs),
      prefilledTimeText: null,
      smallBlindText: numberText(found.smallBlind),
      bigBlindText: numberText(found.bigBlind),
      anteText: numberText(found.ante),
      isBigBlindSuggested: false,
      isAnteSuggested: false,
    };
  }
  if (hasLevel(tournament.structure, levelId)) {
    const blinds = blindsOf(findLevel(tournament.structure, levelId));
    return {
      ...base,
      smallBlindText: String(blinds.smallBlind),
      bigBlindText: String(blinds.bigBlind),
      anteText: numberText(blinds.ante),
      isBigBlindSuggested: false,
      isAnteSuggested: false,
    };
  }
  const isAnteSuggested = anteTypeOf(tournament) === ANTE_TYPE.BB_ANTE;
  return { ...base, smallBlindText: '', bigBlindText: '', anteText: '', isBigBlindSuggested: true, isAnteSuggested };
}

/**
 * Gives the values that the App suggests after a typed SB or BB (M2-03-R4): the BB is
 * 2 × SB, and the Ante is the BB. A value that the player typed stays.
 * @param {{ smallBlindText: string, bigBlindText: string, anteText: string, isBigBlindSuggested: boolean,
 *   isAnteSuggested: boolean }} form - the texts and which boxes have a suggested value
 * @returns {{ bigBlindText: string, anteText: string }} the texts of the BB and the Ante
 */
export function suggestedTexts(form) {
  const smallBlind = readWholeNumber(form.smallBlindText);
  const bigBlindText = form.isBigBlindSuggested ? (smallBlind === null ? '' : String(smallBlind * BIG_BLIND_FACTOR)) : form.bigBlindText;
  const anteText = form.isAnteSuggested ? bigBlindText : form.anteText;
  return { bigBlindText, anteText };
}

/**
 * Checks the manual input and makes its clock sync (M2-03-R2, R8; A5). SB and BB are
 * necessary. An empty Ante gets the preset value (the BB), or it is not known
 * with the type "Each player" (P1-Q38). An empty time left
 * is not known: the countdown shows "--:--" (R7). If the Level and the time left are
 * the values that the page showed for the current Level, the countdown continues.
 * @param {object} form - the texts of the form
 * @param {number} nowMs - the time of the confirmation
 * @param {string} [anteType] - an ANTE_TYPE value
 * @returns {{ sync: object | null, error: { field: string, text: string } | null }} the sync, or the first message
 */
export function checkManualForm(form, nowMs, anteType = ANTE_TYPE.BB_ANTE) {
  const smallBlind = readWholeNumber(form.smallBlindText);
  const bigBlind = readWholeNumber(form.bigBlindText);
  const anteText = String(form.anteText ?? '').trim();
  const ante = anteText === '' ? presetAnte(bigBlind, anteType) : readWholeNumber(anteText);
  const timeText = String(form.timeText ?? '').trim();
  const timeLeft = timeText === '' ? null : readTimeText(timeText);
  const error = manualError({ form, smallBlind, bigBlind, ante, anteText, timeText, timeLeft });
  if (error) {
    return { sync: null, error };
  }
  return {
    sync: {
      method: SYNC_METHOD.MANUAL,
      levelNumber: form.levelNumber,
      blinds: { smallBlind, bigBlind, ante },
      timeLeftMs: timeLeft,
      countsFromMs: nowMs,
      // applyClockSync() keeps the countdown only for the current Level.
      keepsTimer: form.prefilledTimeText !== null && timeText === form.prefilledTimeText,
    },
    error: null,
  };
}

/**
 * Reads a time left that the player typed: "12:34", "12.34", "1234" (mm ss), or "12" (minutes).
 * @param {string} text - the typed text
 * @returns {number | null} the milliseconds, or null if the text is not a time
 */
export function readTimeText(text) {
  const trimmed = String(text ?? '').trim();
  let minutes;
  let seconds;
  const parts = /^(\d{1,3})[:.](\d{2})$/.exec(trimmed);
  if (parts) {
    [minutes, seconds] = [Number(parts[1]), Number(parts[2])];
  } else if (/^\d{3,5}$/.test(trimmed)) {
    [minutes, seconds] = [Number(trimmed.slice(0, -2)), Number(trimmed.slice(-2))];
  } else if (/^\d{1,2}$/.test(trimmed)) {
    [minutes, seconds] = [Number(trimmed), 0];
  } else {
    return null;
  }
  if (seconds >= SECONDS_PER_MINUTE || minutes > MAX_TIME_MINUTES) {
    return null;
  }
  return (minutes * SECONDS_PER_MINUTE + seconds) * MS_PER_SECOND;
}

// ---- Helpers -------------------------------------------------------------------

/** The preset of an Ante that the player did not give: the BB, or null (not known) with "Each player". */
function presetAnte(bigBlind, anteType) {
  return anteType === ANTE_TYPE.EACH_PLAYER ? null : bigBlind;
}

function defaultLevelNumber(tournament) {
  const { status, nextLevelId } = tournament.clock;
  if (status === CLOCK_STATUS.NOT_SYNCED) {
    return 1;
  }
  if (status === CLOCK_STATUS.BREAK && nextLevelId) {
    return levelNumberOf(nextLevelId);
  }
  const current = levelNumberOf(tournament.level);
  return status === CLOCK_STATUS.STRUCTURE_ENDED ? current + 1 : current;
}

function defaultTimeText(tournament, levelNumber, nowMs) {
  const { status } = tournament.clock;
  const isLevelNow = status === CLOCK_STATUS.RUNNING || status === CLOCK_STATUS.STRUCTURE_ENDED;
  if (isLevelNow && levelNumberOf(tournament.level) === levelNumber) {
    const left = timeLeftMs(tournament.clock, nowMs);
    return left === null ? '' : formatTimeLeft(left);
  }
  const levelId = levelIdOf(levelNumber);
  if (!hasLevel(tournament.structure, levelId)) {
    return '';
  }
  const minutes = levelMinutesOf(tournament.structure, findLevel(tournament.structure, levelId));
  return formatTimeLeft(minutes * MS_PER_MINUTE);
}

function manualError({ form, smallBlind, bigBlind, ante, anteText, timeText, timeLeft }) {
  if (String(form.smallBlindText ?? '').trim() === '') {
    return { field: RESULT_FIELD.SMALL_BLIND, text: REQUIRED_FIELD_TEXT[RESULT_FIELD.SMALL_BLIND] };
  }
  if (smallBlind === null || smallBlind === 0) {
    return { field: RESULT_FIELD.SMALL_BLIND, text: SYNC_CHECK_TEXT.WHOLE_NUMBER };
  }
  if (String(form.bigBlindText ?? '').trim() === '') {
    return { field: RESULT_FIELD.BIG_BLIND, text: REQUIRED_FIELD_TEXT[RESULT_FIELD.BIG_BLIND] };
  }
  if (bigBlind === null || bigBlind === 0) {
    return { field: RESULT_FIELD.BIG_BLIND, text: SYNC_CHECK_TEXT.WHOLE_NUMBER };
  }
  if (bigBlind < smallBlind) {
    return { field: RESULT_FIELD.BIG_BLIND, text: SYNC_CHECK_TEXT.BIG_BLIND_LESS };
  }
  if (anteText !== '' && ante === null) {
    return { field: RESULT_FIELD.ANTE, text: SYNC_CHECK_TEXT.WHOLE_NUMBER };
  }
  if (timeText !== '' && timeLeft === null) {
    return { field: RESULT_FIELD.TIME_LEFT, text: SYNC_CHECK_TEXT.TIME };
  }
  return null;
}

function readWholeNumber(text) {
  const value = readTypedWholeNumber(text);
  return value !== null && value <= MAX_CHIPS ? value : null;
}

function readBlindsText(text, anteType) {
  const parts = text.split('/').map((part) => readWholeNumber(part));
  if (parts.length < 2 || parts.length > 3 || parts.some((part) => part === null)) {
    return null;
  }
  const [smallBlind, bigBlind, ante = presetAnte(bigBlind, anteType)] = parts;
  return { smallBlind, bigBlind, ante };
}

/** The next blinds go into the next Level of the structure (M2-02-R8), so they obey the rules of a Level (M2-05-R5). */
function readNextBlinds(text, anteType) {
  const value = readBlindsText(text, anteType);
  if (value === null || value.smallBlind === 0 || value.bigBlind === 0) {
    return { value: null, error: SYNC_CHECK_TEXT.BLINDS };
  }
  if (value.bigBlind < value.smallBlind) {
    return { value: null, error: SYNC_CHECK_TEXT.BIG_BLIND_LESS };
  }
  return { value, error: null };
}

function numberText(value) {
  return value === null || value === undefined ? '' : String(value);
}
