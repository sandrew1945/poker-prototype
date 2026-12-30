/**
 * The milestones of a tournament ("Poker PRD Part 1", M2-08-R16 and R17): the
 * close of the registration and the time "In the money". The stage review
 * uses them (Part 3). No milestone is necessary: without a record, the time is
 * not known, and the App does not tell the player.
 *
 * Shape of "tournament.milestones":
 * { registrationClosesAfter, registrationClosedAt, isRegistrationAuto, registrationSaved, inTheMoneyAt,
 *   inTheMoneyLevelId, isInTheMoneyEstimated, inTheMoneySaved }
 * - registrationClosesAfter: the key of the Level or the break at whose end the
 *   registration closes (see structure.js: "L4" or "break:L6"), or null.
 * - registrationClosedAt: the clock time "HH:MM", or null. isRegistrationAuto: the App saved it at the end of the item.
 * - inTheMoneyAt, inTheMoneyLevelId: the clock time and the Level, or null.
 *   isInTheMoneyEstimated: the App saved it after a clock sync; the actual time is not later (M2-08-R17).
 * - registrationSaved, inTheMoneySaved: { time, bigBlind }, the time and the BB of the status bar (null before the clock
 *   sync) when the App saved the milestone, or null. "Edit" of the time does not change them. The result card uses them
 *   for the balance in BB (M6-05-R2): a clock sync can change the Level at any time, so a clock time does not give the BB.
 *
 * All functions are pure: each returns a new tournament.
 */
import { clockTimeText, minutesOf } from './structure.js';
import { upcomingLevel } from './tournament.js';

const EMPTY_MILESTONES = Object.freeze({
  registrationClosesAfter: null,
  registrationClosedAt: null,
  isRegistrationAuto: false,
  registrationSaved: null,
  inTheMoneyAt: null,
  inTheMoneyLevelId: null,
  isInTheMoneyEstimated: false,
  inTheMoneySaved: null,
});

/** The two milestones that have a time. */
export const MILESTONE = Object.freeze({ REGISTRATION: 'registration', IN_THE_MONEY: 'inTheMoney' });

/**
 * Gives the milestones of a tournament with a value for each field.
 * @param {object} tournament - the tournament
 * @returns {object} the milestones
 */
export function milestonesOf(tournament) {
  const milestones = tournament.milestones;
  return milestones && typeof milestones === 'object' ? { ...EMPTY_MILESTONES, ...milestones } : { ...EMPTY_MILESTONES };
}

/**
 * Sets the Level or the break at whose end the registration closes ("Registration closes").
 * @param {object} tournament - the tournament
 * @param {string | null} itemKey - the key of the item, or null for no setting
 * @returns {object} the new tournament
 */
export function setRegistrationCloses(tournament, itemKey) {
  return withMilestones(tournament, { registrationClosesAfter: itemKey });
}

/**
 * Moves the setting of "Registration closes" after a change of the structure: the setting stays on its Level or
 * its break, also when the number changes (M2-08-R16).
 * @param {object} tournament - the tournament
 * @param {(key: string) => string | null} newKeyOf - gives the new key of an item, or null for no setting
 * @returns {object} the new tournament; the same tournament if nothing changed
 */
export function withRegistrationItemMoved(tournament, newKeyOf) {
  const key = milestonesOf(tournament).registrationClosesAfter;
  const newKey = key === null ? null : newKeyOf(key);
  return newKey === key ? tournament : setRegistrationCloses(tournament, newKey);
}

/**
 * Saves the time of the tap on "Registration closed".
 * @param {object} tournament - the tournament
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new tournament
 */
export function recordRegistrationClosed(tournament, nowMs) {
  return withMilestones(tournament, {
    registrationClosedAt: clockTimeText(nowMs),
    isRegistrationAuto: false,
    registrationSaved: savedAt(tournament, nowMs),
  });
}

/**
 * Saves the time and the Level of the tap on "In the money".
 * @param {object} tournament - the tournament
 * @param {number} nowMs - the time of the tap
 * @param {string | null} levelId - the Level at this time
 * @returns {object} the new tournament
 */
export function recordInTheMoney(tournament, nowMs, levelId) {
  return withMilestones(tournament, {
    inTheMoneyAt: clockTimeText(nowMs),
    inTheMoneyLevelId: levelId,
    isInTheMoneyEstimated: false,
    inTheMoneySaved: savedAt(tournament, nowMs),
  });
}

/**
 * Changes the time of a milestone ("Edit").
 * @param {object} tournament - the tournament
 * @param {string} milestone - a MILESTONE value
 * @param {string} time - the new clock time, for example "15:32"
 * @returns {object} the new tournament
 * @throws {RangeError} if the time is not a clock time of a day, or the milestone is not known
 */
export function changeMilestoneTime(tournament, milestone, time) {
  if (!isDayTime(time)) {
    throw new RangeError(`"${time}" is not a clock time.`);
  }
  if (milestone === MILESTONE.REGISTRATION) {
    return withMilestones(tournament, { registrationClosedAt: time, isRegistrationAuto: false });
  }
  if (milestone === MILESTONE.IN_THE_MONEY) {
    return withMilestones(tournament, { inTheMoneyAt: time, isInTheMoneyEstimated: false });
  }
  throw new RangeError(`Unknown milestone "${milestone}".`);
}

/**
 * Reads a clock time that the player typed, for example "15:32" or "1532".
 * @param {string} text - the typed text
 * @returns {string | null} the clock time "HH:MM", or null if the text is not a clock time of a day
 */
export function readDayTime(text) {
  const trimmed = String(text).trim();
  const digits = /^\d{3,4}$/.test(trimmed) ? `${trimmed.slice(0, -2)}:${trimmed.slice(-2)}` : trimmed.replace('.', ':');
  if (!isDayTime(digits)) {
    return null;
  }
  const [hours, minutes] = digits.split(':');
  return `${hours.padStart(2, '0')}:${minutes}`;
}

/**
 * The automatic time of the close of the registration: at the end of the item
 * of "Registration closes", if the player did not record it (M2-08-R16).
 * @param {object} tournament - the tournament before the next item starts
 * @param {string} endedItemKey - the key of the item that ended
 * @param {number} endedAtMs - the time of the end
 * @returns {object} the new tournament; the same tournament if nothing changed
 */
export function withAutomaticRegistration(tournament, endedItemKey, endedAtMs) {
  const milestones = milestonesOf(tournament);
  if (milestones.registrationClosesAfter !== endedItemKey || milestones.registrationClosedAt !== null) {
    return tournament;
  }
  return withMilestones(tournament, {
    registrationClosedAt: clockTimeText(endedAtMs),
    isRegistrationAuto: true,
    registrationSaved: savedAt(tournament, endedAtMs),
  });
}

/**
 * The automatic time "In the money" after a clock sync: the players left are
 * not more than the places paid, and no time is recorded (M2-08-R17).
 * @param {object} tournament - the tournament with the Level of the sync
 * @param {{ playersLeft: number | null, placesPaid: number | null, atMs: number, levelId: string }} sync - the values of the sync
 * @returns {object} the new tournament; the same tournament if nothing changed
 */
export function withAutomaticInTheMoney(tournament, { playersLeft, placesPaid, atMs, levelId }) {
  const milestones = milestonesOf(tournament);
  const isInTheMoney = Number.isInteger(playersLeft) && Number.isInteger(placesPaid) && playersLeft <= placesPaid;
  if (!isInTheMoney || milestones.inTheMoneyAt !== null) {
    return tournament;
  }
  return withMilestones(tournament, {
    inTheMoneyAt: clockTimeText(atMs),
    inTheMoneyLevelId: levelId,
    isInTheMoneyEstimated: true,
    inTheMoneySaved: savedAt(tournament, atMs),
  });
}

/** The time and the BB of the status bar when the App saves a milestone. */
function savedAt(tournament, timeMs) {
  return { time: clockTimeText(timeMs), bigBlind: upcomingLevel(tournament).blinds?.bigBlind ?? null };
}

function withMilestones(tournament, changes) {
  return { ...tournament, milestones: { ...milestonesOf(tournament), ...changes } };
}

function isDayTime(time) {
  try {
    return minutesOf(time) < 24 * 60 && Number(time.split(':')[1]) < 60;
  } catch {
    return false;
  }
}
