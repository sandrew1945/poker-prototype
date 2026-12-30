/**
 * The table events of P05 ("Poker PRD Part 1", M3-02): a bust, a sit-out, a
 * player who left (the seat is empty), a seat that a new player filled, a
 * player who is back in the seat, a change of Hero's seat, and a change of the
 * table type (M3-02-R15, R16). The player reports only a change of the table. The seats, the rotation, and Hero's
 * position follow (table-rules.js). A bust of Hero is not a table event: it
 * shows the question of P03-E (M3-02-R11).
 *
 * The seat states of a table come from the seat states of its set-up and from
 * its events, in the order of the events. Thus an edit or a delete of an older
 * event gives the correct seats. An event changes the table from the time of
 * the event: the hands that the player recorded before do not change.
 *
 * Shape of an event: { id, kind, seat, time, beforeRecordId }: "beforeRecordId" is the internal number of the hand
 * that the event is before (hand-numbers.js).
 * - A change of Hero's seat also has fromSeat: the old seat of Hero becomes empty.
 * - A change of the table type has no seat. It has { fromSeatCount, toSeatCount, moves, buttonSeat, blinds }: the moves of
 *   the players of the seats that go away (withSeatMoves), the new Button seat that the player selected or null, and
 *   the reference seats { before, after } of a Button seat that the App uses at once.
 *
 * "Starts from" (M3-02-R14): an event before the current hand changes the current hand. An event before the hand after
 * it (tournament.nextRecordId) waits for that hand: the table keeps the seats of the current hand in "handSeats"
 * (table-rules.js). The functions get "nextRecordId" to find the events that wait.
 *
 * The table keeps { events, setupSeats: { seatCount, heroSeat, emptySeats, sitOutSeats }, nextEventId }.
 * After a move to a new table, the tournament keeps the earlier tables:
 * earlierTables: [{ time, beforeRecordId, table }].
 * All functions are pure.
 */
import { blindsForButton, SEAT_STATE, withSeatCount, withSeatMoves, withSeatState } from './table-rules.js';

/** The kinds of a table event (M3-02-R2, R12). */
export const TABLE_EVENT_KIND = Object.freeze({
  BUST: 'bust',
  SIT_OUT: 'sitOut',
  LEFT: 'left',
  SEAT_FILLED: 'seatFilled',
  BACK_IN_SEAT: 'backInSeat',
  CHANGE_SEAT: 'changeSeat',
  TABLE_TYPE: 'tableType',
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
 * The events of a seat for each seat state (M3-02-R2, R12, A4). One tap on a sit-out seat records its first event.
 * A press and hold shows all of them (P05-F).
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
 * Gives the events that a seat in a state can have.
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
    setupSeats: { seatCount: table.seatCount, heroSeat: table.heroSeat, emptySeats: [...listOf(table.emptySeats)], sitOutSeats: [...listOf(table.sitOutSeats)] },
    events: [],
    nextEventId: 1,
  };
}

/**
 * Adds an event. The seat gets the state of the event.
 * @param {object} table - the table
 * @param {{ kind: string, seat: number | null, time: string, beforeRecordId: number }} fields - the event, with the
 *   fields of its kind (see the shape of an event above)
 * @param {number | null} [nextRecordId] - the internal number of the hand after the current hand
 * @returns {{ table: object, lastEvent: object }} the new table, and the event with its ID
 */
export function addTableEvent(table, fields, nextRecordId = null) {
  const id = Number.isInteger(table.nextEventId) ? table.nextEventId : nextIdOf(listOf(table.events));
  const event = { id, ...fields };
  const changed = applyEvent({ ...table, events: [...listOf(table.events), event], nextEventId: id + 1 }, event);
  const located = withButtonOfEvent(withHandSeats(changed, nextRecordId), event, nextRecordId);
  return { table: located, lastEvent: findTableEvent(located, id) };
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
 * Changes the time of an event and the hand that it is before (P05-G, M3-02-R3). The newest seats do not change. The
 * seats of the current hand change if the event starts to wait for the hand after it, or does not wait any more.
 * @param {object} table - the table
 * @param {number} eventId - the ID of the event
 * @param {{ time: string, beforeRecordId: number }} details - the new values
 * @param {number | null} [nextRecordId] - the internal number of the hand after the current hand
 * @returns {object} the new table; the same table if the event is not known
 */
export function editTableEvent(table, eventId, { time, beforeRecordId }, nextRecordId = null) {
  const event = findTableEvent(table, eventId);
  if (!event) {
    return table;
  }
  const edited = { ...event, time, beforeRecordId };
  if (isWaiting(event, nextRecordId) === isWaiting(edited, nextRecordId)) {
    return withEvent(table, edited);
  }
  const changed = withEvent(withoutButtonOfEvent(table, event), edited);
  return withButtonOfEvent(withHandSeats(changed, nextRecordId), edited, nextRecordId);
}

/**
 * Deletes an event (P05-G, "Delete event", no confirmation; also "Undo" of the newest event).
 * @param {object} table - the table
 * @param {number} eventId - the ID of the event
 * @param {number | null} [nextRecordId] - the internal number of the hand after the current hand
 * @returns {object} the new table; the same table if the event is not known
 */
export function deleteTableEvent(table, eventId, nextRecordId = null) {
  const event = findTableEvent(table, eventId);
  if (!event) {
    return table;
  }
  const events = table.events.filter((candidate) => candidate.id !== eventId);
  return withHandSeats(withEventSeats({ ...withoutButtonOfEvent(table, event), events }), nextRecordId);
}

/**
 * Moves the events before one hand to a different hand: after a delete of the hand, its events are before the next
 * hand. An event stays with its hand when only the display numbers move (M3-02-R3, M4-10-R19).
 * @param {object} table - the table
 * @param {number} fromRecordId - the internal number of the hand that is no longer there
 * @param {number} toRecordId - the internal number of the hand that gets the events
 * @param {number | null} [nextRecordId] - the internal number of the hand after the current hand, after the move
 * @returns {object} the new table; the same table if it has no such event
 */
export function withEventsMoved(table, fromRecordId, toRecordId, nextRecordId = null) {
  if (!table || !listOf(table.events).some((event) => event.beforeRecordId === fromRecordId)) {
    return table;
  }
  const events = table.events.map((event) => (event.beforeRecordId === fromRecordId ? { ...event, beforeRecordId: toRecordId } : event));
  return nextRecordId === null ? { ...table, events } : withHandSeats({ ...table, events }, nextRecordId);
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

function isWaiting(event, nextRecordId) {
  return nextRecordId !== null && event.beforeRecordId === nextRecordId;
}

function withEvent(table, changed) {
  return { ...table, events: table.events.map((event) => (event.id === changed.id ? changed : event)) };
}

/** While an event waits, the current hand has the seats of the events that do not wait (M3-02-R14). */
function withHandSeats(table, nextRecordId) {
  const events = listOf(table.events).filter((event) => !isWaiting(event, nextRecordId));
  if (events.length === listOf(table.events).length) {
    return { ...table, handSeats: null, movedButtonSeat: null };
  }
  const { seatCount, heroSeat, emptySeats, sitOutSeats } = withEventSeats({ ...table, events });
  return { ...table, handSeats: { seatCount, heroSeat, emptySeats, sitOutSeats } };
}

/**
 * Uses the new Button seat of a smaller table (M3-02-R16): at once, or with the hand after the current hand if the
 * event waits. The event keeps the reference seats before and after a change at once.
 */
function withButtonOfEvent(table, event, nextRecordId) {
  if (!Number.isInteger(event.buttonSeat)) {
    return table;
  }
  if (isWaiting(event, nextRecordId)) {
    return withEvent({ ...table, movedButtonSeat: event.buttonSeat }, { ...event, blinds: null });
  }
  const after = blindsForButton(table, event.buttonSeat);
  return withEvent({ ...table, lastBlinds: after }, { ...event, blinds: { before: table.lastBlinds, after } });
}

/** Gives the earlier Button seat back. After a later hand or a calibration, the Button stays. */
function withoutButtonOfEvent(table, { buttonSeat, blinds }) {
  if (Number.isInteger(buttonSeat) && table.movedButtonSeat === buttonSeat) {
    return { ...table, movedButtonSeat: null };
  }
  const isButtonOfEvent = blinds && table.lastBlinds && blinds.after.smallBlindSeat === table.lastBlinds.smallBlindSeat &&
    blinds.after.bigBlindSeat === table.lastBlinds.bigBlindSeat;
  return isButtonOfEvent ? { ...table, lastBlinds: blinds.before } : table;
}

/** The seats of the set-up, then each event in its order. */
function withEventSeats(table) {
  const setup = table.setupSeats ?? { heroSeat: table.heroSeat, emptySeats: [], sitOutSeats: [] };
  const start = {
    ...table,
    seatCount: setup.seatCount ?? table.seatCount,
    heroSeat: setup.heroSeat ?? table.heroSeat,
    emptySeats: [...listOf(setup.emptySeats)],
    sitOutSeats: [...listOf(setup.sitOutSeats)],
  };
  return listOf(table.events).reduce(applyEvent, start);
}

/**
 * The seat of the event gets its state. A change of Hero's seat also empties the old seat (M3-02-R8). A change of the
 * table type moves the players of the seats that go away, and then changes the number of seats.
 */
function applyEvent(table, event) {
  if (event.kind === TABLE_EVENT_KIND.TABLE_TYPE) {
    return withSeatCount(withSeatMoves(table, event.moves), event.toSeatCount);
  }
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
