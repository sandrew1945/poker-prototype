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
 * Sources: "Poker PRD Part 2", M4-08-R1, R6, M5-05-R1, R4 to R8, R12, R14, and the answer O16 of POKER-54.
 * All functions are pure.
 */
import { MISSING_DATA, settleRecord } from './settlement.js';

/**
 * Settles all the hands of a tournament, in their order.
 * @param {object} tournament - the tournament
 * @returns {{ entries: { record: object, startChips: number | null, settlement: object }[], balance: object }}
 *   one entry for each record, with the chips of Hero before the hand (null if they are not known), and the balance (balanceOf)
 */
export function settleTournament(tournament) {
  const records = tournament.records ?? [];
  const snapshotsAfter = snapshotsByPlace(tournament);
  let balance = withSnapshots(emptyBalance(), snapshotsAfter.get(null));
  const entries = records.map((record) => {
    const startChips = balance.isPending ? null : balance.chips;
    const entry = { record, startChips, settlement: settleRecord(record, { startChips }) };
    balance = withSnapshots(withEntry(balance, entry), snapshotsAfter.get(record.id));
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
