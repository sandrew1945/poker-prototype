/**
 * The English text of the page P10 (Chips), of its result strip, and of the
 * question after a snapshot of 0. The text comes from the tables of the texts
 * below the drafts P10-chips-v2-1 to -5 ("Poker PRD Part 2", section 4.4) and
 * below the draft M8-01-save-failed-v2-1 ("Poker PRD Part 3", section 5.3).
 * A text with the mark "prototype" is not in a draft.
 *
 * A chip count shows the chips and the number of BB (M5-02-R11). A change
 * shows the chips and the number of BB with one decimal (M5-02-R12), for
 * example "-2,700 (-6.8BB)", as the status of a hand does. The functions with
 * the sign "−" are for P12 and P18. All functions are pure.
 */
import { formatChips } from './amount.js';
import { BALANCE_PART } from './balance-parts.js';
import { bigBlindsOf } from './chips.js';
import { forcedBetsOf } from './forced-bets.js';
import { chipChangeParts, signedBigBlindsText as handBigBlindsText, signedChipsText as handChipsText } from './hand-status-labels.js';

export const CHIPS_TEXT = Object.freeze({
  TITLE: 'Chips',
  BALANCE_NOW: 'Balance now',
  PENDING: 'Pending',
  NO_BALANCE: '--',
  OPEN: 'Open',
  BALANCE_BELOW_0: 'The balance is below 0: a record is missing or not correct. Type your chips.', // prototype
  CORRECT_BALANCE: 'Correct the balance',
  NONE: 'None',
  NOT_A_NUMBER: 'Not a number. The App did not save it.',
  NOT_SAVED_LAST_TIME: 'Not saved last time',
  STORAGE_FULL: 'Not saved: the phone storage is full',
  NUMBER_STILL_HERE: 'Your number is still here.',
  MAKE_SPACE_SNAPSHOT: 'Make space on the phone. Then tap Save snapshot again.',
  REVIEW_LINK: 'Curve, reconciliation, snapshots',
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
  UNEXPLAINED_NOTE:
    'Unexplained = pending hands, hands that the App does not know, and played hands with an empty Fold. It is not an error.',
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
  RE_BUY_NEW_CHIPS: 'Re-buy: your new chips',
  RE_BUY_PRESET: 'The start chips are filled in. You can change them.',
  END_TOURNAMENT: 'End tournament',
  KEEP_SNAPSHOT_ONLY: 'Close this window to keep the snapshot only.',
  UNDO_BUST: 'Close this window to undo the bust.',
});

const SEPARATOR = ' · ';
const PART_SEPARATOR = ' - ';
const UNKNOWN = '—';
const BIG_BLIND_POSITION = 'BB';
const MINUS = '−';
const ARROW = ' → ';

/**
 * Formats a BB depth (M5-02-R4): a whole number, and one decimal below 1BB
 * (drafts P10-J "61BB" and P10-H "0.1BB").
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
 * Formats a change with chips and BB, for example "-2,700 (-6.8BB)".
 * @param {number} chips - the change
 * @param {number | null} bigBlind - the BB
 * @returns {string} the text; "0" for no change
 */
export function changeText(chips, bigBlind) {
  if (chips === 0) {
    return '0';
  }
  const { chipsText, bigBlindsText } = chipChangeParts(chips, bigBlind);
  return `${chipsText} ${bigBlindsText}`;
}

// ---- The balance and its parts (drafts P10-J and P10-K) ----------------------

/**
 * The first line of the settled balance.
 * @param {object} snapshot - the last snapshot
 * @returns {string} for example "Last snapshot 16:08"
 */
export function lastSnapshotLabel(snapshot) {
  return `Last snapshot ${snapshot.time}`;
}

/**
 * The first line of a settled balance with no snapshot: the start chips that the player typed on P08 (M4-08-R12).
 * @param {object} record - the hand with the typed start chips
 * @param {number} chips - the typed start chips
 * @returns {{ label: string, value: string }} for example "#26 start chips, typed" and "23,200 (58BB)", with the BB of the hand
 */
export function typedBaseLine(record, chips) {
  return {
    label: balancePartLabel({ kind: BALANCE_PART.TYPED_START_CHIPS, records: [record] }),
    value: chipsWithDepthText(chips, bigBlindOfHand(record)),
  };
}

/**
 * The first line of a pending balance.
 * @param {number | null} handNumber - the display number of the last hand in the confirmed balance; null before hand 1
 * @returns {string} for example "Last confirmed, after #25"
 */
export function lastConfirmedLabel(handNumber) {
  return handNumber === null ? 'Last confirmed, before #1' : `Last confirmed, after #${handNumber}`;
}

/**
 * The label of a part of the balance.
 * @param {{ kind: string, records: object[] }} part - the part (balance-parts.js)
 * @returns {string} for example "#25 blind and ante", "#26 win", or "#24, #27 fold"
 */
export function balancePartLabel({ kind, records }) {
  const numbers = records.map((record) => `#${record.handNumber}`).join(', ');
  return `${numbers} ${partKindText(kind, records[0])}`;
}

/**
 * The value of a part of the balance, with the BB of its hand (M5-02-R12, P2-Q26).
 * @param {{ records: object[], change: number | null }} part - the part (balance-parts.js)
 * @returns {string} for example "-800 (-2BB)" or "0"; "—" for a pending hand
 */
export function balancePartValue({ records, change }) {
  return change === null ? UNKNOWN : changeText(change, bigBlindOfHand(records[0]));
}

function bigBlindOfHand(record) {
  return record.context.blinds?.bigBlind ?? null;
}

/**
 * The line of a hand that waits (M5-05-R6).
 * @param {number} handNumber - the display number of the hand
 * @param {string[]} missing - the data that the hand waits for (settlement.js)
 * @returns {string} for example "Waits for: #26 parse"
 */
export function waitsForText(handNumber, missing) {
  return `Waits for: #${handNumber} ${missing.join(', ')}`;
}

function partKindText(kind, record) {
  switch (kind) {
    case BALANCE_PART.FORCED:
      return forcedBetsText(record.context);
    case BALANCE_PART.TYPED_START_CHIPS:
      return 'start chips, typed'; // prototype
    case BALANCE_PART.PENDING:
      return 'pending'; // prototype
    default:
      return kind;
  }
}

function forcedBetsText(context) {
  const { blind, ante } = forcedBetsOf(context);
  if (blind > 0 && ante > 0) {
    return 'blind and ante';
  }
  if (ante > 0) {
    return 'ante';
  }
  return context.heroPosition === BIG_BLIND_POSITION ? 'big blind' : 'small blind';
}

// ---- The input of a snapshot ---------------------------------------------------

/**
 * The typed value in the box: its chips and its BB depth (M5-01-R7, A4).
 * @param {number} chips - the chips of the typed value
 * @param {number | null} bigBlind - the BB now
 * @returns {string} for example "= 21,300 (53BB)"
 */
export function typedChipsText(chips, bigBlind) {
  return `= ${chipsWithDepthText(chips, bigBlind)}`;
}

/**
 * The line of the difference to the balance (M5-01-R7). While a hand is pending, it is the last confirmed balance.
 * @param {number} change - the typed chips minus the balance
 * @param {number | null} bigBlind - the BB now
 * @param {boolean} isPending - true while a hand is pending
 * @returns {string} for example "From the balance now: 0"
 */
export function changeFromBalanceText(change, bigBlind, isPending) {
  return `From the ${isPending ? 'last confirmed balance' : 'balance now'}: ${changeText(change, bigBlind)}`;
}

/**
 * The line of the BB depth of an edited snapshot (P10-D, M5-02-R7).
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
 * @returns {string} for example "From the last snapshot: -2,700 (-6.8BB)"
 */
export function changeFromLastText(change, bigBlind) {
  return `From the last snapshot: ${changeText(change, bigBlind)}`;
}

/**
 * The texts of one interval of the reconciliation table (draft P10-M).
 * @param {object} interval - an interval of reconcile()
 * @returns {object} the texts of the row
 */
export function intervalTexts(interval) {
  const { bigBlind } = interval;
  return {
    interval: `${interval.from.time}${ARROW}${interval.to.time}`,
    counts: `${interval.knownCount} known${PART_SEPARATOR}${interval.pendingCount} pending`,
    measured: handChipsText(interval.measured),
    measuredBigBlinds: intervalBigBlindsText(interval.measured, bigBlind),
    ledger: handChipsText(interval.ledger),
    ledgerBigBlinds: intervalBigBlindsText(interval.ledger, bigBlind),
    unexplained: handChipsText(interval.unexplained),
    unexplainedBigBlinds: intervalBigBlindsText(interval.unexplained, bigBlind),
  };
}

function intervalBigBlindsText(chips, bigBlind) {
  const value = bigBlindsOf(chips, bigBlind);
  return value === null ? UNKNOWN : handBigBlindsText(value);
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
