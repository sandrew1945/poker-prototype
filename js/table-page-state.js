/**
 * The transitions of the controls of P05 (Table and position): the set-up of
 * a table (M3-01, P05-Q, P05-C), the table events (M3-02, P05-D to P05-K),
 * and the calibration of Hero's position on P05 and in the calibration bar
 * SB-5 (M3-04). table-type-state.js has the change of the table type (P05-L to P05-P).
 *
 * Each function gets the state after the tap and returns the new state. The
 * page reads the typed texts from the boxes and gives them to the function.
 * Each change of the table gives Hero's position and the number of players
 * again (table-rules.js, withTablePositions). All functions are pure.
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { goBack, navigateTo, reportEvent } from './app-state.js';
import { CHIP_NOTICE_REASON } from './chips-view.js';
import { currentHandNumber, recordIdOf } from './hand-numbers.js';
import { currentRoute, createRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { isCurrentHandStarted, withPositionOfNow } from './quick-input.js';
import { activeTournament } from './situations.js';
import { clockTimeText } from './structure.js';
import {
  addTableEvent, deleteTableEvent, editTableEvent, eventKindsFor, findTableEvent, keepEarlierTable, TABLE_EVENT_KIND,
  withSetupSeats,
} from './table-events.js';
import { eventName } from './table-labels.js';
import {
  blindsForButton, buttonSeatForPosition, calibrateTable, createEmptyTable, optionNameOf, positionNameOf, SEAT_STATE,
  seatStateOf, withSeatState, withTablePositions,
} from './table-rules.js';
import { createSetup, effectiveSetup, MENU_KIND, SETUP_STEP, STARTS_FROM, tableViewOf } from './table-view.js';
import { replaceTournament } from './tournaments.js';

const TABLE_ROUTE = createRoute(PAGE_ID.TABLE);
const HAND_NUMBER_PATTERN = /^\d{1,4}$/;
/** A time of the edit panel: "15:02". The number keypad of P05-G has "." and no ":", so "15.02" is also a time. */
const TIME_PATTERN = /^(\d{1,2})[:.](\d{2})$/;
const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;

/**
 * The page state with no open panel: no menu of a seat, no list of the table types, and no change of the table type.
 * "Starts from" goes back to its default.
 */
const CLOSED_PANEL = Object.freeze({ menu: null, startsFrom: STARTS_FROM.NEXT_HAND, isTypeListOpen: false, typeChange: null });

/** The next seat state in step 3 of the set-up: occupied, empty, sit-out (M3-01-R5, T05 step 5). */
const NEXT_SETUP_SEAT_STATE = Object.freeze({
  [SEAT_STATE.OCCUPIED]: SEAT_STATE.EMPTY,
  [SEAT_STATE.EMPTY]: SEAT_STATE.SIT_OUT,
  [SEAT_STATE.SIT_OUT]: SEAT_STATE.OCCUPIED,
});

/**
 * Gives the tournament of P05: the tournament in progress.
 * @param {object} state - the state
 * @returns {object | null} the tournament, or null
 */
export function tableTournament(state) {
  return activeTournament(state.data);
}

// ---- Set-up of a table (M3-01) ------------------------------------------------

/**
 * Selects the table type of the set-up (M3-01-R2). A seat that is not at the table any more is removed. A selected
 * position gives the Button seat again.
 * @param {object} state - the state
 * @param {number} seatCount - the table type, 6 to 10
 * @returns {object} the new state
 */
export function selectSeatCount(state, seatCount) {
  const setup = setupOf(state);
  if (!setup) {
    return state;
  }
  const isAtTable = (seat) => seat !== null && seat <= seatCount;
  const heroSeat = isAtTable(setup.heroSeat) ? setup.heroSeat : null;
  return withSetup(state, withSelectedPosition({
    ...setup,
    seatCount,
    heroSeat,
    buttonSeat: isAtTable(setup.buttonSeat) ? setup.buttonSeat : null,
    emptySeats: setup.emptySeats.filter(isAtTable),
    sitOutSeats: setup.sitOutSeats.filter(isAtTable),
    step: heroSeat === null ? SETUP_STEP.YOUR_SEAT : setup.step,
  }));
}

/**
 * A tap on a step goes back to that step (P1-Q33).
 * @param {object} state - the state
 * @param {number} step - a SETUP_STEP value
 * @returns {object} the new state
 */
export function selectSetupStep(state, step) {
  const setup = setupOf(state);
  return setup && Object.values(SETUP_STEP).includes(step) ? withSetup(state, { ...setup, step }) : state;
}

/**
 * A tap on a seat of the set-up: step 1 selects Hero's seat, step 2 the Button seat, and step 3 changes
 * the state of the seat. After steps 1 and 2, the page goes to the next step (P1-Q33).
 * A Button seat removes the selected position. In steps 1 and 3, a selected position gives the Button seat again.
 * @param {object} state - the state
 * @param {number} seat - the seat
 * @returns {object} the new state
 */
export function tapSetupSeat(state, seat) {
  const setup = setupOf(state);
  if (!setup || seat < 1 || seat > setup.seatCount) {
    return state;
  }
  if (setup.step === SETUP_STEP.YOUR_SEAT) {
    const occupied = setupTable({ ...setup, heroSeat: null }, SEAT_STATE.OCCUPIED, seat);
    return withSetup(state, withSelectedPosition({ ...setup, ...seatListsOf(occupied), heroSeat: seat, step: SETUP_STEP.BUTTON_SEAT }));
  }
  if (setup.step === SETUP_STEP.BUTTON_SEAT) {
    return withSetup(state, { ...setup, buttonSeat: seat, selectedPosition: null, step: SETUP_STEP.SEAT_STATES });
  }
  if (seat === setup.heroSeat) {
    return state;
  }
  const next = NEXT_SETUP_SEAT_STATE[seatStateOf(setup, seat)];
  return withSetup(state, withSelectedPosition({ ...setup, ...seatListsOf(setupTable(setup, next, seat)) }));
}

/**
 * "Button not known? Choose your position:": the position gives the Button seat (M3-01-R4, A2). The set-up
 * keeps the position: a later change of the seats gives the Button seat again from it.
 * @param {object} state - the state
 * @param {string} position - the position, for example "CO" or "MP1"
 * @returns {object} the new state
 */
export function selectSetupPosition(state, position) {
  const setup = setupOf(state);
  if (!setup || setup.heroSeat === null) {
    return state;
  }
  const buttonSeat = buttonSeatForPosition(setup, setup.heroSeat, position);
  if (buttonSeat === null) {
    return state;
  }
  const selectedPosition = positionNameOf(setup, position);
  return withSetup(state, { ...setup, buttonSeat, selectedPosition, step: SETUP_STEP.SEAT_STATES });
}

/**
 * "Done": saves the table and goes back to the page before. The status bar then shows Hero's position (M3-01-R7).
 * After "Move table" or "Re-buy", the earlier table and its events stay in the data (M3-02-R7).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function finishSetup(state, nowMs) {
  const setup = setupOf(state);
  const tournament = tableTournament(state);
  if (!setup || !tournament || setup.heroSeat === null || setup.buttonSeat === null) {
    return state;
  }
  const changed = withTablePositions({ ...keepEarlierTable(tournament, moveOf(tournament, nowMs)), table: tableFromSetup(setup) });
  // A current hand that started with an unknown position gets the position of the new table.
  const located = tournament.heroPosition === null ? withPositionOfNow(changed) : changed;
  const position = optionNameOf(changed.heroPosition, changed.playerCount);
  const event = createAppEvent(APP_EVENT.TABLE_SET, {
    seatCount: setup.seatCount,
    heroSeat: setup.heroSeat,
    buttonSeat: setup.buttonSeat,
    position,
    text: `${setup.seatCount}-max · Seat ${setup.heroSeat} · Button seat ${setup.buttonSeat} · ${position ?? '—'}`,
  });
  return reportEvent(goBack(withTournament(state, located)), event, nowMs);
}

/**
 * "Set up later": the App saves no table, and the position is "Unknown" (M3-01-R6, A4). After "Move table"
 * or a bust with "Re-buy", the earlier table and its events stay in the data (M3-02-R7). After a Re-buy with a balance
 * of 0, the seat of Hero did not change: the table stays (Part 1, M1-01-R11, A23).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function setUpLater(state, nowMs) {
  const tournament = tableTournament(state);
  if (!tournament) {
    return state;
  }
  const seatCount = tournament.table ? tournament.table.seatCount : undefined;
  const { isTableKept } = tableViewOf(state.tableView);
  const changed = tournament.table && tournament.table.isSet && !isTableKept
    ? withTablePositions({ ...keepEarlierTable(tournament, moveOf(tournament, nowMs)), table: createEmptyTable(seatCount) })
    : tournament;
  return reportEvent(goBack(withTournament(state, changed)), createAppEvent(APP_EVENT.TABLE_PAGE_LEFT, { text: 'Set up later' }), nowMs);
}

// ---- Table events (M3-02) ------------------------------------------------------

/**
 * A tap on a seat of the table (P05-I): the menu of an occupied seat or of Hero's seat, or the panel of an empty seat
 * (M3-02-R13). A tap on a sit-out seat records "Back in seat" at once (M3-02-R12).
 * During "Change seat" (P05-H), a tap on an empty seat is Hero's new seat (M3-02-R8).
 * A second tap on the seat of the open menu closes the menu.
 * @param {object} state - the state
 * @param {number} seat - the seat
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function tapTableSeat(state, seat, nowMs) {
  const tournament = tableTournament(state);
  const view = tableViewOf(state.tableView);
  if (!tournament || !tournament.table.isSet || seat < 1 || seat > tournament.table.seatCount) {
    return state;
  }
  const { table } = tournament;
  const seatState = seatStateOf(table, seat);
  if (view.isChangingSeat) {
    return seatState === SEAT_STATE.EMPTY ? changeHeroSeat(state, seat, nowMs) : state;
  }
  if (view.menu && view.menu.seat === seat) {
    return withTableView(state, CLOSED_PANEL);
  }
  if (seat === table.heroSeat) {
    return withMenu(state, MENU_KIND.HERO, seat);
  }
  if (seatState === SEAT_STATE.SIT_OUT) {
    return recordTableEvent(withTableView(state, CLOSED_PANEL), { kind: eventKindsFor(seatState)[0], seat }, nowMs);
  }
  return withMenu(state, seatState === SEAT_STATE.EMPTY ? MENU_KIND.EMPTY : MENU_KIND.SEAT, seat);
}

/**
 * Press and hold on a seat: all the events of the seat (P05-F, M3-02-R12). On Hero's seat, the menu of Hero.
 * @param {object} state - the state
 * @param {number} seat - the seat
 * @returns {object} the new state
 */
export function holdTableSeat(state, seat) {
  const tournament = tableTournament(state);
  const view = tableViewOf(state.tableView);
  if (!tournament || !tournament.table.isSet || view.isChangingSeat || view.typeChange || seat < 1 || seat > tournament.table.seatCount) {
    return state;
  }
  if (seat === tournament.table.heroSeat) {
    return withMenu(state, MENU_KIND.HERO, seat);
  }
  return withMenu(state, seatStateOf(tournament.table, seat) === SEAT_STATE.EMPTY ? MENU_KIND.EMPTY : MENU_KIND.ALL, seat);
}

/**
 * "Cancel" of the panel of an empty seat: nothing changes (M3-02-R13, A12).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeSeatMenu(state) {
  return withTableView(state, CLOSED_PANEL);
}

/**
 * "Starts from": the change of the open panel starts from the next hand or from this hand (M3-02-R14). The page shows
 * the two values only after the current hand started.
 * @param {object} state - the state
 * @param {string} startsFrom - a STARTS_FROM value
 * @returns {object} the new state
 */
export function selectStartsFrom(state, startsFrom) {
  return Object.values(STARTS_FROM).includes(startsFrom) ? withTableView(state, { startsFrom }) : state;
}

/**
 * A tap on an event of the menu of a seat: the App saves it at once, with no confirmation (M3-02-R2).
 * The page stays on P05 and shows "Undo" and the hints (P05-I).
 * @param {object} state - the state
 * @param {string} kind - a TABLE_EVENT_KIND value
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function selectSeatEvent(state, kind, nowMs) {
  const tournament = tableTournament(state);
  const { menu } = tableViewOf(state.tableView);
  if (!tournament || !menu || menu.kind === MENU_KIND.HERO) {
    return state;
  }
  const isAvailable = eventKindsFor(seatStateOf(tournament.table, menu.seat)).includes(kind);
  return isAvailable ? recordTableEvent(state, { kind, seat: menu.seat }, nowMs) : state;
}

/**
 * "Undo": removes the newest event. The table goes back to its state before the event (M3-02-R9, A5).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function undoTableEvent(state) {
  const lastEvent = tableTournament(state)?.table.events?.at(-1);
  return lastEvent ? withTableView(withEventDeleted(state, lastEvent), CLOSED_PANEL) : state;
}

/**
 * A tap on a row of "Recent events" opens the edit of the event (P05-G).
 * @param {object} state - the state
 * @param {number} eventId - the ID of the event
 * @returns {object} the new state
 */
export function openEventEdit(state, eventId) {
  const tournament = tableTournament(state);
  return tournament && findTableEvent(tournament.table, eventId)
    ? withTableView(state, { ...CLOSED_PANEL, editEventId: eventId })
    : state;
}

/**
 * Closes the edit of an event with no change.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeEventEdit(state) {
  return withTableView(state, { editEventId: null });
}

/**
 * "Save" of the edit: the time and the hand number of the event (M3-02-R3). A value that is not correct changes nothing.
 * @param {object} state - the state
 * @param {{ timeText: string, handText: string }} texts - the typed texts
 * @returns {object} the new state
 */
export function saveEventEdit(state, { timeText, handText }) {
  const tournament = tableTournament(state);
  const { editEventId } = tableViewOf(state.tableView);
  const time = readEventTime(timeText);
  const beforeRecordId = tournament ? readRecordId(handText, tournament) : null;
  if (editEventId === null || time === null || beforeRecordId === null) {
    return state;
  }
  const event = findTableEvent(tournament.table, editEventId);
  const table = editTableEvent(tournament.table, editEventId, { time, beforeRecordId }, tournament.nextRecordId);
  // The current hand changes only if the event starts to wait for the next hand, or does not wait any more.
  const isStartChanged = isEventWaiting(tournament, event) !== isEventWaiting(tournament, { beforeRecordId });
  const changed = isStartChanged ? withPositionOfNow(withTablePositions({ ...tournament, table })) : { ...tournament, table };
  return withTableView(withTournament(state, changed), { editEventId: null });
}

/**
 * "Delete event": deletes the event with no confirmation (P1-Q32). The seats follow the other events.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function deleteEventInEdit(state) {
  const tournament = tableTournament(state);
  const view = tableViewOf(state.tableView);
  const event = tournament && view.editEventId !== null ? findTableEvent(tournament.table, view.editEventId) : null;
  return event ? withTableView(withEventDeleted(state, event), { editEventId: null }) : state;
}

/**
 * Tells if the typed values of the edit of an event are correct: "Save" is then available.
 * @param {string} timeText - the typed time
 * @param {string} handText - the typed hand number
 * @param {object} tournament - the tournament
 * @returns {boolean} true if both values are correct: the hand is a record, the current hand, or the hand for which a change waits
 */
export function isEventEditValid(timeText, handText, tournament) {
  return readEventTime(timeText) !== null && readRecordId(handText, tournament) !== null;
}

// ---- Hero's seat (P05-D, P05-H, P03-E) --------------------------------------------

/**
 * "Move table": the set-up of the new table, with the same table type (M3-02-R7).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function moveTable(state) {
  const tournament = tableTournament(state);
  return tournament ? withTableView(state, { ...CLOSED_PANEL, setup: createSetup(tournament.table.seatCount) }) : state;
}

/**
 * "Change seat": the player taps the new seat (P05-H, M3-02-R8).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function startChangeSeat(state) {
  return withTableView(state, { ...CLOSED_PANEL, isChangingSeat: true });
}

/**
 * "Cancel" of P05-H.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function cancelChangeSeat(state) {
  return withTableView(state, { ...CLOSED_PANEL, isChangingSeat: false });
}

/**
 * "Bust" on Hero's seat: the question "Re-buy" or "End tournament" (P03-E, M3-02-R11). The close
 * control of the question removes the report of the bust: the table does not change before the answer.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function bustHero(state) {
  const { menu } = tableViewOf(state.tableView);
  if (!tableTournament(state) || !menu || menu.kind !== MENU_KIND.HERO) {
    return state;
  }
  return { ...withTableView(state, { menu: null }), chipNotice: { isDialogOpen: true, reason: CHIP_NOTICE_REASON.BUST } };
}

/**
 * After a Re-buy and P10: the set-up of a table (P05-Q) with the same table type (Part 1, M1-01-R11). The back
 * control or "Done" shows the page before P10.
 * @param {object} state - the state after P10 closed
 * @param {{ isTableKept: boolean }} options - true when "Set up later" keeps the table and the seat of Hero
 * @returns {object} the new state
 */
export function openSetupAfterReBuy(state, { isTableKept }) {
  const tournament = tableTournament(state);
  if (!tournament) {
    return state;
  }
  const isOpenedForSetup = currentRoute(state.trail).page !== PAGE_ID.TABLE;
  const onTablePage = isOpenedForSetup ? navigateTo(state, TABLE_ROUTE) : state;
  const setup = createSetup(tournament.table.seatCount);
  return { ...onTablePage, tableView: { ...tableViewOf(null), setup, isTableKept, isOpenedForSetup } };
}

// ---- Calibration (M3-04) ------------------------------------------------------------

/**
 * A tap on a position below "My position now": the App saves it and goes back to the page before (M3-04-R3, A2).
 * @param {object} state - the state
 * @param {string} position - the position, for example "BTN" or "MP1"
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function calibrateOnPage(state, position, nowMs) {
  const calibrated = calibrate(state, position, nowMs);
  return calibrated === state ? state : reportCalibration(goBack(calibrated), position, nowMs);
}

/**
 * A tap on a position of the calibration bar (SB-5): the App saves it at once. The mark "?" and the bar
 * go, and the player stays on the page (M3-04-R2, A1). This is 1 user action.
 * @param {object} state - the state
 * @param {string} position - the position, for example "CO"
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function calibrateFromBar(state, position, nowMs) {
  const calibrated = calibrate(state, position, nowMs);
  return calibrated === state ? state : reportCalibration(calibrated, position, nowMs);
}

// ---- Back control -----------------------------------------------------------------

/**
 * The back control of P05: an open panel closes first, and a change of the table type stops with no change. The set-up after
 * "Move table" goes back to the table. Else the page before P05 shows, also when P05 opened only for the set-up
 * after a Re-buy.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveTablePage(state, nowMs) {
  const view = tableViewOf(state.tableView);
  const tournament = tableTournament(state);
  if (view.editEventId !== null) {
    return closeEventEdit(state);
  }
  if (view.menu || view.isChangingSeat || view.isTypeListOpen || view.typeChange) {
    return withTableView(state, { ...CLOSED_PANEL, isChangingSeat: false });
  }
  if (view.setup && !view.isOpenedForSetup && tournament && tournament.table.isSet) {
    return withTableView(state, { setup: null, isTableKept: false });
  }
  return reportEvent(goBack(state), createAppEvent(APP_EVENT.TABLE_PAGE_LEFT, { text: '' }), nowMs);
}

// ---- Shared with table-type-state.js -------------------------------------------------

/**
 * Changes fields of the page state of P05.
 * @param {object} state - the state
 * @param {object} changes - the fields of table-view.js
 * @returns {object} the new state
 */
export function withTableView(state, changes) {
  return { ...state, tableView: { ...tableViewOf(state.tableView), ...changes } };
}

/**
 * Records a table event with the time and the hand from which it starts (M3-02-R3, R14). With "this hand", and before
 * the current hand started, the event changes the current hand. The panels of P05 close.
 * @param {object} state - the state, with the value of "Starts from"
 * @param {{ kind: string, seat: number | null }} fields - the event, with the fields of its kind (table-events.js)
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function recordTableEvent(state, fields, nowMs) {
  const tournament = tableTournament(state);
  const { startsFrom } = tableViewOf(state.tableView);
  const isForNextHand = isCurrentHandStarted(tournament) && startsFrom === STARTS_FROM.NEXT_HAND;
  const { table, lastEvent } = addTableEvent(tournament.table, {
    ...fields,
    time: clockTimeText(nowMs),
    beforeRecordId: isForNextHand ? tournament.nextRecordId : tournament.currentRecordId,
  }, tournament.nextRecordId);
  const located = withTablePositions({ ...tournament, table });
  const changed = withTournament(state, isForNextHand ? located : withPositionOfNow(located));
  const event = createAppEvent(APP_EVENT.TABLE_EVENT_RECORDED, { kind: fields.kind, seat: fields.seat, text: eventName(lastEvent) });
  return reportEvent(withTableView(changed, { ...CLOSED_PANEL, isChangingSeat: false }), event, nowMs);
}

// ---- Helpers ------------------------------------------------------------------------

function withMenu(state, kind, seat) {
  return withTableView(state, { ...CLOSED_PANEL, menu: { kind, seat } });
}

function isEventWaiting(tournament, event) {
  return event.beforeRecordId === tournament.nextRecordId;
}

/** Deletes an event. The current hand changes too, but not if the event waited for the next hand (M3-02-R14). */
function withEventDeleted(state, event) {
  const tournament = tableTournament(state);
  const table = deleteTableEvent(tournament.table, event.id, tournament.nextRecordId);
  const located = withTablePositions({ ...tournament, table });
  return withTournament(state, isEventWaiting(tournament, event) ? located : withPositionOfNow(located));
}

function setupOf(state) {
  const tournament = tableTournament(state);
  return tournament ? effectiveSetup(tableViewOf(state.tableView), tournament.table) : null;
}

function withSetup(state, setup) {
  return withTableView(state, { setup });
}

function withTournament(state, tournament) {
  return { ...state, data: replaceTournament(state.data, tournament) };
}

/**
 * A set-up with a selected position gets its Button seat again from Hero's seat and the position (M3-01-R4).
 * With no seat of Hero, it has no Button seat. If the position is not a position of the table any more,
 * the set-up has no position and no Button seat: the player selects one again.
 */
function withSelectedPosition(setup) {
  const selectedPosition = setup.selectedPosition ?? null;
  if (selectedPosition === null) {
    return setup;
  }
  if (setup.heroSeat === null) {
    return { ...setup, buttonSeat: null };
  }
  const buttonSeat = buttonSeatForPosition(setup, setup.heroSeat, selectedPosition);
  return buttonSeat === null ? { ...setup, buttonSeat: null, selectedPosition: null } : { ...setup, buttonSeat };
}

/** The set-up as a table, with one seat in a new state. */
function setupTable(setup, seatState, seat) {
  return withSeatState({ ...setup, emptySeats: [...setup.emptySeats], sitOutSeats: [...setup.sitOutSeats] }, seat, seatState);
}

function seatListsOf(table) {
  return { emptySeats: table.emptySeats, sitOutSeats: table.sitOutSeats };
}

/** The time and the next hand of a move to a new table: the same values as a table event. */
function moveOf(tournament, nowMs) {
  return { time: clockTimeText(nowMs), beforeRecordId: tournament.currentRecordId };
}

/** The table of a set-up: the next hand has the Button on the Button seat and the usual blinds (M3-01-R1). */
function tableFromSetup(setup) {
  const seats = withSetupSeats({
    ...createEmptyTable(setup.seatCount),
    isSet: true,
    heroSeat: setup.heroSeat,
    emptySeats: [...setup.emptySeats],
    sitOutSeats: [...setup.sitOutSeats],
  });
  return { ...seats, lastBlinds: blindsForButton(seats, setup.buttonSeat), buttonSeat: setup.buttonSeat };
}

function changeHeroSeat(state, seat, nowMs) {
  const { heroSeat } = tableTournament(state).table;
  return recordTableEvent(state, { kind: TABLE_EVENT_KIND.CHANGE_SEAT, seat, fromSeat: heroSeat }, nowMs);
}

/** The position of now belongs to the current hand, also after its first key (M3-04-R5). */
function calibrate(state, position, nowMs) {
  const tournament = tableTournament(state);
  if (!tournament || !tournament.table.isSet) {
    return state;
  }
  const table = calibrateTable(tournament.table, position, clockTimeText(nowMs));
  return table === tournament.table ? state : withTournament(state, withPositionOfNow(withTablePositions({ ...tournament, table })));
}

function reportCalibration(state, position, nowMs) {
  return reportEvent(state, createAppEvent(APP_EVENT.POSITION_CALIBRATED, { position, text: position }), nowMs);
}

function readEventTime(text) {
  const match = TIME_PATTERN.exec(String(text ?? '').trim());
  if (!match || Number(match[1]) >= HOURS_PER_DAY || Number(match[2]) >= MINUTES_PER_HOUR) {
    return null;
  }
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

/**
 * Reads a typed display number. Gives the internal number of the hand, or null if the tournament has no such hand. The
 * hand after the current hand is correct only while a change can wait for it (M3-02-R14).
 */
function readRecordId(text, tournament) {
  const trimmed = String(text ?? '').trim();
  if (!HAND_NUMBER_PATTERN.test(trimmed)) {
    return null;
  }
  const canWait = isCurrentHandStarted(tournament) || Boolean(tournament.table.handSeats);
  if (canWait && Number(trimmed) === currentHandNumber(tournament) + 1) {
    return tournament.nextRecordId;
  }
  return recordIdOf(tournament, Number(trimmed));
}
