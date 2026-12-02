/**
 * The tournament structure: the Levels, the breaks, and the clock times.
 *
 * A structure is { levelMinutes, levels: [{ id, smallBlind, bigBlind, ante }],
 * breaks: [{ afterLevelId, minutes }] }. A clock time is a text "HH:MM".
 * All functions are pure.
 */

const MINUTES_PER_HOUR = 60;
const CLOCK_TIME_PATTERN = /^(\d{1,2}):(\d{2})$/;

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
 * Gives the blinds of a Level.
 * @param {object} level - the Level
 * @returns {{ smallBlind: number, bigBlind: number, ante: number }} the blinds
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
    levelStart += structure.levelMinutes + breakMinutesAfter(structure, level.id);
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
    minutes += structure.levelMinutes + breakMinutesAfter(structure, level.id);
  }
  throw new RangeError(`The structure has no Level "${levelId}".`);
}

function breakMinutesAfter(structure, levelId) {
  const pause = structure.breaks.find((candidate) => candidate.afterLevelId === levelId);
  return pause ? pause.minutes : 0;
}
