/**
 * The English text of the page P10 (Chips), of its result strip, and of the
 * question after a snapshot of 0. The text comes from the tables of the texts
 * below the drafts P10-chips-v2-1 to -3 ("Poker PRD Part 2", section 4.4) and
 * below the draft M8-01-save-failed-v2-1 ("Poker PRD Part 3", section 5.3).
 *
 * A chip count shows the chips and the number of BB (M5-02-R11). A change
 * shows the chips and the number of BB with one decimal (M5-02-R12), for
 * example "−2,700 (−6.8BB)". All functions are pure.
 */
import { formatChips } from './amount.js';
import { bigBlindsOf } from './chips.js';

export const CHIPS_TEXT = Object.freeze({
  TITLE: 'Chips',
  LAST_SNAPSHOT: 'Last snapshot',
  NONE: 'None',
  CHIPS_NOW: 'Chips now',
  NOT_A_NUMBER: 'Not a number. The App did not save it.',
  NOT_SAVED_LAST_TIME: 'Not saved last time',
  STORAGE_FULL: 'Not saved: the phone storage is full',
  NUMBER_STILL_HERE: 'Your number is still here.',
  MAKE_SPACE_SNAPSHOT: 'Make space on the phone. Then tap Save snapshot again.',
  REVIEW_LINK: 'Curve, BB depth, and reconciliation',
  SAVE_SNAPSHOT: 'Save snapshot',
  THOUSAND_HINT: '×1000',
  DELETE_HINT: 'delete',
  CHIP_CURVE: 'Chip curve',
  NO_SNAPSHOT: 'No chip snapshot yet',
  RECONCILIATION: 'Reconciliation',
  INTERVAL: 'Interval',
  MEASURED: 'Measured',
  LEDGER: 'Ledger',
  UNEXPLAINED: 'Unexplained',
  UNEXPLAINED_NOTE: 'Unexplained = pending hands, hands that the App does not know, and played hands with an empty Fold.',
  NO_ERROR_NOTE: 'It does not show an error in your records.',
  NEEDS_TWO: 'Reconciliation needs two snapshots.',
  SNAPSHOTS: 'Snapshots',
  EDIT: 'Edit',
  STARTING_CHIPS: 'Starting chips',
  RECORD_CHIPS: 'Record chips',
  EDIT_CHIPS: 'Chips',
  DELETE_SNAPSHOT: 'Delete snapshot',
  SAVE: 'Save',
  EDIT_DELETE_KEY: 'del',
  CLOSE: 'Close',
  OUT_OF_CHIPS: 'You are out of chips',
  OUT_OF_CHIPS_QUESTION: 'Buy in again, or end this tournament?',
  RE_BUY: 'Re-buy',
  END_TOURNAMENT: 'End tournament',
  KEEP_SNAPSHOT_ONLY: 'Close this window to keep the snapshot only.',
  UNDO_BUST: 'Close this window to undo the bust.',
});

const SEPARATOR = ' · ';
const UNKNOWN = '—';
const MINUS = '−';
const ARROW = ' → ';

/**
 * Formats a BB depth (M5-02-R4): a whole number, and one decimal below 1BB
 * (drafts P10-A "53BB" and P10-H "0.1BB").
 * @param {number} chips - the chips
 * @param {number | null} bigBlind - the BB
 * @returns {string} for example "53BB", or "—" if the BB is not known
 */
export function depthText(chips, bigBlind) {
  const value = bigBlindsOf(chips, bigBlind);
  if (value === null) {
    return UNKNOWN;
  }
  return `${value >= 1 ? Math.round(value) : Number(value.toFixed(1))}BB`;
}

/**
 * Formats a chip count with its BB depth, for example "24,000 (60BB)" (M5-02-R11).
 * @param {number} chips - the chips
 * @param {number | null} bigBlind - the BB
 * @returns {string} the text; "24,000 (—)" if the BB is not known (M5-02-A9)
 */
export function chipsWithDepthText(chips, bigBlind) {
  return `${formatChips(chips)} (${depthText(chips, bigBlind)})`;
}

/**
 * Formats a change of chips with a sign, for example "+5,600" or "−2,700".
 * @param {number} chips - the change
 * @returns {string} the text
 */
export function signedChipsText(chips) {
  return `${signOf(chips)}${formatChips(Math.abs(chips))}`;
}

/**
 * Formats a change as a number of BB with one decimal, for example "−6.8BB" (M5-02-R12).
 * @param {number} chips - the change
 * @param {number | null} bigBlind - the BB of the later snapshot (P2-Q26)
 * @returns {string} the text, or "—" if the BB is not known
 */
export function signedBigBlindsText(chips, bigBlind) {
  const value = bigBlindsOf(chips, bigBlind);
  if (value === null) {
    return UNKNOWN;
  }
  const rounded = Number(Math.abs(value).toFixed(1));
  return `${rounded === 0 ? '' : signOf(value)}${rounded}BB`;
}

/**
 * Formats a change with chips and BB, for example "−2,700 (−6.8BB)".
 * @param {number} chips - the change
 * @param {number | null} bigBlind - the BB
 * @returns {string} the text
 */
export function changeText(chips, bigBlind) {
  return `${signedChipsText(chips)} (${signedBigBlindsText(chips, bigBlind)})`;
}

/**
 * The value of the card "Last snapshot" (draft P10-A).
 * @param {object} snapshot - the snapshot
 * @param {number | null} bigBlind - the BB of the snapshot
 * @returns {string} for example "24,000 (60BB) · 16:02 · L5"
 */
export function lastSnapshotText(snapshot, bigBlind) {
  return [chipsWithDepthText(snapshot.chips, bigBlind), snapshot.time, snapshot.levelId ?? UNKNOWN].join(SEPARATOR);
}

/**
 * The line of the typed value: its chips (M5-01-A4).
 * @param {number} chips - the chips of the typed value
 * @returns {string} for example "= 21,300"
 */
export function typedChipsText(chips) {
  return `= ${formatChips(chips)}`;
}

/**
 * The line of the BB depth of the typed value (M5-01-R7).
 * @param {number} chips - the chips
 * @param {number | null} bigBlind - the BB now
 * @returns {string} for example "= 53BB (BB 400)", or "= — (BB unknown)"
 */
export function typedDepthText(chips, bigBlind) {
  const note = Number.isFinite(bigBlind) && bigBlind > 0 ? `(BB ${formatChips(bigBlind)})` : '(BB unknown)';
  return `= ${depthText(chips, bigBlind)} ${note}`;
}

/**
 * The line of the change from the last snapshot (M5-01-R7).
 * @param {number} change - the change in chips
 * @param {number | null} bigBlind - the BB now
 * @returns {string} for example "−2,700 (−6.8BB) from the last snapshot"
 */
export function changeFromLastText(change, bigBlind) {
  return `${changeText(change, bigBlind)} from the last snapshot`;
}

/**
 * The texts of one interval of the reconciliation table (draft P10-B).
 * @param {object} interval - an interval of reconcile()
 * @returns {object} the texts of the row
 */
export function intervalTexts(interval) {
  const { bigBlind } = interval;
  return {
    interval: `${interval.from.time}${ARROW}${interval.to.time}`,
    counts: `${interval.knownCount} known${SEPARATOR}${interval.pendingCount} pending`,
    measured: signedChipsText(interval.measured),
    measuredBigBlinds: signedBigBlindsText(interval.measured, bigBlind),
    ledger: signedChipsText(interval.ledger),
    ledgerBigBlinds: signedBigBlindsText(interval.ledger, bigBlind),
    unexplained: signedChipsText(interval.unexplained),
    unexplainedBigBlinds: signedBigBlindsText(interval.unexplained, bigBlind),
  };
}

/**
 * The text of one row of the snapshot list (M5-02-R8).
 * @param {object} snapshot - the snapshot
 * @param {number | null} bigBlind - the BB of the snapshot
 * @returns {string} for example "16:02 · L5 · 24,000 (60BB)"
 */
export function snapshotRowText(snapshot, bigBlind) {
  return [snapshot.time, snapshot.levelId ?? UNKNOWN, chipsWithDepthText(snapshot.chips, bigBlind)].join(SEPARATOR);
}

/**
 * The title of the edit panel (draft P10-D).
 * @param {object} snapshot - the snapshot
 * @returns {string} for example "Snapshot 16:02 · L5"
 */
export function editTitleText(snapshot) {
  return `Snapshot ${snapshot.time}${SEPARATOR}${snapshot.levelId ?? UNKNOWN}`;
}

/**
 * The lines of the result strip after "Save snapshot" (draft P10-C, M5-01-R6).
 * The first snapshot has no change and no difference (M5-01-A7).
 * @param {{ chips: number, bigBlind: number | null, interval: object | null }} result - the new snapshot
 *   and its interval, or null for the first snapshot
 * @returns {string[]} the lines
 */
export function resultStripLines({ chips, bigBlind, interval }) {
  const lines = [`Snapshot saved: ${chipsWithDepthText(chips, bigBlind)}`];
  if (interval) {
    lines.push(`Change from the last snapshot: ${changeText(interval.measured, interval.bigBlind)}`);
    lines.push(`Unexplained difference: ${changeText(interval.unexplained, interval.bigBlind)}`);
  }
  return lines;
}

/**
 * The line below "Re-buy" (draft P10-G): the Buy-in that "Re-buy" adds.
 * @param {{ currency: string, amount: number } | null} buyIn - the Buy-in, or null if it is not known
 * @returns {string} for example "Adds a Buy-in of USD 500"
 */
export function reBuyText(buyIn) {
  return buyIn ? `Adds a Buy-in of ${buyIn.currency} ${formatChips(buyIn.amount)}` : 'Adds a Buy-in';
}

function signOf(value) {
  if (value > 0) {
    return '+';
  }
  return value < 0 ? MINUS : '';
}
