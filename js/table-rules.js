/**
 * The rules of the table and of Hero's position ("Poker PRD Part 1", M3-01 to
 * M3-04): the seat states, the seats in the rotation, the Button and the
 * blinds of the next hand (the TDA Dead Button rules, M3-03-R11 to R13),
 * Hero's position, the move of the Button after a hand, and the calibration.
 *
 * The seats go clockwise in the order of their numbers. The seat after the
 * highest seat is seat 1. A seat that is occupied or sit-out is in the
 * rotation. An empty seat is not in the rotation (M3-02-R5).
 *
 * Shape of a table: { isSet, isPositionToCalibrate, seatCount, heroSeat,
 * buttonSeat, sitOutSeats, emptySeats, handSeats, movedButtonSeat, lastBlinds, blindsBeforeRecord, calibratedAt }.
 * "The next hand" of this file is the hand after the last record: the current hand of the quick input page.
 * - seatCount, heroSeat, sitOutSeats, emptySeats: the newest seats. P05 shows them.
 * - handSeats: { seatCount, heroSeat, sitOutSeats, emptySeats }, the seats of the current hand while a change waits
 *   for the hand after it (M3-02-R14); null if no change waits.
 * - movedButtonSeat: the new Button seat of a smaller table that waits for the hand after the current hand, or null (M3-02-R16).
 * - lastBlinds: { smallBlindSeat, bigBlindSeat }, the SB seat and the BB seat
 *   of the last hand. The next hand comes from them (M3-03-R11, R12). After a
 *   set-up or a calibration, they are the seats that give the Button seat.
 * - buttonSeat: the Button seat of the next hand. withTablePositions() keeps it current.
 * - blindsBeforeRecord: lastBlinds before the last record, for the undo of a fold.
 * All functions are pure.
 */
import { displayPositionNames, positionsFor } from './positions.js';

/** The three states of a seat (M3-01-R5). */
export const SEAT_STATE = Object.freeze({ OCCUPIED: 'occupied', EMPTY: 'empty', SIT_OUT: 'sitOut' });

/** The table types: the number of seats (M3-01-R2). */
export const MIN_SEAT_COUNT = 6;
export const MAX_SEAT_COUNT = 10;
export const DEFAULT_SEAT_COUNT = 9;

const MIN_PLAYER_COUNT = 2;
const MAX_PLAYER_COUNT = 10;
const BUTTON = 'BTN';
const SMALL_BLIND = 'SB';
const BIG_BLIND = 'BB';

/**
 * Makes a table that is not set up: all seats occupied, Hero and the Button not known (M3-01-R6).
 * @param {number} [seatCount] - the table size
 * @returns {object} the table
 */
export function createEmptyTable(seatCount = DEFAULT_SEAT_COUNT) {
  return {
    isSet: false,
    isPositionToCalibrate: false,
    seatCount,
    heroSeat: null,
    buttonSeat: null,
    sitOutSeats: [],
    emptySeats: [],
    handSeats: null,
    movedButtonSeat: null,
    lastBlinds: null,
    blindsBeforeRecord: null,
    calibratedAt: null,
  };
}

/**
 * Tells if a number is a table size of the App.
 * @param {number} seatCount - the number
 * @returns {boolean} true for 6 to 10
 */
export function isSeatCount(seatCount) {
  return Number.isInteger(seatCount) && seatCount >= MIN_SEAT_COUNT && seatCount <= MAX_SEAT_COUNT;
}

/**
 * Gives the seat numbers of a table.
 * @param {number} seatCount - the table size
 * @returns {number[]} 1 to seatCount
 */
export function seatNumbers(seatCount) {
  return Array.from({ length: seatCount }, (_, index) => index + 1);
}

/**
 * Gives the state of a seat.
 * @param {object} table - the table
 * @param {number} seat - the seat number
 * @returns {string} a SEAT_STATE value
 */
export function seatStateOf(table, seat) {
  if (listOf(table.emptySeats).includes(seat)) {
    return SEAT_STATE.EMPTY;
  }
  return listOf(table.sitOutSeats).includes(seat) ? SEAT_STATE.SIT_OUT : SEAT_STATE.OCCUPIED;
}

/**
 * Gives a table with a new state of one seat.
 * @param {object} table - the table
 * @param {number} seat - the seat number
 * @param {string} seatState - a SEAT_STATE value
 * @returns {object} the new table
 */
export function withSeatState(table, seat, seatState) {
  const emptySeats = listOf(table.emptySeats).filter((candidate) => candidate !== seat);
  const sitOutSeats = listOf(table.sitOutSeats).filter((candidate) => candidate !== seat);
  if (seatState === SEAT_STATE.EMPTY) {
    emptySeats.push(seat);
  } else if (seatState === SEAT_STATE.SIT_OUT) {
    sitOutSeats.push(seat);
  }
  return { ...table, emptySeats: emptySeats.sort(byNumber), sitOutSeats: sitOutSeats.sort(byNumber) };
}

/**
 * Gives a table after some players moved or left (M3-02-R16). A player keeps the state of the seat, for example sit-out.
 * @param {object} table - the table
 * @param {{ fromSeat: number, toSeat: number | null }[]} moves - the moves in their order; toSeat is null for a player who left
 * @returns {object} the new table
 */
export function withSeatMoves(table, moves) {
  return moves.reduce((current, { fromSeat, toSeat }) => {
    const seatState = seatStateOf(current, fromSeat);
    const left = withSeatState(current, fromSeat, SEAT_STATE.EMPTY);
    if (toSeat === null || seatState === SEAT_STATE.EMPTY) {
      return left;
    }
    const moved = withSeatState(left, toSeat, seatState);
    return current.heroSeat === fromSeat ? { ...moved, heroSeat: toSeat } : moved;
  }, table);
}

/**
 * Gives a table with a different table type (M3-02-R15, R16). The new seats of a larger table are empty. A smaller table
 * loses its last seats: move their players first (withSeatMoves).
 * @param {object} table - the table
 * @param {number} seatCount - the new table type, 6 to 10
 * @returns {object} the new table
 */
export function withSeatCount(table, seatCount) {
  const isAtTable = (seat) => seat <= seatCount;
  const addedSeats = seatNumbers(seatCount).filter((seat) => seat > table.seatCount);
  const changed = {
    ...table,
    seatCount,
    emptySeats: [...listOf(table.emptySeats).filter(isAtTable), ...addedSeats],
    sitOutSeats: listOf(table.sitOutSeats).filter(isAtTable),
  };
  // Only the delete of an earlier "Change seat" can leave Hero on a seat that the table does not have.
  return table.heroSeat > seatCount ? { ...withSeatState(changed, seatCount, SEAT_STATE.OCCUPIED), heroSeat: seatCount } : changed;
}

/**
 * Gives the table of the current hand: the changes that wait for the hand after it are not in it (M3-02-R14).
 * @param {object} table - the table
 * @returns {object} the table with the seats of the current hand
 */
export function currentHandTable(table) {
  return table.handSeats ? { ...table, ...table.handSeats, handSeats: null, movedButtonSeat: null } : table;
}

/**
 * Gives the seats in the rotation: the occupied seats and the sit-out seats (M3-02-R5).
 * @param {object} table - the table
 * @returns {number[]} the seat numbers, in clockwise order from seat 1
 */
export function rotationSeats(table) {
  return seatNumbers(table.seatCount).filter((seat) => seatStateOf(table, seat) !== SEAT_STATE.EMPTY);
}

/**
 * Gives the Button and the blinds of the next hand (M3-03-R11 to R13):
 * - The BB moves to the next player in the rotation after the BB of the last hand.
 * - The SB is the seat of the BB of the last hand. If that seat is empty now, the hand has no SB (Dead SB).
 * - The Button is the SB seat of the last hand. If that seat is empty now, the Button stays on it (Dead Button).
 * - With two players, the Button is also the SB.
 * After a change to a smaller table, a seat of the last hand can be gone: it counts as an empty seat after the last seat.
 * @param {object} table - the table
 * @returns {{ buttonSeat: number, smallBlindSeat: number, bigBlindSeat: number, isButtonDead: boolean,
 *   isSmallBlindDead: boolean, playerCount: number } | null} the seats, or null if they are not known
 */
export function nextHandSeats(table) {
  const rotation = rotationSeats(table);
  const playerCount = rotation.length;
  if (!table.lastBlinds || playerCount < MIN_PLAYER_COUNT || playerCount > MAX_PLAYER_COUNT) {
    return null;
  }
  const { smallBlindSeat: lastSmallBlind, bigBlindSeat: lastBigBlind } = table.lastBlinds;
  const bigBlindSeat = nextSeatInRotation(table, lastBigBlind);
  if (playerCount === MIN_PLAYER_COUNT) {
    const buttonSeat = rotation.find((seat) => seat !== bigBlindSeat);
    return { buttonSeat, smallBlindSeat: buttonSeat, bigBlindSeat, isButtonDead: false, isSmallBlindDead: false, playerCount };
  }
  const smallBlindSeat = lastBigBlind;
  // After two players, the last SB and BB can be one seat. The Button is then the seat before the SB.
  const buttonSeat =
    lastSmallBlind === lastBigBlind ? previousSeatInRotation(table, smallBlindSeat) : Math.min(lastSmallBlind, table.seatCount);
  return {
    buttonSeat,
    smallBlindSeat,
    bigBlindSeat,
    isButtonDead: !rotation.includes(buttonSeat) || buttonSeat === bigBlindSeat,
    isSmallBlindDead: !rotation.includes(smallBlindSeat) || smallBlindSeat === bigBlindSeat,
    playerCount,
  };
}

/**
 * Gives Hero's position in the next hand, with the names of the table in
 * section 4.3 of Part 1 (M3-03-R1, R5). With a Dead SB or a Dead Button, the
 * players before the Button get the names CO, HJ, LJ, ... from the Button backwards.
 * @param {object} table - the table
 * @returns {string | null} the position, for example "CO" or "UTG+1"; null if the table is not set or Hero is not in the rotation
 */
export function heroPositionOf(table) {
  const hand = table.isSet ? nextHandSeats(table) : null;
  const { heroSeat } = table;
  if (!hand || !rotationSeats(table).includes(heroSeat)) {
    return null;
  }
  if (heroSeat === hand.bigBlindSeat) {
    return BIG_BLIND;
  }
  if (hand.playerCount === MIN_PLAYER_COUNT) {
    return BUTTON;
  }
  if (!hand.isSmallBlindDead && heroSeat === hand.smallBlindSeat) {
    return SMALL_BLIND;
  }
  if (!hand.isButtonDead && heroSeat === hand.buttonSeat) {
    return BUTTON;
  }
  return earlyPositionName(table, hand, heroSeat);
}

/**
 * Gives the reference seats for a Button seat: the next hand then has this
 * Button and the usual blinds (set-up, M3-01-R1; calibration, M3-04-R5).
 * @param {object} table - the table, with its seat states
 * @param {number} buttonSeat - the Button seat of the next hand
 * @returns {{ smallBlindSeat: number, bigBlindSeat: number }} the value of lastBlinds
 */
export function blindsForButton(table, buttonSeat) {
  if (rotationSeats(table).length === MIN_PLAYER_COUNT) {
    return { smallBlindSeat: buttonSeat, bigBlindSeat: buttonSeat };
  }
  return { smallBlindSeat: buttonSeat, bigBlindSeat: nextSeatInRotation(table, buttonSeat) };
}

/**
 * Gives the Button seat from Hero's seat and Hero's position (M3-01-R4, M3-04-R5).
 * @param {object} table - the table, with its seat states
 * @param {number} heroSeat - Hero's seat, in the rotation
 * @param {string} position - a name of positionsFor() or of displayPositionNames(), for example "CO" or "MP2"
 * @returns {number | null} the Button seat, or null if the position is not a position of the table
 */
export function buttonSeatForPosition(table, heroSeat, position) {
  const rotation = rotationSeats(table);
  const playerCount = rotation.length;
  const heroIndex = rotation.indexOf(heroSeat);
  if (heroIndex === -1 || playerCount < MIN_PLAYER_COUNT || playerCount > MAX_PLAYER_COUNT) {
    return null;
  }
  const index = positionIndex(position, playerCount);
  if (index === -1) {
    return null;
  }
  const buttonIndex = positionsFor(playerCount).indexOf(BUTTON);
  const stepsAfterButton = (index - buttonIndex + playerCount) % playerCount;
  return rotation[(heroIndex - stepsAfterButton + playerCount) % playerCount];
}

/**
 * Gives the name of positionsFor() for a position of the options: "UTG+1" for "MP1" at a table of 9 players.
 * A set-up keeps this name, so the position stays the same when the number of players changes (M3-01-R4).
 * @param {object} table - the table, with its seat states
 * @param {string} position - a name of positionsFor() or of displayPositionNames(), for example "CO" or "MP1"
 * @returns {string | null} the name, or null if the position is not a position of the table
 */
export function positionNameOf(table, position) {
  const playerCount = rotationSeats(table).length;
  if (playerCount < MIN_PLAYER_COUNT || playerCount > MAX_PLAYER_COUNT) {
    return null;
  }
  const index = positionIndex(position, playerCount);
  return index === -1 ? null : positionsFor(playerCount)[index];
}

/**
 * Moves the Button after a record of a hand or a fold (M3-03-R2).
 * The SB and the BB of the next hand become the seats of the last hand. The changes that waited for this moment start (M3-02-R14).
 * @param {object} table - the table
 * @returns {object} the new table; the same table if the next hand is not known and no change waits
 */
export function advanceHand(table) {
  const hand = table.isSet ? nextHandSeats(tableOfLastBlinds(table)) : null;
  if (!hand) {
    return table.handSeats ? withButtonSeat({ ...table, handSeats: null, movedButtonSeat: null }) : table;
  }
  return withButtonSeat({
    ...table,
    handSeats: null,
    movedButtonSeat: null,
    lastBlinds: { smallBlindSeat: hand.smallBlindSeat, bigBlindSeat: hand.bigBlindSeat },
    blindsBeforeRecord: table.lastBlinds,
  });
}

/**
 * Moves the Button back: the undo of a fold (M4-04-R7).
 * @param {object} table - the table
 * @returns {object} the new table; the same table if no record moved the Button
 */
export function undoAdvanceHand(table) {
  if (!table.blindsBeforeRecord) {
    return table;
  }
  return withButtonSeat({ ...table, lastBlinds: table.blindsBeforeRecord, blindsBeforeRecord: null });
}

/**
 * Calibrates Hero's position (M3-04-R1, R5, R6): the Button seat comes from
 * Hero's seat and the position. The mark "to calibrate" goes. The position is the position in the current hand.
 * @param {object} table - the table, set up
 * @param {string} position - the position, for example "CO" or "MP1"
 * @param {string} time - the time of the calibration, for example "16:20"
 * @returns {object} the new table; the same table if the position is not a position of the table
 */
export function calibrateTable(table, position, time) {
  const handTable = currentHandTable(table);
  const buttonSeat = table.isSet ? buttonSeatForPosition(handTable, handTable.heroSeat, position) : null;
  if (buttonSeat === null) {
    return table;
  }
  return withButtonSeat({
    ...table,
    movedButtonSeat: null,
    lastBlinds: blindsForButton(handTable, buttonSeat),
    blindsBeforeRecord: null,
    isPositionToCalibrate: false,
    calibratedAt: time,
  });
}

/**
 * Gives the position names of the options for a number of players: MP1 to MP3
 * when the table has two or three MP positions (M3-04-R4).
 * @param {object} table - the table
 * @returns {string[]} the names; an empty list if the number of players is not from 2 to 10
 */
export function positionOptionsOf(table) {
  const playerCount = rotationSeats(table).length;
  return playerCount >= MIN_PLAYER_COUNT && playerCount <= MAX_PLAYER_COUNT ? displayPositionNames(playerCount) : [];
}

/**
 * Gives the option name of a position: "MP1" for "UTG+1" at a table of 9 players.
 * @param {string | null} position - a name of positionsFor()
 * @param {number} playerCount - the number of players in the rotation
 * @returns {string | null} the name of the option, or the position if it is not in the table of names
 */
export function optionNameOf(position, playerCount) {
  if (position === null || playerCount < MIN_PLAYER_COUNT || playerCount > MAX_PLAYER_COUNT) {
    return position;
  }
  const index = positionsFor(playerCount).indexOf(position);
  return index === -1 ? position : displayPositionNames(playerCount)[index];
}

/**
 * Gives a table with its Button seat of the next hand.
 * @param {object} table - the table
 * @returns {object} the new table
 */
export function withButtonSeat(table) {
  const hand = nextHandSeats(currentHandTable(table));
  return hand ? { ...table, buttonSeat: hand.buttonSeat } : table;
}

/**
 * Gives the tournament with Hero's position and the number of players of the current hand from its table (M3-03).
 * A table that is not set gives the position "unknown" (null).
 * @param {object} tournament - the tournament
 * @returns {object} the new tournament
 */
export function withTablePositions(tournament) {
  const table = withButtonSeat(tournament.table);
  const handTable = currentHandTable(table);
  const playerCount = rotationSeats(handTable).length;
  const isPlayerCountKnown = playerCount >= MIN_PLAYER_COUNT && playerCount <= MAX_PLAYER_COUNT;
  return {
    ...tournament,
    table,
    heroPosition: heroPositionOf(handTable),
    playerCount: isPlayerCountKnown ? playerCount : tournament.playerCount,
  };
}

/**
 * Tells if a table moves its Button with the seats (a table of this card). An
 * older table has no reference seats: its position moves with the names only.
 * @param {object | null} table - the table
 * @returns {boolean} true if the table has reference seats
 */
export function hasSeatRotation(table) {
  return Boolean(table && table.isSet && table.lastBlinds);
}

/**
 * Gives the next seat in the rotation after a seat, clockwise.
 * @param {object} table - the table
 * @param {number} seat - the seat; it can be an empty seat
 * @returns {number} the seat
 */
export function nextSeatInRotation(table, seat) {
  return seatInRotationFrom(table, seat, 1);
}

// ---- Helpers ---------------------------------------------------------------

function previousSeatInRotation(table, seat) {
  return seatInRotationFrom(table, seat, -1);
}

/** The table that gives the blinds of the current hand: the player can select a new Button seat for a smaller table. */
function tableOfLastBlinds(table) {
  const { movedButtonSeat } = table;
  return Number.isInteger(movedButtonSeat)
    ? { ...table, handSeats: null, lastBlinds: blindsForButton(table, movedButtonSeat) }
    : currentHandTable(table);
}

/** A seat that is gone from the table is after the last seat and before seat 1. */
function seatInRotationFrom(table, seat, step) {
  const rotation = rotationSeats(table);
  const startSeat = Math.min(seat, step > 0 ? table.seatCount : table.seatCount + 1);
  for (let offset = 1; offset <= table.seatCount; offset += 1) {
    const candidate = (((startSeat - 1 + step * offset) % table.seatCount) + table.seatCount) % table.seatCount + 1;
    if (rotation.includes(candidate)) {
      return candidate;
    }
  }
  return seat;
}

/**
 * The name of a player before the Button: CO for the last player before the
 * Button, then HJ, LJ, and so on. The names come from the row of the table
 * for the number of players with the usual blinds.
 */
function earlyPositionName(table, hand, heroSeat) {
  let stepsToButton = 1;
  let seat = nextSeatInRotation(table, heroSeat);
  const earlySeats = rotationSeats(table).filter((candidate) => !isBlindOrButton(hand, candidate));
  while (seat !== hand.buttonSeat && isBefore(table, seat, hand.buttonSeat, heroSeat) && earlySeats.includes(seat)) {
    stepsToButton += 1;
    seat = nextSeatInRotation(table, seat);
  }
  const rowSize = Math.min(earlySeats.length + 3, MAX_PLAYER_COUNT);
  const names = positionsFor(rowSize);
  const earlyNames = names.slice(0, names.indexOf(BUTTON));
  return earlyNames[Math.max(earlyNames.length - stepsToButton, 0)];
}

function isBlindOrButton(hand, seat) {
  return (
    seat === hand.bigBlindSeat ||
    (!hand.isSmallBlindDead && seat === hand.smallBlindSeat) ||
    (!hand.isButtonDead && seat === hand.buttonSeat)
  );
}

/** Tells if a seat comes before the Button seat, clockwise from Hero's seat. */
function isBefore(table, seat, buttonSeat, heroSeat) {
  const distance = (candidate) => (candidate - heroSeat + table.seatCount) % table.seatCount;
  return distance(seat) < distance(buttonSeat);
}

function positionIndex(position, playerCount) {
  const names = positionsFor(playerCount);
  const index = names.indexOf(position);
  return index === -1 ? displayPositionNames(playerCount).indexOf(position) : index;
}

function listOf(value) {
  return Array.isArray(value) ? value : [];
}

function byNumber(first, second) {
  return first - second;
}
