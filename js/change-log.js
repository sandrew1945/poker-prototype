/**
 * The change log of the structure of a tournament ("Poker PRD Part 1",
 * M2-06-R4 and R6; draft P04-N): one entry for each change, with its time and
 * its content. A skipped or deleted Level keeps its entry with the mark
 * "Skipped" or "Deleted". The App keeps the log; it has no page that shows an
 * old version of the full structure (P1-C11).
 *
 * An entry is { time, text, mark }: the clock time "HH:MM", the content, and
 * a CHANGE_MARK value or null. The newest entry is the last one. All functions are pure.
 */
import { formatChips } from './amount.js';
import { clockTimeText } from './structure.js';

/** The marks of an entry (draft P04-N). */
export const CHANGE_MARK = Object.freeze({ SKIPPED: 'Skipped', DELETED: 'Deleted' });

/**
 * Gives the change log of a tournament.
 * @param {object} tournament - the tournament
 * @returns {{ time: string, text: string, mark: string | null }[]} the entries, the oldest first
 */
export function changeLogOf(tournament) {
  return Array.isArray(tournament.changeLog) ? tournament.changeLog : [];
}

/**
 * Adds an entry to the change log.
 * @param {object} tournament - the tournament
 * @param {number} nowMs - the time of the change
 * @param {string} text - the content, for example "L8 deleted"
 * @param {string | null} [mark] - a CHANGE_MARK value
 * @returns {object} the new tournament
 */
export function withChangeLogEntry(tournament, nowMs, text, mark = null) {
  return { ...tournament, changeLog: [...changeLogOf(tournament), { time: clockTimeText(nowMs), text, mark }] };
}

/**
 * Formats the blinds of a Level for the change log, for example "400/800/800".
 * @param {{ smallBlind: number, bigBlind: number, ante: number }} blinds - the blinds
 * @returns {string} the text
 */
export function blindsText(blinds) {
  return [blinds.smallBlind, blinds.bigBlind, blinds.ante].map(formatChips).join('/');
}
