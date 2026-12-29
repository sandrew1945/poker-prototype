/**
 * The states of the page P05 (Table and position) for the tool "State list":
 * the 8 states of the drafts P05-table-position-v2-1 to -3 ("Poker PRD Part
 * 1", section 7.3; card POKER-20). Each state is data (see state-list.js). A
 * state of P05 can have "tableView": the page state of P05 (table-view.js).
 *
 * The drafts P05-E and P05-H show the event "15:20 · Before hand 25 · Seat 4
 * bust". The sample tournament has the next hand 28, but the state keeps the
 * values of the drafts. The states P05-A and P05-C use the situation "Before
 * the start": its clock is not synced (draft SB-2).
 */
import { deepFreeze } from './data-utils.js';
import { createRoute } from './navigation.js';
import { createSessionData, SITUATION_ID } from './situations.js';
import { addTableEvent, deleteTableEvent, TABLE_EVENT_KIND, withSetupSeats } from './table-events.js';
import { blindsForButton, createEmptyTable, withTablePositions } from './table-rules.js';
import { MENU_KIND, SETUP_STEP } from './table-view.js';

const P05 = createRoute('P05');

/** The sample tournament after the bust of seat 4 (drafts P05-E and P05-H): 8 players in the rotation. */
const AFTER_SEAT_4_BUST = (() => {
  const tournament = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
  const { table, lastEvent } = addTableEvent(tournament.table, {
    kind: TABLE_EVENT_KIND.BUST,
    seat: 4,
    time: '16:16',
    beforeRecordId: tournament.currentRecordId,
  });
  return { tournament: withTablePositions({ ...tournament, table }), eventId: lastEvent.id };
})();

/**
 * The data changes that give a tournament its table, its number of players, and Hero's position.
 * @param {object} tournament - the tournament with the new table
 * @returns {object[]} the changes
 */
export function tableChanges(tournament) {
  return [
    { path: 'tournament.table', value: tournament.table },
    { path: 'tournament.playerCount', value: tournament.playerCount },
    { path: 'tournament.heroPosition', value: tournament.heroPosition },
  ];
}

/** The data changes of the drafts P05-E and P05-H: seat 4 bust. */
export const SEAT_4_BUST_CHANGES = deepFreeze(tableChanges(AFTER_SEAT_4_BUST.tournament));

/**
 * The data changes of the test task T06 for a seat filled (M3-02-A9): seat 7 is empty. The sample table
 * has no event "Seat 7 seat filled", and the Button stays on seat 6.
 */
export const SEAT_7_EMPTY_CHANGES = deepFreeze((() => {
  const tournament = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
  const filledEvent = tournament.table.events.find((event) => event.kind === TABLE_EVENT_KIND.SEAT_FILLED && event.seat === 7);
  const table = deleteTableEvent(tournament.table, filledEvent.id);
  const withButton = { ...table, lastBlinds: blindsForButton(table, tournament.table.buttonSeat) };
  return tableChanges(withTablePositions({ ...tournament, table: withButton }));
})());

/**
 * The data changes of the state P07-F: a table with 10 seats, all occupied, Hero in seat 5, and the
 * Button in seat 6. The position keys then have 10 keys (draft P07-F).
 */
export const TEN_SEATS_CHANGES = deepFreeze((() => {
  const tournament = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
  const seats = withSetupSeats({ ...createEmptyTable(10), isSet: true, heroSeat: 5 });
  return tableChanges(withTablePositions({ ...tournament, table: { ...seats, lastBlinds: blindsForButton(seats, 6) } }));
})());

function tableState(stateId, name, { situationId = SITUATION_ID.IN_PROGRESS, changes = [], tableView = {} } = {}) {
  return { stateId, name, group: 'P05', route: P05, situationId, conditions: {}, changes, tableView };
}

function setup(fields) {
  return {
    seatCount: 9, step: SETUP_STEP.YOUR_SEAT, heroSeat: null, buttonSeat: null, selectedPosition: null, emptySeats: [], sitOutSeats: [], ...fields,
  };
}

export const TABLE_PAGE_STATES = deepFreeze([
  tableState('P05-A', 'Set-up of a table with 9 seats', {
    situationId: SITUATION_ID.BEFORE_START,
    tableView: { setup: setup({ step: SETUP_STEP.SEAT_STATES, heroSeat: 5, buttonSeat: 6, emptySeats: [7], sitOutSeats: [3] }) },
  }),
  tableState('P05-C', 'Set-up of a table with 10 seats: position in place of the Button seat', {
    situationId: SITUATION_ID.BEFORE_START,
    tableView: { setup: setup({ seatCount: 10, step: SETUP_STEP.BUTTON_SEAT, heroSeat: 5 }) },
  }),
  tableState('P05-B', 'Events and calibration: menu of a seat', { tableView: { menu: { kind: MENU_KIND.SEAT, seat: 4 } } }),
  tableState('P05-D', 'Menu of the Hero seat', { tableView: { menu: { kind: MENU_KIND.HERO, seat: 5 } } }),
  tableState('P05-E', 'After an event: undo and quick input', {
    changes: SEAT_4_BUST_CHANGES,
    tableView: { lastEventId: AFTER_SEAT_4_BUST.eventId },
  }),
  tableState('P05-F', 'Press and hold: menu of a sit-out seat', { tableView: { menu: { kind: MENU_KIND.ALL, seat: 3 } } }),
  tableState('P05-G', 'Edit of an event', { tableView: { editEventId: 2 } }),
  tableState('P05-H', 'Change of the Hero seat', { changes: SEAT_4_BUST_CHANGES, tableView: { isChangingSeat: true } }),
]);
