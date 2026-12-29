/**
 * The table events of P05 ("Poker PRD Part 1", M3-02): a bust, a sit-out, a
 * player who left (the seat is empty), a seat that a new player filled, a
 * player who is back in the seat, and a change of Hero's seat. The player
 * reports only a change of the table. The seats, the rotation, and Hero's
 * position follow (table-rules.js). A bust of Hero is not a table event: it
 * shows the question of P03-E (M3-02-R11).
 *
 * The seat states of a table come from the seat states of its set-up and from
 * its events, in the order of the events. Thus an edit or a delete of an older
 * event gives the correct seats. An event changes the table from the time of
 * the event: the hands that the player recorded before do not change.
 *
 * Shape of an event: { id, kind, seat, time, beforeRecordId }: "beforeRecordId" is the internal number of the hand
 * that the event is before (hand-numbers.js). A change of
 * Hero's seat also has fromSeat: the old seat of Hero becomes empty.
 * The table keeps { events, setupSeats: { heroSeat, emptySeats, sitOutSeats }, nextEventId }.
 * After a move to a new table, the tournament keeps the earlier tables:
 * earlierTables: [{ time, beforeRecordId, table }].
 * All functions are pure.
 */
import { SEAT_STATE, withSeatState } from './table-rules.js';

/** The kinds of a table event (M3-02-R2, R12). */
export const TABLE_EVENT_KIND = Object.freeze({
  BUST: 'bust',
  SIT_OUT: 'sitOut',
  LEFT: 'left',
  SEAT_FILLED: 'seatFilled',
  BACK_IN_SEAT: 'backInSeat',
  CHANGE_SEAT: 'changeSeat',
});

/** The seat state after each kind of event. */
const SEAT_STATE_AFTER = Object.freeze({
  [TABLE_EVENT_KIND.BUST]: SEAT_STATE.EMPTY,
  [TABLE_EVENT_KIND.SIT_OUT]: SEAT_STATE.SIT_OUT,
  [TABLE_EVENT_KIND.LEFT]: SEAT_STATE.EMPTY,
  [TABLE_EVENT_KIND.SEAT_FILLED]: SEAT_STATE.OCCUPIED,
  [TABLE_EVENT_KIND.BACK_IN_SEAT]: SEAT_STATE.OCCUPIED,
  [TABLE_EVENT_KIND.CHANGE_SEAT]: SEAT_STATE.OCCUPIED,
});

/**
 * The events of a seat for each seat state (M3-02-R2, R12, A4). The first event is the event of one tap
 * on an empty or a sit-out seat. A press and hold shows all of them (P05-F).
 */
const EVENT_KINDS_FOR_STATE = Object.freeze({
  [SEAT_STATE.OCCUPIED]: Object.freeze([TABLE_EVENT_KIND.BUST, TABLE_EVENT_KIND.SIT_OUT, TABLE_EVENT_KIND.LEFT]),
  [SEAT_STATE.EMPTY]: Object.freeze([TABLE_EVENT_KIND.SEAT_FILLED]),
  [SEAT_STATE.SIT_OUT]: Object.freeze([TABLE_EVENT_KIND.BACK_IN_SEAT, TABLE_EVENT_KIND.BUST]),
});

/**
 * Tells if a value is a kind of a table event.
 * @param {unknown} kind - the value
 * @returns {boolean} true for a TABLE_EVENT_KIND value
 */
export function isTableEventKind(kind) {
  return Object.values(TABLE_EVENT_KIND).includes(kind);
}

/**
 * Gives the events that a seat in a state can have, the event of one tap first.
 * @param {string} seatState - a SEAT_STATE value
 * @returns {readonly string[]} the TABLE_EVENT_KIND values
 */
export function eventKindsFor(seatState) {
  return EVENT_KINDS_FOR_STATE[seatState] ?? [];
}

/**
 * Gives a table with its set-up seats and no events: a new set-up (M3-01).
 * @param {object} table - the table, with the seat states of the set-up
 * @returns {object} the table
 */
export function withSetupSeats(table) {
  return {
    ...table,
    setupSeats: { heroSeat: table.heroSeat, emptySeats: [...listOf(table.emptySeats)], sitOutSeats: [...listOf(table.sitOutSeats)] },
    events: [],
    nextEventId: 1,
  };
}

/**
 * Adds an event. The seat gets the state of the event.
 * @param {object} table - the table
 * @param {{ kind: string, seat: number, time: string, beforeRecordId: number, fromSeat?: number }} event
 *   the event; fromSeat only for a change of Hero's seat
 * @returns {{ table: object, lastEvent: object }} the new table, and the event with its ID
 */
export function addTableEvent(table, { kind, seat, time, beforeRecordId, fromSeat }) {
  const id = Number.isInteger(table.nextEventId) ? table.nextEventId : nextIdOf(listOf(table.events));
  const event = kind === TABLE_EVENT_KIND.CHANGE_SEAT
    ? { id, kind, seat, fromSeat, time, beforeRecordId }
    : { id, kind, seat, time, beforeRecordId };
  return { table: applyEvent({ ...table, events: [...listOf(table.events), event], nextEventId: id + 1 }, event), lastEvent: event };
}

/**
 * Finds an event of the table.
 * @param {object} table - the table
 * @param {number} eventId - the ID of the event
 * @returns {object | null} the event
 */
export function findTableEvent(table, eventId) {
  return listOf(table.events).find((event) => event.id === eventId) ?? null;
}

/**
 * Changes the time of an event and the hand that it is before (P05-G, M3-02-R3). The seats do not change.
 * @param {object} table - the table
 * @param {number} eventId - the ID of the event
 * @param {{ time: string, beforeRecordId: number }} details - the new values
 * @returns {object} the new table; the same table if the event is not known
 */
export function editTableEvent(table, eventId, { time, beforeRecordId }) {
  if (!findTableEvent(table, eventId)) {
    return table;
  }
  return { ...table, events: table.events.map((event) => (event.id === eventId ? { ...event, time, beforeRecordId } : event)) };
}

/**
 * Deletes an event (P05-G, "Delete event", no confirmation; also "Undo" of P05-E).
 * @param {object} table - the table
 * @param {number} eventId - the ID of the event
 * @returns {object} the new table; the same table if the event is not known
 */
export function deleteTableEvent(table, eventId) {
  if (!findTableEvent(table, eventId)) {
    return table;
  }
  return withEventSeats({ ...table, events: table.events.filter((event) => event.id !== eventId) });
}

/**
 * Moves the events before one hand to a different hand: after a delete of the hand, its events are before the next
 * hand. An event stays with its hand when only the display numbers move (M3-02-R3, M4-10-R19).
 * @param {object} table - the table
 * @param {number} fromRecordId - the internal number of the hand that is no longer there
 * @param {number} toRecordId - the internal number of the hand that gets the events
 * @returns {object} the new table; the same table if it has no such event
 */
export function withEventsMoved(table, fromRecordId, toRecordId) {
  if (!table || !listOf(table.events).some((event) => event.beforeRecordId === fromRecordId)) {
    return table;
  }
  const events = table.events.map((event) => (event.beforeRecordId === fromRecordId ? { ...event, beforeRecordId: toRecordId } : event));
  return { ...table, events };
}

/**
 * Keeps the table that the player leaves: the set-up after "Move table" or after "Re-buy" (M3-02-R7). The
 * earlier table, with its seats and its events, stays in the data of the tournament (earlierTables, the
 * newest last), with the time of the move and the hand after it. P05 does not show it.
 * @param {object} tournament - the tournament, with the table that the player leaves
 * @param {{ time: string, beforeRecordId: number }} move - the time and the next hand at the move
 * @returns {object} the new tournament; the same tournament if its table is not set
 */
export function keepEarlierTable(tournament, { time, beforeRecordId }) {
  const { table } = tournament;
  if (!table || !table.isSet) {
    return tournament;
  }
  return { ...tournament, earlierTables: [...listOf(tournament.earlierTables), { time, beforeRecordId, table }] };
}

/**
 * Gives the events, the newest first, for the list "Recent events".
 * @param {object} table - the table
 * @param {number} [seat] - only the events of this seat (P05-F)
 * @returns {object[]} the events
 */
export function recentEvents(table, seat = null) {
  const events = listOf(table.events).filter((event) => seat === null || event.seat === seat);
  return [...events].reverse();
}

// ---- Helpers ---------------------------------------------------------------

/** The seats of the set-up, then each event in its order. */
function withEventSeats(table) {
  const setup = table.setupSeats ?? { heroSeat: table.heroSeat, emptySeats: [], sitOutSeats: [] };
  const start = {
    ...table,
    heroSeat: setup.heroSeat ?? table.heroSeat,
    emptySeats: [...listOf(setup.emptySeats)],
    sitOutSeats: [...listOf(setup.sitOutSeats)],
  };
  return listOf(table.events).reduce(applyEvent, start);
}

/** The seat of the event gets its state. A change of Hero's seat also empties the old seat (M3-02-R8). */
function applyEvent(table, event) {
  if (event.kind !== TABLE_EVENT_KIND.CHANGE_SEAT) {
    return withSeatState(table, event.seat, SEAT_STATE_AFTER[event.kind]);
  }
  const left = withSeatState(table, event.fromSeat, SEAT_STATE.EMPTY);
  return { ...withSeatState(left, event.seat, SEAT_STATE.OCCUPIED), heroSeat: event.seat };
}

function nextIdOf(events) {
  return events.reduce((highest, event) => Math.max(highest, event.id), 0) + 1;
}

function listOf(value) {
  return Array.isArray(value) ? value : [];
}
