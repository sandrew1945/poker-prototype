/**
 * The English text of the page P05 (Table and position). The text comes from
 * the tables of the texts below the new drafts P05-table-position-v2-1 to -3
 * ("Poker PRD Part 1", section 7.3; card POKER-20).
 *
 * The drafts show the event rows of a sit-out, a seat filled, and a bust. The
 * other event rows use the text of the control of the event (choice of the card POKER-32).
 * All functions are pure.
 */
import { TABLE_EVENT_KIND } from './table-events.js';

export const TABLE_TEXT = Object.freeze({
  TITLE: 'Table and position',
  TABLE_SIZE: 'Table size',
  STEP_YOUR_SEAT: '1 Your seat',
  STEP_BUTTON_SEAT: '2 Button seat',
  STEP_SEAT_STATES: '3 Seat states',
  STEP_DONE_MARK: '✓',
  HERO: 'Hero',
  BUTTON_MARK: 'D',
  EMPTY: 'Empty',
  SIT_OUT: 'Sit-out',
  SEAT_AGAIN_HINT: 'Tap a seat again: occupied, empty, sit-out',
  BUTTON_NOT_KNOWN: 'Button not known? Choose your position:',
  DONE: 'Done',
  SET_UP_LATER: 'Set up later',
  RECENT_EVENTS: 'Recent events',
  UNDO: 'Undo',
  MY_POSITION_NOW: 'My position now',
  MOVE_TABLE: 'Move table',
  CHANGE_SEAT: 'Change seat',
  HINT_EMPTY_SEAT: 'Tap an empty seat: a player sits down',
  HINT_SIT_OUT_SEAT: 'Tap a sit-out seat: the player is back',
  HINT_HOLD: 'Press and hold a seat: all events',
  TIME: 'Time',
  BEFORE_HAND: 'Before hand',
  DELETE_EVENT: 'Delete event',
  SAVE: 'Save',
  TAP_NEW_SEAT: 'Tap your new seat.',
  CANCEL: 'Cancel',
  BUTTON_NOT_SET: 'Button: not set',
});

/** The text of each event in the menu of a seat (the controls of P05-B, P05-D, P05-F). */
const EVENT_CONTROL_TEXTS = Object.freeze({
  [TABLE_EVENT_KIND.BUST]: 'Bust',
  [TABLE_EVENT_KIND.SIT_OUT]: 'Sit out',
  [TABLE_EVENT_KIND.LEFT]: 'Left (empty)',
  [TABLE_EVENT_KIND.SEAT_FILLED]: 'Seat filled',
  [TABLE_EVENT_KIND.BACK_IN_SEAT]: 'Back in seat',
  [TABLE_EVENT_KIND.CHANGE_SEAT]: 'Change seat',
});

/** The text of each event in the list "Recent events", after "Seat N" (drafts: "Seat 3 sit-out"). */
const EVENT_ROW_TEXTS = Object.freeze({
  [TABLE_EVENT_KIND.BUST]: 'bust',
  [TABLE_EVENT_KIND.SIT_OUT]: 'sit-out',
  [TABLE_EVENT_KIND.LEFT]: 'left (empty)',
  [TABLE_EVENT_KIND.SEAT_FILLED]: 'seat filled',
  [TABLE_EVENT_KIND.BACK_IN_SEAT]: 'back in seat',
  [TABLE_EVENT_KIND.CHANGE_SEAT]: 'change seat',
});

/**
 * Gives the text of the control of an event.
 * @param {string} kind - a TABLE_EVENT_KIND value
 * @returns {string} for example "Left (empty)"
 */
export function eventControlText(kind) {
  return EVENT_CONTROL_TEXTS[kind] ?? kind;
}

/**
 * Gives the name of an event: the seat and the event (the title of P05-G).
 * @param {{ kind: string, seat: number }} event - the event
 * @returns {string} for example "Seat 3 sit-out"
 */
export function eventName({ kind, seat }) {
  return `Seat ${seat} ${EVENT_ROW_TEXTS[kind] ?? kind}`;
}

/**
 * Gives the text of a row of the list "Recent events" (M3-02-A6).
 * @param {{ kind: string, seat: number, time: string }} event - the event
 * @param {number} handNumber - the display number of the hand after the event
 * @returns {string} for example "15:02 · Before hand 24 · Seat 3 sit-out"
 */
export function eventRowText(event, handNumber) {
  return `${event.time} · Before hand ${handNumber} · ${eventName(event)}`;
}

/**
 * Gives the first line in the middle of the table.
 * @param {number} seatCount - the table size
 * @param {number} playerCount - the number of players in the rotation
 * @returns {string} for example "9-max · 8 players"
 */
export function tableSizeText(seatCount, playerCount) {
  return `${seatCount}-max · ${playerCount} players`;
}

/**
 * Gives the second line in the middle of the table.
 * @param {number | null} buttonSeat - the Button seat, or null
 * @returns {string} for example "Button: seat 6"
 */
export function buttonText(buttonSeat) {
  return buttonSeat === null ? TABLE_TEXT.BUTTON_NOT_SET : `Button: seat ${buttonSeat}`;
}

/**
 * Gives the title of the menu of a seat.
 * @param {number} seat - the seat
 * @param {'hero' | 'sitOut' | null} mark - Hero's seat, a sit-out seat, or no mark
 * @returns {string} for example "Seat 5 · Hero" or "Seat 4"
 */
export function seatMenuTitle(seat, mark) {
  if (mark === 'hero') {
    return `Seat ${seat} · ${TABLE_TEXT.HERO}`;
  }
  return mark === 'sitOut' ? `Seat ${seat} · ${TABLE_TEXT.SIT_OUT}` : `Seat ${seat}`;
}
