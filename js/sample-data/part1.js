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
 * A Level row of the result of a structure sheet (draft P04-E). Each Level has 30 minutes.
 * "checks" lists the fields with the mark "Check". A null value is "Unknown".
 */
function sheetLevel(level, { ante = level.ante, checks = [] } = {}) {
  return { kind: 'level', levelNumber: Number(level.id.slice(1)), smallBlind: level.smallBlind, bigBlind: level.bigBlind, ante, minutes: 30, checks };
}

const SHEET_BREAK = { kind: 'break', minutes: 15, checks: [] };
const LEVEL_L11 = { id: 'L11', smallBlind: 1000, bigBlind: 2000, ante: 2000 };
const LEVEL_L12 = { id: 'L12', smallBlind: 1200, bigBlind: 2400, ante: 2400 };

/** A structure of the sample past tournaments (card POKER-31): the sample Levels with other durations and breaks. */
function pastStructure(minutes, breakAfterLevelIds) {
  return {
    levelMinutes: minutes,
    levels: LEVELS_L1_TO_L10.map((level) => ({ ...level, minutes })),
    breaks: breakAfterLevelIds.map((afterLevelId) => ({ afterLevelId, minutes: 15 })),
  };
}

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
      // A later Buy-in is a re-buy, and a re-buy starts from a new snapshot (card POKER-62).
      { time: '14:05', amount: 500 },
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
  /**
   * The change log of the sample tournament before the start and in progress (card POKER-31). The drafts
   * P04-M and P04-N give "3 changes" and the texts. The times agree with the clock of the sample situation.
   */
  changeLog: [
    { time: '14:00', text: 'Default structure used', mark: null },
    { time: '15:20', text: 'L3 confirmed by a clock sync', mark: null },
    { time: '16:04', text: 'L5 confirmed by a clock sync', mark: null },
  ],
  /**
   * The milestones of the sample tournament in progress (draft P04-C): the registration closes at the end of
   * L4. The App saved the time automatically. L4 ends at 16:00 in the sample structure (the draft shows 15:32).
   */
  milestones: {
    registrationClosesAfter: 'L4',
    registrationClosedAt: '16:00',
    isRegistrationAuto: true,
    registrationSaved: { time: '16:00', bigBlind: 300 },
    inTheMoneyAt: null,
    inTheMoneyLevelId: null,
    isInTheMoneyEstimated: false,
    inTheMoneySaved: null,
  },
  /** The result of the simulated scan of the tournament clock (draft P04-B). The photo has no Ante. */
  clockScan: {
    levelNumber: 5,
    timeLeft: '12:34',
    smallBlind: 200,
    bigBlind: 400,
    nextBlinds: { smallBlind: 300, bigBlind: 600, ante: 600 },
    averageStack: 31200,
    playersLeft: 148,
    entries: 412,
    placesPaid: 54,
    nextBreak: '42:34',
  },
  /**
   * The rows of the two sample images of a structure sheet (draft P04-E). Image 1 has L1 to L10 and one
   * break: the BB of L8 has the mark "Check", and the Ante of L10 is "Unknown". Image 2 ("+ Add image") has
   * L9 to L12: the result keeps one row for L9 and L10 (M2-10-R4).
   */
  structureSheetImages: [
    [
      ...LEVELS_L1_TO_L10.slice(0, 6).map((level) => sheetLevel(level)),
      SHEET_BREAK,
      sheetLevel(LEVELS_L1_TO_L10[6]),
      sheetLevel(LEVELS_L1_TO_L10[7], { checks: ['bigBlind'] }),
      sheetLevel(LEVELS_L1_TO_L10[8]),
      sheetLevel(LEVELS_L1_TO_L10[9], { ante: null }),
    ],
    [sheetLevel(LEVELS_L1_TO_L10[8]), sheetLevel(LEVELS_L1_TO_L10[9]), sheetLevel(LEVEL_L11), sheetLevel(LEVEL_L12)],
  ],
  /**
   * The structures of three ended sample tournaments for "Use a past structure" (draft P04-T). The drafts
   * give no values: "Main Event Day 1" has the sample Levels (draft P04-S), "2026-11-09 MTT NLH" has 20 minutes
   * for each Level (a changed structure), and "Deep Stack" has 40 minutes and two breaks.
   */
  pastStructures: {
    'Main Event Day 1': { sourceKind: 'sheet', isChanged: false, structure: pastStructure(30, ['L6']) },
    '2026-11-09 MTT NLH': { sourceKind: 'default', isChanged: true, structure: pastStructure(20, ['L6']) },
    'Deep Stack': { sourceKind: 'sheet', isChanged: false, structure: pastStructure(40, ['L4', 'L8']) },
  },
  /** The tournament state "now" of the drafts. */
  stateNow: {
    levelId: 'L5',
    timeLeft: '12:34',
    nextLevelId: 'L6',
    nextBreakIn: '42:34',
    averageStack: 31200,
    playersLeft: 148,
  },
  table: {
    seatCount: 9,
    heroSeat: 5,
    buttonSeat: 6,
    heroPosition: 'CO',
    sitOutSeats: [3],
    playersInRotation: 9,
  },
  /** The two table events of the drafts, the oldest first. Before them, seat 7 was empty and seat 3 was occupied. */
  tableEvents: [
    { time: '14:40', beforeRecordId: 5, seat: 7, kind: 'seatFilled' },
    { time: '15:02', beforeRecordId: 8, seat: 3, kind: 'sitOut' },
  ],
  /**
   * The 6 ended tournaments that the drafts name, the newest first. The drafts
   * give no date for "Side Event": 2026-11-14 is the choice of the card POKER-30.
   */
  endedTournaments: [
    endedTournament('2026-11-24 MTT NLH', '2026-11-24', 'USD', 500, null, null),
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
  afterTheEnd: { handCount: 87, currency: 'USD', prize: 2400, result: 'Final table', net: 1400 },
  /** The currencies of the drafts P03-A and P03-H. The list is an example (P1-Q27). */
  currencies: ['USD', 'EUR', 'CNY'],
};
