/**
 * The five sample situations of the prototype and the session data that each
 * one makes. The Human selects a situation on the home page; a test task names
 * its situation. The prototype then starts at the start page of the situation.
 *
 * The session data are a copy of the sample data (sample-data/index.js). The
 * session changes only its copy. Shape of the session data:
 * { account: { nickname } | null, tournament: object | null, pastTournaments: object[], social: object, share: object }
 * "tournament" is the tournament that the on-site pages use. "pastTournaments"
 * are the other tournaments of the player (P02, P03; see tournaments.js).
 * "social" has the friends and the chats of P13 and P14 (social-data.js).
 * "share" has the share data of P15 and P17 (share-data.js).
 *
 * The tournament has the fields that the page P06 uses (level,
 * blinds, anteType, heroPosition, chipSnapshots, records, ...), the fields of the status
 * bar (clock, table; see clock.js), the fields of the page P04
 * (structureSource, isStructureChanged, changeLog, milestones, clockStats),
 * and the AI results of P11 and P12 (handReviews, stageReviews, stageRequest).
 * The clock of a situation starts when the App shows it first (clock.js,
 * anchorClock). All functions are pure.
 */
import { notSyncedClock, sampleClock } from './clock.js';
import { readTimeText } from './clock-sync.js';
import { deepCopy, deepFreeze } from './data-utils.js';
import { DEFAULT_ANTE_TYPE } from './forced-bets.js';
import { withHandNumbers } from './hand-numbers.js';
import { createRoute } from './navigation.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { createShareData } from './share-data.js';
import { createSocialData } from './social-data.js';
import { blindsOf, clockTimeOf, findLevel, levelAtTime, minutesOf, nextLevel } from './structure.js';
import { addTableEvent, withSetupSeats } from './table-events.js';
import { blindsForButton, createEmptyTable, withButtonSeat } from './table-rules.js';
import { RECORD_KIND } from './tournament.js';
import { CLOCK_STATUS, TOURNAMENT_STATUS } from './tournament-status.js';

export { CLOCK_STATUS, TOURNAMENT_STATUS };

export const SITUATION_ID = Object.freeze({
  NEW_PLAYER: 'new-player',
  BEFORE_START: 'before-start',
  IN_PROGRESS: 'in-progress',
  BREAK: 'break',
  ENDED: 'ended',
});

export const DEFAULT_SITUATION_ID = SITUATION_ID.IN_PROGRESS;

export const SITUATIONS = deepFreeze([
  {
    id: SITUATION_ID.NEW_PLAYER,
    name: 'New player',
    description: 'No account and no tournament.',
    startRoute: createRoute('P01'),
  },
  {
    id: SITUATION_ID.BEFORE_START,
    name: 'Before the start',
    description: 'Account "Jay". New tournament "2026-11-28 MTT NLH": clock not synced, table not set, no record.',
    startRoute: createRoute('P06'),
  },
  {
    id: SITUATION_ID.IN_PROGRESS,
    name: 'In progress',
    description: 'L5 · 12:34 · 200/400/400 · CO · 24,400 (61BB). Hands #1 to #27.',
    startRoute: createRoute('P06'),
  },
  {
    id: SITUATION_ID.BREAK,
    name: 'Break',
    description: 'The break after L6. Hands #1 to #27.',
    startRoute: createRoute('P06'),
  },
  {
    id: SITUATION_ID.ENDED,
    name: 'Ended',
    description: 'The tournament is ended. Hands #1 to #87. Result "Final table".',
    startRoute: createRoute('P02'),
  },
]);

/** The ID of the sample tournament "2026-11-28 MTT NLH" (in progress, or ended in the situation "Ended"). */
export const TOURNAMENT_ID = 'tournament-2026-11-28';
const BREAK_TIME_LEFT = '09:58';
/** Hero's positions in the order of the hands at a table of 9 players: the Button moves one seat each hand. */
const POSITION_CYCLE = Object.freeze(['CO', 'HJ', 'LJ', 'MP2', 'MP1', 'UTG', 'BB', 'SB', 'BTN']);

/**
 * Finds a sample situation.
 * @param {string} situationId - the ID
 * @returns {object} the situation
 * @throws {RangeError} if no situation has this ID
 */
export function findSituation(situationId) {
  const situation = SITUATIONS.find((candidate) => candidate.id === situationId);
  if (!situation) {
    throw new RangeError(`No sample situation has the ID "${situationId}".`);
  }
  return situation;
}

/**
 * Tells if an ID is the ID of a sample situation.
 * @param {unknown} situationId - the ID
 * @returns {boolean} true if the situation exists
 */
export function isKnownSituation(situationId) {
  return SITUATIONS.some((candidate) => candidate.id === situationId);
}

/**
 * Makes the session data of a situation: a new copy of the sample data.
 * @param {string} situationId - the ID of the situation
 * @returns {object} the session data
 * @throws {RangeError} if no situation has this ID
 */
export function createSessionData(situationId) {
  findSituation(situationId);
  const builders = {
    [SITUATION_ID.NEW_PLAYER]: newPlayerData,
    [SITUATION_ID.BEFORE_START]: beforeStartData,
    [SITUATION_ID.IN_PROGRESS]: inProgressData,
    [SITUATION_ID.BREAK]: breakData,
    [SITUATION_ID.ENDED]: endedData,
  };
  return builders[situationId]();
}

/**
 * Gives the tournament in progress of the session.
 * @param {object | null} data - the session data
 * @returns {object | null} the tournament, or null if no tournament is in progress
 */
export function activeTournament(data) {
  const tournament = data ? data.tournament : null;
  return tournament && tournament.status === TOURNAMENT_STATUS.IN_PROGRESS ? tournament : null;
}

/**
 * Gives the facts of the session that decide the navigation.
 * @param {object | null} data - the session data
 * @returns {{ hasAccount: boolean, hasTournament: boolean, isTournamentInProgress: boolean }} the facts
 */
export function sessionFacts(data) {
  return {
    hasAccount: Boolean(data && data.account),
    hasTournament: Boolean(data && data.tournament),
    isTournamentInProgress: activeTournament(data) !== null,
  };
}

/**
 * Gives the field "sampleRef" of a sample record that has its own sample values: a key hand of the drafts of P18
 * and P19 (sample-data/sample-refs.js). A different record gets no field, so its shape does not change.
 * @param {string | null | undefined} sampleRef - the reference, or no reference
 * @returns {{ sampleRef?: string }} the field, or an empty object
 */
export function sampleRefField(sampleRef) {
  return sampleRef ? { sampleRef } : {};
}

function newPlayerData() {
  const social = createSocialData({ hasSampleFriends: false, cardTournament: null });
  return { account: null, tournament: null, pastTournaments: [], social, share: createShareData(social) };
}

function playerData(tournament) {
  const { part1 } = SAMPLE_DATA;
  // The own hand cards of the sample chats are copies of the records of the tournament in progress (card POKER-34).
  const social = createSocialData({ hasSampleFriends: true, cardTournament: inProgressTournament() });
  return {
    account: { nickname: part1.hero.nickname },
    tournament,
    pastTournaments: [...part1.endedTournaments, ...part1.earlierTournaments].map(pastTournament),
    social,
    share: createShareData(social),
  };
}

/**
 * An ended sample tournament of the list of P02. It has no records in the
 * prototype, so it has "handCount": 0. The ID has its date and its place in the list.
 */
function pastTournament(sample, index) {
  const { startTime, buyInTime } = SAMPLE_DATA.part1.endedTournamentTimes;
  return {
    ...pastStructureFields(sample.name),
    id: `past-${sample.date}-${index + 1}`,
    name: sample.name,
    date: sample.date,
    game: SAMPLE_DATA.part1.tournament.game,
    currency: sample.currency,
    buyIns: [{ time: buyInTime, amount: sample.buyIn }],
    startChips: null,
    startTime,
    entries: null,
    status: TOURNAMENT_STATUS.ENDED,
    result: sample.result,
    prize: sample.prize,
    endTime: null,
    handCount: 0,
  };
}

/** The structure of a past tournament for "Use a past structure" (draft P04-T), if the sample data give one. */
function pastStructureFields(name) {
  const sample = SAMPLE_DATA.part1.pastStructures[name];
  if (!sample) {
    return {};
  }
  return {
    structure: deepCopy(sample.structure),
    structureSource: { kind: sample.sourceKind, copiedFromName: null, copiedFromDate: null },
    isStructureChanged: sample.isChanged,
  };
}

function beforeStartData() {
  const { part1, part2 } = SAMPLE_DATA;
  const structure = deepCopy(part1.structure);
  const firstLevel = structure.levels[0];
  return playerData({
    ...baseTournament(structure),
    buyIns: deepCopy(part1.tournament.buyIns.slice(0, 1)),
    clock: notSyncedClock(),
    table: { ...tableData(), isSet: false },
    level: firstLevel.id,
    blinds: blindsOf(firstLevel),
    changeLog: deepCopy(part1.changeLog.slice(0, 1)),
    milestones: null,
    heroPosition: null,
    // The player typed the starting chips: they are the first snapshot (M5-01-R14, draft P06-R).
    chipSnapshots: deepCopy(part2.chipSnapshots.filter((snapshot) => snapshot.isStartingChips)),
    ...recordFields([]),
  });
}

function inProgressData() {
  return playerData(inProgressTournament());
}

function breakData() {
  const tournament = inProgressTournament();
  const lastLevel = findLevel(tournament.structure, SAMPLE_DATA.part1.structure.breaks[0].afterLevelId);
  return playerData({
    ...tournament,
    clock: sampleClock(CLOCK_STATUS.BREAK, readTimeText(BREAK_TIME_LEFT), nextLevel(tournament.structure, lastLevel.id).id),
    level: lastLevel.id,
    blinds: blindsOf(lastLevel),
  });
}

function endedData() {
  const { part1, part3 } = SAMPLE_DATA;
  const structure = {
    ...deepCopy(part1.structure),
    levels: [...deepCopy(part1.structure.levels), ...deepCopy(part3.levelsAfterL10)],
    breaks: part3.endedTournament.breakAfterLevelIds.map((afterLevelId) => ({ afterLevelId, minutes: 15 })),
  };
  const records = [...SAMPLE_DATA.records.inProgress, ...lateRows()].map((row) => buildRecord(row, structure));
  const lastLevel = structure.levels[structure.levels.length - 1];
  return playerData({
    ...baseTournament(structure),
    status: TOURNAMENT_STATUS.ENDED,
    result: part1.afterTheEnd.result,
    prize: part1.afterTheEnd.prize,
    endTime: part3.endedTournament.endTime,
    clock: { ...notSyncedClock(), status: CLOCK_STATUS.STRUCTURE_ENDED },
    level: lastLevel.id,
    blinds: blindsOf(lastLevel),
    heroPosition: null,
    chipSnapshots: withPlaces(deepCopy(part3.endedTournament.chipSnapshots), records),
    ...recordFields(records),
    ...endedReviewFacts(structure),
  });
}

/**
 * The facts of the ended tournament that P18 and P19 show (card POKER-36; POKER-22, "Sample data of Part 3"): ITM at
 * 21:10 in L14, the last clock sync of 23:02, and the two stage reviews that the player made on-site (15:30 and 16:17).
 */
function endedReviewFacts(structure) {
  const { part1, part3 } = SAMPLE_DATA;
  const { lastClockSync } = part3.endedTournament;
  const { savedStageReviews } = part3.aiReviews;
  return {
    milestones: {
      ...deepCopy(part1.milestones),
      inTheMoneyAt: part3.milestones.itmAt,
      inTheMoneyLevelId: part3.milestones.itmLevelId,
      inTheMoneySaved: { time: part3.milestones.itmAt, bigBlind: findLevel(structure, part3.milestones.itmLevelId).bigBlind },
    },
    clockStats: sampleClockStats({ ...part3.clockSyncs.beforeHand19, ...lastClockSync }),
    stageReviews: [deepCopy(savedStageReviews.first), deepCopy(savedStageReviews.second)],
  };
}

function inProgressTournament() {
  const { part1, part2 } = SAMPLE_DATA;
  const structure = deepCopy(part1.structure);
  const records = SAMPLE_DATA.records.inProgress.map((row) => buildRecord(row, structure));
  const level = findLevel(structure, part1.stateNow.levelId);
  return {
    ...baseTournament(structure),
    clock: sampleClock(CLOCK_STATUS.RUNNING, readTimeText(part1.stateNow.timeLeft)),
    table: tableData(),
    level: level.id,
    blinds: blindsOf(level),
    heroPosition: part1.table.heroPosition,
    chipSnapshots: deepCopy(part2.chipSnapshots),
    ...recordFields(records),
    // Hand 27 is the last hand: a "Fold" with no input. Its "Undo" is available (draft P06-I).
    lastFold: { recordId: records.at(-1).id, endedDraft: null },
    clockStats: sampleClockStats(SAMPLE_DATA.part3.clockSyncs.beforeHand19),
    // The first stage review of the samples: 15:30, L1 to L3 (Part 3, M6-02-A11; card POKER-33).
    stageReviews: [deepCopy(SAMPLE_DATA.part3.aiReviews.savedStageReviews.first)],
  };
}

/**
 * The values of a clock sync that the App keeps for the stage review (M2-02-R12). A sample has the clock time
 * of the sync ("time") and no time stamp.
 */
export function sampleClockStats(sync) {
  const { time, playersLeft, entries, placesPaid, averageStack, bigBlind } = sync;
  return { averageStack, playersLeft, entries, placesPaid, bigBlind, time, atMs: null };
}

function baseTournament(structure) {
  const { tournament } = SAMPLE_DATA.part1;
  return {
    id: TOURNAMENT_ID,
    name: tournament.name,
    date: tournament.date,
    game: tournament.game,
    currency: tournament.currency,
    buyIns: deepCopy(tournament.buyIns),
    startChips: tournament.startChips,
    startTime: tournament.startTime,
    entries: tournament.entries,
    placesPaid: tournament.placesPaid,
    structure,
    status: TOURNAMENT_STATUS.IN_PROGRESS,
    result: null,
    prize: null,
    endTime: null,
    playerCount: SAMPLE_DATA.part1.table.playersInRotation,
    anteType: DEFAULT_ANTE_TYPE,
    // The input of the current hand, the last "Fold" with its "Undo", and the panels of P06 (quick-input.js, tournament.js).
    currentInput: null,
    lastFold: null,
    cardKeysRecordId: null,
    closedZeroBalanceId: null,
    structureSource: { kind: 'default', copiedFromName: null, copiedFromDate: null },
    isStructureChanged: false,
    changeLog: deepCopy(SAMPLE_DATA.part1.changeLog),
    milestones: deepCopy(SAMPLE_DATA.part1.milestones),
    clockStats: null,
    // The AI results (card POKER-33): the AI hand reviews by internal number, the saved stage reviews, and the
    // request of a stage review (hand-review.js, stage-review.js).
    handReviews: {},
    stageReviews: [],
    stageRequest: null,
  };
}

/**
 * The sample table (card POKER-20): 9 seats, Hero in seat 5, the Button in
 * seat 6, seat 3 sit-out, and the two table events. The seats of the set-up
 * come before the events: seat 7 empty, seat 3 occupied.
 */
function tableData() {
  const { table, tableEvents } = SAMPLE_DATA.part1;
  const setUp = withSetupSeats({ ...createEmptyTable(table.seatCount), isSet: true, heroSeat: table.heroSeat, emptySeats: [7] });
  const withEvents = tableEvents.reduce((current, event) => addTableEvent(current, event).table, setUp);
  return withButtonSeat({
    ...withEvents,
    lastBlinds: blindsForButton(withEvents, table.buttonSeat),
    // Hero had the Button in hand 27 (records.js). "Undo" of that hand moves the Button back.
    blindsBeforeRecord: blindsForButton(withEvents, table.heroSeat),
  });
}

/**
 * Gives the records of a tournament with their numbers: the internal numbers of the current hand and of the next record
 * follow the internal numbers of the records (hand-numbers.js).
 * @param {object[]} records - the records, in the order of the hands
 * @returns {{ records: object[], currentRecordId: number, nextRecordId: number }} the fields of the tournament
 */
export function recordFields(records) {
  const lastRecordId = records.reduce((highest, record) => Math.max(highest, record.id), 0);
  return { records: withHandNumbers(records), currentRecordId: lastRecordId + 1, nextRecordId: lastRecordId + 2 };
}

/**
 * Gives sample snapshots their place: after the last record at or before the time of the snapshot.
 * @param {object[]} snapshots - the snapshots, with no "afterRecordId"
 * @param {object[]} records - the records of the tournament
 * @returns {object[]} the snapshots with their place
 */
export function withPlaces(snapshots, records) {
  return snapshots.map((snapshot) => {
    const minutes = minutesOf(snapshot.time);
    const lastRecord = records.findLast((record) => minutesOf(record.context.time) <= minutes);
    return { ...snapshot, afterRecordId: lastRecord ? lastRecord.id : null };
  });
}

/** The rows of the hands #28 to #87 of the ended tournament. */
function lateRows() {
  const { lateKinds, lateHandTexts, lateDraftTexts, lateTimeAnchors, lateSampleRefs } = SAMPLE_DATA.records;
  const namedHands = new Map(SAMPLE_DATA.part3.endedTournament.namedHands.map((hand) => [hand.recordId, hand]));
  const rows = [];
  for (let recordId = lateKinds.firstRecordId; recordId <= lateKinds.lastRecordId; recordId += 1) {
    const isDraft = lateKinds.drafts.includes(recordId);
    const isHand = isDraft || lateKinds.completeHands.includes(recordId);
    const named = namedHands.get(recordId) ?? {};
    const exampleTexts = isDraft ? lateDraftTexts : lateHandTexts;
    rows.push({
      recordId,
      kind: isHand ? RECORD_KIND.HAND : RECORD_KIND.FOLD,
      time: named.time ?? interpolateTime(lateTimeAnchors, recordId),
      position: named.position ?? POSITION_CYCLE[(recordId - 1) % POSITION_CYCLE.length],
      text: named.text ?? (isHand ? exampleTexts[recordId % exampleTexts.length] : ''),
      isDraft,
      tags: named.tags ?? [],
      sampleRef: lateSampleRefs[recordId] ?? null,
    });
  }
  return rows;
}

function interpolateTime(anchors, recordId) {
  const upperIndex = anchors.findIndex((anchor) => anchor.recordId >= recordId);
  const upper = anchors[upperIndex];
  const lower = anchors[Math.max(upperIndex - 1, 0)];
  if (upper.recordId === lower.recordId) {
    return upper.time;
  }
  const share = (recordId - lower.recordId) / (upper.recordId - lower.recordId);
  return clockTimeOf(minutesOf(lower.time) + share * (minutesOf(upper.time) - minutesOf(lower.time)));
}

/**
 * Makes a sample record. A row with no kind is a hand that is not recorded.
 * @param {{ recordId: number, time: string, position: string, kind?: string, text?: string, tags?: string[],
 *   isDraft?: boolean, sampleRef?: string | null }} row - the row of the sample data
 * @param {object} structure - the structure of the tournament
 * @param {string} [startTime] - the start time of the tournament
 * @returns {object} the record, with the Level and the blinds of its time
 */
export function buildRecord(row, structure, startTime = SAMPLE_DATA.part1.tournament.startTime) {
  const level = levelAtTime(structure, startTime, row.time);
  return {
    ...sampleRefField(row.sampleRef),
    id: row.recordId,
    handNumber: row.recordId,
    kind: row.kind ?? RECORD_KIND.FOLD,
    text: row.text ?? '',
    tags: [...(row.tags ?? [])],
    // A Draft is a hand with a missing item. P06 counts it as a hand "To complete".
    isDraft: Boolean(row.isDraft),
    isToParse: false,
    context: {
      time: row.time,
      level: level.id,
      blinds: blindsOf(level),
      anteType: DEFAULT_ANTE_TYPE,
      playerCount: SAMPLE_DATA.part1.table.playersInRotation,
      heroPosition: row.position,
      isPositionToCalibrate: false,
    },
  };
}
