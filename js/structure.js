/**
 * The tournament structure: the Levels, the breaks, and the clock times.
 *
 * A structure is { levelMinutes, levels: [{ id, smallBlind, bigBlind, ante, minutes? }],
 * breaks: [{ afterLevelId, minutes }] }. "levelMinutes" is the duration of a
 * Level that has no "minutes" of its own (card POKER-31: the player can change
 * the duration of one Level, M2-05). The ID of a Level has its number, for
 * example "L5". An Ante that is not known is null (P1-Q38). A clock time is a
 * text "HH:MM". All functions are pure.
 */

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const CLOCK_TIME_PATTERN = /^(\d{1,2}):(\d{2})$/;
const LEVEL_ID_PATTERN = /^L(\d+)$/;
const BREAK_KEY_PREFIX = 'break:';

/** The two kinds of an item of a structure. */
export const ITEM_KIND = Object.freeze({ LEVEL: 'level', BREAK: 'break' });

/**
 * Converts a clock time to minutes after midnight.
 * @param {string} time - for example "16:15"
 * @returns {number} the minutes, for example 975
 * @throws {RangeError} if the text is not a clock time
 */
export function minutesOf(time) {
  const match = CLOCK_TIME_PATTERN.exec(time);
  if (!match) {
    throw new RangeError(`"${time}" is not a clock time.`);
  }
  return Number(match[1]) * MINUTES_PER_HOUR + Number(match[2]);
}

/**
 * Converts minutes after midnight to a clock time.
 * @param {number} minutes - the minutes
 * @returns {string} for example "16:15"
 */
export function clockTimeOf(minutes) {
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / MINUTES_PER_HOUR);
  const rest = rounded % MINUTES_PER_HOUR;
  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

/**
 * Gives the minutes from the start of a tournament to a clock time. A clock time has no date: a time before the start
 * is a time after midnight.
 * @param {string} startTime - the start of the tournament, for example "20:00"
 * @param {string} time - the clock time, for example "00:30"
 * @returns {number} the minutes, for example 270
 */
export function minutesFromStart(startTime, time) {
  return (minutesOf(time) - minutesOf(startTime) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

/**
 * Formats the local clock time of a time stamp, for example "14:41".
 * @param {number} timeMs - the time stamp
 * @returns {string} the local hours and minutes
 */
export function clockTimeText(timeMs) {
  const date = new Date(timeMs);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/**
 * Gives the number of a Level ID.
 * @param {string} levelId - for example "L5"
 * @returns {number} for example 5; NaN if the text is not a Level ID
 */
export function levelNumberOf(levelId) {
  const match = LEVEL_ID_PATTERN.exec(String(levelId));
  return match ? Number(match[1]) : Number.NaN;
}

/**
 * Gives the Level ID of a number.
 * @param {number} levelNumber - for example 5
 * @returns {string} for example "L5"
 */
export function levelIdOf(levelNumber) {
  return `L${levelNumber}`;
}

/**
 * Gives the duration of a Level.
 * @param {object} structure - the structure
 * @param {object} level - a Level of the structure
 * @returns {number} the minutes
 */
export function levelMinutesOf(structure, level) {
  return Number.isFinite(level.minutes) ? level.minutes : structure.levelMinutes;
}

/**
 * Gives the break after a Level.
 * @param {object} structure - the structure
 * @param {string} levelId - the Level
 * @returns {{ afterLevelId: string, minutes: number } | null} the break, or null if no break follows the Level
 */
export function breakAfter(structure, levelId) {
  return structure.breaks.find((candidate) => candidate.afterLevelId === levelId) ?? null;
}

/**
 * Gives the items of a structure in their order: each Level, and each break after its Level.
 * @param {object} structure - the structure
 * @returns {{ kind: string, key: string, levelId: string, minutes: number, level: object | null }[]} the items;
 *   levelId is the Level of a Level item, or the Level before a break
 */
export function structureItems(structure) {
  return structure.levels.flatMap((level) => {
    const items = [{ kind: ITEM_KIND.LEVEL, key: level.id, levelId: level.id, minutes: levelMinutesOf(structure, level), level }];
    const pause = breakAfter(structure, level.id);
    if (pause) {
      items.push({ kind: ITEM_KIND.BREAK, key: breakKeyOf(level.id), levelId: level.id, minutes: pause.minutes, level: null });
    }
    return items;
  });
}

/**
 * Gives the key of the break after a Level, for example "break:L6".
 * @param {string} levelId - the Level before the break
 * @returns {string} the key
 */
export function breakKeyOf(levelId) {
  return `${BREAK_KEY_PREFIX}${levelId}`;
}

/**
 * Reads the key of an item: "L4" is a Level, and "break:L6" is the break after L6.
 * @param {string} key - the key
 * @returns {{ kind: string, levelId: string }} the item; levelId is the Level, or the Level before the break
 */
export function itemOfKey(key) {
  return key.startsWith(BREAK_KEY_PREFIX)
    ? { kind: ITEM_KIND.BREAK, levelId: key.slice(BREAK_KEY_PREFIX.length) }
    : { kind: ITEM_KIND.LEVEL, levelId: key };
}

/**
 * Finds a Level of a structure.
 * @param {object} structure - the structure
 * @param {string} levelId - for example "L5"
 * @returns {object} the Level
 * @throws {RangeError} if the structure has no such Level
 */
export function findLevel(structure, levelId) {
  const level = structure.levels.find((candidate) => candidate.id === levelId);
  if (!level) {
    throw new RangeError(`The structure has no Level "${levelId}".`);
  }
  return level;
}

/**
 * Gives the Level after a Level.
 * @param {object} structure - the structure
 * @param {string} levelId - the Level
 * @returns {object | null} the next Level, or null if the structure ends with this Level
 */
export function nextLevel(structure, levelId) {
  const index = structure.levels.findIndex((candidate) => candidate.id === levelId);
  if (index === -1) {
    throw new RangeError(`The structure has no Level "${levelId}".`);
  }
  return structure.levels[index + 1] ?? null;
}

/**
 * Gives the first Level of a structure that has a higher number. The Level of
 * the number does not have to be in the structure, for example L11 after a
 * manual input (M2-08-R13).
 * @param {object} structure - the structure
 * @param {number} levelNumber - the number, for example 5
 * @returns {object | null} the Level, or null if the structure has no Level after this number
 */
export function levelAfterNumber(structure, levelNumber) {
  return structure.levels.find((level) => levelNumberOf(level.id) > levelNumber) ?? null;
}

/**
 * Tells if a structure has a Level.
 * @param {object} structure - the structure
 * @param {string} levelId - the Level
 * @returns {boolean} true if the structure has the Level
 */
export function hasLevel(structure, levelId) {
  return structure.levels.some((level) => level.id === levelId);
}

/**
 * Gives the blinds of a Level.
 * @param {object} level - the Level
 * @returns {{ smallBlind: number, bigBlind: number, ante: number | null }} the blinds
 */
export function blindsOf(level) {
  return { smallBlind: level.smallBlind, bigBlind: level.bigBlind, ante: level.ante };
}

/**
 * Gives the Level that runs at a clock time. During a break, it gives the
 * Level before the break. After the last Level, it gives the last Level.
 * @param {object} structure - the structure
 * @param {string} startTime - the start of the first Level
 * @param {string} time - the clock time
 * @returns {object} the Level
 */
export function levelAtTime(structure, startTime, time) {
  const elapsed = minutesOf(time) - minutesOf(startTime);
  let levelStart = 0;
  let current = structure.levels[0];
  for (const level of structure.levels) {
    if (elapsed < levelStart) {
      break;
    }
    current = level;
    levelStart += levelMinutesOf(structure, level) + breakMinutesAfter(structure, level.id);
  }
  return current;
}

/**
 * Gives the clock time at which a Level starts, in minutes after midnight.
 * @param {object} structure - the structure
 * @param {string} startTime - the start of the first Level
 * @param {string} levelId - the Level
 * @returns {number} the minutes
 * @throws {RangeError} if the structure has no such Level
 */
export function levelStartMinutes(structure, startTime, levelId) {
  let minutes = minutesOf(startTime);
  for (const level of structure.levels) {
    if (level.id === levelId) {
      return minutes;
    }
    minutes += levelMinutesOf(structure, level) + breakMinutesAfter(structure, level.id);
  }
  throw new RangeError(`The structure has no Level "${levelId}".`);
}

function breakMinutesAfter(structure, levelId) {
  const pause = breakAfter(structure, levelId);
  return pause ? pause.minutes : 0;
}
