import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { currentPageRoute, isValidAppState, navigateTo, startFreeSession } from '../js/app-state.js';
import { createRoute } from '../js/navigation.js';
import { isCurrentHandStarted } from '../js/quick-input.js';
import { leaveQuickInput, pressInputKey, saveAndNext, tapFold, undoFold } from '../js/quick-input-state.js';
import { activeTournament, SITUATION_ID } from '../js/situations.js';
import { buildStatusBar } from '../js/status-bar.js';
import { addTableEvent, deleteTableEvent, TABLE_EVENT_KIND } from '../js/table-events.js';
import { buildTablePageModel } from '../js/table-page-model.js';
import {
  calibrateOnPage, deleteEventInEdit, isEventEditValid, leaveTablePage, openEventEdit, saveEventEdit, selectSeatEvent,
  selectStartsFrom, startChangeSeat, tapTableSeat, undoTableEvent,
} from '../js/table-page-state.js';
import {
  advanceHand, blindsForButton, createEmptyTable, heroPositionOf, nextHandSeats, seatStateOf, withButtonSeat,
} from '../js/table-rules.js';
import { nextTypeChangeStep, createTypeChange, TYPE_CHANGE_STEP } from '../js/table-type-change.js';
import {
  cancelTypeChange, chooseNewSeat, closeTypeList, markPlayerLeft, openTypeList, selectPositionInTypeChange,
  selectTableType, tapSeatInTypeChange,
} from '../js/table-type-state.js';
import { STARTS_FROM, tableViewOf } from '../js/table-view.js';
import { savePastHand } from '../js/tournament.js';

const NOW = new Date(2026, 10, 28, 16, 17, 26).getTime();
const P05 = createRoute('P05');
const { BUST, LEFT, SEAT_FILLED, SIT_OUT } = TABLE_EVENT_KIND;

const tournamentOf = (state) => activeTournament(state.data);
const tableOf = (state) => tournamentOf(state).table;
const contextOf = (state) => tournamentOf(state).currentInput.context;
const positionOf = (state) => buildStatusBar(tournamentOf(state)).position;
const modelOf = (state) => buildTablePageModel({ tournament: tournamentOf(state), view: tableViewOf(state.tableView) });
const newestEvent = (state) => modelOf(state).events[0].text;

/** Presses keys of P06 for the current hand. */
function pressKeys(state, ...keyIds) {
  return keyIds.reduce((current, keyId) => pressInputKey(current, keyId, null, NOW), state);
}

/** The sample tournament on P05: hand 28, position CO, 9 seats with seat 3 sit-out. */
const onTable = () => navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), P05);

/** The same after the first keys of hand 28. */
const onTableWithInput = () => navigateTo(pressKeys(startFreeSession(SITUATION_ID.IN_PROGRESS), 'A', 'K', 'o'), P05);

/** Records an event of a seat, with a value of "Starts from". */
function report(state, seat, kind, startsFrom = STARTS_FROM.NEXT_HAND) {
  return selectSeatEvent(selectStartsFrom(tapTableSeat(state, seat, NOW), startsFrom), kind, NOW);
}

/** Selects a table type in the list, with a value of "Starts from". */
function selectType(state, seatCount, startsFrom = STARTS_FROM.NEXT_HAND) {
  return selectTableType(selectStartsFrom(openTypeList(state), startsFrom), seatCount, NOW);
}

/** Goes back to P06 and ends the current hand with "Save + next". */
function endHand(state) {
  return saveAndNext(leaveTablePage(state, NOW), NOW);
}

function seatsOf(table) {
  return { seatCount: table.seatCount, heroSeat: table.heroSeat, empty: table.emptySeats, sitOut: table.sitOutSeats };
}

describe('"Starts from": the next hand or this hand (M3-02-R14, A13, A14)', () => {
  test('the keys of the sample give a started hand; the option shows only then', () => {
    assert.deepEqual([isCurrentHandStarted(tournamentOf(onTable())), isCurrentHandStarted(tournamentOf(onTableWithInput()))], [false, true]);
    assert.equal(modelOf(tapTableSeat(onTable(), 8, NOW)).panel.startsFrom, null);
    const { startsFrom } = modelOf(tapTableSeat(onTableWithInput(), 8, NOW)).panel;
    assert.deepEqual(startsFrom.options.map((option) => [option.label, option.isSelected]), [['next hand', true], ['this hand', false]]);
  });

  test('"next hand": hand 28 keeps its players and its position; hand 29 uses the new seats (A13)', () => {
    const started = onTableWithInput();
    const changed = report(started, 7, BUST);
    assert.deepEqual([contextOf(changed), positionOf(changed)], [contextOf(started), 'CO']);
    assert.deepEqual([modelOf(changed).playersText, newestEvent(changed)], ['Players now: 8', '16:17 - Before hand 29 - Seat 7 bust']);
    // The positions belong to hand 28: 9 players.
    assert.equal(modelOf(changed).positions.length, 9);
    const next = endHand(changed);
    assert.deepEqual([tournamentOf(next).records.at(-1).context.playerCount, tournamentOf(next).playerCount], [9, 8]);
    assert.deepEqual([tableOf(next).handSeats, positionOf(next)], [null, 'HJ']);
  });

  test('"next hand" for the BB of this hand: the BB of hand 29 is the player after that seat', () => {
    // Hand 28: Button 6, SB 7, BB 8.
    const next = endHand(report(onTableWithInput(), 8, BUST));
    const seats = nextHandSeats(tableOf(next));
    assert.deepEqual([seats.buttonSeat, seats.bigBlindSeat, seats.isSmallBlindDead], [7, 9, true]);
  });

  test('"this hand": hand 28 gets the new players and the new position, and the input stays (A13)', () => {
    const started = onTableWithInput();
    const changed = report(started, 4, BUST, STARTS_FROM.THIS_HAND);
    assert.deepEqual([contextOf(changed).playerCount, contextOf(started).playerCount], [8, 9]);
    assert.deepEqual([tournamentOf(changed).currentInput.text, newestEvent(changed)], ['AKo', '16:17 - Before hand 28 - Seat 4 bust']);
    assert.deepEqual(tournamentOf(changed).records, tournamentOf(started).records);
    const undone = undoTableEvent(changed);
    assert.deepEqual([contextOf(undone), seatsOf(tableOf(undone))], [contextOf(started), seatsOf(tableOf(started))]);
  });

  test('"this hand" derives the position again: the Button of hand 28 moves when the BB seat is empty', () => {
    const changed = report(onTableWithInput(), 8, LEFT, STARTS_FROM.THIS_HAND);
    assert.equal(contextOf(changed).heroPosition, tournamentOf(changed).heroPosition);
    assert.equal(nextHandSeats(tableOf(changed)).bigBlindSeat, 9);
  });

  test('a filled seat: "next hand", undo, then "this hand" (A13)', () => {
    const empty = report(onTable(), 4, LEFT);
    const started = navigateTo(pressKeys(leaveTablePage(empty, NOW), 'A', 'K', 'o'), P05);
    const waiting = report(started, 4, SEAT_FILLED);
    assert.deepEqual([contextOf(waiting).playerCount, modelOf(waiting).playersText], [8, 'Players now: 9']);
    const now = report(undoTableEvent(waiting), 4, SEAT_FILLED, STARTS_FROM.THIS_HAND);
    assert.deepEqual([contextOf(now).playerCount, tableOf(now).handSeats], [9, null]);
  });

  test('two events with different hands: this hand uses only its own event', () => {
    const changed = report(report(onTableWithInput(), 4, BUST), 7, BUST, STARTS_FROM.THIS_HAND);
    assert.deepEqual([contextOf(changed).playerCount, modelOf(changed).playersText], [8, 'Players now: 7']);
    assert.deepEqual([tableOf(changed).handSeats.emptySeats, tableOf(changed).emptySeats], [[7], [4, 7]]);
    assert.equal(tournamentOf(endHand(changed)).playerCount, 7);
  });

  test('before the current hand started, the change applies at once, also before the first hand (A14)', () => {
    const changed = report(onTable(), 7, LEFT);
    assert.deepEqual([tournamentOf(changed).playerCount, newestEvent(changed)], [8, '16:17 - Before hand 28 - Seat 7 left (empty)']);
  });

  test('after the player leaves P06, the hand is a Draft and the event starts with the hand after it', () => {
    const left = leaveQuickInput(leaveTablePage(report(onTableWithInput(), 4, BUST), NOW), NOW);
    assert.deepEqual([tournamentOf(left).records.at(-1).isDraft, tournamentOf(left).records.at(-1).context.playerCount], [true, 9]);
    assert.deepEqual([tournamentOf(left).playerCount, tableOf(left).handSeats], [8, null]);
    assert.equal(isCurrentHandStarted(tournamentOf(left)), false);
  });

  test('"Undo" of a fold with an input: the event waits for hand 29 again', () => {
    const folded = tapFold(leaveTablePage(report(onTableWithInput(), 4, BUST), NOW), NOW);
    assert.deepEqual([tournamentOf(folded).playerCount, positionOf(folded)], [8, 'HJ']);
    const undone = navigateTo(undoFold(folded), P05);
    assert.deepEqual([contextOf(undone).playerCount, tournamentOf(undone).playerCount, positionOf(undone)], [9, 9, 'CO']);
    assert.deepEqual([newestEvent(undone), tableOf(undone).emptySeats], ['16:17 - Before hand 29 - Seat 4 bust', [4]]);
  });

  test('an inserted hand does not take the event that waits for the next hand (O12)', () => {
    const waiting = report(onTableWithInput(), 4, BUST);
    const past = { text: '72o f', tags: [], afterRecordId: 2, isDraft: false, time: '16:20' };
    const inserted = { ...waiting, data: { ...waiting.data, tournament: savePastHand(tournamentOf(waiting), past) } };
    assert.equal(newestEvent(inserted), '16:17 - Before hand 30 - Seat 4 bust');
    assert.equal(tournamentOf(endHand(inserted)).playerCount, 8);
  });

  test('a calibration belongs to this hand, also while an event waits (M3-04-R5, A7)', () => {
    const calibrated = calibrateOnPage(report(onTableWithInput(), 4, BUST), 'BTN', NOW);
    assert.deepEqual([currentPageRoute(calibrated).page, contextOf(calibrated).heroPosition, contextOf(calibrated).playerCount], ['P06', 'BTN', 9]);
    const next = saveAndNext(calibrated, NOW);
    assert.deepEqual([positionOf(next), tournamentOf(next).playerCount], ['CO', 8]);
  });

  test('the edit of the hand of an event: hand 29 waits, hand 28 is this hand', () => {
    const waiting = openEventEdit(report(onTableWithInput(), 4, BUST), 3);
    const tournament = tournamentOf(waiting);
    assert.deepEqual([modelOf(waiting).edit.hand, isEventEditValid('16:17', '29', tournament), isEventEditValid('16:17', '30', tournament)], ['29', true, false]);
    const now = saveEventEdit(waiting, { timeText: '16:17', handText: '28' });
    assert.deepEqual([contextOf(now).playerCount, tableOf(now).handSeats], [8, null]);
    const again = saveEventEdit(openEventEdit(now, 3), { timeText: '16:17', handText: '29' });
    assert.deepEqual([contextOf(again).playerCount, tableOf(again).handSeats.emptySeats], [9, []]);
    const deleted = deleteEventInEdit(openEventEdit(again, 3));
    assert.deepEqual([contextOf(deleted).playerCount, tableOf(deleted).handSeats, modelOf(deleted).playersText], [9, null, 'Players now: 9']);
  });

  test('"Back in seat" and "Change seat" also start from the next hand', () => {
    const back = tapTableSeat(onTableWithInput(), 3, NOW);
    assert.equal(newestEvent(back), '16:17 - Before hand 29 - Seat 3 back in seat');
    const empty = navigateTo(pressKeys(leaveTablePage(report(onTable(), 4, BUST), NOW), 'A'), P05);
    const changing = startChangeSeat(tapTableSeat(empty, 5, NOW));
    assert.equal(modelOf(changing).panel.startsFrom.options[0].isSelected, true);
    const moved = tapTableSeat(changing, 4, NOW);
    assert.deepEqual([tableOf(moved).heroSeat, tableOf(moved).handSeats.heroSeat, positionOf(moved)], [4, 5, 'CO']);
  });
});

describe('the change of the table type (M3-02-R15, R16, A15, A16)', () => {
  test('9-max to 10-max: seat 10 is empty; the players, Hero, and the Button stay (A15)', () => {
    const state = onTable();
    const changed = selectType(state, 10);
    assert.deepEqual(seatsOf(tableOf(changed)), { seatCount: 10, heroSeat: 5, empty: [10], sitOut: [3] });
    assert.deepEqual([tournamentOf(changed).playerCount, tableOf(changed).buttonSeat, positionOf(changed)], [9, 6, 'CO']);
    assert.equal(newestEvent(changed), '16:17 - Before hand 28 - 9-max to 10-max');
    assert.deepEqual(seatsOf(tableOf(undoTableEvent(changed))), seatsOf(tableOf(state)));
  });

  test('9-max to 8-max with an empty seat 9: the App changes the table at once (A16)', () => {
    const changed = selectType(report(onTable(), 9, LEFT), 8);
    assert.deepEqual([modelOf(changed).typeText, tableViewOf(changed.tableView).typeChange, tournamentOf(changed).playerCount], ['8-max', null, 8]);
  });

  test('seat 9 has a player: the App asks first; "Player left" gives 8 seats and 8 players (A16)', () => {
    const asked = selectType(onTable(), 8);
    assert.deepEqual([tableOf(asked).seatCount, modelOf(asked).panel.title], [9, 'An 8-max table has no seat 9.']);
    // No other seat is empty, so the player cannot go to a new seat.
    assert.equal(modelOf(asked).panel.items[0].isAvailable, false);
    assert.equal(chooseNewSeat(asked), asked);
    assert.equal(isValidAppState(JSON.parse(JSON.stringify(asked))), true);
    const left = markPlayerLeft(asked, NOW);
    assert.deepEqual([modelOf(left).typeText, modelOf(left).playersText, newestEvent(left)], ['8-max', 'Players now: 8', '16:17 - Before hand 28 - 9-max to 8-max']);
    assert.deepEqual(seatsOf(tableOf(undoTableEvent(left))), seatsOf(tableOf(onTable())));
  });

  test('"Cancel" and the back control keep the table type and all the seats (A16)', () => {
    const asked = selectType(onTable(), 7);
    const second = markPlayerLeft(asked, NOW);
    assert.equal(modelOf(second).panel.title, 'A 7-max table has no seat 9.');
    for (const cancelled of [cancelTypeChange(second), leaveTablePage(second, NOW)]) {
      assert.deepEqual(tournamentOf(cancelled), tournamentOf(onTable()));
      assert.deepEqual([currentPageRoute(cancelled).page, modelOf(cancelled).typeText], ['P05', '9-max']);
    }
  });

  test('two seats go away: one question for each seat, in the order of the seats', () => {
    const withFree = report(report(onTable(), 2, LEFT), 4, LEFT);
    const first = selectType(withFree, 7);
    assert.equal(modelOf(first).panel.text, 'Where does the player in seat 8 go?');
    const second = tapSeatInTypeChange(chooseNewSeat(first), 2, NOW);
    assert.equal(modelOf(second).panel.text, 'Where does the player in seat 9 go?');
    // Seat 2 has a player now: a tap on it changes nothing.
    assert.deepEqual(tapSeatInTypeChange(chooseNewSeat(second), 2, NOW).tableView, chooseNewSeat(second).tableView);
    const done = tapSeatInTypeChange(chooseNewSeat(second), 4, NOW);
    assert.deepEqual(seatsOf(tableOf(done)), { seatCount: 7, heroSeat: 5, empty: [], sitOut: [3] });
    assert.equal(tableOf(done).events.at(-1).moves.length, 2);
  });

  test('a sit-out player keeps the state in the new seat', () => {
    const asked = selectType(report(report(onTable(), 9, SIT_OUT), 4, LEFT), 8);
    const moved = tapSeatInTypeChange(chooseNewSeat(asked), 4, NOW);
    assert.deepEqual(seatsOf(tableOf(moved)), { seatCount: 8, heroSeat: 5, empty: [], sitOut: [3, 4] });
  });

  test('Hero in a seat that goes away: only "Choose a new seat" and "Cancel"', () => {
    const empty = report(report(onTable(), 9, LEFT), 4, LEFT);
    const heroAt9 = tapTableSeat(startChangeSeat(empty), 9, NOW);
    assert.equal(tableOf(heroAt9).heroSeat, 9);
    const asked = selectType(heroAt9, 8);
    assert.deepEqual([modelOf(asked).panel.text, modelOf(asked).panel.items.map((item) => item.label)], [
      'You are in seat 9. Where do you go?', ['Choose a new seat', 'Cancel'],
    ]);
    assert.equal(markPlayerLeft(asked, NOW), asked);
    const moved = tapSeatInTypeChange(chooseNewSeat(asked), 4, NOW);
    assert.deepEqual([tableOf(moved).seatCount, tableOf(moved).heroSeat, seatStateOf(tableOf(moved), 4)], [8, 4, 'occupied']);
    assert.equal(tournamentOf(moved).heroPosition, heroPositionOf(tableOf(moved)));
  });

  test('the Button on a seat that goes away: a new seat of the Button, or the position of Hero now', () => {
    const buttonAt9 = calibrateOnPage(onTable(), 'MP2', NOW);
    const table = tableOf(buttonAt9);
    const asked = markPlayerLeft(selectType(navigateTo(buttonAt9, P05), 8), NOW);
    assert.equal(table.buttonSeat > 8, true);
    assert.equal(modelOf(asked).panel.text, 'The Button is on seat 9. Tap its new seat, or tap your position now:');
    assert.equal(tapSeatInTypeChange(asked, 9, NOW), asked);
    const bySeat = tapSeatInTypeChange(asked, 8, NOW);
    assert.deepEqual([tableOf(bySeat).buttonSeat, tableOf(bySeat).seatCount, positionOf(bySeat)], [8, 8, 'LJ']);
    const byPosition = selectPositionInTypeChange(asked, 'BTN', NOW);
    assert.deepEqual([tableOf(byPosition).buttonSeat, positionOf(byPosition)], [5, 'BTN']);
    // "Undo" gives the table type, the seats, and the Button back (P1-Q50).
    const undone = undoTableEvent(byPosition);
    assert.deepEqual([tableOf(undone).buttonSeat, tableOf(undone).lastBlinds, seatsOf(tableOf(undone))], [9, table.lastBlinds, seatsOf(table)]);
  });

  test('from the next hand: hand 28 keeps 9 seats, and hand 29 has 8 (P05-P)', () => {
    const started = onTableWithInput();
    const changed = markPlayerLeft(selectType(started, 8), NOW);
    assert.deepEqual([contextOf(changed), positionOf(changed), modelOf(changed).typeText], [contextOf(started), 'CO', '8-max']);
    const next = endHand(changed);
    assert.deepEqual([tournamentOf(next).playerCount, tableOf(next).seatCount, positionOf(next)], [8, 8, 'HJ']);
    const thisHand = markPlayerLeft(selectType(started, 8, STARTS_FROM.THIS_HAND), NOW);
    assert.equal(contextOf(thisHand).playerCount, 8);
  });

  test('from the next hand with the Button on seat 9: the next hand moves the Button from its new seat', () => {
    const buttonAt9 = navigateTo(pressKeys(calibrateOnPage(onTable(), 'MP2', NOW), 'A'), P05);
    const asked = markPlayerLeft(selectType(buttonAt9, 8), NOW);
    const changed = tapSeatInTypeChange(asked, 8, NOW);
    assert.deepEqual([contextOf(changed).heroPosition, modelOf(changed).table.buttonSeat], [contextOf(buttonAt9).heroPosition, 8]);
    const next = endHand(changed);
    assert.deepEqual([tableOf(next).buttonSeat, tableOf(next).movedButtonSeat], [1, null]);
    const undone = undoTableEvent(changed);
    assert.deepEqual([tableOf(undone).movedButtonSeat, tableOf(undone).handSeats, modelOf(undone).table.buttonSeat], [null, null, 9]);
  });

  test('the list closes with no change; the type of now changes nothing', () => {
    const open = openTypeList(onTable());
    assert.equal(modelOf(open).typeList.startsFrom, null);
    assert.deepEqual(tournamentOf(closeTypeList(open)), tournamentOf(onTable()));
    assert.deepEqual(tournamentOf(selectType(onTable(), 9)), tournamentOf(onTable()));
    assert.equal(selectTableType(onTable(), 8, NOW).tableView, null);
  });
});

describe('the rules of a smaller table', () => {
  const table = (fields) => withButtonSeat({ ...createEmptyTable(9), isSet: true, heroSeat: 5, ...fields });
  const typeEvent = (toSeatCount, moves = []) => ({
    kind: TABLE_EVENT_KIND.TABLE_TYPE, seat: null, fromSeatCount: 9, toSeatCount, moves, buttonSeat: null, time: '16:17', beforeRecordId: 28,
  });

  test('the SB or the BB of the last hand was on a seat that is gone: the next seats stay correct', () => {
    // The last hand: SB 8, BB 9. Seat 9 is gone: the BB goes to seat 1, the hand has no SB, and the Button is on seat 8.
    const smaller = { ...table(), seatCount: 8, lastBlinds: { smallBlindSeat: 8, bigBlindSeat: 9 } };
    const hand = nextHandSeats(smaller);
    assert.deepEqual([hand.bigBlindSeat, hand.isSmallBlindDead, hand.buttonSeat], [1, true, 8]);
    const next = nextHandSeats(advanceHand(smaller));
    assert.deepEqual([next.bigBlindSeat, next.smallBlindSeat, next.buttonSeat], [2, 1, 8]);
  });

  test('the next question: the seats, then the Button, then no question', () => {
    const base = table({ emptySeats: [4] });
    const withButton = withButtonSeat({ ...base, lastBlinds: blindsForButton(base, 9) });
    const change = createTypeChange(8);
    assert.deepEqual(nextTypeChangeStep(withButton, change), { step: TYPE_CHANGE_STEP.SEAT, seat: 9, isHero: false, freeSeats: [4] });
    const answered = { ...change, moves: [{ fromSeat: 9, toSeat: 4 }] };
    assert.equal(nextTypeChangeStep(withButton, answered).step, TYPE_CHANGE_STEP.BUTTON);
    assert.equal(nextTypeChangeStep(table({ emptySeats: [9], buttonSeat: 3 }), change).step, TYPE_CHANGE_STEP.DONE);
  });

  test('the delete of an older event keeps the table type of the later event', () => {
    const bust = addTableEvent(table({ setupSeats: { seatCount: 9, heroSeat: 5, emptySeats: [], sitOutSeats: [] } }), { kind: BUST, seat: 4, time: '16:00', beforeRecordId: 27 });
    const smaller = addTableEvent(bust.table, typeEvent(8, [{ fromSeat: 9, toSeat: null }])).table;
    const deleted = deleteTableEvent(smaller, bust.lastEvent.id);
    assert.deepEqual([deleted.seatCount, deleted.emptySeats], [8, []]);
  });
});
