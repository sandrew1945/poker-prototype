/**
 * The result of the simulated scan of a structure sheet ("Poker PRD Part 1",
 * M2-10-R2 to R6; draft P04-E): an editable list of the Levels and the breaks.
 *
 * A row is { kind: "level", levelNumber, smallBlind, bigBlind, ante, minutes, checks }
 * or { kind: "break", minutes, checks }. A value that the App did not find is
 * null ("Unknown"). "checks" lists the fields with the mark "Check" (M2-10-R5).
 * The prototype has no recognition service: the sample data give the rows of
 * each image. All functions are pure.
 */
import { readTypedWholeNumber } from './amount.js';
import { deepCopy } from './data-utils.js';
import { ANTE_TYPE } from './forced-bets.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { levelIdOf } from './structure.js';

export const SHEET_ROW_KIND = Object.freeze({ LEVEL: 'level', BREAK: 'break' });

/** The fields of a row that the player can change in place. */
export const SHEET_FIELD = Object.freeze({ SMALL_BLIND: 'smallBlind', BIG_BLIND: 'bigBlind', ANTE: 'ante', MINUTES: 'minutes' });

/** The messages of the result (M2-10-R6). */
export const SHEET_TEXT = Object.freeze({
  WHOLE_NUMBER: 'Type a whole number.',
  MORE_THAN_ZERO: 'Must be more than 0.',
  MISSING_BLINDS: 'Enter the SB and the BB of each level, or delete the row.',
});

const DEFAULT_LEVEL_MINUTES = 30;
const MAX_VALUE = 999_999_999;

/**
 * Gives the rows of a sample image of a structure sheet. The second image
 * ("+ Add image") has the Levels after the first image, with two Levels of both.
 * @param {number} imageIndex - 0 for the first image
 * @returns {object[]} a copy of the rows
 */
export function sheetImageRows(imageIndex) {
  const images = SAMPLE_DATA.part1.structureSheetImages;
  return deepCopy(images[Math.min(imageIndex, images.length - 1)]);
}

/**
 * Adds the rows of one more image (M2-10-R4). A Level that the result has already stays one row.
 * @param {object[]} rows - the rows of the result
 * @param {object[]} newRows - the rows of the new image
 * @returns {object[]} the merged rows
 */
export function mergeSheetRows(rows, newRows) {
  const merged = [...rows];
  const numbers = new Set(rows.filter(isLevelRow).map((row) => row.levelNumber));
  let isAfterNewLevel = false;
  for (const row of newRows) {
    if (isLevelRow(row)) {
      isAfterNewLevel = !numbers.has(row.levelNumber);
      if (isAfterNewLevel) {
        numbers.add(row.levelNumber);
        merged.push({ ...row });
      }
    } else if (isAfterNewLevel) {
      merged.push({ ...row });
    }
  }
  return merged;
}

/**
 * Counts the rows and the marks of the result (draft P04-E: "10 levels · 1 break", "Check: 1", "Unknown: 1").
 * @param {object[]} rows - the rows
 * @returns {{ levels: number, breaks: number, checks: number, unknown: number }} the counts
 */
export function sheetSummary(rows) {
  return rows.reduce(
    (counts, row) => ({
      levels: counts.levels + (isLevelRow(row) ? 1 : 0),
      breaks: counts.breaks + (isLevelRow(row) ? 0 : 1),
      checks: counts.checks + row.checks.length,
      unknown: counts.unknown + fieldsOf(row).filter((field) => row[field] === null).length,
    }),
    { levels: 0, breaks: 0, checks: 0, unknown: 0 },
  );
}

/**
 * Gives the fields of a row that have a value or "Unknown".
 * @param {object} row - the row
 * @returns {string[]} the SHEET_FIELD values
 */
export function fieldsOf(row) {
  return isLevelRow(row) ? Object.values(SHEET_FIELD) : [SHEET_FIELD.MINUTES];
}

/**
 * Changes a value in place (M2-10-R6). The mark "Check" of the field goes. An
 * empty SB, BB, or Ante is "Unknown". A duration must be more than 0.
 * @param {object[]} rows - the rows
 * @param {number} index - the index of the row
 * @param {string} field - a SHEET_FIELD value
 * @param {string} text - the typed text
 * @returns {{ rows: object[], error: string | null }} the new rows, or the same rows with the message
 */
export function editSheetValue(rows, index, field, text) {
  const row = rows[index];
  if (!row || !fieldsOf(row).includes(field)) {
    return { rows, error: null };
  }
  const trimmed = String(text ?? '').trim();
  const value = trimmed === '' ? null : readTypedWholeNumber(trimmed);
  if (trimmed !== '' && (value === null || value > MAX_VALUE)) {
    return { rows, error: SHEET_TEXT.WHOLE_NUMBER };
  }
  if (field === SHEET_FIELD.MINUTES && (value === null || value <= 0)) {
    return { rows, error: SHEET_TEXT.MORE_THAN_ZERO };
  }
  const changed = { ...row, [field]: value, checks: row.checks.filter((check) => check !== field) };
  return { rows: rows.map((candidate, position) => (position === index ? changed : candidate)), error: null };
}

/**
 * Deletes a row (the key "×" of the row).
 * @param {object[]} rows - the rows
 * @param {number} index - the index of the row
 * @returns {object[]} the new rows
 */
export function deleteSheetRow(rows, index) {
  return rows.filter((_, position) => position !== index);
}

/**
 * Adds a Level row after the last row ("+ Add row"). Its blinds are "Unknown";
 * its duration is the duration of the last Level.
 * @param {object[]} rows - the rows
 * @returns {object[]} the new rows
 */
export function addSheetRow(rows) {
  const levels = rows.filter(isLevelRow);
  const last = levels.at(-1);
  const levelNumber = levels.length === 0 ? 1 : Math.max(...levels.map((row) => row.levelNumber)) + 1;
  const minutes = last ? last.minutes : DEFAULT_LEVEL_MINUTES;
  return [...rows, { kind: SHEET_ROW_KIND.LEVEL, levelNumber, smallBlind: null, bigBlind: null, ante: null, minutes, checks: [] }];
}

/**
 * Tells if the player can use the result: each Level has an SB and a BB (M2-10-R6).
 * @param {object[]} rows - the rows
 * @returns {boolean} true if "Use this structure" is available
 */
export function canUseSheet(rows) {
  const levels = rows.filter(isLevelRow);
  return levels.length > 0 && levels.every((row) => row.smallBlind !== null && row.bigBlind !== null);
}

/**
 * Makes a structure from the rows. An "Unknown" Ante gets the preset value: the
 * BB with the type "BB Ante" (M2-03-R4, M2-04-R9). With "Each player", it stays not known.
 * A break before the first Level is not used.
 * @param {object[]} rows - the rows; canUseSheet() is true
 * @param {string} [anteType] - the ANTE_TYPE value of the tournament
 * @returns {object} the structure
 */
export function structureOfSheet(rows, anteType = ANTE_TYPE.BB_ANTE) {
  const presetAnteOf = (row) => (anteType === ANTE_TYPE.EACH_PLAYER ? null : row.bigBlind);
  const levels = [];
  const breaks = [];
  for (const row of rows) {
    if (isLevelRow(row)) {
      levels.push({
        id: levelIdOf(row.levelNumber),
        smallBlind: row.smallBlind,
        bigBlind: row.bigBlind,
        ante: row.ante ?? presetAnteOf(row),
        minutes: row.minutes,
      });
    } else if (levels.length > 0 && !breaks.some((item) => item.afterLevelId === levels.at(-1).id)) {
      breaks.push({ afterLevelId: levels.at(-1).id, minutes: row.minutes });
    }
  }
  return { levelMinutes: levels.length > 0 ? levels[0].minutes : DEFAULT_LEVEL_MINUTES, levels, breaks };
}

function isLevelRow(row) {
  return row.kind === SHEET_ROW_KIND.LEVEL;
}
