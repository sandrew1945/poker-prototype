/**
 * The changes of the structure of the tournament in progress ("Poker PRD
 * Part 1", M2-05, M2-06, and M2-10-R8 and R11; drafts P04-structure-v2-1 to -4).
 *
 * - A Level that is over is read-only. The current Level changes only with a
 *   clock sync (M2-05-R4). The player changes, adds, skips, and deletes the
 *   later Levels and breaks (M2-05-R2, M2-06-R1, R2).
 * - A skipped or deleted Level goes out of the structure. Its entry in the
 *   change log has the mark "Skipped" or "Deleted" (M2-06-R6). A break after
 *   such a Level stays in its place: it goes after the Level before.
 * - Each change adds an entry to the change log (M2-05-R7, M2-06-R4). The
 *   change is only for this tournament; the default structure does not change
 *   (M2-04-R8, M2-06-R9). The records do not change (M2-05-R6).
 * - A structure sheet or the structure of a past tournament replaces the
 *   current and later Levels. The current Level keeps its number and its time
 *   left, and gets the blinds of the Level with the same number (M2-10-R8).
 *
 * The tournament has "structureSource" ({ kind, copiedFromName, copiedFromDate })
 * and "isStructureChanged" (the player changed the structure). All functions are pure.
 */
import { blindsText, CHANGE_MARK, withChangeLogEntry } from './change-log.js';
import { currentLevelNumber } from './clock.js';
import { deepCopy } from './data-utils.js';
import {
  blindsOf, breakAfter, hasLevel, ITEM_KIND, levelAfterNumber, levelIdOf, levelMinutesOf, levelNumberOf, structureItems,
} from './structure.js';
import { CLOCK_STATUS } from './tournament-status.js';

/** The source of a structure (M2-04-R3, M2-10-R8, R11). */
export const SOURCE_KIND = Object.freeze({ DEFAULT: 'default', SHEET: 'sheet', PAST: 'past' });

/** The state of an item of the structure for the page: over (gray), now ("Now"), or later. */
export const ITEM_STATE = Object.freeze({ OVER: 'over', NOW: 'now', LATER: 'later' });

/** The upper limits of a typed value of the structure. */
const MAX_CHIPS = 999_999_999;
const MAX_MINUTES = 999;

/** The messages of the check of a Level or a break (draft P04-Q). */
export const LEVEL_CHECK_TEXT = Object.freeze({
  BIG_BLIND_LESS: 'BB must not be less than SB.',
  MORE_THAN_ZERO: 'Must be more than 0.',
  WHOLE_NUMBER: 'Type a whole number.',
});

/**
 * Gives the source of the structure of a tournament.
 * @param {object} tournament - the tournament
 * @returns {{ kind: string, copiedFromName: string | null, copiedFromDate: string | null }} the source
 */
export function structureSourceOf(tournament) {
  const source = tournament.structureSource;
  return source && Object.values(SOURCE_KIND).includes(source.kind)
    ? { copiedFromName: null, copiedFromDate: null, ...source }
    : { kind: SOURCE_KIND.DEFAULT, copiedFromName: null, copiedFromDate: null };
}

/**
 * Gives each item of the structure with its state on the page (M2-05-R4).
 * @param {object} tournament - the tournament
 * @returns {{ kind: string, key: string, levelId: string, minutes: number, level: object | null, state: string }[]} the items
 */
export function itemsWithState(tournament) {
  return structureItems(tournament.structure).map((item) => ({ ...item, state: itemState(tournament, item) }));
}

/**
 * Tells if the player can change a Level: a later Level of the structure (M2-05-R2, R4).
 * @param {object} tournament - the tournament
 * @param {string} levelId - the Level
 * @returns {boolean} true if the Level is a later Level
 */
export function isLaterLevel(tournament, levelId) {
  return hasLevel(tournament.structure, levelId) && levelNumberOf(levelId) > currentLevelNumber(tournament);
}

/**
 * Tells if the player can change the break after a Level: a break that did not start.
 * @param {object} tournament - the tournament
 * @param {string} levelId - the Level before the break
 * @returns {boolean} true if the break is a later break
 */
export function isLaterBreak(tournament, levelId) {
  if (!breakAfter(tournament.structure, levelId)) {
    return false;
  }
  const item = { kind: ITEM_KIND.BREAK, levelId };
  return itemState(tournament, item) === ITEM_STATE.LATER;
}

/**
 * Gives the Levels after which the player can add a break: the current Level
 * and the later Levels that have no break after them (draft P04-O).
 * @param {object} tournament - the tournament
 * @returns {string[]} the Level IDs
 */
export function levelsForNewBreak(tournament) {
  const current = currentLevelNumber(tournament);
  const isBreak = tournament.clock.status === CLOCK_STATUS.BREAK;
  return tournament.structure.levels
    .filter((level) => {
      const number = levelNumberOf(level.id);
      return (isBreak ? number > current : number >= current) && !breakAfter(tournament.structure, level.id);
    })
    .map((level) => level.id);
}

/**
 * Gives the ID of the Level that "+ Level" adds: the number after the highest Level.
 * @param {object} tournament - the tournament
 * @returns {string} for example "L11"
 */
export function newLevelId(tournament) {
  const numbers = tournament.structure.levels.map((level) => levelNumberOf(level.id));
  return levelIdOf(Math.max(currentLevelNumber(tournament), 0, ...numbers) + 1);
}

/**
 * Checks the typed values of a Level (M2-05-R5; draft P04-Q): BB is not less than SB, and the duration is more than 0.
 * @param {{ smallBlind: string, bigBlind: string, ante: string, minutes: string }} texts - the typed texts
 * @returns {{ values: { smallBlind: number, bigBlind: number, ante: number, minutes: number } | null,
 *   errors: Record<string, string> }} the values, or null with the message of each field
 */
export function checkLevelTexts(texts) {
  const errors = {};
  const smallBlind = readPositive(texts.smallBlind, 'smallBlind', errors, MAX_CHIPS);
  const bigBlind = readPositive(texts.bigBlind, 'bigBlind', errors, MAX_CHIPS);
  const ante = readWhole(texts.ante, 'ante', errors, MAX_CHIPS);
  const minutes = readPositive(texts.minutes, 'minutes', errors, MAX_MINUTES);
  if (smallBlind !== null && bigBlind !== null && bigBlind < smallBlind) {
    errors.bigBlind = LEVEL_CHECK_TEXT.BIG_BLIND_LESS;
  }
  const isValid = Object.keys(errors).length === 0;
  return { values: isValid ? { smallBlind, bigBlind, ante, minutes } : null, errors };
}

/**
 * Checks a typed duration of a break or of "Same duration": more than 0.
 * @param {string} text - the typed text
 * @returns {{ minutes: number | null, error: string | null }} the minutes, or null with the message
 */
export function checkMinutesText(text) {
  const errors = {};
  const minutes = readPositive(text, 'minutes', errors, MAX_MINUTES);
  return { minutes, error: errors.minutes ?? null };
}

/**
 * Changes a later Level (M2-05-R2; draft P04-D).
 * @param {object} tournament - the tournament
 * @param {string} levelId - the Level
 * @param {{ smallBlind: number, bigBlind: number, ante: number, minutes: number }} values - the checked values
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament; the same tournament if the Level is not a later Level or nothing changed
 */
export function changeLevel(tournament, levelId, values, nowMs) {
  if (!isLaterLevel(tournament, levelId)) {
    return tournament;
  }
  const { structure } = tournament;
  const level = structure.levels.find((candidate) => candidate.id === levelId);
  const parts = [];
  if (blindsText(level) !== blindsText(values)) {
    parts.push(`${blindsText(level)} → ${blindsText(values)}`);
  }
  const oldMinutes = levelMinutesOf(structure, level);
  if (oldMinutes !== values.minutes) {
    parts.push(`${oldMinutes} → ${values.minutes} min`);
  }
  if (parts.length === 0) {
    return tournament;
  }
  const levels = structure.levels.map((candidate) => (candidate.id === levelId ? { ...candidate, ...values } : candidate));
  return changed(tournament, { ...structure, levels }, nowMs, `${levelId} changed: ${parts.join(', ')}`);
}

/**
 * Adds a Level after the last Level ("+ Level"; M2-05-R2).
 * @param {object} tournament - the tournament
 * @param {{ smallBlind: number, bigBlind: number, ante: number, minutes: number }} values - the checked values
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament
 */
export function addLevel(tournament, values, nowMs) {
  const id = newLevelId(tournament);
  const levels = [...tournament.structure.levels, { id, ...values }];
  const text = `${id} added: ${blindsText(values)}, ${values.minutes} min`;
  return changed(tournament, { ...tournament.structure, levels }, nowMs, text);
}

/**
 * "Skip this level" (M2-06-R1): the App does not run the Level.
 * @param {object} tournament - the tournament
 * @param {string} levelId - a later Level
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament; the same tournament if the Level is not a later Level
 */
export function skipLevel(tournament, levelId, nowMs) {
  return removeLevels(tournament, [levelId], nowMs, `${levelId} skipped`, CHANGE_MARK.SKIPPED);
}

/**
 * "Delete this level" (M2-06-R2): the tournament cancelled the Level.
 * @param {object} tournament - the tournament
 * @param {string} levelId - a later Level
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament; the same tournament if the Level is not a later Level
 */
export function deleteLevel(tournament, levelId, nowMs) {
  return removeLevels(tournament, [levelId], nowMs, `${levelId} deleted`, CHANGE_MARK.DELETED);
}

/**
 * "Delete this level and all later levels" (M2-06-R2): the structure ends before the Level.
 * @param {object} tournament - the tournament
 * @param {string} levelId - a later Level
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament; the same tournament if the Level is not a later Level
 */
export function deleteLevelAndLater(tournament, levelId, nowMs) {
  const number = levelNumberOf(levelId);
  const ids = tournament.structure.levels.filter((level) => levelNumberOf(level.id) >= number).map((level) => level.id);
  return removeLevels(tournament, ids, nowMs, `${levelId} and all later levels deleted`, CHANGE_MARK.DELETED, false);
}

/**
 * Adds a break after a Level ("+ Break"; draft P04-O).
 * @param {object} tournament - the tournament
 * @param {string} afterLevelId - a Level of levelsForNewBreak()
 * @param {number} minutes - the checked duration
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament; the same tournament if a break is not possible there
 */
export function addBreak(tournament, afterLevelId, minutes, nowMs) {
  if (!levelsForNewBreak(tournament).includes(afterLevelId)) {
    return tournament;
  }
  const breaks = [...tournament.structure.breaks, { afterLevelId, minutes }];
  return changed(tournament, { ...tournament.structure, breaks }, nowMs, `Break added after ${afterLevelId}: ${minutes} min`);
}

/**
 * Changes the duration of a later break (a tap on the row of the break).
 * @param {object} tournament - the tournament
 * @param {string} afterLevelId - the Level before the break
 * @param {number} minutes - the checked duration
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament; the same tournament if the break is not a later break or nothing changed
 */
export function changeBreak(tournament, afterLevelId, minutes, nowMs) {
  const pause = breakAfter(tournament.structure, afterLevelId);
  if (!isLaterBreak(tournament, afterLevelId) || pause.minutes === minutes) {
    return tournament;
  }
  const breaks = tournament.structure.breaks.map((item) => (item.afterLevelId === afterLevelId ? { ...item, minutes } : item));
  const text = `Break after ${afterLevelId} changed: ${pause.minutes} → ${minutes} min`;
  return changed(tournament, { ...tournament.structure, breaks }, nowMs, text);
}

/**
 * Deletes a later break.
 * @param {object} tournament - the tournament
 * @param {string} afterLevelId - the Level before the break
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament; the same tournament if the break is not a later break
 */
export function deleteBreak(tournament, afterLevelId, nowMs) {
  if (!isLaterBreak(tournament, afterLevelId)) {
    return tournament;
  }
  const breaks = tournament.structure.breaks.filter((item) => item.afterLevelId !== afterLevelId);
  return changed(tournament, { ...tournament.structure, breaks }, nowMs, `Break after ${afterLevelId} deleted`, CHANGE_MARK.DELETED);
}

/**
 * "Same duration" (M2-05-R3; draft P04-P): all later Levels get one duration. The breaks do not change.
 * @param {object} tournament - the tournament
 * @param {number} minutes - the checked duration
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament; the same tournament if the structure has no later Level
 */
export function setSameDuration(tournament, minutes, nowMs) {
  const later = tournament.structure.levels.filter((level) => isLaterLevel(tournament, level.id));
  if (later.length === 0) {
    return tournament;
  }
  const ids = later.map((level) => level.id);
  const levels = tournament.structure.levels.map((level) => (ids.includes(level.id) ? { ...level, minutes } : level));
  return changed(tournament, { ...tournament.structure, levels }, nowMs, `${ids[0]} and all later levels: ${minutes} min`);
}

/**
 * Gives the first later Level: "Same duration" applies from it (draft P04-P: "For L6 and all later levels.").
 * @param {object} tournament - the tournament
 * @returns {string | null} the Level ID, or null
 */
export function firstLaterLevelId(tournament) {
  const level = tournament.structure.levels.find((candidate) => isLaterLevel(tournament, candidate.id));
  return level ? level.id : null;
}

/**
 * Replaces the structure with a structure sheet or with the structure of a
 * past tournament (M2-10-R8, R11). The Levels that are over and the records
 * do not change. The current Level keeps its number and its time left; it
 * gets the blinds of the Level with the same number from this time.
 * @param {object} tournament - the tournament
 * @param {object} structure - the new structure
 * @param {{ kind: string, copiedFromName?: string, copiedFromDate?: string }} source - the new source
 * @param {number} nowMs - the time of the confirmation
 * @returns {object} the new tournament
 */
export function replaceStructure(tournament, structure, source, nowMs) {
  const current = currentLevelNumber(tournament);
  const isBreak = tournament.clock.status === CLOCK_STATUS.BREAK;
  const keepsLevel = (number) => (isBreak ? number <= current : number < current);
  const oldLevels = tournament.structure.levels.filter((level) => keepsLevel(levelNumberOf(level.id)));
  const newLevels = deepCopy(structure.levels).filter((level) => !keepsLevel(levelNumberOf(level.id)));
  const oldBreaks = tournament.structure.breaks.filter((item) => keepsLevel(levelNumberOf(item.afterLevelId)));
  const newBreaks = deepCopy(structure.breaks).filter((item) => !keepsLevel(levelNumberOf(item.afterLevelId)));
  const merged = {
    levelMinutes: tournament.structure.levelMinutes,
    levels: [...oldLevels, ...newLevels.map((level) => ({ ...level, minutes: levelMinutesOf(structure, level) }))],
    breaks: [...oldBreaks, ...newBreaks],
  };
  const replaced = fitClock({
    ...tournament,
    ...currentLevelAfterReplace(tournament, merged),
    structure: merged,
    structureSource: { kind: source.kind, copiedFromName: source.copiedFromName ?? null, copiedFromDate: source.copiedFromDate ?? null },
    isStructureChanged: false,
  });
  return withChangeLogEntry(replaced, nowMs, replaceText(source));
}

/**
 * Gives the past tournaments whose structure the player can use (M2-10-R11):
 * a structure from a structure sheet, or a structure that the player changed.
 * The newest first.
 * @param {object} data - the session data
 * @param {string} currentId - the ID of the tournament in progress
 * @returns {object[]} the tournaments
 */
export function pastStructureTournaments(data, currentId) {
  const past = Array.isArray(data.pastTournaments) ? data.pastTournaments : [];
  const others = data.tournament && data.tournament.id !== currentId ? [data.tournament, ...past] : past;
  return others
    .filter((tournament) => tournament.id !== currentId && tournament.structure && isReusable(tournament))
    .sort((first, second) => second.date.localeCompare(first.date));
}

/**
 * Tells if a past structure came from a structure sheet; else the player changed it.
 * @param {object} tournament - a tournament of pastStructureTournaments()
 * @returns {boolean} true for a structure sheet
 */
export function isSheetStructure(tournament) {
  return structureSourceOf(tournament).kind === SOURCE_KIND.SHEET;
}

// ---- Helpers ---------------------------------------------------------------

function isReusable(tournament) {
  return isSheetStructure(tournament) || Boolean(tournament.isStructureChanged);
}

function itemState(tournament, item) {
  const { status } = tournament.clock;
  if (status === CLOCK_STATUS.NOT_SYNCED) {
    return ITEM_STATE.LATER;
  }
  const current = levelNumberOf(tournament.level);
  const number = levelNumberOf(item.levelId);
  if (item.kind === ITEM_KIND.LEVEL) {
    if (number < current || (number === current && status === CLOCK_STATUS.BREAK)) {
      return ITEM_STATE.OVER;
    }
    return number === current ? ITEM_STATE.NOW : ITEM_STATE.LATER;
  }
  if (number < current) {
    return ITEM_STATE.OVER;
  }
  return number === current && status === CLOCK_STATUS.BREAK ? ITEM_STATE.NOW : ITEM_STATE.LATER;
}

function removeLevels(tournament, levelIds, nowMs, text, mark, keepsBreaks = true) {
  if (levelIds.length === 0 || !levelIds.every((levelId) => isLaterLevel(tournament, levelId))) {
    return tournament;
  }
  const { structure } = tournament;
  const levels = structure.levels.filter((level) => !levelIds.includes(level.id));
  const breaks = structure.breaks.flatMap((item) => {
    if (!levelIds.includes(item.afterLevelId)) {
      return [item];
    }
    return keepsBreaks ? movedBreak(structure, levels, item) : [];
  });
  return changed(tournament, { ...structure, levels, breaks }, nowMs, text, mark);
}

/** A break after a removed Level goes after the Level before it, if that Level has no break of its own. */
function movedBreak(structure, levels, item) {
  const number = levelNumberOf(item.afterLevelId);
  const before = levels.filter((level) => levelNumberOf(level.id) < number).at(-1);
  if (!before || breakAfter(structure, before.id)) {
    return [];
  }
  return [{ ...item, afterLevelId: before.id }];
}

function changed(tournament, structure, nowMs, text, mark = null) {
  const edited = fitClock({ ...tournament, structure, isStructureChanged: true });
  return withChangeLogEntry(edited, nowMs, text, mark);
}

/**
 * After a change, the clock agrees with the new structure: a break knows its
 * next Level, and a structure that ended has a next item again.
 */
function fitClock(tournament) {
  const { clock, structure } = tournament;
  const next = levelAfterNumber(structure, levelNumberOf(tournament.level));
  if (clock.status === CLOCK_STATUS.BREAK) {
    return { ...tournament, clock: { ...clock, nextLevelId: next ? next.id : null } };
  }
  const hasNextItem = Boolean(next) || Boolean(breakAfter(structure, tournament.level));
  if (clock.status === CLOCK_STATUS.STRUCTURE_ENDED && hasNextItem) {
    return { ...tournament, clock: { ...clock, status: CLOCK_STATUS.RUNNING, endsAtMs: null, remainingMs: null } };
  }
  return tournament;
}

/**
 * The current Level after a replacement: before the start, the first Level of
 * the new structure; else the same Level with the blinds of the new structure.
 */
function currentLevelAfterReplace(tournament, structure) {
  const { status } = tournament.clock;
  if (status === CLOCK_STATUS.NOT_SYNCED) {
    const [first] = structure.levels;
    return first ? { level: first.id, blinds: blindsOf(first) } : {};
  }
  const sameLevel = structure.levels.find((level) => level.id === tournament.level);
  const isLevelNow = status === CLOCK_STATUS.RUNNING || status === CLOCK_STATUS.STRUCTURE_ENDED;
  return isLevelNow && sameLevel ? { blinds: blindsOf(sameLevel) } : {};
}

function replaceText(source) {
  if (source.kind === SOURCE_KIND.PAST) {
    return `Structure copied from ${source.copiedFromName} (${source.copiedFromDate})`;
  }
  return 'Structure sheet used';
}

function readWhole(text, field, errors, max) {
  const trimmed = String(text ?? '').trim().replace(/,/g, '');
  if (!/^\d+$/.test(trimmed) || Number(trimmed) > max) {
    errors[field] = LEVEL_CHECK_TEXT.WHOLE_NUMBER;
    return null;
  }
  return Number(trimmed);
}

function readPositive(text, field, errors, max) {
  const value = readWhole(text, field, errors, max);
  if (value !== null && value <= 0) {
    errors[field] = LEVEL_CHECK_TEXT.MORE_THAN_ZERO;
    return null;
  }
  return value;
}
