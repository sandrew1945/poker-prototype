/**
 * The sample data of "Poker PRD Part 1 - Tournament and Account".
 *
 * Source: the section "Sample data" of the card POKER-20. The numbers and the
 * names are examples. They are not target values.
 */

/** The Levels of the sample structure. Ante = BB. Each Level has 30 minutes. */
const LEVELS_L1_TO_L10 = [
  { id: 'L1', smallBlind: 50, bigBlind: 100, ante: 100 },
  { id: 'L2', smallBlind: 75, bigBlind: 150, ante: 150 },
  { id: 'L3', smallBlind: 100, bigBlind: 200, ante: 200 },
  { id: 'L4', smallBlind: 150, bigBlind: 300, ante: 300 },
  { id: 'L5', smallBlind: 200, bigBlind: 400, ante: 400 },
  { id: 'L6', smallBlind: 300, bigBlind: 600, ante: 600 },
  { id: 'L7', smallBlind: 400, bigBlind: 800, ante: 800 },
  { id: 'L8', smallBlind: 500, bigBlind: 1000, ante: 1000 },
  { id: 'L9', smallBlind: 600, bigBlind: 1200, ante: 1200 },
  { id: 'L10', smallBlind: 800, bigBlind: 1600, ante: 1600 },
];

export const PART1 = {
  hero: { nickname: 'Jay', editedNickname: 'JayMTT' },
  tournament: {
    name: '2026-11-28 MTT NLH',
    game: 'NLH MTT',
    currency: 'USD',
    buyIns: [
      { time: '14:02', amount: 500 },
      { time: '16:10', amount: 500 },
    ],
    startChips: 20000,
    startTime: '14:00',
    entries: 412,
    placesPaid: 54,
  },
  structure: {
    levelMinutes: 30,
    levels: LEVELS_L1_TO_L10,
    breaks: [{ afterLevelId: 'L6', minutes: 15 }],
  },
  /** The tournament state "now" of the drafts. Part 2 gives the next hand as hand 28 (see situations.js). */
  stateNow: {
    levelId: 'L5',
    timeLeft: '12:34',
    nextLevelId: 'L6',
    nextBreakIn: '42:34',
    averageStack: 31200,
    playersLeft: 148,
    handsRecorded: 23,
    nextHandNumber: 24,
  },
  table: {
    seatCount: 9,
    heroSeat: 5,
    buttonSeat: 6,
    heroPosition: 'CO',
    sitOutSeats: [3],
    playersInRotation: 9,
  },
  heroChips: 24000,
  tableEvents: [
    { time: '15:02', beforeHandNumber: 24, seat: 3, event: 'Sit-out' },
    { time: '14:40', beforeHandNumber: 18, seat: 7, event: 'Seat filled' },
  ],
  endedTournaments: [
    { name: '2026-11-24 MTT NLH', currency: 'USD', buyIn: 500, prize: null },
    { name: '2026-11-20 MTT NLH', currency: 'USD', buyIn: 500, prize: 0 },
    { name: 'Main Event Day 1', date: '2026-11-16', currency: 'USD', buyIn: 1000, prize: 2400, result: 'Final table' },
    { name: 'Side Event', currency: 'EUR', buyIn: 300, prize: 0 },
    { name: '2026-11-09 MTT NLH', currency: 'USD', buyIn: 500, prize: 0 },
    { name: 'Deep Stack', date: '2026-11-02', currency: 'USD', buyIn: 800, prize: 1850 },
  ],
  summary: {
    counted: 13,
    notCounted: 1,
    cashes: 3,
    itmPercent: 23,
    finalTablePercent: 8,
    winnerPercent: 0,
    byCurrency: [
      { currency: 'USD', tournaments: 12, buyInTotal: 7300, prizeTotal: 8650, net: 1350, roiPercent: 18.5 },
      { currency: 'EUR', tournaments: 1, buyInTotal: 300, prizeTotal: 0, net: -300, roiPercent: -100 },
    ],
  },
  afterTheEnd: { handsRecorded: 87, currency: 'USD', prize: 2400, result: 'Final table', net: 1400 },
};
