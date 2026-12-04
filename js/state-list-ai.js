/**
 * The states of the pages P11 (AI hand review) and P12 (Stage review) for the
 * tool "State list": the 11 states of the drafts P11-ai-hand-review-v2-1 to -4
 * and the 12 states of the drafts P12-stage-review-v2-1 to -4 ("Poker PRD
 * Part 3", section 5.3). Each state is data (see state-list.js). A state of
 * P12 can also have "stageView": the page state of P12 (stage-view.js).
 *
 * The states put an AI result into the tournament: an entry of
 * "handReviews" (hand-review.js), or "stageReviews" and "stageRequest"
 * (stage-review.js). A request that waits in a listed state waits for one
 * minute, so the Human can compare it with its draft. In the App, the short
 * wait of the prototype is AI_WAIT_MS.
 *
 * The states P12-E (21:20, L14) and P12-L (19:16, L10) are at a later time of
 * the sample tournament. They use the records and the chip snapshots of the
 * situation "Ended" until that time (POKER-22, F10).
 */
import { AI_REQUEST_STATUS, RATING } from './ai-request.js';
import { notSyncedClock, sampleClock } from './clock.js';
import { CONDITION_ID, NETWORK } from './conditions.js';
import { deepCopy, deepFreeze } from './data-utils.js';
import { PANEL_KIND, REVIEW_TARGET } from './hand-detail-view.js';
import { recordSignature } from './hand-review.js';
import { createRoute } from './navigation.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { countRecords, createSessionData, sampleClockStats, SITUATION_ID } from './situations.js';
import { createStage, STAGE_KIND } from './stage-data.js';
import { blindsOf, findLevel, minutesOf } from './structure.js';
import { RECORD_KIND } from './tournament.js';
import { CLOCK_STATUS, TOURNAMENT_STATUS } from './tournament-status.js';

/** A request that waits in a listed state waits for one minute (see above). */
const LISTED_WAIT_MS = 60 * 1000;
const MS_PER_MINUTE = 60 * 1000;
const SAVED = SAMPLE_DATA.part3.aiReviews.savedStageReviews;
const HAND_19 = 19;
const HAND_26 = 26;
const HAND_27 = 27;

// ---- P11: hands and their reviews ------------------------------------------

/** The sample records of the situation "In progress", for the signatures of their reviews. */
const IN_PROGRESS_RECORDS = createSessionData(SITUATION_ID.IN_PROGRESS).tournament.records;

function sampleRecord(handNumber) {
  return IN_PROGRESS_RECORDS.find((record) => record.handNumber === handNumber);
}

function request(status) {
  const isPending = status === AI_REQUEST_STATUS.IN_PROGRESS || status === AI_REQUEST_STATUS.WAITING_NETWORK;
  return { status, waitMs: isPending ? LISTED_WAIT_MS : 0, endsAtMs: null, completedAtMs: isPending ? null : 0 };
}

/** The review of a sample hand at the time of its draft: P11-B (16:20) and P11-I (16:21). */
function readyEntry(handNumber, { rating = null, signature = recordSignature(sampleRecord(handNumber)) } = {}) {
  const sample = SAMPLE_DATA.part3.aiReviews.hands.find((candidate) => candidate.handNumber === handNumber);
  return { request: request(AI_REQUEST_STATUS.READY), review: { generatedAt: sample.generatedAt, recordSignature: signature, rating } };
}

function waitingEntry(status) {
  return { request: request(status), review: null };
}

function reviewChange(handNumber, entry) {
  return { path: `tournament.handReviews.${handNumber}`, value: entry };
}

/**
 * The question "Is this hand over?" (P11-C, M6-01-A15): the newest record is hand 28 "AKo r2.5bb BB c" with no
 * later record. After its save, the Button moved: Hero is in HJ. The test task "T12 with the question" uses it too.
 */
const HAND_28 = SAMPLE_DATA.part3.handOverQuestion;
export const HAND_28_QUESTION_CHANGES = deepFreeze([
  {
    path: 'tournament.records.27',
    value: {
      handNumber: HAND_28.handNumber,
      kind: RECORD_KIND.HAND,
      text: HAND_28.text,
      isImportant: false,
      isDraft: HAND_28.isDraft,
      isPositionToCalibrate: false,
      isToParse: false,
      context: {
        time: HAND_28.time,
        level: HAND_28.levelId,
        blinds: blindsOf(findLevel(SAMPLE_DATA.part1.structure, HAND_28.levelId)),
        heroPosition: HAND_28.position,
        isPositionToCalibrate: false,
        chips: SAMPLE_DATA.part1.heroChips,
      },
    },
  },
  { path: 'tournament.nextHandNumber', value: HAND_28.handNumber + 1 },
  { path: 'tournament.heroPosition', value: 'HJ' },
  { path: 'tournament.counts', value: { recorded: 24, skipped: 4, pending: 4 } },
]);

/** P11-H: the player corrected one action of hand 19 on P08 after the review: the bet of the turn. */
const HAND_19_CHANGED = Object.freeze({
  path: `tournament.records.${HAND_19 - 1}.edits`,
  value: { actions: { 'turn-0': { type: 'bet', chips: 3500 } }, readings: {}, cards: {}, result: null, net: null },
});

function p11State(stateId, name, route, { conditions = {}, changes = [], detail = null } = {}) {
  return { stateId, name, group: 'P11', route, situationId: SITUATION_ID.IN_PROGRESS, conditions, changes, detail };
}

const P11_HAND_19 = createRoute('P11', HAND_19);
const P08_HAND_19 = createRoute('P08', HAND_19);

const HAND_REVIEW_STATES = [
  p11State('P11-C', 'Before the review: is the hand over? (on P08)', createRoute('P08', HAND_28.handNumber), {
    changes: HAND_28_QUESTION_CHANGES,
    detail: { panel: { kind: PANEL_KIND.HAND_OVER, target: REVIEW_TARGET.AI_REVIEW } },
  }),
  p11State('P11-A', 'Wait: the review is in progress', P11_HAND_19, {
    changes: [reviewChange(HAND_19, waitingEntry(AI_REQUEST_STATUS.IN_PROGRESS))],
  }),
  p11State('P11-B', 'Result', P11_HAND_19, { changes: [reviewChange(HAND_19, readyEntry(HAND_19))] }),
  p11State('P11-D', 'No network: the request is kept', P11_HAND_19, {
    conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF },
    changes: [reviewChange(HAND_19, waitingEntry(AI_REQUEST_STATUS.WAITING_NETWORK))],
  }),
  p11State('P11-E', 'Not enough data', createRoute('P11', HAND_27), {
    changes: [reviewChange(HAND_27, waitingEntry(AI_REQUEST_STATUS.NOT_ENOUGH_DATA))],
  }),
  p11State('P11-F', 'Limit of the wait: timed out', P11_HAND_19, {
    changes: [reviewChange(HAND_19, waitingEntry(AI_REQUEST_STATUS.TIMED_OUT))],
  }),
  p11State('P11-G', 'Failure', P11_HAND_19, { changes: [reviewChange(HAND_19, waitingEntry(AI_REQUEST_STATUS.FAILED))] }),
  p11State('P11-H', 'The record changed', P11_HAND_19, {
    changes: [reviewChange(HAND_19, readyEntry(HAND_19)), HAND_19_CHANGED],
  }),
  p11State('P11-I', 'Result for a Draft, with a rating', createRoute('P11', HAND_26), {
    changes: [reviewChange(HAND_26, readyEntry(HAND_26, { rating: RATING.USEFUL }))],
  }),
  p11State('P11-J', 'Key on P08: review in progress', P08_HAND_19, {
    changes: [reviewChange(HAND_19, waitingEntry(AI_REQUEST_STATUS.IN_PROGRESS))],
  }),
  p11State('P11-K', 'Key on P08: review ready', P08_HAND_19, { changes: [reviewChange(HAND_19, readyEntry(HAND_19))] }),
];

// ---- P12: stages and their reviews -----------------------------------------

/** The default stage at the break after L6: since the first review of 15:30 (records after #13, snapshots after 2). */
const DEFAULT_BREAK_STAGE = createStage({
  kind: STAGE_KIND.SINCE_LAST_REVIEW,
  from: SAVED.first.generatedAt,
  fromHand: SAVED.first.basis.lastRecordHandNumber,
  fromSnapshot: SAVED.first.basis.snapshotCount,
});

function stageRequestChange(status) {
  return { path: 'tournament.stageRequest', value: { stage: DEFAULT_BREAK_STAGE, request: request(status) } };
}

function stageReviewsChange(...reviews) {
  return { path: 'tournament.stageReviews', value: reviews };
}

/**
 * P12-J: after the review of 17:06, one new record and one new chip snapshot. The new record is a past hand
 * after hand 27 (M4-10-R15); the new snapshot keeps 24,000 chips. The drafts give no values.
 */
const NEW_DATA_CHANGES = Object.freeze([
  stageReviewsChange(SAVED.first, SAVED.second),
  {
    path: 'tournament.records.27',
    value: {
      handNumber: 28,
      kind: RECORD_KIND.HAND,
      text: 'QQ r1k BTN c',
      isImportant: false,
      isDraft: false,
      isPositionToCalibrate: false,
      isToParse: false,
      isPastHand: true,
      afterHandNumber: 27,
      savedAt: '17:09',
      context: {
        time: '17:09',
        level: 'L5',
        blinds: blindsOf(findLevel(SAMPLE_DATA.part1.structure, 'L5')),
        heroPosition: null,
        isPositionToCalibrate: false,
        chips: null,
      },
    },
  },
  { path: 'tournament.nextHandNumber', value: 29 },
  { path: 'tournament.counts', value: { recorded: 24, skipped: 4, pending: 3 } },
  {
    path: 'tournament.chipSnapshots',
    insertAt: 4,
    value: {
      time: '17:10',
      levelId: 'L7',
      blinds: blindsOf(findLevel(SAMPLE_DATA.part1.structure, 'L7')),
      chips: 24000,
      isStartingChips: false,
      afterHandNumber: 28,
    },
  },
]);

/**
 * A later time of the sample tournament in progress (P12-E, P12-L): the records and the chip snapshots of the
 * situation "Ended" until that time, the clock and the Level of that time, and the saved stage reviews.
 */
function laterTournament({ time, structure, level, clock, chips, milestones, clockStats, stageReviews }) {
  const ended = createSessionData(SITUATION_ID.ENDED).tournament;
  const inProgress = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
  const isUntilTime = (itemTime) => minutesOf(itemTime) <= minutesOf(time);
  const records = ended.records.filter((record) => isUntilTime(record.context.time));
  return {
    ...ended,
    status: TOURNAMENT_STATUS.IN_PROGRESS,
    result: null,
    prize: null,
    endTime: null,
    structure: deepCopy(structure),
    level: level.id,
    blinds: blindsOf(level),
    clock,
    table: inProgress.table,
    heroPosition: 'CO',
    chips,
    chipSnapshots: ended.chipSnapshots.filter((snapshot) => isUntilTime(snapshot.time)),
    records,
    nextHandNumber: records.at(-1).handNumber + 1,
    counts: countRecords(records),
    milestones,
    clockStats,
    handReviews: {},
    stageReviews,
    stageRequest: null,
  };
}

/** P12-E: 21:20 in L14 with 10:00 left, after ITM at 21:10 (52 of 412 players left). */
function afterItmTournament() {
  const ended = createSessionData(SITUATION_ID.ENDED).tournament;
  return laterTournament({
    time: '21:20',
    structure: ended.structure,
    level: findLevel(ended.structure, 'L14'),
    clock: sampleClock(CLOCK_STATUS.RUNNING, 10 * MS_PER_MINUTE),
    chips: 150000,
    milestones: { ...SAMPLE_DATA.part1.milestones, inTheMoneyAt: '21:10', inTheMoneyLevelId: 'L14', isInTheMoneyEstimated: false },
    clockStats: sampleClockStats(SAMPLE_DATA.part3.clockSyncs.afterItm),
    stageReviews: [SAVED.first, SAVED.second],
  });
}

/** P12-L: 19:16; the structure in the App ended with L10 (SB-8). The last snapshot is 41,000 at 18:20. */
function structureEndedTournament() {
  const structure = SAMPLE_DATA.part1.structure;
  return laterTournament({
    time: '19:16',
    structure,
    level: findLevel(structure, 'L10'),
    clock: { ...notSyncedClock(), status: CLOCK_STATUS.STRUCTURE_ENDED },
    chips: 41000,
    milestones: { ...SAMPLE_DATA.part1.milestones },
    clockStats: sampleClockStats(SAMPLE_DATA.part3.clockSyncs.beforeHand19),
    stageReviews: [SAVED.first, SAVED.second, SAVED.levelTen],
  });
}

function p12State(stateId, name, options = {}) {
  const { route = createRoute('P12'), situationId = SITUATION_ID.BREAK, conditions = {}, changes = [], stageView = null } = options;
  return { stateId, name, group: 'P12', route, situationId, conditions, changes, stageView };
}

const SHEET_OPEN = Object.freeze({ selection: { kind: STAGE_KIND.SINCE_LAST_REVIEW, levelId: null }, isSheetOpen: true });

const STAGE_REVIEW_STATES = [
  p12State('P12-C', 'Data and the key "Generate review"'),
  p12State('P12-A', 'Data and wait', { changes: [stageRequestChange(AI_REQUEST_STATUS.IN_PROGRESS)] }),
  p12State('P12-B', 'AI summary and advice', { changes: [stageReviewsChange(SAVED.first, SAVED.second)] }),
  p12State('P12-D', 'Stage selection at the first break', { stageView: SHEET_OPEN }),
  p12State('P12-E', 'Stage selection: all options (21:20, L14)', {
    situationId: SITUATION_ID.IN_PROGRESS,
    changes: [{ path: 'tournament', value: afterItmTournament() }],
    stageView: { selection: { kind: STAGE_KIND.AFTER_ITM, levelId: null }, isSheetOpen: true },
  }),
  p12State('P12-F', 'Stage L4: not sufficient data', {
    stageView: { selection: { kind: STAGE_KIND.LEVEL, levelId: 'L4' }, isSheetOpen: false },
  }),
  p12State('P12-G', 'No network: the request is kept', {
    conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF },
    changes: [stageRequestChange(AI_REQUEST_STATUS.WAITING_NETWORK)],
  }),
  p12State('P12-H', 'Limit of the wait: timed out', { changes: [stageRequestChange(AI_REQUEST_STATUS.TIMED_OUT)] }),
  p12State('P12-I', 'Failure', { changes: [stageRequestChange(AI_REQUEST_STATUS.FAILED)] }),
  p12State('P12-J', 'Saved result with new data', { changes: NEW_DATA_CHANGES }),
  p12State('P12-K', 'An earlier review, opened', { route: createRoute('P12', SAVED.first.id) }),
  p12State('P12-L', 'Next level unknown, no chip snapshot (19:16, L10)', {
    situationId: SITUATION_ID.IN_PROGRESS,
    changes: [{ path: 'tournament', value: structureEndedTournament() }],
    stageView: { selection: { kind: STAGE_KIND.LEVEL, levelId: 'L10' }, isSheetOpen: false },
  }),
];

export const AI_REVIEW_STATES = deepFreeze([...HAND_REVIEW_STATES, ...STAGE_REVIEW_STATES]);
