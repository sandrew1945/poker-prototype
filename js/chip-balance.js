/**
 * The chip balance of a tournament: the last snapshot and the chip changes of the later hands.
 *
 * The balance is always calculated from the snapshots and the records. It is not a stored value: thus each hand settles
 * one time only, and a new parse or a change of a hand replaces its old value.
 *
 * A snapshot has its place after the last hand that ended before it (afterRecordId). An earlier hand that settles or
 * changes later does not change the balance after that snapshot. A pending hand stops the balance: the App then shows
 * the last confirmed balance, which does not include the pending hand and the hands after it.
 *
 * The player can type the start chips of a hand on P08 (M4-08-R11, R12). The record then has "startChips":
 * { chips, appliesToLater }. "chips" is null for an empty value. The typed value does not change when an earlier hand
 * changes. With "appliesToLater", the chips are also the new base of the later hands and of the balance, until the next
 * snapshot. Without it, only the start chips of this hand change.
 *
 * Sources: "Poker PRD Part 2", M4-08-R1, R6, R11, R12, M5-05-R1, R4 to R8, R12, R14, and the answers O15 and O16 of
 * POKER-54. All functions are pure.
 */
import { isObject } from './data-utils.js';
import { MISSING_DATA, settleRecord } from './settlement.js';

/** The source of the start chips of a hand (M4-08-R11). */
export const START_CHIPS_SOURCE = Object.freeze({
  TYPED: 'typed',
  BALANCE: 'balance',
  SNAPSHOT: 'snapshot',
  PENDING: 'pending',
  NONE: 'none',
});

/**
 * Settles all the hands of a tournament, in their order.
 * @param {object} tournament - the tournament
 * @returns {{ entries: { record: object, startChips: number | null, startChipsSource: object, settlement: object }[],
 *   balance: object }} one entry for each record, with the chips of Hero before the hand (null if they are not known) and
 *   their source (startChipsFactsOf), and the balance (balanceOf)
 */
export function settleTournament(tournament) {
  const records = tournament.records ?? [];
  const snapshotsAfter = snapshotsByPlace(tournament);
  let balance = withSnapshots(emptyBalance(), snapshotsAfter.get(null));
  const entries = records.map((record, index) => {
    const { startChips, startChipsSource } = startChipsBefore(record, balance);
    const entry = { record, startChips, startChipsSource, settlement: settleRecord(record, { startChips }) };
    const base = withTypedBase(balance, record, records[index - 1]?.id ?? null);
    balance = withSnapshots(withEntry(base, entry), snapshotsAfter.get(record.id));
    return entry;
  });
  return { entries, balance };
}

/**
 * Gives the balance of now (M5-05-R1, R6).
 * @param {object} tournament - the tournament
 * @returns {{ chips: number | null, isPending: boolean, confirmedAfterId: number | null, snapshot: object | null,
 *   entries: object[], waitsFor: { recordId: number, missing: string[] }[] }} "chips" are the last confirmed chips
 *   (null with no snapshot), "confirmedAfterId" is the last hand in them, "entries" are the hands after the last
 *   snapshot, and "waitsFor" are the pending hands
 */
export function balanceOf(tournament) {
  return settleTournament(tournament).balance;
}

/**
 * Gives the settlement of one hand of a tournament.
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the record
 * @returns {object | null} the settlement (settlement.js), or null if the tournament has no such record
 */
export function settlementOf(tournament, recordId) {
  return entryOf(tournament, recordId)?.settlement ?? null;
}

/**
 * Gives the start chips of a hand: the balance before the hand (M4-08-R1).
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the record
 * @returns {number | null} the chips, or null if they are not known
 */
export function startChipsOf(tournament, recordId) {
  return entryOf(tournament, recordId)?.startChips ?? null;
}

/**
 * Gives the start chips of a hand with their source ("Edit context", M4-08-R11).
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the record
 * @returns {{ startChips: number | null, source: { kind: string, recordId?: number, recordIds?: number[],
 *   snapshot?: object } }} "source.kind" is a START_CHIPS_SOURCE value: "balance" has the last hand of the balance,
 *   "snapshot" has the snapshot directly before the hand, and "pending" has the hands that wait
 */
export function startChipsFactsOf(tournament, recordId) {
  const entry = entryOf(tournament, recordId);
  return entry
    ? { startChips: entry.startChips, source: entry.startChipsSource }
    : { startChips: null, source: { kind: START_CHIPS_SOURCE.NONE } };
}

/**
 * Gives the start chips that the player typed for a hand.
 * @param {object} record - the record
 * @returns {{ chips: number | null, appliesToLater: boolean } | null} the typed value, or null if the App calculates it
 */
export function typedStartChipsOf(record) {
  const typed = record.startChips;
  if (!isObject(typed) || !(typed.chips === null || Number.isInteger(typed.chips))) {
    return null;
  }
  return { chips: typed.chips, appliesToLater: Boolean(typed.appliesToLater) };
}

/**
 * Gives the start chips of the player that are also the new base of the later hands and of the balance (M4-08-R12).
 * @param {object} record - the record
 * @returns {number | null} the chips, or null if the balance before the hand does not change
 */
export function typedBaseOf(record) {
  const typed = typedStartChipsOf(record);
  return typed && typed.appliesToLater ? typed.chips : null;
}

/**
 * Gives the balance before a hand, as the App shows it for that hand: the last confirmed chips and the mark "Pending".
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the record
 * @returns {object} the balance (balanceOf) of the hands before the record; the balance of now if the record does not exist
 */
export function balanceBefore(tournament, recordId) {
  const index = tournament.records.findIndex((record) => record.id === recordId);
  return balanceOf(index === -1 ? tournament : { ...tournament, records: tournament.records.slice(0, index) });
}

/**
 * Finds the hand after which the settled balance is 0 (M4-01-R13, M5-05-R13). A snapshot of 0 has its own question
 * (M5-01-R15), and a hand that waits does not make the balance 0.
 * @param {object} tournament - the tournament
 * @returns {number | null} the internal number of the hand, or null if no hand made the balance 0
 */
export function zeroBalanceHandOf(tournament) {
  const { chips, isPending, entries } = balanceOf(tournament);
  if (isPending || chips !== 0) {
    return null;
  }
  return entries.findLast((entry) => entry.settlement.net !== 0)?.record.id ?? null;
}

function startChipsBefore(record, balance) {
  const typed = typedStartChipsOf(record);
  if (typed) {
    return { startChips: typed.chips, startChipsSource: { kind: START_CHIPS_SOURCE.TYPED } };
  }
  return { startChips: balance.isPending ? null : balance.chips, startChipsSource: sourceOf(balance) };
}

function sourceOf({ chips, isPending, waitsFor, entries, confirmedAfterId, snapshot }) {
  if (chips === null) {
    return { kind: START_CHIPS_SOURCE.NONE };
  }
  if (isPending) {
    return { kind: START_CHIPS_SOURCE.PENDING, recordIds: waitsFor.map((waiting) => waiting.recordId) };
  }
  return entries.length === 0 && snapshot
    ? { kind: START_CHIPS_SOURCE.SNAPSHOT, snapshot }
    : { kind: START_CHIPS_SOURCE.BALANCE, recordId: confirmedAfterId };
}

/**
 * The typed start chips that apply to the later hands replace the balance before the hand. Nothing is pending after them,
 * and they are the confirmed balance after the hand before.
 */
function withTypedBase(balance, record, previousRecordId) {
  const chips = typedBaseOf(record);
  return chips === null ? balance : { ...balance, chips, isPending: false, waitsFor: [], confirmedAfterId: previousRecordId };
}

function entryOf(tournament, recordId) {
  return settleTournament(tournament).entries.find((entry) => entry.record.id === recordId) ?? null;
}

function emptyBalance() {
  return { chips: null, isPending: false, confirmedAfterId: null, snapshot: null, entries: [], waitsFor: [] };
}

/** A snapshot replaces the balance, and nothing is pending after it (M5-05-R8). */
function withSnapshots(balance, snapshots = []) {
  const last = snapshots.at(-1);
  return last ? { ...emptyBalance(), chips: last.chips, confirmedAfterId: last.afterRecordId ?? null, snapshot: last } : balance;
}

function withEntry(balance, entry) {
  if (balance.chips === null) {
    return balance;
  }
  const { record, settlement } = entry;
  const next = { ...balance, entries: [...balance.entries, entry] };
  if (settlement.net === null) {
    return waitingFor(next, record.id, settlement.missing);
  }
  if (balance.isPending) {
    return next;
  }
  const chips = balance.chips + settlement.net;
  // A balance below 0 shows that a record is missing or not correct: the player types a snapshot (M5-05-R12).
  return chips < 0 ? waitingFor(next, record.id, [MISSING_DATA.SNAPSHOT]) : { ...next, chips, confirmedAfterId: record.id };
}

function waitingFor(balance, recordId, missing) {
  return { ...balance, isPending: true, waitsFor: [...balance.waitsFor, { recordId, missing }] };
}

/** The snapshots by the record before them; the key null has the snapshots before the first record. */
function snapshotsByPlace(tournament) {
  const places = new Map();
  for (const snapshot of tournament.chipSnapshots ?? []) {
    const place = snapshot.afterRecordId ?? null;
    places.set(place, [...(places.get(place) ?? []), snapshot]);
  }
  return places;
}
