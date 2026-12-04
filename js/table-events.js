/**
 * The table events of P05 ("Poker PRD Part 1", M3-02): a bust, a sit-out, a
 * player who left (the seat is empty), a seat that a new player filled, and a
 * player who is back in the seat. The player reports only a change of the
 * table. The seats, the rotation, and Hero's position follow (table-rules.js).
 *
 * The seat states of a table come from the seat states of its set-up and from
 * its events, in the order of the events. Thus an edit or a delete of an older
 * event gives the correct seats. An event changes the table from the time of
 * the event: the hands that the player recorded before do not change.
 *
 * Shape of an event: { id, kind, seat, time, beforeHandNumber }.
 * The table keeps { events, setupSeats: { emptySeats, sitOutSeats }, nextEventId }.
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
});

/** The seat state after each kind of event. */
const SEAT_STATE_AFTER = Object.freeze({
  [TABLE_EVENT_KIND.BUST]: SEAT_STATE.EMPTY,
  [TABLE_EVENT_KIND.SIT_OUT]: SEAT_STATE.SIT_OUT,
  [TABLE_EVENT_KIND.LEFT]: SEAT_STATE.EMPTY,
  [TABLE_EVENT_KIND.SEAT_FILLED]: SEAT_STATE.OCCUPIED,
  [TABLE_EVENT_KIND.BACK_IN_SEAT]: SEAT_STATE.OCCUPIED,
});

/** The events of a seat menu for each seat state (M3-02-R12: one tap on an empty or a sit-out seat). */
const EVENT_KINDS_FOR_STATE = Object.freeze({
  [SEAT_STATE.OCCUPIED]: Object.freeze([TABLE_EVENT_KIND.BUST, TABLE_EVENT_KIND.SIT_OUT, TABLE_EVENT_KIND.LEFT]),
  [SEAT_STATE.EMPTY]: Object.freeze([TABLE_EVENT_KIND.SEAT_FILLED]),
  [SEAT_STATE.SIT_OUT]: Object.freeze([TABLE_EVENT_KIND.BACK_IN_SEAT, TABLE_EVENT_KIND.BUST, TABLE_EVENT_KIND.LEFT]),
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
    setupSeats: { emptySeats: [...listOf(table.emptySeats)], sitOutSeats: [...listOf(table.sitOutSeats)] },
    events: [],
    nextEventId: 1,
  };
}

/**
 * Adds an event. The seat gets the state of the event.
 * @param {object} table - the table
 * @param {{ kind: string, seat: number, time: string, beforeHandNumber: number }} event - the event
 * @returns {object} the new table, and the event with its ID in "lastEvent"
 */
export function addTableEvent(table, { kind, seat, time, beforeHandNumber }) {
  const id = Number.isInteger(table.nextEventId) ? table.nextEventId : nextIdOf(listOf(table.events));
  const event = { id, kind, seat, time, beforeHandNumber };
  return {
    table: withSeatState({ ...table, events: [...listOf(table.events), event], nextEventId: id + 1 }, seat, SEAT_STATE_AFTER[kind]),
    lastEvent: event,
  };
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
 * Changes the kind of an event (P05-G). The seats come again from the set-up and the events.
 * @param {object} table - the table
 * @param {number} eventId - the ID of the event
 * @param {string} kind - the new TABLE_EVENT_KIND value
 * @returns {object} the new table; the same table if the event or the kind is not known
 */
export function changeTableEvent(table, eventId, kind) {
  if (!findTableEvent(table, eventId) || !isTableEventKind(kind)) {
    return table;
  }
  const events = table.events.map((event) => (event.id === eventId ? { ...event, kind } : event));
  return withEventSeats({ ...table, events });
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
  const setup = table.setupSeats ?? { emptySeats: [], sitOutSeats: [] };
  const start = { ...table, emptySeats: [...listOf(setup.emptySeats)], sitOutSeats: [...listOf(setup.sitOutSeats)] };
  return listOf(table.events).reduce((current, event) => withSeatState(current, event.seat, SEAT_STATE_AFTER[event.kind]), start);
}

function nextIdOf(events) {
  return events.reduce((highest, event) => Math.max(highest, event.id), 0) + 1;
}

function listOf(value) {
  return Array.isArray(value) ? value : [];
}
