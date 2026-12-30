/**
 * The changes of the structure of the tournament in progress ("Poker PRD
 * Part 1", M2-05, M2-06, and M2-10-R8 and R11; drafts P04-structure-v2-1 to -6).
 *
 * - A Level that is over is read-only. The current Level changes only with a
 *   clock sync (M2-05-R4). The player changes, adds, and deletes the later
 *   Levels and breaks (M2-05-R2, M2-06-R2).
 * - After a new Level before a Level, or after the delete of a Level, the later
 *   Levels get new numbers. Their blinds, their durations, and the order of the
 *   breaks do not change. "Registration closes" stays on its item (M2-08-R16).
 *   The time left of the current Level does not change (M2-05-R10).
 * - A deleted Level goes out of the structure. Its entry in the change log has
 *   the mark "Deleted" (M2-06-R6). A break after such a Level stays in its
 *   place: it goes after the Level before.
 * - Each change adds an entry to the change log (M2-05-R7, M2-06-R4). The
 *   change is only for this tournament; the default structure does not change
 *   (M2-04-R8, M2-06-R9). The records do not change (M2-05-R6).
 * - A structure sheet or the structure of a past tournament replaces the
 *   current and later Levels. The current Level keeps its number and its time
 *   left, and gets the blinds of the Level with the same number (M2-10-R8).
 *
 * The tournament has "structureSource" ({ kind, copiedFromName, copiedFromDate })
 * and "isStructureChanged" (the player changed the structure: the source is "Custom", M2-06-R10).
 *
 * The preset "Ante = BB" is only for the type "BB Ante". With the type "Each player", an Ante that the player did not
 * give is not known: null (M2-04-R9, P1-Q38). All functions are pure.
 */
import { formatBlinds } from './amount.js';
import { CHANGE_MARK, withChangeLogEntry } from './change-log.js';
import { currentLevelNumber } from './clock.js';
import { deepCopy } from './data-utils.js';
import { ANTE_TYPE, anteTypeOf, withAnteType } from './forced-bets.js';
import { withRegistrationItemMoved } from './milestones.js';
import {
  blindsOf, breakAfter, breakKeyOf, hasLevel, ITEM_KIND, itemOfKey, levelAfterNumber, levelIdOf, levelMinutesOf,
  levelNumberOf, structureItems,
} from './structure.js';
import { CLOCK_STATUS, TOURNAMENT_STATUS } from './tournament-status.js';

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
 * Gives the new numbers for the preview of a change (M2-06-R2), for example L8 becomes L7. "Add a level before"
 * changes the numbers of the Level and of the later Levels. "Delete this level" changes the numbers of the later Levels.
 * @param {object} structure - the structure
 * @param {string} levelId - the Level of the edit
 * @returns {{ add: { from: string, to: string }[], remove: { from: string, to: string }[] }} the old and the new IDs
 */
export function newNumbersOf(structure, levelId) {
  const number = levelNumberOf(levelId);
  const pairs = (firstNumber, step) => structure.levels
    .map((level) => levelNumberOf(level.id))
    .filter((candidate) => candidate >= firstNumber)
    .map((candidate) => ({ from: levelIdOf(candidate), to: levelIdOf(candidate + step) }));
  return { add: pairs(number, 1), remove: pairs(number + 1, -1) };
}

/**
 * Checks the typed values of a Level (M2-05-R5; draft P04-Q): BB is not less than SB, and the duration is more than 0.
 * With the type "Each player", the Ante can be empty: it is then not known (P1-Q38).
 * @param {{ smallBlind: string, bigBlind: string, ante: string, minutes: string }} texts - the typed texts
 * @param {string} [anteType] - an ANTE_TYPE value
 * @returns {{ values: { smallBlind: number, bigBlind: number, ante: number | null, minutes: number } | null,
 *   errors: Record<string, string> }} the values, or null with the message of each field
 */
export function checkLevelTexts(texts, anteType = ANTE_TYPE.BB_ANTE) {
  const errors = {};
  const smallBlind = readPositive(texts.smallBlind, 'smallBlind', errors, MAX_CHIPS);
  const bigBlind = readPositive(texts.bigBlind, 'bigBlind', errors, MAX_CHIPS);
  const isAnteUnknown = anteType === ANTE_TYPE.EACH_PLAYER && String(texts.ante ?? '').trim() === '';
  const ante = isAnteUnknown ? null : readWhole(texts.ante, 'ante', errors, MAX_CHIPS);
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
 * Changes a later Level (M2-05-R2; draft P04-V).
 * @param {object} tournament - the tournament
 * @param {string} levelId - the Level
 * @param {{ smallBlind: number, bigBlind: number, ante: number | null, minutes: number }} values - the checked values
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
  if (formatBlinds(level) !== formatBlinds(values)) {
    parts.push(`${formatBlinds(level)} → ${formatBlinds(values)}`);
  }
  const oldMinutes = levelMinutesOf(structure, level);
  if (oldMinutes !== values.minutes) {
    parts.push(`${oldMinutes} min → ${values.minutes} min`);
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
  const text = `${id} added: ${levelText(values, values.minutes)}`;
  return changed(tournament, { ...tournament.structure, levels }, nowMs, text);
}

/**
 * "Add a level before" (M2-05-R2; draft P04-Y): the new Level gets the number of the Level. The numbers of the Level
 * and of the later Levels get 1 more. A break before the Level stays before the new Level (M2-06-A8).
 * @param {object} tournament - the tournament
 * @param {string} levelId - a later Level
 * @param {{ smallBlind: number, bigBlind: number, ante: number | null, minutes: number }} values - the checked values
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament; the same tournament if the Level is not a later Level
 */
export function insertLevelBefore(tournament, levelId, values, nowMs) {
  if (!isLaterLevel(tournament, levelId)) {
    return tournament;
  }
  const position = tournament.structure.levels.findIndex((level) => level.id === levelId);
  const moved = withLevelsRenumbered(tournament, levelNumberOf(levelId), 1);
  const levels = [...moved.structure.levels];
  levels.splice(position, 0, { id: levelId, ...values });
  const text = `New level added before ${levelId}: ${levelText(values, values.minutes)}`;
  return changed(moved, { ...moved.structure, levels }, nowMs, text);
}

/**
 * "Delete this level" (M2-06-R2): the tournament cancelled the Level. The numbers of the later Levels get 1 less.
 * @param {object} tournament - the tournament
 * @param {string} levelId - a later Level
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament; the same tournament if the Level is not a later Level
 */
export function deleteLevel(tournament, levelId, nowMs) {
  if (!isLaterLevel(tournament, levelId)) {
    return tournament;
  }
  const level = tournament.structure.levels.find((candidate) => candidate.id === levelId);
  const text = `${levelId} deleted: ${levelText(level, levelMinutesOf(tournament.structure, level))}`;
  const shorter = withLevelsRemoved(tournament, [levelId], true);
  const moved = withLevelsRenumbered(shorter, levelNumberOf(levelId) + 1, -1);
  return changed(moved, moved.structure, nowMs, text, CHANGE_MARK.DELETED);
}

/**
 * "Delete this level and all later levels" (M2-06-R2): the structure ends before the Level.
 * @param {object} tournament - the tournament
 * @param {string} levelId - a later Level
 * @param {number} nowMs - the time of the change
 * @returns {object} the new tournament; the same tournament if the Level is not a later Level
 */
export function deleteLevelAndLater(tournament, levelId, nowMs) {
  if (!isLaterLevel(tournament, levelId)) {
    return tournament;
  }
  const number = levelNumberOf(levelId);
  const ids = tournament.structure.levels.filter((level) => levelNumberOf(level.id) >= number).map((level) => level.id);
  const shorter = withLevelsRemoved(tournament, ids, false);
  return changed(shorter, shorter.structure, nowMs, `${levelId} and all later levels deleted`, CHANGE_MARK.DELETED);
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
  const text = `Break after ${afterLevelId} changed: ${pause.minutes} min → ${minutes} min`;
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
  const { structure } = tournament;
  const text = `Break after ${afterLevelId} deleted: ${breakAfter(structure, afterLevelId).minutes} min`;
  const shorter = { ...structure, breaks: structure.breaks.filter((item) => item.afterLevelId !== afterLevelId) };
  return changed(withItemsRemoved(tournament, shorter), shorter, nowMs, text, CHANGE_MARK.DELETED);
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
    ...withItemsRemoved(tournament, merged),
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

/**
 * Changes the type of the Ante of a tournament (M1-01-R20) and the Antes that come from the preset "Ante = BB"
 * (M2-04-R9, A9): with "Each player" they are not known, and with "BB Ante" they are the BB again. An Ante that is
 * not the BB is a value of the player: it stays. The Levels that are over do not change.
 * @param {object} tournament - the tournament
 * @param {string} anteType - an ANTE_TYPE value
 * @returns {object} the new tournament
 */
export function changeAnteType(tournament, anteType) {
  const changedType = withAnteType(tournament, anteType);
  const isSameType = anteTypeOf(tournament) === anteType;
  if (isSameType || tournament.status !== TOURNAMENT_STATUS.IN_PROGRESS || !tournament.structure) {
    return changedType;
  }
  const current = currentLevelNumber(tournament);
  const levels = tournament.structure.levels.map((level) =>
    levelNumberOf(level.id) < current ? level : withPresetAnte(level, anteType));
  return {
    ...changedType,
    structure: { ...tournament.structure, levels },
    blinds: tournament.blinds ? withPresetAnte(tournament.blinds, anteType) : tournament.blinds,
  };
}

/**
 * Prepares the structure of a past tournament for the type of the Ante of this tournament (P1-Q38). The Antes of a
 * structure sheet are values of the sheet: they stay.
 * @param {object} structure - the structure of the past tournament
 * @param {string} anteType - the ANTE_TYPE value of this tournament
 * @param {boolean} isFromSheet - true if the structure came from a structure sheet
 * @returns {object} the structure
 */
export function structureForAnteType(structure, anteType, isFromSheet) {
  if (isFromSheet && anteType === ANTE_TYPE.EACH_PLAYER) {
    return structure;
  }
  return { ...structure, levels: structure.levels.map((level) => withPresetAnte(level, anteType)) };
}

// ---- Helpers ---------------------------------------------------------------

/** The preset of the Ante: the BB with "BB Ante", and not known with "Each player". */
function withPresetAnte(blinds, anteType) {
  if (anteType === ANTE_TYPE.EACH_PLAYER) {
    return blinds.ante === blinds.bigBlind ? { ...blinds, ante: null } : blinds;
  }
  return blinds.ante === null ? { ...blinds, ante: blinds.bigBlind } : blinds;
}

function levelText(blinds, minutes) {
  return `${formatBlinds(blinds)}, ${minutes} min`;
}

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

/** Takes Levels out of the structure. The other Levels keep their numbers. */
function withLevelsRemoved(tournament, levelIds, keepsBreaks) {
  const { structure } = tournament;
  const levels = structure.levels.filter((level) => !levelIds.includes(level.id));
  const breaks = structure.breaks.flatMap((item) => {
    if (!levelIds.includes(item.afterLevelId)) {
      return [item];
    }
    return keepsBreaks ? movedBreak(structure, levels, item) : [];
  });
  const shorter = { ...structure, levels, breaks };
  return { ...withItemsRemoved(tournament, shorter), structure: shorter };
}

/** Adds a step to the number of each Level from a number on. The breaks and "Registration closes" follow their Levels. */
function withLevelsRenumbered(tournament, firstNumber, step) {
  const newIdOf = (levelId) => {
    const number = levelNumberOf(levelId);
    return number >= firstNumber ? levelIdOf(number + step) : levelId;
  };
  const { structure } = tournament;
  const levels = structure.levels.map((level) => ({ ...level, id: newIdOf(level.id) }));
  const breaks = structure.breaks.map((item) => ({ ...item, afterLevelId: newIdOf(item.afterLevelId) }));
  const newKeyOf = (key) => {
    const { kind, levelId } = itemOfKey(key);
    return kind === ITEM_KIND.BREAK ? breakKeyOf(newIdOf(levelId)) : newIdOf(levelId);
  };
  return withItemKeysMoved({ ...tournament, structure: { ...structure, levels, breaks } }, newKeyOf);
}

/** After items went out of the structure, "Registration closes" of such an item goes to the item before it (M2-08-R16). */
function withItemsRemoved(tournament, newStructure) {
  return withItemKeysMoved(tournament, (key) => keyAfterRemoval(tournament.structure, newStructure, key));
}

function keyAfterRemoval(oldStructure, newStructure, key) {
  const newKeys = structureItems(newStructure).map((item) => item.key);
  if (newKeys.includes(key)) {
    return key;
  }
  const oldKeys = structureItems(oldStructure).map((item) => item.key);
  const { kind, levelId } = itemOfKey(key);
  if (kind === ITEM_KIND.BREAK) {
    // The break of a deleted Level goes after the Level before it: the setting goes with the break.
    const before = newStructure.levels.filter((level) => levelNumberOf(level.id) < levelNumberOf(levelId)).at(-1);
    const movedKey = before ? breakKeyOf(before.id) : null;
    if (movedKey && newKeys.includes(movedKey) && !oldKeys.includes(movedKey)) {
      return movedKey;
    }
  }
  return oldKeys.slice(0, Math.max(0, oldKeys.indexOf(key))).filter((candidate) => newKeys.includes(candidate)).at(-1) ?? null;
}

/** Moves the setting of "Registration closes", also in the state that "Undo" of "Next level" brings back. */
function withItemKeysMoved(tournament, newKeyOf) {
  const moved = withRegistrationItemMoved(tournament, newKeyOf);
  const { undo } = moved.clock;
  if (!undo) {
    return moved;
  }
  const previous = withRegistrationItemMoved(undo.previous, newKeyOf);
  return { ...moved, clock: { ...moved.clock, undo: { ...undo, previous } } };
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
 * next Level, and a structure that ended has a next item again. Before the
 * start, the Level is the first Level. The time left does not change (M2-05-R10).
 */
function fitClock(tournament) {
  const { clock, structure } = tournament;
  if (clock.status === CLOCK_STATUS.NOT_SYNCED) {
    const [first] = structure.levels;
    return first ? { ...tournament, level: first.id, blinds: blindsOf(first) } : tournament;
  }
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

/** The current Level after a replacement: the same Level with the blinds of the new structure. */
function currentLevelAfterReplace(tournament, structure) {
  const { status } = tournament.clock;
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
