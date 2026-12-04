/**
 * The stage reviews of a tournament ("Poker PRD Part 3", M6-02 and M6-03):
 * the saved reviews, the request of a new review, and the review that P12
 * shows for a stage. All functions are pure.
 *
 * The tournament keeps:
 * - stageReviews: the saved reviews, the oldest first (M6-02-R15). A saved
 *   review keeps its stage (closed at the time of the generation), the time,
 *   the Levels, the key of the clock item, the "basis" (the newest hand
 *   number and the number of snapshots, for "New data"), the next Level and
 *   the chips (M6-03-R3, R4), the last snapshot (M6-03-R9), the conditions
 *   (M6-02-R8), the AI content, and the rating (M6-02-R16).
 * - stageRequest: the request of the player, or null: { stage, request }.
 *   Only one request waits at a time.
 *
 * Rules: the App makes the AI summary and the advice only at a tap of the
 * player (M6-02-R12, P3-C11). A stage with no hand with content gets no AI
 * part (M6-02-R11, M6-03-R11). A saved review shows again with no new
 * request. After new records or snapshots, P12 shows "New data" with
 * "Regenerate" (M6-02-R12). The AI content is the sample text of the drafts
 * (sample-data/part3.js); a stage with no sample gets a line of the prototype.
 */
import {
  advanceAiRequest, AI_REQUEST_STATUS, createAiRequest, isAiRequestPending, isOptionalRating, isRating, isValidAiRequest,
} from './ai-request.js';
import { snapshotBigBlind } from './chips.js';
import { AI_RESULT } from './conditions.js';
import { deepCopy, isObject } from './data-utils.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { buildStageData, createStage, currentItemKey, isSameStage, STAGE_KIND, timedStageOf } from './stage-data.js';
import { conditionLines, levelsText, STAGE_REVIEW_TEXT } from './stage-review-labels.js';
import { clockTimeText } from './structure.js';

/** The default selection of P12: the stage since the last review (M6-02-R2). */
export const DEFAULT_STAGE_SELECTION = Object.freeze({ kind: STAGE_KIND.SINCE_LAST_REVIEW, levelId: null });

/** The limit of each stage review (M6-02-R8). A review with no sample content has only this limit. */
export const DEFAULT_STAGE_LIMITS = Object.freeze([STAGE_REVIEW_TEXT.NO_RECORD_LIMIT]);

/**
 * Gives the saved reviews of a tournament, the oldest first.
 * @param {object} tournament - the tournament
 * @returns {object[]} the saved reviews
 */
export function savedReviewsOf(tournament) {
  return Array.isArray(tournament.stageReviews) ? tournament.stageReviews : [];
}

/**
 * Finds a saved review.
 * @param {object} tournament - the tournament
 * @param {string} reviewId - the ID of the review
 * @returns {object | null} the review, or null
 */
export function findSavedReview(tournament, reviewId) {
  return savedReviewsOf(tournament).find((review) => review.id === reviewId) ?? null;
}

/**
 * Gives the focus of P12 for a selection: the stage of the data and of a new request, the saved review that
 * the page shows, and the time of the review at the start of the stage.
 *
 * "Since last review" (M6-02-R2): the stage starts after the newest review, or at the start of the tournament.
 * A review of this stage that the player made at the current Level or break shows again (P12-B, P12-J): the
 * stage then starts where that review started.
 * @param {object} tournament - the tournament
 * @param {{ kind: string, levelId: string | null }} selection - the selection of the page
 * @returns {{ stage: object, shownReview: object | null, reviewTime: string | null } | null} the focus; null if the
 *   stage is not available now
 */
export function stageFocus(tournament, selection) {
  if (selection.kind === STAGE_KIND.SINCE_LAST_REVIEW) {
    return sinceLastReviewFocus(tournament);
  }
  const stage = timedStageOf(tournament, selection);
  if (!stage) {
    return null;
  }
  const shownReview = savedReviewsOf(tournament).filter((review) => isSameStage(review.stage, stage)).at(-1) ?? null;
  return { stage, shownReview, reviewTime: null };
}

/**
 * Counts the data that are new after a saved review (M6-02-R12): records with a higher hand number, and more snapshots.
 * @param {object} tournament - the tournament
 * @param {object} review - the saved review
 * @returns {{ records: number, snapshots: number, hasNewData: boolean }} the counts
 */
export function newDataOf(tournament, review) {
  const records = tournament.records.filter((record) => record.handNumber > review.basis.lastHandNumber).length;
  const snapshotCount = Array.isArray(tournament.chipSnapshots) ? tournament.chipSnapshots.length : 0;
  const snapshots = Math.max(0, snapshotCount - review.basis.snapshotCount);
  return { records, snapshots, hasNewData: records + snapshots > 0 };
}

/**
 * Tells if a stage has the data for an AI summary: a hand with content (M6-02-R11). The condition "AI result"
 * can also say that the data are not sufficient.
 * @param {object} data - the data of the stage (buildStageData)
 * @param {string} outcome - the value of the condition "AI result"
 * @returns {boolean} true if the App can make a summary
 */
export function hasEnoughStageData(data, outcome) {
  return data.counts.hands > 0 && outcome !== AI_RESULT.NOT_ENOUGH_DATA;
}

/**
 * Gives the request of a stage, if the request of the tournament is for this stage.
 * @param {object} tournament - the tournament
 * @param {object} stage - the stage
 * @returns {object | null} the request (ai-request.js), or null
 */
export function stageRequestFor(tournament, stage) {
  const pending = isObject(tournament.stageRequest) ? tournament.stageRequest : null;
  return pending && isSameStage(pending.stage, stage) ? pending.request : null;
}

/**
 * Starts a stage review after a tap: "Generate review", "Regenerate", or "Retry". It replaces a request of a
 * different stage.
 * @param {object} tournament - the tournament
 * @param {object} stage - the stage
 * @param {{ nowMs: number, isNetworkOn: boolean, outcome: string, waitMs?: number }} input - the time of the
 *   tap and the conditions
 * @returns {object} the new tournament
 */
export function startStageReview(tournament, stage, { nowMs, isNetworkOn, outcome, waitMs }) {
  const hasEnoughData = hasEnoughStageData(buildStageData(tournament, stage), outcome);
  const request = createAiRequest({ nowMs, isNetworkOn, hasEnoughData, waitMs });
  return { ...tournament, stageRequest: { stage: { ...stage }, request } };
}

/**
 * Keeps the request of a stage review current (ai-request.js). A request that ends with a result saves the
 * review with the data of now (M6-02-R15), and the request goes.
 * @param {object} tournament - the tournament
 * @param {{ nowMs: number, isNetworkOn: boolean, outcome: string }} input - the present time and the conditions
 * @returns {object} the new tournament; the same tournament if nothing changed
 */
export function advanceStageRequest(tournament, input) {
  const pending = isObject(tournament.stageRequest) ? tournament.stageRequest : null;
  if (!pending || !isAiRequestPending(pending.request)) {
    return tournament;
  }
  const request = advanceAiRequest(pending.request, input);
  if (request === pending.request) {
    return tournament;
  }
  if (request.status !== AI_REQUEST_STATUS.READY) {
    return { ...tournament, stageRequest: { ...pending, request } };
  }
  const review = makeSavedReview(tournament, pending.stage, request.completedAtMs);
  return { ...tournament, stageReviews: [...savedReviewsOf(tournament), review], stageRequest: null };
}

/**
 * Saves the one-tap rating of a saved review (M6-02-R16). The player can change it.
 * @param {object} tournament - the tournament
 * @param {string} reviewId - the ID of the review
 * @param {string} rating - a RATING value
 * @returns {object} the new tournament; the same tournament if the review does not exist or the value is not known
 */
export function rateStageReview(tournament, reviewId, rating) {
  if (!isRating(rating) || !findSavedReview(tournament, reviewId)) {
    return tournament;
  }
  const stageReviews = savedReviewsOf(tournament).map((review) => (review.id === reviewId ? { ...review, rating } : review));
  return { ...tournament, stageReviews };
}

/**
 * Makes sure that the stage reviews from the browser storage have the expected shape.
 * @param {unknown} reviews - the value of "stageReviews", or undefined
 * @param {unknown} request - the value of "stageRequest", or undefined
 * @returns {boolean} true if the values can be used
 */
export function isValidStageReviewData(reviews, request) {
  const areReviewsValid = reviews === undefined || (Array.isArray(reviews) && reviews.every(isValidSavedReview));
  const isRequestValid =
    request === undefined || request === null || (isObject(request) && isValidStage(request.stage) && isValidAiRequest(request.request));
  return areReviewsValid && isRequestValid;
}

// ---- Helpers ---------------------------------------------------------------

function sinceLastReviewFocus(tournament) {
  const newest = savedReviewsOf(tournament).at(-1) ?? null;
  const kind = STAGE_KIND.SINCE_LAST_REVIEW;
  if (newest && newest.stage.kind === kind && newest.itemKey === currentItemKey(tournament)) {
    const { from, fromHand, fromSnapshot } = newest.stage;
    const stage = createStage({ kind, from, fromHand, fromSnapshot });
    return { stage, shownReview: newest, reviewTime: fromHand === null ? null : from };
  }
  if (!newest) {
    return { stage: createStage({ kind, from: tournament.startTime }), shownReview: null, reviewTime: null };
  }
  const stage = createStage({
    kind,
    from: newest.generatedAt,
    fromHand: newest.basis.lastRecordHandNumber ?? newest.basis.lastHandNumber,
    fromSnapshot: newest.basis.snapshotCount,
  });
  return { stage, shownReview: null, reviewTime: newest.generatedAt };
}

/**
 * Makes a saved review at the end of a request. An open stage ("to now") closes at the time of the review and at
 * the last record and snapshot of now.
 */
function makeSavedReview(tournament, stage, completedAtMs) {
  const generatedAt = clockTimeText(completedAtMs);
  const data = buildStageData(tournament, stage);
  const allSnapshots = Array.isArray(tournament.chipSnapshots) ? tournament.chipSnapshots : [];
  const lastRecord = tournament.records.at(-1) ?? null;
  const closed =
    stage.to === null
      ? { ...stage, to: generatedAt, toHand: lastRecord ? lastRecord.handNumber : null, toSnapshot: allSnapshots.length }
      : { ...stage };
  const levels = levelsText(data.levels);
  const lastSnapshot = allSnapshots.at(-1) ?? null;
  const hasPlayers = data.stats && Number.isInteger(data.stats.playersLeft);
  const players = hasPlayers ? { playersLeft: data.stats.playersLeft, time: syncTimeOf(data.stats) } : null;
  return {
    id: nextReviewId(tournament),
    stage: closed,
    levelsText: levels,
    generatedAt,
    itemKey: currentItemKey(tournament),
    basis: {
      lastHandNumber: tournament.records.reduce((highest, record) => Math.max(highest, record.handNumber), 0),
      lastRecordHandNumber: lastRecord ? lastRecord.handNumber : null,
      snapshotCount: allSnapshots.length,
    },
    nextLevel: data.nextLevel
      ? { levelId: data.nextLevel.level.id, blinds: blindsOfLevel(data.nextLevel.level), chips: data.nextLevel.chips }
      : null,
    lastSnapshot: lastSnapshot
      ? { time: lastSnapshot.time, chips: lastSnapshot.chips, bigBlind: snapshotBigBlind(lastSnapshot, tournament.structure) }
      : null,
    stageSnapshotCount: data.snapshots.length,
    conditions: conditionLines(data.counts, data.snapshots.length, players),
    content: sampleContentOf(`${stage.from}|${levels}`),
    rating: null,
  };
}

/**
 * The clock time of the last clock sync: the time of a sample, or the time stamp of a sync on P04.
 * @param {object} stats - the values of the last clock sync
 * @returns {string | null} the clock time
 */
export function syncTimeOf(stats) {
  if (typeof stats.time === 'string') {
    return stats.time;
  }
  return Number.isFinite(stats.atMs) ? clockTimeText(stats.atMs) : null;
}

function blindsOfLevel(level) {
  return { smallBlind: level.smallBlind, bigBlind: level.bigBlind, ante: level.ante };
}

/** The AI content of the drafts for a stage with the same start and the same Levels, or null. */
function sampleContentOf(key) {
  const sample = SAMPLE_DATA.part3.aiReviews.stageTexts.find((candidate) => candidate.key === key);
  return sample ? deepCopy({ summary: sample.summary, advice: sample.advice, limits: sample.limits }) : null;
}

function nextReviewId(tournament) {
  const numbers = savedReviewsOf(tournament).map((review) => Number(/^review-(\d+)$/.exec(review.id)?.[1] ?? 0));
  return `review-${Math.max(0, ...numbers) + 1}`;
}

function isValidStage(stage) {
  return isObject(stage) && Object.values(STAGE_KIND).includes(stage.kind) && typeof stage.from === 'string';
}

function isValidSavedReview(review) {
  return (
    isObject(review) &&
    typeof review.id === 'string' &&
    isValidStage(review.stage) &&
    typeof review.generatedAt === 'string' &&
    typeof review.levelsText === 'string' &&
    isObject(review.basis) &&
    Number.isFinite(review.basis.lastHandNumber) &&
    Number.isFinite(review.basis.snapshotCount) &&
    Array.isArray(review.conditions) &&
    isOptionalRating(review.rating)
  );
}
