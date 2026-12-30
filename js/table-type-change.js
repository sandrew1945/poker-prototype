/**
 * The rules of the change to a smaller table type ("Poker PRD Part 1", M3-02-R16). The last seats of the table go
 * away. The App first asks for a new seat for each player in these seats, one at a time in the order of the seats.
 * Then it asks for the new seat of the Button. The table type changes after the last answer (P05-M, P05-N, P05-O).
 *
 * Shape of a change: { seatCount, moves, isChoosingSeat }
 * - seatCount: the new table type.
 * - moves: the answers until now: { fromSeat, toSeat }; toSeat is null for a player who left.
 * - isChoosingSeat: the player tapped "Choose a new seat", and the App waits for a tap on an empty seat.
 * All functions are pure.
 */
import { isObject } from './data-utils.js';
import {
  buttonSeatForPosition, isSeatCount, SEAT_STATE, seatNumbers, seatStateOf, withSeatCount, withSeatMoves,
} from './table-rules.js';

/** The next question of a change: a player in a seat that goes away, the Button, or no question. */
export const TYPE_CHANGE_STEP = Object.freeze({ SEAT: 'seat', BUTTON: 'button', DONE: 'done' });

/**
 * Starts a change of the table type.
 * @param {number} seatCount - the new table type
 * @returns {object} the change with no answers
 */
export function createTypeChange(seatCount) {
  return { seatCount, moves: [], isChoosingSeat: false };
}

/**
 * Gives the table with the answers until now. The table still has all its seats.
 * @param {object} table - the table before the change
 * @param {object} change - the change
 * @returns {object} the table
 */
export function tableDuringChange(table, change) {
  return withSeatMoves(table, change.moves);
}

/**
 * Gives the next question of a change.
 * @param {object} table - the table before the change
 * @param {object} change - the change
 * @returns {{ step: string, seat: number | null, isHero: boolean, freeSeats: number[] }} a TYPE_CHANGE_STEP value, the
 *   seat that goes away, and the empty seats that the player can choose
 */
export function nextTypeChangeStep(table, change) {
  const current = tableDuringChange(table, change);
  const isEmpty = (seat) => seatStateOf(current, seat) === SEAT_STATE.EMPTY;
  const seats = seatNumbers(table.seatCount);
  const seat = seats.find((candidate) => candidate > change.seatCount && !isEmpty(candidate)) ?? null;
  if (seat !== null) {
    const freeSeats = seats.filter((candidate) => candidate <= change.seatCount && isEmpty(candidate));
    return { step: TYPE_CHANGE_STEP.SEAT, seat, isHero: seat === current.heroSeat, freeSeats };
  }
  const isButtonGone = table.buttonSeat > change.seatCount;
  return { step: isButtonGone ? TYPE_CHANGE_STEP.BUTTON : TYPE_CHANGE_STEP.DONE, seat: isButtonGone ? table.buttonSeat : null, isHero: false, freeSeats: [] };
}

/**
 * Gives the table after the change.
 * @param {object} table - the table before the change
 * @param {object} change - the change
 * @returns {object} the table with the new table type
 */
export function tableAfterChange(table, change) {
  return withSeatCount(tableDuringChange(table, change), change.seatCount);
}

/**
 * Gives the new Button seat from the position of Hero now (M3-02-R16, M3-01-R4).
 * @param {object} table - the table before the change
 * @param {object} change - the change, with all the answers for the players
 * @param {string} position - a position of the new table, for example "MP"
 * @returns {number | null} the Button seat, or null if the position is not a position of the new table
 */
export function buttonSeatAfterChange(table, change, position) {
  const changed = tableAfterChange(table, change);
  return buttonSeatForPosition(changed, changed.heroSeat, position);
}

/**
 * Makes sure that a change from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the change can be used
 */
export function isValidTypeChange(value) {
  const isSeat = (seat) => Number.isInteger(seat) && seat >= 1;
  return (
    isObject(value) &&
    isSeatCount(value.seatCount) &&
    typeof value.isChoosingSeat === 'boolean' &&
    Array.isArray(value.moves) &&
    value.moves.every((move) => isObject(move) && isSeat(move.fromSeat) && (move.toSeat === null || isSeat(move.toSeat)))
  );
}
