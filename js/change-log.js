/**
 * The change log of the structure of a tournament ("Poker PRD Part 1",
 * M2-06-R4 and R6; draft P04-Z): one entry for each change, with its time and
 * its content. An entry uses the numbers of the Levels from before the change.
 * A deleted Level keeps its entry with the mark "Deleted". The App keeps the
 * log; it has no page that shows an old version of the full structure (P1-C11).
 *
 * The first entry of a new tournament is "Default structure used". It is not a
 * change, so the number of the changes does not count it (drafts P04-U, P04-X).
 *
 * An entry is { time, text, mark }: the clock time "HH:MM", the content, and
 * a CHANGE_MARK value or null. The newest entry is the last one. All functions are pure.
 */
import { clockTimeText } from './structure.js';

/** The marks of an entry (draft P04-Z). */
export const CHANGE_MARK = Object.freeze({ DELETED: 'Deleted' });

/** The text of the first entry of a new tournament (M2-04-R1). */
export const DEFAULT_STRUCTURE_LOG_TEXT = 'Default structure used';

/**
 * Gives the change log of a tournament.
 * @param {object} tournament - the tournament
 * @returns {{ time: string, text: string, mark: string | null }[]} the entries, the oldest first
 */
export function changeLogOf(tournament) {
  return Array.isArray(tournament.changeLog) ? tournament.changeLog : [];
}

/**
 * Counts the changes of the structure: the entries without the start of the default structure.
 * @param {object} tournament - the tournament
 * @returns {number} the number of changes
 */
export function changeCountOf(tournament) {
  return changeLogOf(tournament).filter((entry) => entry.text !== DEFAULT_STRUCTURE_LOG_TEXT).length;
}

/**
 * Adds an entry to the change log.
 * @param {object} tournament - the tournament
 * @param {number} nowMs - the time of the change
 * @param {string} text - the content, for example "L7 deleted: 400/800/800, 30 min"
 * @param {string | null} [mark] - a CHANGE_MARK value
 * @returns {object} the new tournament
 */
export function withChangeLogEntry(tournament, nowMs, text, mark = null) {
  return { ...tournament, changeLog: [...changeLogOf(tournament), { time: clockTimeText(nowMs), text, mark }] };
}
