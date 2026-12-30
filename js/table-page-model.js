/**
 * The content of the page P05 (Table and position): the drafts
 * P05-table-position-v2-1 to -6 of "Poker PRD Part 1", section 7.3.
 *
 * The page has two kinds of content. Both show the table type and the number of players as two values (M3-01-R9).
 * - "setup": the set-up of a table (P05-Q, P05-C): the table type, the three
 *   steps, the table, the positions, "Done", and "Set up later".
 * - "main": the events and the calibration (P05-D to P05-P): the table, one panel or the hints, the
 *   positions below "My position now", and the list "Recent events".
 *   While the player answers the questions of a smaller table, only the table and the question show (P05-M to P05-O).
 * The table shows the newest seats. The positions belong to the current hand (M3-04-R5).
 * All functions are pure.
 */
import { handNumberOf } from './hand-numbers.js';
import { isCurrentHandStarted } from './quick-input.js';
import { eventKindsFor, findTableEvent, recentEvents, TABLE_EVENT_KIND } from './table-events.js';
import {
  buttonSeatGoneText, eventControlText, eventName, eventRowText, noSeatText, playersNowText, playersText, seatMenuTitle,
  startsFromText, TABLE_TEXT, tableTypeText, tapEmptySeatText, whereToText,
} from './table-labels.js';
import {
  blindsForButton, currentHandTable, heroPositionOf, MAX_SEAT_COUNT, MIN_SEAT_COUNT, optionNameOf, positionOptionsOf,
  rotationSeats, SEAT_STATE, seatNumbers, seatStateOf,
} from './table-rules.js';
import { nextTypeChangeStep, tableAfterChange, tableDuringChange, TYPE_CHANGE_STEP } from './table-type-change.js';
import { effectiveSetup, MENU_KIND, SETUP_STEP, STARTS_FROM } from './table-view.js';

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
  if (setup) {
    return buildSetupModel(setup);
  }
  return view.typeChange ? buildTypeChangeModel(tournament.table, view.typeChange) : buildMainModel(tournament, view);
}

// ---- Set-up (P05-Q, P05-C) -----------------------------------------------------

function buildSetupModel(setup) {
  const position = setupPosition(setup);
  const isPositionExpected = setup.heroSeat !== null && setup.buttonSeat === null;
  return {
    kind: TABLE_PAGE_KIND.SETUP,
    ...headModel(setup),
    types: typeOptions(setup.seatCount),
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

/** Hero's position from the seats of the set-up (P05-Q shows "CO" selected with the Button in seat 6). */
function setupPosition(setup) {
  if (setup.heroSeat === null || setup.buttonSeat === null) {
    return null;
  }
  const table = { ...setup, isSet: true, lastBlinds: blindsForButton(setup, setup.buttonSeat) };
  return optionNameOf(heroPositionOf(table), rotationSeats(table).length);
}

/** The table types, with the type of now (P05-L, P05-Q). */
function typeOptions(selectedSeatCount) {
  return Array.from({ length: MAX_SEAT_COUNT - MIN_SEAT_COUNT + 1 }, (_, index) => {
    const seatCount = MIN_SEAT_COUNT + index;
    return { value: String(seatCount), label: tableTypeText(seatCount), isSelected: seatCount === selectedSeatCount };
  });
}

// ---- Events and calibration (P05-D to P05-L, P05-P) ----------------------------------------

function buildMainModel(tournament, view) {
  const { table } = tournament;
  const handTable = currentHandTable(table);
  const position = optionNameOf(tournament.heroPosition, rotationSeats(handTable).length);
  const startsFrom = isCurrentHandStarted(tournament) ? startsFromModel(view.startsFrom) : null;
  const events = recentEvents(table);
  const menu = view.isChangingSeat ? null : menuModel(table, view.menu, startsFrom);
  return {
    kind: TABLE_PAGE_KIND.MAIN,
    ...headModel(table),
    table: tableModel(table, {
      buttonSeat: buttonSeatOf(table),
      selectedSeat: menu ? view.menu.seat : null,
      choosableSeats: view.isChangingSeat ? seatNumbers(table.seatCount).filter((seat) => seatStateOf(table, seat) === SEAT_STATE.EMPTY) : [],
    }),
    panel: view.isChangingSeat ? changeSeatModel(startsFrom) : menu,
    hints: menu || view.isChangingSeat ? null : [TABLE_TEXT.HINT_EMPTY_SEAT, TABLE_TEXT.HINT_SIT_OUT_SEAT, TABLE_TEXT.HINT_HOLD],
    positionLabel: view.isChangingSeat ? null : TABLE_TEXT.MY_POSITION_NOW,
    positions: view.isChangingSeat ? [] : positionOptions(handTable, position, false),
    eventsLabel: events.length > 0 ? TABLE_TEXT.RECENT_EVENTS : null,
    events: events.map((event, index) => ({
      id: event.id,
      text: eventRowText(event, handNumberOf(tournament, event.beforeRecordId)),
      undoLabel: index === 0 ? TABLE_TEXT.UNDO : null,
    })),
    typeList: view.isTypeListOpen ? typeListModel(table, startsFrom) : null,
    edit: editModel(tournament, view.editEventId),
  };
}

/** The title, the table type, and the number of players of the newest seats (M3-01-R9). */
function headModel(table) {
  return {
    title: TABLE_TEXT.TITLE,
    typeLabel: TABLE_TEXT.TABLE_TYPE,
    typeText: tableTypeText(table.seatCount),
    playersText: playersNowText(rotationSeats(table).length),
  };
}

/** The Button of the current hand, or its new seat on a smaller table that waits for the next hand. */
function buttonSeatOf(table) {
  return table.movedButtonSeat ?? (table.buttonSeat === null ? null : Math.min(table.buttonSeat, table.seatCount));
}

/** The two values of "Starts from" (M3-02-R14). They show only after the current hand started. */
function startsFromModel(selected) {
  return {
    label: TABLE_TEXT.STARTS_FROM,
    options: Object.values(STARTS_FROM).map((value) => ({ value, label: startsFromText(value), isSelected: value === selected })),
  };
}

/** The panel of a seat: { title, text, items, startsFrom, isPrompt }. An item has { control, label, value, isMain }. */
function menuModel(table, menu, startsFrom) {
  if (!menu || menu.seat > table.seatCount) {
    return null;
  }
  if (menu.kind === MENU_KIND.HERO) {
    return panelModel({
      title: seatMenuTitle(menu.seat, 'hero'),
      items: [
        itemModel('move-table', TABLE_TEXT.MOVE_TABLE),
        itemModel('change-seat', TABLE_TEXT.CHANGE_SEAT),
        itemModel('hero-bust', eventControlText(TABLE_EVENT_KIND.BUST)),
      ],
    });
  }
  const seatState = seatStateOf(table, menu.seat);
  const events = eventKindsFor(seatState).map((kind) => itemModel('seat-event', eventControlText(kind), kind));
  if (seatState === SEAT_STATE.EMPTY) {
    const items = [...events.map((event) => ({ ...event, isMain: true })), itemModel('menu-cancel', TABLE_TEXT.CANCEL)];
    return panelModel({ title: seatMenuTitle(menu.seat, 'empty'), items, startsFrom });
  }
  return panelModel({ title: seatMenuTitle(menu.seat, seatState === SEAT_STATE.SIT_OUT ? 'sitOut' : null), items: events, startsFrom });
}

/** "Change seat" (P05-H): the player taps the new seat of Hero. */
function changeSeatModel(startsFrom) {
  return panelModel({
    title: TABLE_TEXT.CHANGE_SEAT,
    text: TABLE_TEXT.TAP_NEW_SEAT,
    items: [itemModel('change-seat-cancel', TABLE_TEXT.CANCEL)],
    startsFrom,
    isPrompt: true,
  });
}

function panelModel({ title, text = null, items, startsFrom = null, positions = [], isPrompt = false, isColumn = false }) {
  return { title, text, items, startsFrom, positions, isPrompt, isColumn };
}

function itemModel(control, label, value = '') {
  return { control, label, value, isMain: false, isAvailable: true };
}

// ---- Change of the table type (P05-L to P05-O) ----------------------------------------------

function typeListModel(table, startsFrom) {
  return {
    title: TABLE_TEXT.TABLE_TYPE,
    closeLabel: TABLE_TEXT.CLOSE,
    startsFrom,
    options: typeOptions(table.seatCount),
    note: TABLE_TEXT.LARGER_TABLE_NOTE,
  };
}

/** The questions of a smaller table: the table keeps its type until the last answer (M3-02-R16). */
function buildTypeChangeModel(table, change) {
  const current = tableDuringChange(table, change);
  const question = nextTypeChangeStep(table, change);
  const isSeatExpected = question.step === TYPE_CHANGE_STEP.SEAT && !change.isChoosingSeat;
  return {
    kind: TABLE_PAGE_KIND.MAIN,
    ...headModel(current),
    table: tableModel(current, {
      buttonSeat: table.buttonSeat,
      selectedSeat: isSeatExpected ? question.seat : null,
      choosableSeats: change.isChoosingSeat ? question.freeSeats : [],
    }),
    panel: typeChangePanel(table, change, question),
    note: isSeatExpected ? TABLE_TEXT.TYPE_CHANGE_NOTE : null,
    hints: null,
    positionLabel: null,
    positions: [],
    eventsLabel: null,
    events: [],
    typeList: null,
    edit: null,
  };
}

function typeChangePanel(table, change, { step, seat, isHero, freeSeats }) {
  const cancel = itemModel('type-cancel', TABLE_TEXT.CANCEL);
  const title = noSeatText(change.seatCount, seat);
  if (step === TYPE_CHANGE_STEP.BUTTON) {
    const positions = positionOptions(tableAfterChange(table, change), null, false);
    return panelModel({ title, text: buttonSeatGoneText(seat), positions, items: [cancel], isPrompt: true, isColumn: true });
  }
  if (change.isChoosingSeat) {
    return panelModel({
      title: TABLE_TEXT.CHOOSE_NEW_SEAT, text: tapEmptySeatText(seat, isHero), items: [cancel], isPrompt: true, isColumn: true,
    });
  }
  const chooseSeat = { ...itemModel('type-new-seat', TABLE_TEXT.CHOOSE_NEW_SEAT), isMain: true, isAvailable: freeSeats.length > 0 };
  const items = [chooseSeat, ...(isHero ? [] : [itemModel('type-player-left', TABLE_TEXT.PLAYER_LEFT)]), cancel];
  return panelModel({ title, text: whereToText(seat, isHero), items, isColumn: true });
}

// ---- Edit of an event (P05-G) -------------------------------------------------------------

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
  return {
    seatCount: table.seatCount,
    typeText: tableTypeText(table.seatCount),
    playersText: playersText(rotationSeats(table).length),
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
