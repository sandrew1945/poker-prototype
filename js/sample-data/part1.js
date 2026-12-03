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

/**
 * An ended tournament of the sample data: one Buy-in, no record in the
 * prototype. The time of the Buy-in and the start time are examples.
 */
function endedTournament(name, date, currency, buyIn, prize, result = 'No final table') {
  return { name, date, currency, buyIn, prize, result };
}

export const PART1 = {
  hero: { nickname: 'Jay', editedNickname: 'JayMTT' },
  tournament: {
    name: '2026-11-28 MTT NLH',
    date: '2026-11-28',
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
  /**
   * The 6 ended tournaments that the drafts name, the newest first. The drafts
   * give no date for "Side Event": 2026-11-14 is the choice of the card POKER-30.
   */
  endedTournaments: [
    endedTournament('2026-11-24 MTT NLH', '2026-11-24', 'USD', 500, null),
    endedTournament('2026-11-20 MTT NLH', '2026-11-20', 'USD', 500, 0),
    endedTournament('Main Event Day 1', '2026-11-16', 'USD', 1000, 2400, 'Final table'),
    endedTournament('Side Event', '2026-11-14', 'EUR', 300, 0),
    endedTournament('2026-11-09 MTT NLH', '2026-11-09', 'USD', 500, 0),
    endedTournament('Deep Stack', '2026-11-02', 'USD', 800, 1850),
  ],
  /**
   * 8 more ended tournaments before November (card POKER-30). The drafts give
   * only their totals: with them, the summary of all tournaments has the
   * numbers of P02-A (USD: 8 more tournaments, Buy-in total 4,500, one cash of
   * 4,400 with no final table).
   */
  earlierTournaments: [
    endedTournament('2026-10-26 MTT NLH', '2026-10-26', 'USD', 500, 0),
    endedTournament('2026-10-19 MTT NLH', '2026-10-19', 'USD', 500, 0),
    endedTournament('Autumn Series Event 3', '2026-10-12', 'USD', 1000, 4400),
    endedTournament('2026-10-05 MTT NLH', '2026-10-05', 'USD', 500, 0),
    endedTournament('2026-09-28 MTT NLH', '2026-09-28', 'USD', 500, 0),
    endedTournament('2026-09-21 MTT NLH', '2026-09-21', 'USD', 500, 0),
    endedTournament('2026-09-14 MTT NLH', '2026-09-14', 'USD', 500, 0),
    endedTournament('2026-09-07 MTT NLH', '2026-09-07', 'USD', 500, 0),
  ],
  /** The start time and the time of the Buy-in of an ended sample tournament (examples). */
  endedTournamentTimes: { startTime: '14:00', buyInTime: '13:55' },
  /** The summary of all tournaments of the draft P02-A. The App calculates it (M1-04); the tests compare. */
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
  /** The summary for the period 2026-11-01 to 2026-11-30 of the draft P02-D. */
  periodSummary: {
    period: { from: '2026-11-01', to: '2026-11-30' },
    counted: 5,
    notCounted: 1,
    cashes: 2,
    itmPercent: 40,
    finalTablePercent: 20,
    winnerPercent: 0,
    byCurrency: [
      { currency: 'USD', tournaments: 4, buyInTotal: 2800, prizeTotal: 4250, net: 1450, roiPercent: 51.8 },
      { currency: 'EUR', tournaments: 1, buyInTotal: 300, prizeTotal: 0, net: -300, roiPercent: -100 },
    ],
  },
  /** The period of the draft P02-E: no tournament. */
  emptyPeriod: { from: '2026-01-01', to: '2026-01-31' },
  afterTheEnd: { handsRecorded: 87, currency: 'USD', prize: 2400, result: 'Final table', net: 1400 },
  /** The currencies of the drafts P03-A and P03-H. The list is an example (P1-Q27). */
  currencies: ['USD', 'EUR', 'CNY'],
};
