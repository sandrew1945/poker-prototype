/**
 * The content of the page P05 (Table and position): the drafts
 * P05-table-position-v2-1 to -3 of "Poker PRD Part 1", section 7.3.
 *
 * The page has two kinds of content:
 * - "setup": the set-up of a table (P05-A, P05-C): the table size, the three
 *   steps, the table, the positions, "Done", and "Set up later".
 * - "main": the events and the calibration (P05-B, P05-D to P05-H): the list
 *   "Recent events", the table, the menu of a seat or the hints, and the
 *   positions below "My position now".
 * All functions are pure.
 */
import { handNumberOf } from './hand-numbers.js';
import { eventKindsFor, findTableEvent, recentEvents } from './table-events.js';
import {
  buttonText, eventControlText, eventName, eventRowText, seatMenuTitle, TABLE_TEXT, tableSizeText,
} from './table-labels.js';
import {
  blindsForButton, heroPositionOf, MAX_SEAT_COUNT, MIN_SEAT_COUNT, optionNameOf, positionOptionsOf, rotationSeats,
  SEAT_STATE, seatNumbers, seatStateOf,
} from './table-rules.js';
import { effectiveSetup, MENU_KIND, SETUP_STEP } from './table-view.js';

export const TABLE_PAGE_KIND = Object.freeze({ SETUP: 'setup', MAIN: 'main' });

/** The kinds of a seat in the drawing of the table. */
export const SEAT_LOOK = Object.freeze({ HERO: 'hero', OCCUPIED: 'occupied', EMPTY: 'empty', SIT_OUT: 'sitOut' });

const SEAT_LOOK_OF_STATE = Object.freeze({
  [SEAT_STATE.OCCUPIED]: SEAT_LOOK.OCCUPIED,
  [SEAT_STATE.EMPTY]: SEAT_LOOK.EMPTY,
  [SEAT_STATE.SIT_OUT]: SEAT_LOOK.SIT_OUT,
});

const SEAT_MARK_OF_LOOK = Object.freeze({
  [SEAT_LOOK.HERO]: TABLE_TEXT.HERO,
  [SEAT_LOOK.EMPTY]: TABLE_TEXT.EMPTY,
  [SEAT_LOOK.SIT_OUT]: TABLE_TEXT.SIT_OUT,
});

const STEPS = Object.freeze([
  { step: SETUP_STEP.YOUR_SEAT, label: TABLE_TEXT.STEP_YOUR_SEAT },
  { step: SETUP_STEP.BUTTON_SEAT, label: TABLE_TEXT.STEP_BUTTON_SEAT },
  { step: SETUP_STEP.SEAT_STATES, label: TABLE_TEXT.STEP_SEAT_STATES },
]);

/**
 * Gives the content of P05.
 * @param {{ tournament: object, view: object }} input - the tournament in progress and the page state (tableViewOf)
 * @returns {object} the model
 */
export function buildTablePageModel({ tournament, view }) {
  const setup = effectiveSetup(view, tournament.table);
  return setup ? buildSetupModel(setup) : buildMainModel(tournament, view);
}

// ---- Set-up (P05-A, P05-C) -----------------------------------------------------

function buildSetupModel(setup) {
  const position = setupPosition(setup);
  const isPositionExpected = setup.heroSeat !== null && setup.buttonSeat === null;
  return {
    kind: TABLE_PAGE_KIND.SETUP,
    title: TABLE_TEXT.TITLE,
    sizeLabel: TABLE_TEXT.TABLE_SIZE,
    sizes: seatCountOptions().map((seatCount) => ({ value: seatCount, label: String(seatCount), isSelected: seatCount === setup.seatCount })),
    steps: STEPS.map(({ step, label }) => ({
      step,
      label,
      isActive: step === setup.step,
      isDone: (step === SETUP_STEP.YOUR_SEAT && setup.heroSeat !== null) || (step === SETUP_STEP.BUTTON_SEAT && setup.buttonSeat !== null),
    })),
    table: tableModel(setup, { buttonSeat: setup.buttonSeat, selectedSeat: null, choosableSeats: [] }),
    seatHint: setup.step === SETUP_STEP.SEAT_STATES ? TABLE_TEXT.SEAT_AGAIN_HINT : null,
    positionPrompt: setup.heroSeat === null ? null : TABLE_TEXT.BUTTON_NOT_KNOWN,
    positions: setup.heroSeat === null ? [] : positionOptions(setup, position, isPositionExpected),
    doneLabel: TABLE_TEXT.DONE,
    isDoneAvailable: setup.heroSeat !== null && setup.buttonSeat !== null,
    laterLabel: TABLE_TEXT.SET_UP_LATER,
  };
}

/** Hero's position from the seats of the set-up (P05-A shows "CO" selected with the Button in seat 6). */
function setupPosition(setup) {
  if (setup.heroSeat === null || setup.buttonSeat === null) {
    return null;
  }
  const table = { ...setup, isSet: true, lastBlinds: blindsForButton(setup, setup.buttonSeat) };
  return optionNameOf(heroPositionOf(table), rotationSeats(table).length);
}

function seatCountOptions() {
  return Array.from({ length: MAX_SEAT_COUNT - MIN_SEAT_COUNT + 1 }, (_, index) => MIN_SEAT_COUNT + index);
}

// ---- Events and calibration (P05-B, P05-D to P05-H) ------------------------------------

function buildMainModel(tournament, view) {
  const { table } = tournament;
  const position = optionNameOf(tournament.heroPosition, rotationSeats(table).length);
  const events = recentEvents(table);
  const newestId = events.length > 0 ? events[0].id : null;
  const choosableSeats = view.isChangingSeat ? seatNumbers(table.seatCount).filter((seat) => seatStateOf(table, seat) === SEAT_STATE.EMPTY) : [];
  const menu = view.isChangingSeat ? null : menuModel(table, view.menu);
  return {
    kind: TABLE_PAGE_KIND.MAIN,
    title: TABLE_TEXT.TITLE,
    eventsLabel: events.length > 0 ? TABLE_TEXT.RECENT_EVENTS : null,
    events: events.map((event) => ({
      id: event.id,
      text: eventRowText(event, handNumberOf(tournament, event.beforeRecordId)),
      undoLabel: event.id === newestId ? TABLE_TEXT.UNDO : null,
      isUndoMain: event.id === newestId && view.lastEventId === event.id,
    })),
    table: tableModel(table, {
      buttonSeat: table.buttonSeat,
      selectedSeat: menu ? view.menu.seat : null,
      choosableSeats,
    }),
    menu,
    hints: menu || view.isChangingSeat ? null : [TABLE_TEXT.HINT_EMPTY_SEAT, TABLE_TEXT.HINT_SIT_OUT_SEAT, TABLE_TEXT.HINT_HOLD],
    changeSeat: view.isChangingSeat ? { title: TABLE_TEXT.CHANGE_SEAT, text: TABLE_TEXT.TAP_NEW_SEAT, cancelLabel: TABLE_TEXT.CANCEL } : null,
    positionLabel: view.isChangingSeat ? null : TABLE_TEXT.MY_POSITION_NOW,
    positions: view.isChangingSeat ? [] : positionOptions(table, position, false),
    edit: editModel(tournament, view.editEventId),
  };
}

function menuModel(table, menu) {
  if (!menu || menu.seat > table.seatCount) {
    return null;
  }
  if (menu.kind === MENU_KIND.HERO) {
    return {
      title: seatMenuTitle(menu.seat, 'hero'),
      items: [
        { control: 'move-table', label: TABLE_TEXT.MOVE_TABLE, value: '' },
        { control: 'change-seat', label: TABLE_TEXT.CHANGE_SEAT, value: '' },
        { control: 'hero-bust', label: eventControlText('bust'), value: '' },
      ],
    };
  }
  const seatState = seatStateOf(table, menu.seat);
  const kinds = menu.kind === MENU_KIND.ALL ? eventKindsFor(seatState) : eventKindsFor(SEAT_STATE.OCCUPIED);
  return {
    title: seatMenuTitle(menu.seat, seatState === SEAT_STATE.SIT_OUT ? 'sitOut' : null),
    items: kinds.map((kind) => ({ control: 'seat-event', label: eventControlText(kind), value: kind })),
  };
}

function editModel(tournament, eventId) {
  const event = eventId === null ? null : findTableEvent(tournament.table, eventId);
  if (!event) {
    return null;
  }
  return {
    title: eventName(event),
    timeLabel: TABLE_TEXT.TIME,
    time: event.time,
    handLabel: TABLE_TEXT.BEFORE_HAND,
    hand: String(handNumberOf(tournament, event.beforeRecordId)),
    deleteLabel: TABLE_TEXT.DELETE_EVENT,
    saveLabel: TABLE_TEXT.SAVE,
  };
}

// ---- Shared parts ---------------------------------------------------------------

/**
 * The drawing of the table: the seats clockwise from seat 1 at the top right, the two lines in the
 * middle, and the Button mark "D".
 */
function tableModel(table, { buttonSeat, selectedSeat, choosableSeats }) {
  const playerCount = rotationSeats(table).length;
  return {
    seatCount: table.seatCount,
    sizeText: tableSizeText(table.seatCount, playerCount),
    buttonText: buttonText(buttonSeat),
    buttonSeat,
    buttonMark: TABLE_TEXT.BUTTON_MARK,
    seats: seatNumbers(table.seatCount).map((seat) => {
      const look = seat === table.heroSeat ? SEAT_LOOK.HERO : SEAT_LOOK_OF_STATE[seatStateOf(table, seat)];
      return {
        seat,
        look,
        mark: SEAT_MARK_OF_LOOK[look] ?? null,
        isSelected: seat === selectedSeat || choosableSeats.includes(seat),
      };
    }),
  };
}

/** The positions for the number of players in the rotation, with MP1 to MP3 (M3-04-R4). */
function positionOptions(table, selectedPosition, isExpected) {
  return positionOptionsOf(table).map((name) => ({ value: name, label: name, isSelected: name === selectedPosition, isExpected }));
}
