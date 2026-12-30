/**
 * The chip snapshots of the page P10 (Chips): the typed value, the BB depth,
 * the change of the snapshots, the reconciliation, and the chip curve.
 *
 * A snapshot is { time, levelId, chips, isStartingChips?, isReBuy?, blinds?,
 * afterRecordId, editedAt? }. "afterRecordId" is the internal number of the
 * last hand before the snapshot; null for a snapshot before the first hand.
 * "isReBuy" marks the first snapshot after a Re-buy: it starts a new interval
 * of the reconciliation. The tournament keeps "isReBuySnapshotDue" from the
 * Re-buy to that snapshot (M5-01-R16). After the delete of that snapshot, the
 * snapshot after it is the first one, and it gets the mark.
 * The list tournament.chipSnapshots is in the order of time. The balance of
 * now comes from the last snapshot and the later hands (chip-balance.js).
 *
 * Sources: "Poker PRD Part 2", M5-01 (snapshot, "k" key, edit, delete),
 * M5-02 (curve, BB depth), M5-03 (reconciliation), P2-Q26 (the BB of an
 * interval is the BB of the later snapshot), and the drafts P10-chips-v2-1
 * to -5. All functions are pure.
 */
import { settleTournament } from './chip-balance.js';
import { findLevel, hasLevel, levelMinutesOf, levelStartMinutes, minutesOf } from './structure.js';
import { upcomingLevel } from './tournament.js';

/** The keys of the number pad that are not digits (M5-01-R4). */
export const CHIPS_KEY = Object.freeze({ THOUSAND: 'k', POINT: '.', DELETE: 'delete' });

/** The digit keys of the number pad. */
export const DIGIT_KEYS = Object.freeze(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']);

/** The maximum length of a typed value. A longer value is not a chip count. */
export const MAX_CHIPS_TEXT_LENGTH = 9;

const THOUSAND = 1000;
const MAX_CHIPS = 999_999_999;
const CHIPS_TEXT_PATTERN = /^(\d+(?:\.\d+)?|\.\d+)(k?)$/;
/** A point of the curve stays inside its Level column. */
const MAX_LEVEL_FRACTION = 0.98;

/**
 * Tells if a key ID is a key of the number pad.
 * @param {string} keyId - the key ID
 * @returns {boolean} true for a digit, ".", "k", or the delete key
 */
export function isChipsKey(keyId) {
  return DIGIT_KEYS.includes(keyId) || Object.values(CHIPS_KEY).includes(keyId);
}

/**
 * Applies one key of the number pad to the typed value. The pad has no minus
 * sign, so a value cannot be negative (draft P10-D, note).
 * @param {string} text - the typed value
 * @param {string} keyId - a digit, ".", "k", or the delete key
 * @returns {string} the new value
 * @throws {RangeError} if the key is not a key of the number pad
 */
export function applyChipsKey(text, keyId) {
  if (!isChipsKey(keyId)) {
    throw new RangeError(`"${keyId}" is not a key of the number pad.`);
  }
  if (keyId === CHIPS_KEY.DELETE) {
    return text.slice(0, -1);
  }
  return text.length >= MAX_CHIPS_TEXT_LENGTH ? text : `${text}${keyId}`;
}

/**
 * Reads a typed chip count (M5-01-R4, R8). "k" multiplies by 1,000: "21.3k" is
 * 21,300 (M5-01-A4). The result is a whole number of chips. The text is not trusted.
 * @param {string} text - the typed value, for example "21.3k" or "21300"
 * @returns {{ isEmpty: boolean, isValid: boolean, chips: number | null }} chips is null for an empty or a wrong value
 */
export function readChipsText(text) {
  const compact = String(text ?? '').trim();
  if (compact === '') {
    return { isEmpty: true, isValid: false, chips: null };
  }
  const match = CHIPS_TEXT_PATTERN.exec(compact);
  const chips = match ? Math.round(Number(match[1]) * (match[2] ? THOUSAND : 1)) : null;
  const isValid = chips !== null && Number.isFinite(chips) && chips <= MAX_CHIPS;
  return { isEmpty: false, isValid, chips: isValid ? chips : null };
}

/**
 * Gives the BB of a snapshot: the BB at the time of the snapshot (M5-02-R4).
 * @param {object} snapshot - the snapshot
 * @param {object} structure - the structure of the tournament
 * @returns {number | null} the BB, or null if it is not known
 */
export function snapshotBigBlind(snapshot, structure) {
  if (snapshot.blinds && Number.isFinite(snapshot.blinds.bigBlind)) {
    return snapshot.blinds.bigBlind;
  }
  // A Level can go out of the structure after the player goes back to an earlier Level and deletes it.
  return snapshot.levelId && hasLevel(structure, snapshot.levelId) ? findLevel(structure, snapshot.levelId).bigBlind : null;
}

/**
 * Gives the BB of the tournament now: the BB of the status bar (M5-02-R5).
 * @param {object} tournament - the tournament
 * @returns {number | null} the BB, or null if it is not known
 */
export function currentBigBlind(tournament) {
  const { blinds } = upcomingLevel(tournament);
  return blinds ? blinds.bigBlind : null;
}

/**
 * Converts chips to a number of BB.
 * @param {number} chips - the chips
 * @param {number | null} bigBlind - the BB
 * @returns {number | null} the number of BB, or null if the BB is not known
 */
export function bigBlindsOf(chips, bigBlind) {
  return Number.isFinite(bigBlind) && bigBlind > 0 ? chips / bigBlind : null;
}

/**
 * Saves a new snapshot ("Save snapshot", M5-01-R5, R6). The snapshot has the
 * time, the Level and the blinds of now, and the last record before it. It is
 * then the balance (M5-05-R8). The first snapshot after a Re-buy gets the mark "Re-buy" (M5-01-R16).
 * @param {object} tournament - the tournament
 * @param {{ chips: number, time: string }} snapshot - the chips and the clock time
 * @returns {object} the new tournament
 * @throws {RangeError} if the chips are not a whole number of 0 or more (M5-01-R8)
 */
export function addSnapshot(tournament, { chips, time }) {
  assertChips(chips);
  const { level, blinds } = upcomingLevel(tournament);
  const lastRecord = tournament.records.at(-1);
  const snapshot = {
    time,
    levelId: level,
    blinds: blinds ? { ...blinds } : null,
    chips,
    isStartingChips: false,
    afterRecordId: lastRecord ? lastRecord.id : null,
    ...(isReBuySnapshotDue(tournament) ? { isReBuy: true } : {}),
  };
  return { ...withSnapshots(tournament, [...snapshotsOf(tournament), snapshot]), isReBuySnapshotDue: false };
}

/**
 * Notes a Re-buy: the App does not know the new chips, thus the next snapshot gives them (M5-01-R16).
 * @param {object} tournament - the tournament
 * @returns {object} the new tournament
 */
export function withReBuySnapshotDue(tournament) {
  return { ...tournament, isReBuySnapshotDue: true };
}

/**
 * Tells if the player bought in again and did not save the new chips.
 * @param {object} tournament - the tournament
 * @returns {boolean} true from a Re-buy to the next snapshot
 */
export function isReBuySnapshotDue(tournament) {
  return Boolean(tournament.isReBuySnapshotDue);
}

/**
 * Gives the preset value of the input after a Re-buy: the start chips of the tournament (M5-01-R16, KP6).
 * @param {object | null} tournament - the tournament
 * @returns {string} for example "20000"; "" when no Re-buy waits for its chips, or without start chips
 */
export function reBuyPresetText(tournament) {
  const hasPreset = tournament !== null && isReBuySnapshotDue(tournament) && Number.isFinite(tournament.startChips);
  return hasPreset ? String(tournament.startChips) : '';
}

/**
 * Changes the chips of a snapshot (M5-01-R9). The App saves the time of the change.
 * @param {object} tournament - the tournament
 * @param {number} index - the index of the snapshot
 * @param {{ chips: number, time: string }} change - the new chips and the clock time of the change
 * @returns {object} the new tournament
 * @throws {RangeError} if the snapshot does not exist or the chips are not valid
 */
export function changeSnapshot(tournament, index, { chips, time }) {
  assertChips(chips);
  const snapshots = snapshotsOf(tournament);
  assertIndex(snapshots, index);
  return withSnapshots(tournament, snapshots.map((snapshot, position) =>
    position === index ? { ...snapshot, chips, editedAt: time } : snapshot,
  ));
}

/**
 * Deletes a snapshot (M5-01-R9). The delete has no confirmation (draft P10-D, note). After the delete of a Re-buy
 * snapshot, the snapshot after it gives the chips of the Re-buy. With no later snapshot, the App asks for them again.
 * @param {object} tournament - the tournament
 * @param {number} index - the index of the snapshot
 * @returns {object} the new tournament
 * @throws {RangeError} if the snapshot does not exist
 */
export function removeSnapshot(tournament, index) {
  const snapshots = snapshotsOf(tournament);
  assertIndex(snapshots, index);
  const remaining = snapshots.filter((_, position) => position !== index);
  if (!snapshots[index].isReBuy) {
    return withSnapshots(tournament, remaining);
  }
  if (index === remaining.length) {
    return withReBuySnapshotDue(withSnapshots(tournament, remaining));
  }
  return withSnapshots(tournament, remaining.map((snapshot, position) =>
    position === index ? { ...snapshot, isReBuy: true } : snapshot,
  ));
}

/**
 * Reconciles each interval between two snapshots (M5-03-R3, R5, R7).
 * Measured = later chips − earlier chips. Ledger = the sum of the chip
 * changes of the settled hands in the interval; a pending hand is not in it.
 * Unexplained = measured − ledger. Start chips that the player typed are not a chip change of a hand, thus their
 * difference is in "unexplained".
 * The App does not give the difference to a hand (M5-03-R4). A Re-buy snapshot has no interval before it (M5-03-R9).
 * @param {object} tournament - the tournament
 * @returns {object[]} one interval for each snapshot after the first that is not a Re-buy, the oldest first:
 *   { fromIndex, toIndex, from, to, measured, ledger, unexplained, knownCount, pendingCount,
 *     isLedgerUnsure, bigBlind }
 */
export function reconcile(tournament) {
  const snapshots = snapshotsOf(tournament);
  const { entries } = settleTournament(tournament);
  const places = snapshots.map((snapshot) => entries.findIndex((entry) => entry.record.id === snapshot.afterRecordId));
  const intervals = snapshots.slice(1).map((to, offset) => {
    const from = snapshots[offset];
    const inside = entries.slice(places[offset] + 1, places[offset + 1] + 1).map((entry) => entry.settlement);
    const settledHands = inside.filter((settlement) => settlement.net !== null);
    const measured = to.chips - from.chips;
    const ledger = settledHands.reduce((sum, settlement) => sum + settlement.net, 0);
    return {
      fromIndex: offset,
      toIndex: offset + 1,
      from,
      to,
      measured,
      ledger,
      unexplained: measured - ledger,
      knownCount: settledHands.length,
      pendingCount: inside.length - settledHands.length,
      isLedgerUnsure: settledHands.some((settlement) => settlement.isUnsure),
      bigBlind: snapshotBigBlind(to, tournament.structure),
    };
  });
  return intervals.filter((interval) => !interval.to.isReBuy);
}

/**
 * Gives the geometry of the chip curve (M5-02-R1 to R3): one column for each
 * Level from the first snapshot to now, and one point for each snapshot. The
 * curve uses only the snapshots (M5-02-R2). The coordinates are from 0 to 1:
 * x from the left, y from the bottom.
 * @param {object} tournament - the tournament
 * @returns {{ columns: { levelId: string, x: number }[], points: object[] } | null}
 *   points: { x, y, chips, bigBlind, isLabelBelow }; null when there is no snapshot (M5-02-R6)
 */
export function buildCurve(tournament) {
  const snapshots = snapshotsOf(tournament);
  if (snapshots.length === 0) {
    return null;
  }
  const { structure } = tournament;
  const levelIndexes = snapshots.map((snapshot) => levelIndexOf(structure, snapshot.levelId));
  const currentIndex = levelIndexOf(structure, upcomingLevel(tournament).level);
  const knownIndexes = [...levelIndexes, currentIndex].filter((index) => index >= 0);
  const firstIndex = knownIndexes.length > 0 ? Math.min(...knownIndexes) : 0;
  const lastIndex = knownIndexes.length > 0 ? Math.max(...knownIndexes) : 0;
  const columnCount = lastIndex - firstIndex + 1;
  const columns = structure.levels
    .slice(firstIndex, lastIndex + 1)
    .map((level, offset) => ({ levelId: level.id, x: offset / columnCount }));
  const xs = [];
  snapshots.forEach((snapshot, index) => {
    const levelIndex = levelIndexes[index] >= 0 ? levelIndexes[index] : firstIndex;
    const fraction = levelFraction(tournament, snapshot, structure.levels[levelIndex]);
    xs.push(Math.max((levelIndex - firstIndex + fraction) / columnCount, xs.at(-1) ?? 0));
  });
  const values = snapshots.map((snapshot) => snapshot.chips);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const points = snapshots.map((snapshot, index) => ({
    x: xs[index],
    y: high === low ? 0.5 : (snapshot.chips - low) / (high - low),
    chips: snapshot.chips,
    bigBlind: snapshotBigBlind(snapshot, structure),
    isLabelBelow: isLocalLow(values, index),
  }));
  return { columns, points };
}

/**
 * Gives the Buy-in that "Re-buy" adds: the amount of the last Buy-in (Part 1, M1-02-R6).
 * @param {object} tournament - the tournament
 * @returns {{ currency: string, amount: number } | null} the Buy-in, or null if the tournament has none
 */
export function reBuyAmount(tournament) {
  const last = Array.isArray(tournament.buyIns) ? tournament.buyIns.at(-1) : null;
  return last ? { currency: tournament.currency, amount: last.amount } : null;
}

// ---- Helpers ---------------------------------------------------------------

function snapshotsOf(tournament) {
  return Array.isArray(tournament.chipSnapshots) ? tournament.chipSnapshots : [];
}

function withSnapshots(tournament, snapshots) {
  return { ...tournament, chipSnapshots: snapshots };
}

function assertChips(chips) {
  if (!Number.isInteger(chips) || chips < 0 || chips > MAX_CHIPS) {
    throw new RangeError(`A chip count must be a whole number of 0 or more. Received: ${chips}`);
  }
}

function assertIndex(snapshots, index) {
  if (!Number.isInteger(index) || index < 0 || index >= snapshots.length) {
    throw new RangeError(`No snapshot has the index ${index}.`);
  }
}

function levelIndexOf(structure, levelId) {
  return levelId ? structure.levels.findIndex((level) => level.id === levelId) : -1;
}

/** The place of a snapshot in its Level column, by its time. A time outside the Level stays at the edge. */
function levelFraction(tournament, snapshot, level) {
  const minutes = safeMinutes(snapshot.time);
  if (minutes === null || !tournament.startTime) {
    return 0;
  }
  const start = levelStartMinutes(tournament.structure, tournament.startTime, level.id);
  const fraction = (minutes - start) / levelMinutesOf(tournament.structure, level);
  return Math.min(Math.max(fraction, 0), MAX_LEVEL_FRACTION);
}

/** A point that is lower than its neighbors has its label below it (draft P10-B: 18,400). */
function isLocalLow(values, index) {
  const before = values[index - 1];
  const after = values[index + 1];
  return before !== undefined && after !== undefined && values[index] < before && values[index] < after;
}

function safeMinutes(time) {
  try {
    return minutesOf(time);
  } catch {
    return null;
  }
}
