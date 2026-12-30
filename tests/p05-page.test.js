import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { currentPageRoute, isValidAppState, navigateTo, openListedState, registerTap, startFreeSession } from '../js/app-state.js';
import {
  closeOutOfChips, endTournamentFromQuestion, leaveChips, openChipsAfterReBuy, reBuy, saveSnapshot,
} from '../js/chips-state.js';
import { CHIP_NOTICE_REASON } from '../js/chips-view.js';
import { keyboardRows } from '../js/keyboard.js';
import { createRoute } from '../js/navigation.js';
import { activeTournament, SITUATION_ID } from '../js/situations.js';
import { findListedState, STATE_LIST } from '../js/state-list.js';
import { buildStatusBar } from '../js/status-bar.js';
import { clockTimeText } from '../js/structure.js';
import { TABLE_EVENT_KIND } from '../js/table-events.js';
import { buildTablePageModel, SEAT_LOOK, TABLE_PAGE_KIND } from '../js/table-page-model.js';
import {
  bustHero, calibrateFromBar, calibrateOnPage, cancelChangeSeat, closeSeatMenu, deleteEventInEdit, finishSetup, holdTableSeat,
  isEventEditValid, leaveTablePage, moveTable, openEventEdit, saveEventEdit, selectSeatCount,
  selectSeatEvent, selectSetupPosition, selectSetupStep, setUpLater, startChangeSeat, tapSetupSeat, tapTableSeat,
  undoTableEvent,
} from '../js/table-page-state.js';
import { seatStateOf } from '../js/table-rules.js';
import { tableViewOf } from '../js/table-view.js';
import { recordFold, savePastHand } from '../js/tournament.js';
import { saveReBuyAmount } from '../js/tournament-info-state.js';

const NOW = new Date(2026, 10, 28, 16, 17, 26).getTime();
const P05 = createRoute('P05');

/** A free session on P05 that came from P06. */
function onTablePage(situationId = SITUATION_ID.IN_PROGRESS) {
  return navigateTo(startFreeSession(situationId), P05);
}

/** Does the transitions one after the other, each with one user action (a tap). */
function taps(state, ...transitions) {
  return transitions.reduce((current, transition) => transition(registerTap(current, NOW), NOW), state);
}

function tournamentOf(state) {
  return activeTournament(state.data);
}

function modelOf(state) {
  return buildTablePageModel({ tournament: tournamentOf(state), view: tableViewOf(state.tableView) });
}

function pageOf(state) {
  return currentPageRoute(state).page;
}

describe('set-up of a table (M3-01, T05)', () => {
  test('P05 opens with the set-up when the table is not set: 9 seats, step 1, "Done" not available', () => {
    const model = modelOf(onTablePage(SITUATION_ID.BEFORE_START));
    assert.equal(model.kind, TABLE_PAGE_KIND.SETUP);
    assert.deepEqual(model.types.map((type) => type.label), ['6-max', '7-max', '8-max', '9-max', '10-max']);
    assert.deepEqual([model.types.find((type) => type.isSelected).label, model.playersText], ['9-max', 'Players now: 9']);
    assert.deepEqual(model.steps.map((step) => [step.label, step.isActive]), [['1 Your seat', true], ['2 Button seat', false], ['3 Seat states', false]]);
    assert.equal(model.isDoneAvailable, false);
    assert.equal(model.laterLabel, 'Set up later');
  });

  test('M3-01-A1: seat 5, seat 3, "Done": the status bar shows BB, and the page goes back', () => {
    const state = taps(
      onTablePage(SITUATION_ID.BEFORE_START),
      (current) => tapSetupSeat(current, 5),
      (current) => tapSetupSeat(current, 3),
      finishSetup,
    );
    assert.equal(pageOf(state), 'P06');
    assert.equal(buildStatusBar(tournamentOf(state)).position, 'BB');
    assert.equal(state.tableView, null);
  });

  test('each table type from 6 to 10 sets up, also with the position in the place of the Button seat', () => {
    for (const seatCount of [6, 7, 8, 9, 10]) {
      const withButton = taps(
        onTablePage(SITUATION_ID.BEFORE_START),
        (current) => selectSeatCount(current, seatCount),
        (current) => tapSetupSeat(current, 1),
        (current) => tapSetupSeat(current, 2),
        finishSetup,
      );
      assert.equal(tournamentOf(withButton).heroPosition, 'CO', `${seatCount} seats`);
      assert.equal(tournamentOf(withButton).playerCount, seatCount);
      const withPosition = taps(
        onTablePage(SITUATION_ID.BEFORE_START),
        (current) => selectSeatCount(current, seatCount),
        (current) => tapSetupSeat(current, 1),
        (current) => selectSetupPosition(current, 'BTN'),
        finishSetup,
      );
      assert.equal(tournamentOf(withPosition).table.buttonSeat, 1, `${seatCount} seats`);
      assert.equal(buildStatusBar(tournamentOf(withPosition)).position, 'BTN');
    }
  });

  test('M3-01-A2: seat 5 and "CO" give the Button in seat 6', () => {
    const state = taps(onTablePage(SITUATION_ID.BEFORE_START), (current) => tapSetupSeat(current, 5), (current) => selectSetupPosition(current, 'CO'));
    assert.equal(modelOf(state).table.buttonSeat, 6);
  });

  test('step 3: a tap changes a seat: occupied, empty, sit-out (M3-01-A3); a tap on a step goes back to it', () => {
    const atStep3 = taps(onTablePage(SITUATION_ID.BEFORE_START), (current) => tapSetupSeat(current, 5), (current) => tapSetupSeat(current, 6));
    const once = taps(atStep3, (current) => tapSetupSeat(current, 7));
    assert.deepEqual([modelOf(once).table.playersText, modelOf(once).playersText], ['8 players', 'Players now: 8']);
    const twice = taps(once, (current) => tapSetupSeat(current, 7));
    assert.deepEqual([modelOf(twice).table.typeText, modelOf(twice).table.playersText], ['9-max', '9 players']);
    assert.equal(modelOf(twice).table.seats[6].look, SEAT_LOOK.SIT_OUT);
    const back = taps(twice, (current) => selectSetupStep(current, 1));
    assert.equal(modelOf(back).steps[0].isActive, true);
  });

  test('"Set up later" saves no table: the position is "Unknown" (M3-01-R6, A4)', () => {
    const state = taps(onTablePage(SITUATION_ID.BEFORE_START), setUpLater);
    assert.equal(pageOf(state), 'P06');
    assert.equal(tournamentOf(state).table.isSet, false);
    assert.equal(buildStatusBar(tournamentOf(state)).position, '—');
  });
});

describe('set-up with the position in place of the Button seat (M3-01-R4, T05 steps 4 and 5)', () => {
  const heroAt5With = (position) => taps(
    onTablePage(SITUATION_ID.BEFORE_START),
    (current) => tapSetupSeat(current, 5),
    (current) => selectSetupPosition(current, position),
  );

  test('seat 5, "BB", then seat 4 empty: the position stays BB, with the Button in seat 2', () => {
    const state = taps(heroAt5With('BB'), (current) => tapSetupSeat(current, 4), finishSetup);
    assert.equal(tournamentOf(state).table.buttonSeat, 2);
    assert.equal(tournamentOf(state).heroPosition, 'BB');
    assert.equal(buildStatusBar(tournamentOf(state)).position, 'BB');
  });

  test('seat 5, "UTG", then seats 3 and 4 empty: the position stays UTG, with the Button in seat 9', () => {
    const state = taps(heroAt5With('UTG'), (current) => tapSetupSeat(current, 3), (current) => tapSetupSeat(current, 4), finishSetup);
    assert.equal(tournamentOf(state).table.buttonSeat, 9);
    assert.equal(tournamentOf(state).heroPosition, 'UTG');
    assert.equal(buildStatusBar(tournamentOf(state)).position, 'UTG');
  });

  test('the page shows the kept position and the new Button seat after each change of a seat', () => {
    const emptySeat = taps(heroAt5With('BB'), (current) => tapSetupSeat(current, 4));
    assert.equal(modelOf(emptySeat).table.buttonSeat, 2);
    assert.deepEqual(modelOf(emptySeat).positions.filter((option) => option.isSelected).map((option) => option.label), ['BB']);
    const sitOut = taps(emptySeat, (current) => tapSetupSeat(current, 4));
    assert.equal(modelOf(sitOut).table.buttonSeat, 3);
  });

  test('"MP1" at 9 players stays the same position (UTG+1, "MP") at 8 players', () => {
    const state = taps(heroAt5With('MP1'), (current) => tapSetupSeat(current, 2), finishSetup);
    assert.equal(tournamentOf(state).table.buttonSeat, 9);
    assert.equal(tournamentOf(state).heroPosition, 'UTG+1');
    assert.equal(buildStatusBar(tournamentOf(state)).position, 'MP');
  });

  test('a position that the new number of players does not have: no Button seat, and the player selects again', () => {
    const noPosition = taps(heroAt5With('MP2'), (current) => tapSetupSeat(current, 1));
    const model = modelOf(noPosition);
    assert.equal(model.isDoneAvailable, false);
    assert.equal(model.steps[1].isDone, false);
    assert.equal(model.positions.every((option) => option.isExpected && !option.isSelected), true);
    const again = taps(noPosition, (current) => selectSetupPosition(current, 'MP'), finishSetup);
    assert.equal(tournamentOf(again).heroPosition, 'UTG+1');
  });

  test('a new table type gives the Button seat again from the kept position', () => {
    const state = taps(heroAt5With('HJ'), (current) => selectSeatCount(current, 6), finishSetup);
    assert.equal(tournamentOf(state).table.buttonSeat, 1);
    assert.equal(tournamentOf(state).heroPosition, 'HJ');
  });

  test('a new seat of Hero in step 1 gives the Button seat again from the kept position', () => {
    const state = taps(heroAt5With('CO'), (current) => selectSetupStep(current, 1), (current) => tapSetupSeat(current, 2), finishSetup);
    assert.equal(tournamentOf(state).table.buttonSeat, 3);
    assert.equal(tournamentOf(state).heroPosition, 'CO');
  });

  test('a tap on a Button seat in step 2 removes the kept position', () => {
    const state = taps(
      heroAt5With('BB'),
      (current) => selectSetupStep(current, 2),
      (current) => tapSetupSeat(current, 6),
      (current) => tapSetupSeat(current, 4),
      finishSetup,
    );
    assert.equal(tournamentOf(state).table.buttonSeat, 6);
    assert.equal(tournamentOf(state).heroPosition, 'CO');
  });
});

describe('table events (M3-02, T06)', () => {
  test('M3-02-A1: seat 4, "Bust": the seat is empty, 8 players, and the page stays on P05 with "Undo"', () => {
    const menu = taps(onTablePage(), (current, nowMs) => tapTableSeat(current, 4, nowMs));
    assert.deepEqual(modelOf(menu).panel.items.map((item) => item.label), ['Bust', 'Sit out', 'Left (empty)']);
    assert.deepEqual([modelOf(menu).panel.title, modelOf(menu).panel.startsFrom], ['Seat 4', null]);
    const state = taps(menu, (current, nowMs) => selectSeatEvent(current, TABLE_EVENT_KIND.BUST, nowMs));
    const model = modelOf(state);
    assert.equal(pageOf(state), 'P05');
    assert.deepEqual([model.typeText, model.playersText], ['9-max', 'Players now: 8']);
    assert.equal(model.events[0].text, '16:17 - Before hand 28 - Seat 4 bust');
    assert.deepEqual([model.events[0].undoLabel, model.panel, model.hints.length], ['Undo', null, 3]);
    assert.equal(tournamentOf(state).playerCount, 8);
  });

  test('M3-02-A5: "Undo" gives the table before the event', () => {
    const state = taps(onTablePage(), (current, nowMs) => tapTableSeat(current, 4, nowMs), (current, nowMs) => selectSeatEvent(current, 'bust', nowMs), undoTableEvent);
    assert.equal(modelOf(state).playersText, 'Players now: 9');
    assert.equal(modelOf(state).events.length, 2);
  });

  test('M3-02-A9, A10: "Seat filled" in the panel of an empty seat; one tap on a sit-out seat records the event at once', () => {
    const filled = taps(onTablePage(), (current, nowMs) => tapTableSeat(current, 4, nowMs), (current, nowMs) => selectSeatEvent(current, 'left', nowMs));
    const panel = taps(filled, (current, nowMs) => tapTableSeat(current, 4, nowMs));
    assert.equal(modelOf(panel).panel.title, 'Seat 4 - empty');
    assert.deepEqual(modelOf(panel).panel.items.map((item) => [item.label, item.isMain]), [['Seat filled', true], ['Cancel', false]]);
    assert.equal(seatStateOf(tournamentOf(panel).table, 4), 'empty');
    const refilled = taps(panel, (current, nowMs) => selectSeatEvent(current, 'seatFilled', nowMs));
    assert.equal(seatStateOf(tournamentOf(refilled).table, 4), 'occupied');
    assert.equal(modelOf(refilled).events[0].text.endsWith('Seat 4 seat filled'), true);
    const back = taps(onTablePage(), (current, nowMs) => tapTableSeat(current, 3, nowMs));
    assert.equal(seatStateOf(tournamentOf(back).table, 3), 'occupied');
    assert.equal(modelOf(back).events[0].text.endsWith('Seat 3 back in seat'), true);
  });

  test('M3-02-A12: "Cancel" of the panel of an empty seat changes nothing', () => {
    const empty = taps(onTablePage(), (current, nowMs) => tapTableSeat(current, 4, nowMs), (current, nowMs) => selectSeatEvent(current, 'left', nowMs));
    const cancelled = taps(empty, (current, nowMs) => tapTableSeat(current, 4, nowMs), closeSeatMenu);
    assert.deepEqual(tournamentOf(cancelled), tournamentOf(empty));
    assert.equal(modelOf(cancelled).panel, null);
    assert.equal(modelOf(holdTableSeat(empty, 4)).panel.title, 'Seat 4 - empty');
  });

  test('press and hold on a sit-out seat shows "Back in seat" and "Bust" (P05-F, M3-02-A4)', () => {
    const state = holdTableSeat(onTablePage(), 3);
    assert.equal(modelOf(state).panel.title, 'Seat 3 · Sit-out');
    assert.deepEqual(modelOf(state).panel.items.map((item) => item.label), ['Back in seat', 'Bust']);
  });

  test('the edit of an event changes its time and its hand number; "Delete event" has no confirmation', () => {
    const opened = taps(onTablePage(), (current) => openEventEdit(current, 2));
    assert.deepEqual([modelOf(opened).edit.title, modelOf(opened).edit.time, modelOf(opened).edit.hand], ['Seat 3 sit-out', '15:02', '8']);
    const tournament = tournamentOf(opened);
    assert.equal(isEventEditValid('15.05', '23', tournament), true);
    assert.equal(isEventEditValid('25:05', '23', tournament), false);
    assert.equal(isEventEditValid('15:05', '0', tournament), false);
    // The current hand is 28: a later hand does not exist.
    assert.deepEqual([isEventEditValid('15:05', '28', tournament), isEventEditValid('15:05', '29', tournament)], [true, false]);
    const saved = taps(opened, (current) => saveEventEdit(current, { timeText: '15.05', handText: '23' }));
    assert.equal(modelOf(saved).events[0].text, '15:05 - Before hand 23 - Seat 3 sit-out');
    const deleted = taps(taps(saved, (current) => openEventEdit(current, 2)), deleteEventInEdit);
    assert.equal(modelOf(deleted).events.length, 1);
    assert.equal(seatStateOf(tournamentOf(deleted).table, 3), 'occupied');
  });

  test('an event stays with its hand when the display numbers move (O12)', () => {
    const state = onTablePage();
    const past = { text: '72o f', tags: [], afterRecordId: 2, isDraft: false, time: '16:20' };
    const inserted = { ...state, data: { ...state.data, tournament: savePastHand(tournamentOf(state), past) } };
    assert.deepEqual(modelOf(state).events.map((event) => event.text), ['15:02 - Before hand 8 - Seat 3 sit-out', '14:40 - Before hand 5 - Seat 7 seat filled']);
    assert.deepEqual(modelOf(inserted).events.map((event) => event.text), ['15:02 - Before hand 9 - Seat 3 sit-out', '14:40 - Before hand 6 - Seat 7 seat filled']);
  });

  test('an event does not change the hands that the player recorded before (M3-02-R4)', () => {
    const before = tournamentOf(onTablePage()).records.map((record) => record.context.heroPosition);
    const state = taps(onTablePage(), (current, nowMs) => tapTableSeat(current, 4, nowMs), (current, nowMs) => selectSeatEvent(current, 'bust', nowMs));
    assert.deepEqual(tournamentOf(state).records.map((record) => record.context.heroPosition), before);
  });
});

describe('Hero seat (P05-D, P05-H, P03-E)', () => {
  const heroMenu = () => taps(onTablePage(), (current, nowMs) => tapTableSeat(current, 5, nowMs));

  test('the menu of the Hero seat has "Move table", "Change seat", and "Bust"', () => {
    assert.deepEqual(modelOf(heroMenu()).panel.items.map((item) => item.label), ['Move table', 'Change seat', 'Bust']);
    assert.equal(modelOf(heroMenu()).panel.title, 'Seat 5 · Hero');
  });

  test('M3-02-A11: "Bust" shows the question; the close control removes the report of the bust', () => {
    const question = taps(heroMenu(), bustHero);
    assert.deepEqual(question.chipNotice, { isDialogOpen: true, reason: 'bust' });
    const closed = taps(question, closeOutOfChips);
    assert.equal(closed.chipNotice.isDialogOpen, false);
    assert.deepEqual(tournamentOf(closed).table, tournamentOf(heroMenu()).table);
    assert.deepEqual(tournamentOf(closed).buyIns, tournamentOf(heroMenu()).buyIns);
  });

  /** The answer "Re-buy" to the question of the bust: P10 opens. */
  const reBuyAfterBust = (state) => openChipsAfterReBuy(taps(state, reBuy), CHIP_NOTICE_REASON.BUST);

  test('"Re-buy" adds a Buy-in and opens P10 first, then the set-up of P05-Q with the same table type (M1-01-R11, A8)', () => {
    const question = taps(heroMenu(), bustHero);
    const chips = reBuyAfterBust(question);
    assert.equal(tournamentOf(chips).buyIns.length, tournamentOf(question).buyIns.length + 1);
    assert.deepEqual([pageOf(chips), chips.chipsInput.text], ['P10', '20000']);
    const state = taps(chips, saveSnapshot);
    assert.equal(tournamentOf(state).chipSnapshots.at(-1).chips, 20000);
    assert.deepEqual(state.chipNotice, { isDialogOpen: false });
    assert.equal(pageOf(state), 'P05');
    assert.equal(modelOf(state).kind, TABLE_PAGE_KIND.SETUP);
    assert.equal(modelOf(state).types.find((type) => type.isSelected).label, '9-max');
    assert.equal(isValidAppState(JSON.parse(JSON.stringify(state))), true);
  });

  test('after a bust, the player can leave P10 with no snapshot; then "Set up later" keeps no table (M1-01-R11)', () => {
    const setup = taps(reBuyAfterBust(taps(heroMenu(), bustHero)), leaveChips);
    assert.deepEqual([pageOf(setup), modelOf(setup).kind], ['P05', TABLE_PAGE_KIND.SETUP]);
    assert.equal(tournamentOf(setup).chipSnapshots.length, tournamentOf(heroMenu()).chipSnapshots.length);
    const later = taps(setup, setUpLater);
    assert.deepEqual([pageOf(later), tournamentOf(later).table.isSet], ['P06', false]);
  });

  test('after a bust, the back control of the set-up shows the table of P05, the page before P10', () => {
    const left = taps(reBuyAfterBust(taps(heroMenu(), bustHero)), leaveChips, leaveTablePage);
    assert.deepEqual([pageOf(left), modelOf(left).kind], ['P05', TABLE_PAGE_KIND.MAIN]);
  });

  test('with no earlier Buy-in, "Re-buy" shows P03-I first, then P10, then the set-up', () => {
    const noBuyIn = { ...heroMenu(), data: { ...heroMenu().data, tournament: { ...tournamentOf(heroMenu()), buyIns: [] } } };
    const amount = reBuyAfterBust(taps(noBuyIn, bustHero));
    assert.equal(amount.chipNotice.isAmountOpen, true);
    assert.equal(modelOf(amount).kind, TABLE_PAGE_KIND.MAIN);
    const saved = taps(amount, (current, nowMs) => saveReBuyAmount(current, '300', nowMs));
    const chips = openChipsAfterReBuy(saved, CHIP_NOTICE_REASON.BUST);
    assert.equal(pageOf(chips), 'P10');
    assert.equal(modelOf(taps(chips, leaveChips)).kind, TABLE_PAGE_KIND.SETUP);
  });

  test('"End tournament" shows the end panel of P03-F', () => {
    const state = taps(taps(heroMenu(), bustHero), endTournamentFromQuestion);
    assert.equal(pageOf(state), 'P03');
    assert.equal(state.tournamentInfoView.panel.kind, 'end');
  });

  test('"Move table" opens the set-up; the back control goes back to the table', () => {
    const setup = taps(heroMenu(), moveTable);
    assert.equal(modelOf(setup).kind, TABLE_PAGE_KIND.SETUP);
    assert.equal(modelOf(taps(setup, leaveTablePage)).kind, TABLE_PAGE_KIND.MAIN);
  });

  test('after "Move table", the earlier table keeps its events in the data, with the time and the hand (M3-02-R7)', () => {
    const earlierTable = tournamentOf(heroMenu()).table;
    const state = taps(heroMenu(), moveTable, (current) => tapSetupSeat(current, 2), (current) => tapSetupSeat(current, 8), finishSetup);
    const tournament = tournamentOf(state);
    assert.equal(tournament.earlierTables.length, 1);
    assert.deepEqual(tournament.earlierTables[0], { time: clockTimeText(NOW), beforeRecordId: tournament.currentRecordId, table: earlierTable });
    assert.equal(tournament.earlierTables[0].table.events.length, 2);
    assert.deepEqual(tournament.table.events, []);
    assert.equal(tournament.table.heroSeat, 2);
  });

  test('"Set up later" after "Move table" also keeps the earlier table', () => {
    const state = taps(heroMenu(), moveTable, setUpLater);
    assert.equal(tournamentOf(state).table.isSet, false);
    assert.equal(tournamentOf(state).earlierTables[0].table.events.length, 2);
  });

  test('the set-up after "Re-buy" also keeps the earlier table', () => {
    const setup = taps(reBuyAfterBust(taps(heroMenu(), bustHero)), leaveChips);
    const state = taps(setup, (current) => tapSetupSeat(current, 5), (current) => tapSetupSeat(current, 6), finishSetup);
    assert.equal(tournamentOf(state).earlierTables.length, 1);
    assert.equal(tournamentOf(state).earlierTables[0].table.events.length, 2);
    assert.deepEqual(tournamentOf(state).table.events, []);
  });

  test('"Change seat": a tap on an empty seat moves Hero, and the position comes again from the seats (M3-02-R8)', () => {
    const empty = taps(onTablePage(), (current, nowMs) => tapTableSeat(current, 4, nowMs), (current, nowMs) => selectSeatEvent(current, 'bust', nowMs));
    const changing = taps(empty, (current, nowMs) => tapTableSeat(current, 5, nowMs), startChangeSeat);
    const model = modelOf(changing);
    assert.deepEqual([model.panel.title, model.panel.text, model.panel.items[0].label], ['Change seat', 'Tap your new seat.', 'Cancel']);
    assert.deepEqual(model.table.seats.filter((seat) => seat.isSelected).map((seat) => seat.seat), [4]);
    assert.equal(model.positions.length, 0);
    assert.equal(modelOf(taps(changing, cancelChangeSeat)).panel, null);
    const moved = taps(changing, (current, nowMs) => tapTableSeat(current, 4, nowMs));
    assert.equal(tournamentOf(moved).table.heroSeat, 4);
    assert.equal(tournamentOf(moved).heroPosition, 'CO');
  });
});

describe('position of Hero and calibration (M3-03, M3-04, T07)', () => {
  test('the position moves after each record, with the seats of the table (M3-03-R2)', () => {
    const tournament = tournamentOf(onTablePage());
    const folded = recordFold(tournament, { time: '16:18' });
    assert.equal(folded.heroPosition, 'HJ');
    assert.equal(folded.table.buttonSeat, 7);
  });

  test('the position keys of P06 agree with the number of players in the rotation (P06-V)', () => {
    const state = taps(onTablePage(), (current, nowMs) => tapTableSeat(current, 4, nowMs), (current, nowMs) => selectSeatEvent(current, 'bust', nowMs));
    const keys = keyboardRows(tournamentOf(state).playerCount)[0].keys.map((key) => key.label ?? key.id);
    assert.equal(keys.length, 8);
  });

  test('M3-04-A2: a position below "My position now" saves it and goes back (2 user actions)', () => {
    const state = taps(startFreeSession(SITUATION_ID.IN_PROGRESS), (current) => navigateTo(current, P05), (current, nowMs) => calibrateOnPage(current, 'BTN', nowMs));
    assert.equal(pageOf(state), 'P06');
    assert.equal(buildStatusBar(tournamentOf(state)).position, 'BTN');
  });

  test('M3-04-A1: one tap in the calibration strip saves the position; the "?" and the strip go', () => {
    const listed = openListedState(findListedState('SB-5'));
    assert.equal(buildStatusBar(tournamentOf(listed)).position, 'CO ?');
    const state = taps(listed, (current, nowMs) => calibrateFromBar(current, 'MP1', nowMs));
    const bar = buildStatusBar(tournamentOf(state));
    assert.equal(bar.position, 'MP');
    assert.equal(bar.notice, null);
    assert.equal(pageOf(state), 'P06');
  });
});

describe('listed states of P05 (drafts P05-table-position-v2-1 to -6)', () => {
  const modelOfState = (stateId) => modelOf(openListedState(findListedState(stateId)));

  test('each state opens on P05 with a valid state of the prototype', () => {
    for (const listedState of STATE_LIST.filter((candidate) => candidate.group === 'P05')) {
      const state = openListedState(listedState);
      assert.equal(pageOf(state), 'P05', listedState.stateId);
      assert.equal(isValidAppState(state), true, listedState.stateId);
    }
  });

  test('P05-Q: 9-max, "Players now: 8", Button seat 6, step 3, and "CO" selected', () => {
    const model = modelOfState('P05-Q');
    assert.deepEqual([model.typeText, model.playersText, model.table.buttonSeat], ['9-max', 'Players now: 8', 6]);
    assert.equal(model.seatHint, 'Tap a seat again: occupied, empty, sit-out');
    assert.deepEqual(model.positions.map((option) => option.label), ['UTG', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    assert.equal(model.positions.find((option) => option.isSelected).label, 'CO');
    assert.equal(model.isDoneAvailable, true);
  });

  test('P05-C: 10 seats, Button not set, the positions MP1 to MP3 are expected, and "Done" is not available', () => {
    const model = modelOfState('P05-C');
    assert.deepEqual([model.table.typeText, model.table.playersText, model.table.buttonSeat], ['10-max', '10 players', null]);
    assert.deepEqual(model.positions.map((option) => option.label), ['UTG', 'MP1', 'MP2', 'MP3', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    assert.ok(model.positions.every((option) => option.isExpected));
    assert.equal(model.isDoneAvailable, false);
  });

  test('P05-I: the table type and the players now are two values; the events are below the positions (M3-01-A6)', () => {
    const model = modelOfState('P05-I');
    assert.deepEqual([model.title, model.typeLabel, model.typeText, model.playersText], ['Table and position', 'Table type', '9-max', 'Players now: 8']);
    assert.deepEqual([model.table.typeText, model.table.playersText, model.table.buttonSeat], ['9-max', '8 players', 6]);
    assert.deepEqual(model.events.map((event) => [event.text, event.undoLabel]).slice(0, 2), [
      ['16:16 - Before hand 28 - Seat 4 bust', 'Undo'], ['15:02 - Before hand 8 - Seat 3 sit-out', null],
    ]);
    assert.deepEqual(model.hints, ['Tap an empty seat: fill it or cancel', 'Tap a sit-out seat: the player is back', 'Press and hold a seat: all events']);
    assert.deepEqual(model.positions.map((option) => option.label), ['UTG', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    assert.equal(model.positions.find((option) => option.isSelected).label, 'CO');
  });

  test('P05-J and P05-K: the panel of an empty seat and the menu of a seat have "Starts from" (M3-02-R14)', () => {
    const startsFromOf = ({ panel }) => panel.startsFrom.options.map((option) => [option.label, option.isSelected]);
    const empty = modelOfState('P05-J');
    assert.deepEqual([empty.panel.title, empty.hints], ['Seat 4 - empty', null]);
    assert.deepEqual(startsFromOf(empty), [['next hand', true], ['this hand', false]]);
    const seat = modelOfState('P05-K');
    assert.deepEqual([seat.panel.title, seat.panel.items.map((item) => item.label)], ['Seat 8', ['Bust', 'Sit out', 'Left (empty)']]);
    assert.deepEqual(startsFromOf(seat), [['next hand', false], ['this hand', true]]);
  });

  test('P05-H: the change of seat has the empty seats to choose', () => {
    const model = modelOfState('P05-H');
    assert.deepEqual([model.panel.text, model.panel.isPrompt, model.positions.length], ['Tap your new seat.', true, 0]);
    assert.deepEqual(model.table.seats.filter((seat) => seat.isSelected).map((seat) => seat.seat), [4]);
  });

  test('P05-L to P05-N: the list of the table types, and the questions about seat 9', () => {
    const { typeList } = modelOfState('P05-L');
    assert.deepEqual([typeList.title, typeList.options.find((option) => option.isSelected).label, typeList.note], ['Table type', '9-max', 'A larger table gets empty seats.']);
    assert.equal(typeList.startsFrom.options[0].isSelected, true);
    const m = modelOfState('P05-M');
    assert.deepEqual([m.panel.title, m.panel.text, m.note], [
      'An 8-max table has no seat 9.', 'Where does the player in seat 9 go?', 'The table type changes after the last seat is done.',
    ]);
    assert.deepEqual(m.panel.items.map((item) => [item.label, item.isAvailable]), [['Choose a new seat', true], ['Player left', true], ['Cancel', true]]);
    assert.deepEqual([m.typeText, m.playersText, m.table.seats.find((seat) => seat.isSelected).seat], ['9-max', 'Players now: 8', 9]);
    const n = modelOfState('P05-N');
    assert.deepEqual([n.panel.title, n.panel.text], ['Choose a new seat', 'Tap an empty seat for the player in seat 9.']);
    assert.deepEqual(n.table.seats.filter((seat) => seat.isSelected).map((seat) => seat.seat), [4]);
  });

  test('P05-O: the Button is on seat 9 at hand 31, and the position of Hero is MP', () => {
    const state = openListedState(findListedState('P05-O'));
    const model = modelOf(state);
    assert.deepEqual([model.panel.title, model.panel.text], [
      'An 8-max table has no seat 9.', 'The Button is on seat 9. Tap its new seat, or tap your position now:',
    ]);
    assert.deepEqual(model.panel.positions.map((option) => option.label), ['UTG', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    assert.deepEqual([model.table.buttonSeat, model.table.seats[8].look, model.table.seats[3].look], [9, SEAT_LOOK.EMPTY, SEAT_LOOK.OCCUPIED]);
    const { position, chips } = buildStatusBar(tournamentOf(state));
    assert.deepEqual([position, chips, tournamentOf(state).records.length], ['MP', '24,400', 30]);
  });

  test('P05-P: the table has 8 seats, and the change of the table type is one event', () => {
    const model = modelOfState('P05-P');
    assert.deepEqual([model.typeText, model.playersText, model.table.buttonSeat, model.table.seats.length], ['8-max', 'Players now: 8', 6, 8]);
    assert.deepEqual([model.events[0].text, model.events[0].undoLabel], ['16:18 - Before hand 29 - 9-max to 8-max', 'Undo']);
    assert.equal(model.positions.find((option) => option.isSelected).label, 'CO');
  });

  test('P05-G: the edit of "Seat 3 sit-out"', () => {
    const { edit } = modelOfState('P05-G');
    assert.deepEqual([edit.title, edit.timeLabel, edit.handLabel, edit.deleteLabel, edit.saveLabel], ['Seat 3 sit-out', 'Time', 'Before hand', 'Delete event', 'Save']);
  });
});
