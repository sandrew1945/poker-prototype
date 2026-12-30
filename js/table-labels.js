/**
 * The English text of the page P05 (Table and position). The text comes from
 * the tables of the texts below the new drafts P05-table-position-v2-1 to -6
 * ("Poker PRD Part 1", section 7.3; cards POKER-20 and POKER-62).
 *
 * The drafts show the event rows of a sit-out, a seat filled, a bust, and a change of the table type. The
 * other event rows use the text of the control of the event (choice of the card POKER-32).
 * The drafts have no text for a seat of Hero that goes away (choice of the card POKER-70).
 * All functions are pure.
 */
import { TABLE_EVENT_KIND } from './table-events.js';
import { STARTS_FROM } from './table-view.js';

export const TABLE_TEXT = Object.freeze({
  TITLE: 'Table and position',
  TABLE_TYPE: 'Table type',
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
  STARTS_FROM: 'Starts from',
  LARGER_TABLE_NOTE: 'A larger table gets empty seats.',
  CLOSE: 'Close',
  CHOOSE_NEW_SEAT: 'Choose a new seat',
  PLAYER_LEFT: 'Player left',
  TYPE_CHANGE_NOTE: 'The table type changes after the last seat is done.',
  HINT_EMPTY_SEAT: 'Tap an empty seat: fill it or cancel',
  HINT_SIT_OUT_SEAT: 'Tap a sit-out seat: the player is back',
  HINT_HOLD: 'Press and hold a seat: all events',
  TIME: 'Time',
  BEFORE_HAND: 'Before hand',
  DELETE_EVENT: 'Delete event',
  SAVE: 'Save',
  TAP_NEW_SEAT: 'Tap your new seat.',
  CANCEL: 'Cancel',
});

/** The texts of the two values of "Starts from" (M3-02-R14). */
const STARTS_FROM_TEXTS = Object.freeze({ [STARTS_FROM.NEXT_HAND]: 'next hand', [STARTS_FROM.THIS_HAND]: 'this hand' });

/** The table type 8 begins with a vowel sound: "An 8-max table". */
const SEAT_COUNT_WITH_AN = 8;

/** The text of each event in the menu of a seat (the controls of P05-D, P05-F, P05-J, P05-K). */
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
 * @param {{ kind: string, seat: number | null, fromSeatCount?: number, toSeatCount?: number }} event - the event
 * @returns {string} for example "Seat 3 sit-out" or "9-max to 8-max"
 */
export function eventName({ kind, seat, fromSeatCount, toSeatCount }) {
  if (kind === TABLE_EVENT_KIND.TABLE_TYPE) {
    return `${tableTypeText(fromSeatCount)} to ${tableTypeText(toSeatCount)}`;
  }
  return `Seat ${seat} ${EVENT_ROW_TEXTS[kind] ?? kind}`;
}

/**
 * Gives the text of a row of the list "Recent events" (M3-02-A6).
 * @param {{ kind: string, seat: number, time: string }} event - the event
 * @param {number} handNumber - the display number of the hand after the event
 * @returns {string} for example "15:02 - Before hand 24 - Seat 3 sit-out"
 */
export function eventRowText(event, handNumber) {
  return `${event.time} - Before hand ${handNumber} - ${eventName(event)}`;
}

/**
 * Gives the text of a table type (M3-01-R9).
 * @param {number} seatCount - the number of seats
 * @returns {string} for example "9-max"
 */
export function tableTypeText(seatCount) {
  return `${seatCount}-max`;
}

/**
 * Gives the number of players in the middle of the table.
 * @param {number} playerCount - the number of players in the rotation
 * @returns {string} for example "8 players"
 */
export function playersText(playerCount) {
  return `${playerCount} players`;
}

/**
 * Gives the number of players next to the table type (M3-01-R9).
 * @param {number} playerCount - the number of players in the rotation
 * @returns {string} for example "Players now: 8"
 */
export function playersNowText(playerCount) {
  return `Players now: ${playerCount}`;
}

/**
 * Gives the text of a value of "Starts from".
 * @param {string} startsFrom - a STARTS_FROM value
 * @returns {string} "next hand" or "this hand"
 */
export function startsFromText(startsFrom) {
  return STARTS_FROM_TEXTS[startsFrom];
}

/**
 * Gives the title of a question about a seat that goes away (P05-M, P05-O).
 * @param {number} seatCount - the new table type
 * @param {number} seat - the seat that goes away
 * @returns {string} for example "An 8-max table has no seat 9."
 */
export function noSeatText(seatCount, seat) {
  return `${seatCount === SEAT_COUNT_WITH_AN ? 'An' : 'A'} ${tableTypeText(seatCount)} table has no seat ${seat}.`;
}

/**
 * Gives the question about the player in a seat that goes away (P05-M).
 * @param {number} seat - the seat
 * @param {boolean} isHero - true for the seat of Hero
 * @returns {string} for example "Where does the player in seat 9 go?"
 */
export function whereToText(seat, isHero) {
  return isHero ? `You are in seat ${seat}. Where do you go?` : `Where does the player in seat ${seat} go?`;
}

/**
 * Gives the text that asks for a tap on an empty seat (P05-N).
 * @param {number} seat - the seat that goes away
 * @param {boolean} isHero - true for the seat of Hero
 * @returns {string} for example "Tap an empty seat for the player in seat 9."
 */
export function tapEmptySeatText(seat, isHero) {
  return isHero ? 'Tap an empty seat: it is your new seat.' : `Tap an empty seat for the player in seat ${seat}.`;
}

/**
 * Gives the question about the Button on a seat that goes away (P05-O).
 * @param {number} seat - the seat
 * @returns {string} the text of the draft
 */
export function buttonSeatGoneText(seat) {
  return `The Button is on seat ${seat}. Tap its new seat, or tap your position now:`;
}

/**
 * Gives the title of the menu of a seat.
 * @param {number} seat - the seat
 * @param {'hero' | 'sitOut' | 'empty' | null} mark - Hero's seat, a sit-out seat, an empty seat, or no mark
 * @returns {string} for example "Seat 5 · Hero", "Seat 4 - empty", or "Seat 8"
 */
export function seatMenuTitle(seat, mark) {
  if (mark === 'hero') {
    return `Seat ${seat} · ${TABLE_TEXT.HERO}`;
  }
  if (mark === 'empty') {
    return `Seat ${seat} - empty`;
  }
  return mark === 'sitOut' ? `Seat ${seat} · ${TABLE_TEXT.SIT_OUT}` : `Seat ${seat}`;
}
