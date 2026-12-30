/**
 * The AI hand reviews of a tournament ("Poker PRD Part 3", M6-01): the data
 * of the page P11 and of the key "AI review" of P08. All functions are pure.
 *
 * The tournament keeps one entry for each hand in "handReviews", by the
 * internal number of the hand: { request, review }
 * - request: the last request of the player (ai-request.js), or null.
 * - review: the newest review, or null: { generatedAt, recordSignature, rating }.
 *   The App keeps only the newest review (M6-01-R14). "recordSignature" tells
 *   if the record changed after the review (P11-H). "rating" is the one-tap
 *   rating, or null (M6-01-R15).
 *
 * The text of a review is the sample text of the drafts (sample-data/part3.js):
 * the hands 19 and 26. A different hand gets a line of the prototype.
 *
 * Rules: the App makes a review only at a tap of the player (M6-01-R9, P3-C11).
 * A record with no hole cards and no actions gets no review (M6-01-R8). A hand
 * with missing items waits for the player (M6-01-R12, R23): the request then has
 * the status "missingItems", and P11 lists the items. The
 * App saves the review and its time in the hand; P11 shows it again with no
 * new request (M6-01-R9). After a change of the record, P11 shows "Record
 * changed", and the App does not make a new review by itself (M6-01-R14).
 */
import {
  advanceAiRequest, AI_REQUEST_STATUS, createAiRequest, createMissingItemsRequest, isAiRequestPending, isOptionalRating,
  isRating, isValidAiRequest,
} from './ai-request.js';
import { typedStartChipsOf } from './chip-balance.js';
import { AI_RESULT } from './conditions.js';
import { isObject } from './data-utils.js';
import { editsOf } from './hand-record.js';
import { knownMissingItemsOf } from './missing-information.js';
import { hasContent } from './record-facts.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { clockTimeText } from './structure.js';
import { findRecord } from './tournament.js';

/** The start chips that the player left empty, in the signature of a record. No typed value gives null. */
const EMPTY_START_CHIPS = 'empty';

/** The three states of the key "AI review" of P08 (M6-01-R11; drafts P08-A, P11-J, P11-K). */
export const REVIEW_KEY_STATE = Object.freeze({ NONE: 'none', IN_PROGRESS: 'inProgress', READY: 'ready' });

/**
 * Gives the entry of a hand.
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the hand
 * @returns {{ request: object | null, review: object | null } | null} the entry, or null if the hand has none
 */
export function handReviewOf(tournament, recordId) {
  const reviews = reviewsOf(tournament);
  return reviews[String(recordId)] ?? null;
}

/**
 * Tells if the App can review a record: it has hole cards or actions (M6-01-R8). A hand that is
 * not recorded has neither.
 * @param {object} record - the record
 * @returns {boolean} true if the record has content
 */
export function canReviewRecord(record) {
  return hasContent(record);
}

/**
 * Gives the signature of the parts of a record that a review uses: the text, the changes of the player, and the
 * context (M6-01-R2). A different signature after the review means "Record changed" (M6-01-R14).
 * @param {object} record - the record
 * @returns {string} the signature
 */
export function recordSignature(record) {
  const { context } = record;
  const blinds = context.blinds ?? {};
  return JSON.stringify([
    record.text ?? '',
    editsOf(record),
    context.level ?? null,
    blinds.smallBlind ?? null,
    blinds.bigBlind ?? null,
    blinds.ante ?? null,
    context.heroPosition ?? null,
    context.playerCount ?? null,
    startChipsSignature(record),
  ]);
}

/** An empty value of the player is a change: the App then has no start chips for the hand (M4-08-R11). */
function startChipsSignature(record) {
  const typed = typedStartChipsOf(record);
  return typed ? typed.chips ?? EMPTY_START_CHIPS : null;
}

/**
 * Starts a review of a hand after a tap of the player: "AI review" on P08, "Retry", or "Review again". The
 * entry loses its earlier review: the App keeps only the newest one (M6-01-R14). With a missing item, the App starts no
 * review, and an earlier review stays (M6-01-R23).
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the hand
 * @param {{ nowMs: number, isNetworkOn: boolean, outcome: string, waitMs?: number }} input - the time of the
 *   tap, the condition "Network", and the value of the condition "AI result"
 * @returns {object} the new tournament; the same tournament if the record does not exist
 */
export function startHandReview(tournament, recordId, { nowMs, isNetworkOn, outcome, waitMs }) {
  const record = findRecord(tournament, recordId);
  if (!record) {
    return tournament;
  }
  if (knownMissingItemsOf(record).length > 0) {
    return withEntry(tournament, recordId, {
      request: createMissingItemsRequest(nowMs),
      review: handReviewOf(tournament, recordId)?.review ?? null,
    });
  }
  const hasEnoughData = canReviewRecord(record) && outcome !== AI_RESULT.NOT_ENOUGH_DATA;
  const request = createAiRequest({ nowMs, isNetworkOn, hasEnoughData, waitMs });
  return withEntry(tournament, recordId, { request, review: null });
}

/**
 * Removes the request of a hand with missing items ("Cancel" on P11-O). An earlier review stays.
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new tournament; the same tournament if the request does not wait for missing items
 */
export function cancelMissingItemsRequest(tournament, recordId) {
  const entry = handReviewOf(tournament, recordId);
  return isWaitingForItems(entry) ? withEntry(tournament, recordId, { ...entry, request: null }) : tournament;
}

/**
 * Tells if a request waits for the missing items of its hand.
 * @param {object | null} entry - the entry of the hand
 * @returns {boolean} true for the state P11-O
 */
export function isWaitingForItems(entry) {
  return Boolean(entry && entry.request) && entry.request.status === AI_REQUEST_STATUS.MISSING_ITEMS;
}

/**
 * Tells if P08 must start a request when the player opens P11: the hand has no review, and no request waits.
 * @param {object | null} entry - the entry of the hand
 * @returns {boolean} true if a new request is necessary
 */
export function needsNewRequest(entry) {
  return !entry || (!entry.review && !isAiRequestPending(entry.request));
}

/**
 * Keeps the requests of the hand reviews current (ai-request.js). A request that ends with a result saves the
 * review and the time in the hand (M6-01-R9). If the parse of a hand shows a missing item, the App makes no review
 * (M6-01-R12).
 * @param {object} tournament - the tournament
 * @param {{ nowMs: number, isNetworkOn: boolean, outcome: string }} input - the present time and the conditions
 * @returns {object} the new tournament; the same tournament if nothing changed
 */
export function advanceHandReviews(tournament, input) {
  const reviews = reviewsOf(tournament);
  let changed = null;
  for (const [key, entry] of Object.entries(reviews)) {
    if (!isAiRequestPending(entry.request)) {
      continue;
    }
    const record = findRecord(tournament, Number(key));
    const hasMissingItem = record !== null && knownMissingItemsOf(record).length > 0;
    const request = hasMissingItem ? createMissingItemsRequest(input.nowMs) : advanceAiRequest(entry.request, input);
    if (request === entry.request) {
      continue;
    }
    changed = changed ?? { ...reviews };
    changed[key] = { request, review: reviewAfter(request, record) };
  }
  return changed ? { ...tournament, handReviews: changed } : tournament;
}

/**
 * Saves the one-tap rating of the review of a hand. A second tap on a different value changes it (M6-01-A10).
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the hand
 * @param {string} rating - a RATING value
 * @returns {object} the new tournament; the same tournament if the hand has no review or the value is not known
 */
export function rateHandReview(tournament, recordId, rating) {
  const entry = handReviewOf(tournament, recordId);
  if (!entry || !entry.review || !isRating(rating)) {
    return tournament;
  }
  return withEntry(tournament, recordId, { ...entry, review: { ...entry.review, rating } });
}

/**
 * Gives the state of the key "AI review" of P08 (M6-01-R11): no review, a review in progress, or a review that
 * is ready. After a failure or a time-out, the key has no review again (M6-01-R22).
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the hand
 * @returns {string} a REVIEW_KEY_STATE value
 */
export function reviewKeyState(tournament, recordId) {
  const entry = handReviewOf(tournament, recordId);
  if (!entry) {
    return REVIEW_KEY_STATE.NONE;
  }
  if (isAiRequestPending(entry.request)) {
    return REVIEW_KEY_STATE.IN_PROGRESS;
  }
  return entry.review ? REVIEW_KEY_STATE.READY : REVIEW_KEY_STATE.NONE;
}

/**
 * Tells if the record changed after its review (M6-01-R14, P11-H).
 * @param {object | null} entry - the entry of the hand
 * @param {object} record - the record now
 * @returns {boolean} true if the review is for an earlier record
 */
export function isRecordChanged(entry, record) {
  return Boolean(entry && entry.review) && entry.review.recordSignature !== recordSignature(record);
}

/**
 * Finds the sample review of a record: the drafts give the reviews of the hands 19 and 26.
 * @param {object} record - the record
 * @param {object[]} [samples] - the sample reviews
 * @returns {object | null} the sample, or null if the prototype has no sample review for this hand
 */
export function sampleHandReview(record, samples = SAMPLE_DATA.part3.aiReviews.hands) {
  return samples.find((sample) => sample.recordId === record.id && sample.text === record.text) ?? null;
}

/**
 * Makes sure that the hand reviews from the browser storage have the expected shape.
 * @param {unknown} value - the value of "handReviews", or undefined for a tournament that has none
 * @returns {boolean} true if the value can be used
 */
export function isValidHandReviews(value) {
  if (value === undefined) {
    return true;
  }
  return isObject(value) && Object.entries(value).every(([key, entry]) => /^\d+$/.test(key) && isValidEntry(entry));
}

// ---- Helpers ---------------------------------------------------------------

function reviewsOf(tournament) {
  return isObject(tournament.handReviews) ? tournament.handReviews : {};
}

function withEntry(tournament, recordId, entry) {
  return { ...tournament, handReviews: { ...reviewsOf(tournament), [String(recordId)]: entry } };
}

/** The review after a request: a result saves the review of the record now (M6-01-R9). */
function reviewAfter(request, record) {
  if (request.status !== AI_REQUEST_STATUS.READY || !record) {
    return null;
  }
  return { generatedAt: clockTimeText(request.completedAtMs), recordSignature: recordSignature(record), rating: null };
}

function isValidEntry(entry) {
  if (!isObject(entry) || !(entry.request === null || isValidAiRequest(entry.request))) {
    return false;
  }
  const { review } = entry;
  return (
    review === null ||
    (isObject(review) && typeof review.generatedAt === 'string' && typeof review.recordSignature === 'string' &&
      isOptionalRating(review.rating))
  );
}
