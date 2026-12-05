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
 * The tournament has the fields that the pages P06 and P07 use (level,
 * blinds, heroPosition, chips, records, counts, ...), the fields of the status
 * bar (clock, table; see clock.js), the fields of the page P04
 * (structureSource, isStructureChanged, changeLog, milestones, clockStats),
 * and the AI results of P11 and P12 (handReviews, stageReviews, stageRequest).
 * The clock of a situation starts when the App shows it first (clock.js,
 * anchorClock). All functions are pure.
 */
import { notSyncedClock, sampleClock } from './clock.js';
import { readTimeText } from './clock-sync.js';
import { deepCopy, deepFreeze } from './data-utils.js';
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
    description: 'L5 · 12:34 · 200/400/400 · CO · 24,000 (60BB). Records #1 to #27.',
    startRoute: createRoute('P06'),
  },
  {
    id: SITUATION_ID.BREAK,
    name: 'Break',
    description: 'The break after L6. Records #1 to #27.',
    startRoute: createRoute('P06'),
  },
  {
    id: SITUATION_ID.ENDED,
    name: 'Ended',
    description: 'The tournament is ended. Records #1 to #102. Result "Final table".',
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
 * Counts the records as the page P06 shows them (M5-04-R2).
 * @param {object[]} records - the records
 * @returns {{ recorded: number, skipped: number, pending: number }} the counts; a Draft is pending
 */
export function countRecords(records) {
  return records.reduce(
    (counts, record) => ({
      recorded: counts.recorded + (record.kind === RECORD_KIND.SKIP ? 0 : 1),
      skipped: counts.skipped + (record.kind === RECORD_KIND.SKIP ? 1 : 0),
      pending: counts.pending + (record.isDraft ? 1 : 0),
    }),
    { recorded: 0, skipped: 0, pending: 0 },
  );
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
 * prototype, so it has "handsRecorded": 0. The ID has its date and its place in the list.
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
    handsRecorded: 0,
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
  const { part1 } = SAMPLE_DATA;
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
    chips: null,
    chipSnapshots: [],
    nextHandNumber: 1,
    records: [],
    counts: countRecords([]),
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
  const snapshots = deepCopy(part3.endedTournament.chipSnapshots);
  const records = [...inProgressRows(), ...lateRows()].map((row) => buildRecord(row, structure, snapshots));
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
    chips: 0,
    chipSnapshots: snapshots,
    nextHandNumber: part3.endedTournament.records.lastHandNumber + 1,
    records,
    counts: countRecords(records),
    ...endedReviewFacts(),
  });
}

/**
 * The facts of the ended tournament that P18 and P19 show (card POKER-36; POKER-22, "Sample data of Part 3"): ITM at
 * 21:10 in L14, the last clock sync of 23:02, and the two stage reviews that the player made on-site (15:30 and 17:06).
 */
function endedReviewFacts() {
  const { part1, part3 } = SAMPLE_DATA;
  const { lastClockSync } = part3.endedTournament;
  const { savedStageReviews } = part3.aiReviews;
  return {
    milestones: {
      ...deepCopy(part1.milestones),
      inTheMoneyAt: part3.milestones.itmAt,
      inTheMoneyLevelId: part3.milestones.itmLevelId,
    },
    clockStats: sampleClockStats({ ...part3.clockSyncs.beforeHand19, ...lastClockSync }),
    stageReviews: [deepCopy(savedStageReviews.first), deepCopy(savedStageReviews.second)],
  };
}

function inProgressTournament() {
  const { part1, part2 } = SAMPLE_DATA;
  const structure = deepCopy(part1.structure);
  const snapshots = deepCopy(part2.chipSnapshots);
  const records = inProgressRows().map((row) => buildRecord(row, structure, snapshots));
  const level = findLevel(structure, part1.stateNow.levelId);
  return {
    ...baseTournament(structure),
    clock: sampleClock(CLOCK_STATUS.RUNNING, readTimeText(part1.stateNow.timeLeft)),
    table: tableData(),
    level: level.id,
    blinds: blindsOf(level),
    heroPosition: part1.table.heroPosition,
    chips: part1.heroChips,
    chipSnapshots: snapshots,
    nextHandNumber: part2.records.nextHandNumber,
    records,
    counts: countRecords(records),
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
  const { time, playersLeft, entries, placesPaid, averageStack } = sync;
  return { averageStack, playersLeft, entries, placesPaid, time, atMs: null };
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
    lastResult: null,
    continuationHandNumber: null,
    cardKeysHandNumber: null,
    structureSource: { kind: 'default', copiedFromName: null, copiedFromDate: null },
    isStructureChanged: false,
    changeLog: deepCopy(SAMPLE_DATA.part1.changeLog),
    milestones: deepCopy(SAMPLE_DATA.part1.milestones),
    clockStats: null,
    // The AI results (card POKER-33): the AI hand reviews by hand number, the saved stage reviews, and the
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
  return withButtonSeat({ ...withEvents, lastBlinds: blindsForButton(withEvents, table.buttonSeat) });
}

/** The rows of the records #1 to #27, the oldest first. */
function inProgressRows() {
  const { part2, records } = SAMPLE_DATA;
  const completeHand = { ...part2.completeHand, kind: RECORD_KIND.HAND };
  return [...records.early, completeHand, ...[...part2.lastRecords].reverse()];
}

/** The rows of the records #28 to #102 of the ended tournament. */
function lateRows() {
  const { lateKinds, lateHandTexts, lateDraftTexts, lateTimeAnchors } = SAMPLE_DATA.records;
  const sourceHands = partThreeHands();
  const rows = [];
  for (let handNumber = lateKinds.firstHandNumber; handNumber <= lateKinds.lastHandNumber; handNumber += 1) {
    const isDraft = lateKinds.drafts.includes(handNumber);
    const isHand = isDraft || lateKinds.handsWithNoMissingItems.includes(handNumber);
    const kind = lateKinds.skips.includes(handNumber) ? RECORD_KIND.SKIP : isHand ? RECORD_KIND.HAND : RECORD_KIND.FOLD;
    const sourceHand = sourceHands.get(handNumber) ?? {};
    const exampleTexts = isDraft ? lateDraftTexts : lateHandTexts;
    rows.push({
      handNumber,
      kind,
      time: sourceHand.time ?? interpolateTime(lateTimeAnchors, handNumber),
      position: sourceHand.position ?? POSITION_CYCLE[(handNumber - 1) % POSITION_CYCLE.length],
      text: sourceHand.text ?? (isHand ? exampleTexts[handNumber % exampleTexts.length] : ''),
      isDraft,
      isImportant: Boolean(sourceHand.isImportant),
      sampleRef: sourceHand.sampleRef ?? null,
    });
  }
  return rows;
}

/**
 * The hands that Part 3 gives, by hand number: the key hands, the other hands
 * of the AI summary, and the hand of the question "Is this hand over?". Their
 * values replace the values that the prototype makes.
 */
function partThreeHands() {
  const { handOverQuestion, endedTournament } = SAMPLE_DATA.part3;
  const hands = [handOverQuestion, ...endedTournament.otherSummaryHands, ...endedTournament.keyHands];
  return new Map(hands.map((hand) => [hand.handNumber, hand]));
}

function interpolateTime(anchors, handNumber) {
  const upperIndex = anchors.findIndex((anchor) => anchor.handNumber >= handNumber);
  const upper = anchors[upperIndex];
  const lower = anchors[Math.max(upperIndex - 1, 0)];
  if (upper.handNumber === lower.handNumber) {
    return upper.time;
  }
  const share = (handNumber - lower.handNumber) / (upper.handNumber - lower.handNumber);
  return clockTimeOf(minutesOf(lower.time) + share * (minutesOf(upper.time) - minutesOf(lower.time)));
}

function buildRecord(row, structure, snapshots) {
  const level = levelAtTime(structure, SAMPLE_DATA.part1.tournament.startTime, row.time);
  return {
    ...sampleRefField(row.sampleRef),
    handNumber: row.handNumber,
    kind: row.kind,
    text: row.text ?? '',
    isImportant: Boolean(row.isImportant),
    // A Draft is a hand that the player did not complete. P06 counts it as a hand "To complete".
    isDraft: Boolean(row.isDraft),
    isPositionToCalibrate: Boolean(row.isPositionToCalibrate),
    isToParse: Boolean(row.isToParse),
    context: {
      time: row.time,
      level: level.id,
      blinds: blindsOf(level),
      heroPosition: row.position,
      isPositionToCalibrate: Boolean(row.isPositionToCalibrate),
      chips: chipsAt(snapshots, row.time),
    },
  };
}

/** The chips of the last snapshot at or before a time. */
function chipsAt(snapshots, time) {
  const minutes = minutesOf(time);
  const earlier = snapshots.filter((snapshot) => minutesOf(snapshot.time) <= minutes);
  return earlier.length > 0 ? earlier[earlier.length - 1].chips : null;
}
