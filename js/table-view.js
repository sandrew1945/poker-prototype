/**
 * The page state of P05 (Table and position) in the state of the prototype:
 * "tableView". The browser keeps it, so it is not trusted: it has a check.
 *
 * Shape: { setup, isTableKept, isOpenedForSetup, menu, lastEventId, editEventId, isChangingSeat }
 * - setup: the set-up of a table (P05-A, P05-C), or null for the events and
 *   the calibration (P05-B): { seatCount, step, heroSeat, buttonSeat,
 *   selectedPosition, emptySeats, sitOutSeats }. step is 1 ("Your seat"), 2
 *   ("Button seat"), or 3 ("Seat states"). If the player does not know the
 *   Button seat, the position of Hero gives the Button seat (M3-01-R4, P05-C).
 *   selectedPosition keeps that position (a name of positionsFor()), or null
 *   when the player selected the Button seat.
 * - isTableKept: after a Re-buy with a balance of 0, "Set up later" keeps the table (Part 1, M1-01-R11).
 * - isOpenedForSetup: P05 opened only for the set-up after a Re-buy, so the back control shows the page before P05.
 * - menu: the menu of a seat, or null: { kind, seat }. kind is "seat" (P05-B),
 *   "hero" (P05-D), or "all" (press and hold, P05-F).
 * - lastEventId: the event after which the page shows "Undo" and the hints (P05-E), or null.
 * - editEventId: the event of the edit panel (P05-G), or null.
 * - isChangingSeat: the player selects a new seat of Hero (P05-H).
 * All functions are pure.
 */
import { isObject } from './data-utils.js';
import { DEFAULT_SEAT_COUNT, isSeatCount } from './table-rules.js';

export const SETUP_STEP = Object.freeze({ YOUR_SEAT: 1, BUTTON_SEAT: 2, SEAT_STATES: 3 });
export const MENU_KIND = Object.freeze({ SEAT: 'seat', HERO: 'hero', ALL: 'all' });

const EMPTY_VIEW = Object.freeze({
  setup: null,
  isTableKept: false,
  isOpenedForSetup: false,
  menu: null,
  lastEventId: null,
  editEventId: null,
  isChangingSeat: false,
});

/**
 * Gives the page state of P05 with a value for each field.
 * @param {object | null} view - the page state, or null
 * @returns {object} the page state
 */
export function tableViewOf(view) {
  return isObject(view) ? { ...EMPTY_VIEW, ...view } : { ...EMPTY_VIEW };
}

/**
 * Makes the set-up of a new table: step 1, all seats occupied (M3-01).
 * @param {number} [seatCount] - the table size
 * @returns {object} the set-up
 */
export function createSetup(seatCount = DEFAULT_SEAT_COUNT) {
  return {
    seatCount,
    step: SETUP_STEP.YOUR_SEAT,
    heroSeat: null,
    buttonSeat: null,
    selectedPosition: null,
    emptySeats: [],
    sitOutSeats: [],
  };
}

/**
 * Gives the set-up that P05 shows: the set-up of the page state, or a new set-up when the table is not set
 * (P05-A opens from the position zone and from "Set up table").
 * @param {object} view - the page state (tableViewOf)
 * @param {object | null} table - the table of the tournament
 * @returns {object | null} the set-up, or null for the events and the calibration (P05-B)
 */
export function effectiveSetup(view, table) {
  if (view.setup) {
    return view.setup;
  }
  if (table && table.isSet) {
    return null;
  }
  return createSetup(table && isSeatCount(table.seatCount) ? table.seatCount : DEFAULT_SEAT_COUNT);
}

/**
 * Makes sure that a page state from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the page state can be used
 */
export function isValidTableView(value) {
  if (!isObject(value)) {
    return false;
  }
  const view = tableViewOf(value);
  return (
    (view.setup === null || isValidSetup(view.setup)) &&
    (view.menu === null || isValidMenu(view.menu)) &&
    isIdOrNull(view.lastEventId) &&
    isIdOrNull(view.editEventId) &&
    typeof view.isTableKept === 'boolean' &&
    typeof view.isOpenedForSetup === 'boolean' &&
    typeof view.isChangingSeat === 'boolean'
  );
}

function isValidSetup(setup) {
  if (!isObject(setup) || !isSeatCount(setup.seatCount) || !Object.values(SETUP_STEP).includes(setup.step)) {
    return false;
  }
  const isSeat = (seat) => Number.isInteger(seat) && seat >= 1 && seat <= setup.seatCount;
  return (
    (setup.heroSeat === null || isSeat(setup.heroSeat)) &&
    (setup.buttonSeat === null || isSeat(setup.buttonSeat)) &&
    isPositionOrNull(setup.selectedPosition) &&
    Array.isArray(setup.emptySeats) &&
    setup.emptySeats.every(isSeat) &&
    Array.isArray(setup.sitOutSeats) &&
    setup.sitOutSeats.every(isSeat)
  );
}

function isValidMenu(menu) {
  return isObject(menu) && Object.values(MENU_KIND).includes(menu.kind) && Number.isInteger(menu.seat) && menu.seat >= 1;
}

/** A set-up of an earlier shape has no selectedPosition. The rules use the name only to find it in a list. */
function isPositionOrNull(value) {
  return value === undefined || value === null || typeof value === 'string';
}

function isIdOrNull(value) {
  return value === null || (Number.isInteger(value) && value >= 1);
}
