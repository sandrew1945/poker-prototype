import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  advanceHand, blindsForButton, buttonSeatForPosition, calibrateTable, createEmptyTable, heroPositionOf, nextHandSeats,
  optionNameOf, positionNameOf, positionOptionsOf, rotationSeats, SEAT_STATE, seatStateOf, undoAdvanceHand, withSeatState,
} from '../js/table-rules.js';
import {
  addTableEvent, deleteTableEvent, editTableEvent, eventKindsFor, findTableEvent, keepEarlierTable, recentEvents,
  TABLE_EVENT_KIND, withSetupSeats,
} from '../js/table-events.js';

/**
 * A table that is set up: Hero's seat, the Button seat of the next hand, and the seat states.
 * @param {{ seatCount?: number, heroSeat: number, buttonSeat: number, emptySeats?: number[], sitOutSeats?: number[] }} spec
 */
function setUpTable({ seatCount = 9, heroSeat, buttonSeat, emptySeats = [], sitOutSeats = [] }) {
  const table = { ...createEmptyTable(seatCount), isSet: true, heroSeat, emptySeats, sitOutSeats };
  return { ...table, lastBlinds: blindsForButton(table, buttonSeat), buttonSeat };
}

/** The table after one hand in which a seat became empty (a bust or "Left (empty)"). */
function afterHandWithEmptySeat(table, seat) {
  return withSeatState(advanceHand(table), seat, SEAT_STATE.EMPTY);
}

describe('seats and rotation (M3-01, M3-02)', () => {
  test('a seat has three states, and an empty seat is not in the rotation', () => {
    const table = setUpTable({ heroSeat: 5, buttonSeat: 6, emptySeats: [2], sitOutSeats: [3] });
    assert.deepEqual([1, 2, 3].map((seat) => seatStateOf(table, seat)), [SEAT_STATE.OCCUPIED, SEAT_STATE.EMPTY, SEAT_STATE.SIT_OUT]);
    assert.deepEqual(rotationSeats(table), [1, 3, 4, 5, 6, 7, 8, 9]);
  });

  test('a new state of a seat replaces its old state', () => {
    const table = withSeatState(setUpTable({ heroSeat: 5, buttonSeat: 6, sitOutSeats: [3] }), 3, SEAT_STATE.OCCUPIED);
    assert.equal(seatStateOf(table, 3), SEAT_STATE.OCCUPIED);
    assert.deepEqual(table.sitOutSeats, []);
  });
});

describe('position of Hero (M3-03)', () => {
  test('the sample table: Hero in seat 5 and the Button in seat 6 give CO', () => {
    const table = setUpTable({ heroSeat: 5, buttonSeat: 6, sitOutSeats: [3] });
    assert.deepEqual(nextHandSeats(table), {
      buttonSeat: 6, smallBlindSeat: 7, bigBlindSeat: 8, isButtonDead: false, isSmallBlindDead: false, playerCount: 9,
    });
    assert.equal(heroPositionOf(table), 'CO');
  });

  test('each position of a full table of 9, from the Button seat', () => {
    const names = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((buttonSeat) => heroPositionOf(setUpTable({ heroSeat: 5, buttonSeat })));
    assert.deepEqual(names, ['UTG+1', 'UTG', 'BB', 'SB', 'BTN', 'CO', 'HJ', 'LJ', 'UTG+2']);
  });

  test('the names follow the number of players in the rotation (6 to 10 seats)', () => {
    for (const seatCount of [6, 7, 8, 9, 10]) {
      const table = setUpTable({ seatCount, heroSeat: 1, buttonSeat: 2 });
      assert.equal(heroPositionOf(table), 'CO', `${seatCount} seats`);
      assert.equal(heroPositionOf(setUpTable({ seatCount, heroSeat: 1, buttonSeat: 1 })), 'BTN', `${seatCount} seats`);
    }
  });

  test('two players: the Button is also the SB', () => {
    const table = setUpTable({ seatCount: 6, heroSeat: 1, buttonSeat: 1, emptySeats: [2, 3, 4, 5] });
    assert.equal(heroPositionOf(table), 'BTN');
    assert.equal(heroPositionOf(advanceHand(table)), 'BB');
    assert.equal(heroPositionOf(advanceHand(advanceHand(table))), 'BTN');
  });

  test('the Button moves one seat after each hand, and the undo moves it back (M3-03-R2)', () => {
    const table = setUpTable({ heroSeat: 5, buttonSeat: 6, sitOutSeats: [3] });
    const next = advanceHand(table);
    assert.equal(next.buttonSeat, 7);
    assert.equal(heroPositionOf(next), 'HJ');
    assert.equal(heroPositionOf(undoAdvanceHand(next)), 'CO');
  });

  test('an empty seat is skipped when the Button moves', () => {
    const table = setUpTable({ heroSeat: 5, buttonSeat: 6, emptySeats: [7] });
    assert.deepEqual([nextHandSeats(table).smallBlindSeat, nextHandSeats(table).bigBlindSeat], [8, 9]);
    assert.equal(advanceHand(table).buttonSeat, 8);
  });

  test('a table that is not set gives no position', () => {
    assert.equal(heroPositionOf(createEmptyTable()), null);
  });
});

describe('bust of the BTN, the SB, or the BB (TDA, M3-03-R11 to R13)', () => {
  // A full table of 9: Button 6, SB 7, BB 8. Hero is in seat 3.
  const table = setUpTable({ heroSeat: 3, buttonSeat: 6 });

  test('a bust of the Button: the Button goes to the SB of the last hand', () => {
    const next = nextHandSeats(afterHandWithEmptySeat(table, 6));
    assert.deepEqual([next.buttonSeat, next.smallBlindSeat, next.bigBlindSeat, next.isButtonDead], [7, 8, 9, false]);
  });

  test('a bust of the SB: the Button stays on the empty seat (Dead Button)', () => {
    const next = nextHandSeats(afterHandWithEmptySeat(table, 7));
    assert.deepEqual([next.buttonSeat, next.smallBlindSeat, next.bigBlindSeat, next.isButtonDead], [7, 8, 9, true]);
  });

  test('a bust of the BB: the next hand has no SB (Dead SB), and the BB moves one player', () => {
    const next = nextHandSeats(afterHandWithEmptySeat(table, 8));
    assert.deepEqual([next.buttonSeat, next.smallBlindSeat, next.bigBlindSeat, next.isSmallBlindDead], [7, 8, 9, true]);
  });
});

describe('calibration (M3-04)', () => {
  const table = { ...setUpTable({ heroSeat: 5, buttonSeat: 6, sitOutSeats: [3] }), isPositionToCalibrate: true };

  test('a position gives the Button seat from Hero seat', () => {
    assert.equal(buttonSeatForPosition(table, 5, 'BTN'), 5);
    assert.equal(buttonSeatForPosition(table, 5, 'CO'), 6);
    assert.equal(buttonSeatForPosition(table, 5, 'MP1'), 1);
    assert.equal(buttonSeatForPosition(table, 5, 'XX'), null);
  });

  test('a calibration saves the position and removes the mark', () => {
    const calibrated = calibrateTable(table, 'HJ', '16:20');
    assert.equal(heroPositionOf(calibrated), 'HJ');
    assert.equal(calibrated.isPositionToCalibrate, false);
    assert.equal(calibrated.calibratedAt, '16:20');
  });

  test('the options show MP1 to MP3 (decisions.md, P1-C17)', () => {
    assert.deepEqual(positionOptionsOf(table), ['UTG', 'MP1', 'MP2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    assert.equal(optionNameOf('UTG+2', 9), 'MP2');
    assert.equal(optionNameOf('UTG+1', 8), 'MP');
  });

  test('an option gives the name of the table of positions: MP1 is UTG+1, and MP at 8 players is UTG+1', () => {
    assert.equal(positionNameOf(table, 'MP1'), 'UTG+1');
    assert.equal(positionNameOf(table, 'CO'), 'CO');
    assert.equal(positionNameOf(table, 'UTG+2'), 'UTG+2');
    assert.equal(positionNameOf(table, 'MP3'), null);
    assert.equal(positionNameOf(table, 'XX'), null);
    assert.equal(positionNameOf(withSeatState(table, 1, SEAT_STATE.EMPTY), 'MP'), 'UTG+1');
  });
});

describe('table events (M3-02)', () => {
  const table = withSetupSeats(setUpTable({ heroSeat: 5, buttonSeat: 6, emptySeats: [7] }));
  const event = (kind, seat) => ({ kind, seat, time: '15:00', beforeHandNumber: 20 });

  test('an event changes the seat, and the rotation follows', () => {
    const { table: changed, lastEvent } = addTableEvent(table, event(TABLE_EVENT_KIND.BUST, 2));
    assert.equal(lastEvent.id, 1);
    assert.equal(seatStateOf(changed, 2), SEAT_STATE.EMPTY);
    assert.deepEqual(rotationSeats(changed), [1, 3, 4, 5, 6, 8, 9]);
  });

  test('each kind gives its seat state', () => {
    const states = [
      [TABLE_EVENT_KIND.SIT_OUT, 2, SEAT_STATE.SIT_OUT],
      [TABLE_EVENT_KIND.LEFT, 2, SEAT_STATE.EMPTY],
      [TABLE_EVENT_KIND.SEAT_FILLED, 7, SEAT_STATE.OCCUPIED],
    ];
    for (const [kind, seat, expected] of states) {
      assert.equal(seatStateOf(addTableEvent(table, event(kind, seat)).table, seat), expected, kind);
    }
  });

  test('the delete of an older event gives the seats again from the set-up and the later events', () => {
    const first = addTableEvent(table, event(TABLE_EVENT_KIND.SIT_OUT, 2));
    const second = addTableEvent(first.table, event(TABLE_EVENT_KIND.BACK_IN_SEAT, 2));
    const third = addTableEvent(second.table, event(TABLE_EVENT_KIND.SEAT_FILLED, 7));
    const deleted = deleteTableEvent(third.table, first.lastEvent.id);
    assert.deepEqual([seatStateOf(deleted, 2), seatStateOf(deleted, 7)], [SEAT_STATE.OCCUPIED, SEAT_STATE.OCCUPIED]);
    assert.deepEqual(recentEvents(deleted).map((item) => item.id), [3, 2]);
  });

  test('an edit changes the time and the hand number of an event, not the seats (P05-G)', () => {
    const { table: changed, lastEvent } = addTableEvent(table, event(TABLE_EVENT_KIND.SIT_OUT, 2));
    const edited = editTableEvent(changed, lastEvent.id, { time: '14:58', beforeHandNumber: 19 });
    assert.deepEqual([findTableEvent(edited, lastEvent.id).time, findTableEvent(edited, lastEvent.id).beforeHandNumber], ['14:58', 19]);
    assert.equal(seatStateOf(edited, 2), SEAT_STATE.SIT_OUT);
  });

  test('the events of each seat state: one tap on an empty or a sit-out seat, all events with a press and hold', () => {
    assert.deepEqual(eventKindsFor(SEAT_STATE.OCCUPIED), [TABLE_EVENT_KIND.BUST, TABLE_EVENT_KIND.SIT_OUT, TABLE_EVENT_KIND.LEFT]);
    assert.deepEqual(eventKindsFor(SEAT_STATE.EMPTY), [TABLE_EVENT_KIND.SEAT_FILLED]);
    assert.deepEqual(eventKindsFor(SEAT_STATE.SIT_OUT), [TABLE_EVENT_KIND.BACK_IN_SEAT, TABLE_EVENT_KIND.BUST]);
  });

  test('a change of Hero seat: the old seat is empty, and the position comes from the new seat (M3-02-R8)', () => {
    const withEmpty = addTableEvent(table, event(TABLE_EVENT_KIND.BUST, 4)).table;
    const { table: moved, lastEvent } = addTableEvent(withEmpty, { ...event(TABLE_EVENT_KIND.CHANGE_SEAT, 4), fromSeat: 5 });
    assert.equal(moved.heroSeat, 4);
    assert.equal(seatStateOf(moved, 5), SEAT_STATE.EMPTY);
    // Seat 5 is empty now: Hero in seat 4 is the last player before the Button (seat 6).
    assert.equal(heroPositionOf(moved), 'CO');
    const undone = deleteTableEvent(moved, lastEvent.id);
    assert.deepEqual([undone.heroSeat, seatStateOf(undone, 4), seatStateOf(undone, 5)], [5, SEAT_STATE.EMPTY, SEAT_STATE.OCCUPIED]);
  });

  test('an event changes the table from its time: the next hand uses the new rotation', () => {
    // Seat 7 was empty: the last hand had the SB in seat 6 and the BB in seat 8. The BB moves on from seat 8.
    const { table: changed } = addTableEvent(table, event(TABLE_EVENT_KIND.SEAT_FILLED, 7));
    const next = nextHandSeats(changed);
    assert.deepEqual([next.buttonSeat, next.smallBlindSeat, next.bigBlindSeat, next.playerCount], [6, 8, 9, 9]);
    assert.equal(nextHandSeats(advanceHand(changed)).bigBlindSeat, 1);
  });

  test('a move keeps the earlier table and its events in the tournament, with the time and the hand (M3-02-R7)', () => {
    const { table: withEvent } = addTableEvent(table, event(TABLE_EVENT_KIND.BUST, 2));
    const first = keepEarlierTable({ table: withEvent }, { time: '16:00', beforeHandNumber: 30 });
    assert.deepEqual(first.earlierTables, [{ time: '16:00', beforeHandNumber: 30, table: withEvent }]);
    const second = keepEarlierTable({ ...first, table }, { time: '17:00', beforeHandNumber: 41 });
    assert.deepEqual(second.earlierTables.map((earlier) => earlier.beforeHandNumber), [30, 41]);
    const notSet = { table: createEmptyTable() };
    assert.equal(keepEarlierTable(notSet, { time: '16:00', beforeHandNumber: 1 }), notSet);
  });
});

describe('acceptance examples of section 4.3 of Part 1 (M3-03)', () => {
  /** The Button seat, the SB seat (null for a Dead SB), and the BB seat of the next hand. */
  function handSeats(table) {
    const hand = nextHandSeats(table);
    return [hand.buttonSeat, hand.isSmallBlindDead ? null : hand.smallBlindSeat, hand.bigBlindSeat];
  }

  test('A1: 9 seats, Button seat 3, Hero seat 5: BB, then SB, then BTN', () => {
    const table = setUpTable({ heroSeat: 5, buttonSeat: 3 });
    assert.equal(heroPositionOf(table), 'BB');
    assert.equal(heroPositionOf(advanceHand(table)), 'SB');
    assert.equal(heroPositionOf(advanceHand(advanceHand(table))), 'BTN');
  });

  test('A2: 9 one-tap folds: Hero goes through all 9 positions and back to the start position', () => {
    let table = setUpTable({ heroSeat: 5, buttonSeat: 3 });
    const positions = [];
    for (let hand = 0; hand < 9; hand += 1) {
      positions.push(heroPositionOf(table));
      table = advanceHand(table);
    }
    assert.deepEqual([...positions].sort(), ['BB', 'BTN', 'CO', 'HJ', 'LJ', 'SB', 'UTG', 'UTG+1', 'UTG+2']);
    assert.equal(heroPositionOf(table), 'BB');
  });

  test('A3: after a bust of seat 4, the positions use the names of 8 players', () => {
    const table = afterHandWithEmptySeat(setUpTable({ heroSeat: 5, buttonSeat: 6 }), 4);
    assert.equal(nextHandSeats(table).playerCount, 8);
    assert.deepEqual(positionOptionsOf(table), ['UTG', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
  });

  // A10 to A13: 6 seated players (seats 1 to 6). The last hand: BTN 1, SB 2, BB 3.
  const sixPlayers = setUpTable({ seatCount: 6, heroSeat: 5, buttonSeat: 1 });

  test('A10: a bust of the BB (seat 3): BB 4, no SB, Button 2; then BB 5, SB 4, the Button stays on seat 3', () => {
    const lastHand = advanceHand(sixPlayers);
    assert.deepEqual(handSeats(sixPlayers), [1, 2, 3]);
    const afterBust = withSeatState(lastHand, 3, SEAT_STATE.EMPTY);
    assert.deepEqual(handSeats(afterBust), [2, null, 4]);
    const secondHand = advanceHand(afterBust);
    assert.deepEqual(handSeats(secondHand), [3, 4, 5]);
    assert.equal(nextHandSeats(secondHand).isButtonDead, true);
    // A13: Hero in seat 5 is the BB of the second hand.
    assert.equal(heroPositionOf(secondHand), 'BB');
  });

  test('A11: a bust of the SB (seat 2): BB 4, SB 3, the Button stays on the empty seat 2', () => {
    const afterBust = withSeatState(advanceHand(sixPlayers), 2, SEAT_STATE.EMPTY);
    assert.deepEqual(handSeats(afterBust), [2, 3, 4]);
    assert.equal(nextHandSeats(afterBust).isButtonDead, true);
  });

  test('A12: a bust of the BTN (seat 1): BB 4, SB 3, Button 2', () => {
    const afterBust = withSeatState(advanceHand(sixPlayers), 1, SEAT_STATE.EMPTY);
    assert.deepEqual(handSeats(afterBust), [2, 3, 4]);
    assert.equal(nextHandSeats(afterBust).isButtonDead, false);
  });

  test('A13: no player is the BB two times in a row after a bust', () => {
    let table = withSeatState(advanceHand(sixPlayers), 3, SEAT_STATE.EMPTY);
    let lastBigBlind = 3;
    for (let hand = 0; hand < 6; hand += 1) {
      const { bigBlindSeat } = nextHandSeats(table);
      assert.notEqual(bigBlindSeat, lastBigBlind);
      lastBigBlind = bigBlindSeat;
      table = advanceHand(table);
    }
  });
});
