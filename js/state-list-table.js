/**
 * The states of the page P05 (Table and position) for the tool "State list":
 * the 14 states of the drafts P05-table-position-v2-1 to -6 ("Poker PRD Part
 * 1", section 7.3; cards POKER-20 and POKER-62). Each state is data (see state-list.js). A
 * state of P05 can have "tableView": the page state of P05 (table-view.js).
 *
 * P05-Q, P05-K, and P05-I are the new drafts of P05-A, P05-B, and P05-E.
 * The draft P05-H shows a different event before hand 25. The state uses the event of the draft P05-I. The states
 * P05-Q and P05-C use the situation "Before the start": its clock is not synced (draft SB-2).
 * In the states P05-J to P05-N and P05-P, hand 28 has an input, so "Starts from" shows (M3-02-R14).
 */
import { deepFreeze } from './data-utils.js';
import { createRoute } from './navigation.js';
import { createSessionData, SITUATION_ID } from './situations.js';
import { LISTED_INPUT_KIND, SAMPLE_TIME_NOW, timeLeft, tournamentChange } from './state-list-records.js';
import { addTableEvent, deleteTableEvent, TABLE_EVENT_KIND, withSetupSeats } from './table-events.js';
import { blindsForButton, createEmptyTable, withTablePositions } from './table-rules.js';
import { createTypeChange } from './table-type-change.js';
import { MENU_KIND, SETUP_STEP, STARTS_FROM } from './table-view.js';
import { recordFold } from './tournament.js';

const P05 = createRoute('P05');

/** The sample tournament after the bust of seat 4 (draft P05-I): 8 players in the rotation. */
const AFTER_SEAT_4_BUST = (() => {
  const tournament = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
  const { table } = addTableEvent(tournament.table, {
    kind: TABLE_EVENT_KIND.BUST,
    seat: 4,
    time: '16:16',
    beforeRecordId: tournament.currentRecordId,
  });
  return withTablePositions({ ...tournament, table });
})();

/** The answer of the player on the draft P05-N: the player in seat 9 goes to seat 4. */
const SEAT_9_TO_SEAT_4 = Object.freeze([{ fromSeat: 9, toSeat: 4 }]);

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

/** The data changes of the drafts P05-I to P05-N: seat 4 bust. */
export const SEAT_4_BUST_CHANGES = deepFreeze(tableChanges(AFTER_SEAT_4_BUST));

/** The data changes of the draft P05-P: 8 seats from hand 29. Hand 28 has an input and keeps its seats. */
const EIGHT_SEATS_CHANGES = deepFreeze((() => {
  const { table } = addTableEvent(AFTER_SEAT_4_BUST.table, {
    kind: TABLE_EVENT_KIND.TABLE_TYPE,
    seat: null,
    fromSeatCount: 9,
    toSeatCount: 8,
    moves: SEAT_9_TO_SEAT_4,
    buttonSeat: null,
    time: '16:18',
    beforeRecordId: AFTER_SEAT_4_BUST.nextRecordId,
  }, AFTER_SEAT_4_BUST.nextRecordId);
  return [...tableChanges(withTablePositions({ ...AFTER_SEAT_4_BUST, table })), timeLeft(11, 34)];
})());

/** The data changes of the draft P05-O: hand 31, after three folds with no input. The Button is on seat 9. */
const HAND_31_CHANGES = deepFreeze((() => {
  const tournament = ['16:18', '16:20', '16:22'].reduce((current, time) => recordFold(current, { time }), AFTER_SEAT_4_BUST);
  return [tournamentChange(tournament), timeLeft(6, 34)];
})());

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
 * The data changes of the state P06-W: a table with 10 seats, all occupied, Hero in seat 5, and the
 * Button in seat 6. The position keys then have 10 keys (draft P06-W).
 */
export const TEN_SEATS_CHANGES = deepFreeze((() => {
  const tournament = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
  const seats = withSetupSeats({ ...createEmptyTable(10), isSet: true, heroSeat: 5 });
  return tableChanges(withTablePositions({ ...tournament, table: { ...seats, lastBlinds: blindsForButton(seats, 6) } }));
})());

function tableState(stateId, name, { situationId = SITUATION_ID.IN_PROGRESS, changes = [], input = null, tableView = {} } = {}) {
  return { stateId, name, group: 'P05', route: P05, situationId, conditions: {}, changes, input, tableView };
}

/** A state after the bust of seat 4, while hand 28 has an input. */
function startedHandState(stateId, name, tableView, changes = SEAT_4_BUST_CHANGES) {
  return tableState(stateId, name, { changes, input: { kind: LISTED_INPUT_KIND.CURRENT, time: SAMPLE_TIME_NOW, text: 'AKo' }, tableView });
}

function setup(fields) {
  return {
    seatCount: 9, step: SETUP_STEP.YOUR_SEAT, heroSeat: null, buttonSeat: null, selectedPosition: null, emptySeats: [], sitOutSeats: [], ...fields,
  };
}

export const TABLE_PAGE_STATES = deepFreeze([
  tableState('P05-Q', 'Set-up of a table: table type and players now', {
    situationId: SITUATION_ID.BEFORE_START,
    tableView: { setup: setup({ step: SETUP_STEP.SEAT_STATES, heroSeat: 5, buttonSeat: 6, emptySeats: [7], sitOutSeats: [3] }) },
  }),
  tableState('P05-C', 'Set-up of a table with 10 seats: position in place of the Button seat', {
    situationId: SITUATION_ID.BEFORE_START,
    tableView: { setup: setup({ seatCount: 10, step: SETUP_STEP.BUTTON_SEAT, heroSeat: 5 }) },
  }),
  tableState('P05-I', 'Table type and players now, after an event', { changes: SEAT_4_BUST_CHANGES }),
  startedHandState('P05-J', 'Panel of an empty seat', { menu: { kind: MENU_KIND.EMPTY, seat: 4 } }),
  startedHandState('P05-K', 'Menu of a seat: start from this hand', {
    menu: { kind: MENU_KIND.SEAT, seat: 8 },
    startsFrom: STARTS_FROM.THIS_HAND,
  }),
  tableState('P05-D', 'Menu of the Hero seat', { tableView: { menu: { kind: MENU_KIND.HERO, seat: 5 } } }),
  tableState('P05-F', 'Press and hold: menu of a sit-out seat', { tableView: { menu: { kind: MENU_KIND.ALL, seat: 3 } } }),
  tableState('P05-G', 'Edit of an event', { tableView: { editEventId: 2 } }),
  tableState('P05-H', 'Change of the Hero seat', { changes: SEAT_4_BUST_CHANGES, tableView: { isChangingSeat: true } }),
  startedHandState('P05-L', 'Change of the table type', { isTypeListOpen: true }),
  startedHandState('P05-M', 'Smaller table: seat 9 has a player', { typeChange: createTypeChange(8) }),
  startedHandState('P05-N', 'Smaller table: choose a new seat', { typeChange: { ...createTypeChange(8), isChoosingSeat: true } }),
  tableState('P05-O', 'Smaller table: the Button is on seat 9', {
    changes: HAND_31_CHANGES,
    tableView: { typeChange: { ...createTypeChange(8), moves: SEAT_9_TO_SEAT_4 } },
  }),
  startedHandState('P05-P', 'After the change to an 8-max table', {}, EIGHT_SEATS_CHANGES),
]);
