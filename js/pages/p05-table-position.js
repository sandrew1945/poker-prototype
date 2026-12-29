/**
 * The page P05 (Table and position): the drafts P05-table-position-v2-1 to -3
 * of "Poker PRD Part 1", section 7.3. The page has the set-up of a table
 * (P05-A, P05-C), the table events (P05-B, P05-D to P05-H), and the
 * calibration of Hero's position below "My position now" (M3-04).
 *
 * Entries: the position zone of the status bar, and "Set up table" of the bar
 * before the start (app.js). "Done", "Set up later", and a position below "My
 * position now" go back to the page from which the player came. A table event
 * saves at once, and the page stays on P05.
 *
 * Each tap on a control is a user action. A press and hold on a seat is also
 * a user action. A key press in a box of P05-G counts in its typed field.
 */
import { registerKeyPress, registerTap } from '../app-state.js';
import { PAGE_ID } from '../page-map.js';
import { buildTablePageModel } from '../table-page-model.js';
import {
  bustHero, cancelChangeSeat, closeEventEdit, deleteEventInEdit, finishSetup, holdTableSeat, isEventEditValid,
  leaveTablePage, moveTable, openEventEdit, saveEventEdit, selectSeatCount, selectSeatEvent, selectSetupPosition,
  selectSetupStep, setUpLater, startChangeSeat, calibrateOnPage, tableTournament, tapSetupSeat, tapTableSeat,
  undoTableEvent,
} from '../table-page-state.js';
import { effectiveSetup, tableViewOf } from '../table-view.js';
import { onDataClick } from '../ui/dom.js';
import { focusInput, readInput, renderWhenChanged } from '../ui/part1-view.js';
import { onPressHold } from '../ui/press-hold.js';
import { buildTablePage, TABLE_INPUT_ID, updateEditSave } from '../ui/table-page-view.js';

const SECTION_ID = 'screen-table';
const SECTION_CLASS = 'screen part1-page p05-page';
const EDIT_INPUT_IDS = Object.freeze(Object.values(TABLE_INPUT_ID));

/** The controls of P05. Each gets the state after the tap, the time of the tap, and the value of the control. */
const CONTROLS = Object.freeze({
  'seat-count': (state, nowMs, value) => selectSeatCount(state, Number(value)),
  'setup-step': (state, nowMs, value) => selectSetupStep(state, Number(value)),
  'setup-position': (state, nowMs, value) => selectSetupPosition(state, value),
  'setup-done': (state, nowMs) => finishSetup(state, nowMs),
  'setup-later': (state, nowMs) => setUpLater(state, nowMs),
  'seat-event': (state, nowMs, value) => selectSeatEvent(state, value, nowMs),
  'event-undo': undoTableEvent,
  'event-row': (state, nowMs, value) => openEventEdit(state, Number(value)),
  'edit-save': (state) => saveEventEdit(state, readEditTexts()),
  'edit-delete': deleteEventInEdit,
  'move-table': moveTable,
  'change-seat': startChangeSeat,
  'change-seat-cancel': cancelChangeSeat,
  'hero-bust': bustHero,
  calibrate: (state, nowMs, value) => calibrateOnPage(state, value, nowMs),
});

export const P05_PAGE = Object.freeze({
  id: PAGE_ID.TABLE,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    onDataClick(section, 'control', context.safely((control, target) => handleControl(context, control, target)));
    onPressHold(section, 'seat', context.safely((seat) => commitTap(context, (state) => holdTableSeat(state, Number(seat)))));
    section.addEventListener('click', context.safely((event) => closeOnDarkPage(context, event)));
    section.addEventListener('input', context.safely((event) => onInput(context, section, event.target)));
  },

  render(context, { isEntering }) {
    const state = context.getState();
    const tournament = tableTournament(state);
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    if (!tournament) {
      return;
    }
    const model = buildTablePageModel({ tournament, view: tableViewOf(state.tableView) });
    if (renderWhenChanged(section, model, isEntering, buildTablePage) && model.edit) {
      focusInput(TABLE_INPUT_ID.TIME);
    }
  },

  leave() {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  },

  /** The back control: a panel, a menu, or "Change seat" closes first (table-page-state.js). */
  back(state, nowMs) {
    return leaveTablePage(state, nowMs);
  },
});

function handleControl(context, control, target) {
  if (control === 'page-back') {
    context.goBackFromPage();
    return;
  }
  if (control === 'seat') {
    commitTap(context, (state, nowMs) => tapSeat(state, Number(target.dataset.seat), nowMs));
    return;
  }
  const transition = CONTROLS[control];
  if (transition) {
    commitTap(context, (state, nowMs) => transition(state, nowMs, target.dataset.value ?? ''));
  }
}

/** A tap is a user action. The transition gets the state after the tap. */
function commitTap(context, transition) {
  const nowMs = context.now();
  context.commit(transition(registerTap(context.getState(), nowMs), nowMs));
}

/** A tap on a seat: the set-up or the table events. */
function tapSeat(state, seat, nowMs) {
  const tournament = tableTournament(state);
  const isSetup = tournament && effectiveSetup(tableViewOf(state.tableView), tournament.table) !== null;
  return isSetup ? tapSetupSeat(state, seat) : tapTableSeat(state, seat, nowMs);
}

function readEditTexts() {
  return { timeText: readInput(TABLE_INPUT_ID.TIME), handText: readInput(TABLE_INPUT_ID.HAND) };
}

/** A tap on the dark page outside the edit panel closes it (P05-G). */
function closeOnDarkPage(context, event) {
  if (event.target.dataset && event.target.dataset.layer === 'edit-close') {
    commitTap(context, closeEventEdit);
  }
}

/** A key press in a box of P05-G counts in its typed field. "Save" is available only with correct values. */
function onInput(context, section, target) {
  if (!EDIT_INPUT_IDS.includes(target.id)) {
    return;
  }
  const texts = readEditTexts();
  const state = context.getState();
  updateEditSave(section, isEventEditValid(texts.timeText, texts.handText, state.data.tournament));
  const next = registerKeyPress(state, target.id, context.now());
  if (next !== state) {
    context.commit(next);
  }
}
