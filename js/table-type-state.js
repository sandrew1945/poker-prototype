/**
 * The transitions of the change of the table type on P05 during a tournament ("Poker PRD Part 1", M3-02-R15, R16):
 * the list of the table types (P05-L), and the questions of a smaller table (P05-M, P05-N, P05-O). The rules of the
 * questions are in table-type-change.js. The change is one table event with "Undo" (P1-Q50).
 *
 * Each function gets the state after the tap and returns the new state. All functions are pure.
 */
import { TABLE_EVENT_KIND } from './table-events.js';
import { recordTableEvent, tableTournament, withTableView } from './table-page-state.js';
import { isSeatCount } from './table-rules.js';
import { buttonSeatAfterChange, createTypeChange, nextTypeChangeStep, TYPE_CHANGE_STEP } from './table-type-change.js';
import { STARTS_FROM, tableViewOf } from './table-view.js';

/**
 * A tap on the table type opens the list of the table types (P05-L).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openTypeList(state) {
  if (!tableTournament(state)?.table.isSet) {
    return state;
  }
  return withTableView(state, { menu: null, typeChange: null, startsFrom: STARTS_FROM.NEXT_HAND, isTypeListOpen: true });
}

/**
 * Closes the list of the table types with no change.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeTypeList(state) {
  return withTableView(state, { isTypeListOpen: false });
}

/**
 * A tap on a table type of the list. A larger table, and a smaller table that loses only empty seats, changes at once.
 * Else the App asks for each seat that goes away (M3-02-R16).
 * @param {object} state - the state
 * @param {number} seatCount - the new table type, 6 to 10
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function selectTableType(state, seatCount, nowMs) {
  const tournament = tableTournament(state);
  if (!tournament || !tableViewOf(state.tableView).isTypeListOpen || !isSeatCount(seatCount)) {
    return state;
  }
  const closed = closeTypeList(state);
  return seatCount === tournament.table.seatCount ? closed : withChange(closed, createTypeChange(seatCount), nowMs);
}

/**
 * "Choose a new seat": the player then taps an empty seat (P05-N). Not available if the smaller table has no empty seat.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function chooseNewSeat(state) {
  const question = questionOf(state);
  const isAvailable = question && question.step === TYPE_CHANGE_STEP.SEAT && question.freeSeats.length > 0;
  return isAvailable ? withTableView(state, { typeChange: { ...typeChangeOf(state), isChoosingSeat: true } }) : state;
}

/**
 * "Player left": the seat that goes away is empty. Hero cannot leave (M3-02-R16).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function markPlayerLeft(state, nowMs) {
  const question = questionOf(state);
  const isAvailable = question && question.step === TYPE_CHANGE_STEP.SEAT && !question.isHero;
  return isAvailable ? withAnswer(state, { fromSeat: question.seat, toSeat: null }, nowMs) : state;
}

/**
 * A tap on a seat during the change: the new seat of a player (P05-N), or the new seat of the Button (P05-O).
 * @param {object} state - the state
 * @param {number} seat - the seat
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function tapSeatInTypeChange(state, seat, nowMs) {
  const question = questionOf(state);
  if (!question) {
    return state;
  }
  const change = typeChangeOf(state);
  if (question.step === TYPE_CHANGE_STEP.BUTTON) {
    return seat >= 1 && seat <= change.seatCount ? finishChange(state, change, seat, nowMs) : state;
  }
  const isNewSeat = change.isChoosingSeat && question.freeSeats.includes(seat);
  return isNewSeat ? withAnswer(state, { fromSeat: question.seat, toSeat: seat }, nowMs) : state;
}

/**
 * "tap your position now": the position of Hero gives the new seat of the Button (P05-O, M3-02-R16).
 * @param {object} state - the state
 * @param {string} position - a position of the new table, for example "MP"
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function selectPositionInTypeChange(state, position, nowMs) {
  const question = questionOf(state);
  if (!question || question.step !== TYPE_CHANGE_STEP.BUTTON) {
    return state;
  }
  const change = typeChangeOf(state);
  const buttonSeat = buttonSeatAfterChange(tableTournament(state).table, change, position);
  return buttonSeat === null ? state : finishChange(state, change, buttonSeat, nowMs);
}

/**
 * "Cancel": the table type and all the seats stay (M3-02-R16, A16).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function cancelTypeChange(state) {
  return withTableView(state, { typeChange: null, startsFrom: STARTS_FROM.NEXT_HAND });
}

// ---- Helpers ------------------------------------------------------------------------

function typeChangeOf(state) {
  return tableViewOf(state.tableView).typeChange;
}

function questionOf(state) {
  const tournament = tableTournament(state);
  const change = typeChangeOf(state);
  return tournament && change ? nextTypeChangeStep(tournament.table, change) : null;
}

function withAnswer(state, move, nowMs) {
  const change = typeChangeOf(state);
  return withChange(state, { ...change, moves: [...change.moves, move], isChoosingSeat: false }, nowMs);
}

/** Shows the next question. After the last answer, the table type changes. */
function withChange(state, change, nowMs) {
  const { step } = nextTypeChangeStep(tableTournament(state).table, change);
  return step === TYPE_CHANGE_STEP.DONE ? finishChange(state, change, null, nowMs) : withTableView(state, { typeChange: change });
}

function finishChange(state, { seatCount, moves }, buttonSeat, nowMs) {
  const { table } = tableTournament(state);
  const fields = { kind: TABLE_EVENT_KIND.TABLE_TYPE, seat: null, fromSeatCount: table.seatCount, toSeatCount: seatCount, moves, buttonSeat };
  return recordTableEvent(state, fields, nowMs);
}
