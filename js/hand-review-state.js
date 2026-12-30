/**
 * The state transitions of the page P11 (AI hand review) and of its entry
 * "AI review" on P08. All functions are pure: each takes the state of the
 * prototype and returns a new state. The page code counts each tap as a user
 * action before it calls them.
 *
 * Sources: "Poker PRD Part 3", M6-01-R1, R8 to R17, R22, R23, the drafts
 * P11-ai-hand-review-v2-1 to -6, and the interruption table of section 5.2
 * (T12): a player who leaves P11 before the review shows stops the test task.
 */
import { isAiRequestPending } from './ai-request.js';
import { APP_EVENT, createAppEvent } from './app-events.js';
import { aiRequestInput, goBack, navigateTo, openLiveMain, reportEvent } from './app-state.js';
import {
  cancelMissingItemsRequest, handReviewOf, isWaitingForItems, needsNewRequest, rateHandReview, startHandReview,
} from './hand-review.js';
import { createRoute, currentRoute, popRoute, previousRoute, pushRoute, routesEqual } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { openRecordInput } from './quick-input-state.js';

/**
 * Opens P11 for a hand that is over: "AI review" on P08, or the last missing item in the pop-up (M6-01-R1, R23).
 * A hand with no review gets a new request (M6-01-R9): the wait shows (P11-A). A saved review shows at once,
 * with no new request; a review that waits shows the wait.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state, with P11
 */
export function openHandReview(state, recordId, nowMs) {
  const { tournament } = state.data;
  const entry = handReviewOf(tournament, recordId);
  const started = needsNewRequest(entry)
    ? { ...state, data: { ...state.data, tournament: startHandReview(tournament, recordId, aiRequestInput(state, nowMs)) } }
    : state;
  return navigateTo(started, createRoute(PAGE_ID.AI_HAND_REVIEW, recordId));
}

/**
 * "Retry" after a failure or a time-out (M6-01-R13, R22), or "Review again" after a change of the record
 * (M6-01-R14): a new request. The App keeps only the newest review.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function requestNewHandReview(state, recordId, nowMs) {
  const tournament = startHandReview(state.data.tournament, recordId, aiRequestInput(state, nowMs));
  return { ...state, data: { ...state.data, tournament } };
}

/**
 * "Useful" or "Not useful" (M6-01-R15). One tap saves the rating; a tap on the other value changes it.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} rating - a RATING value
 * @returns {object} the new state
 */
export function rateReviewOfHand(state, recordId, rating) {
  return { ...state, data: { ...state.data, tournament: rateHandReview(state.data.tournament, recordId, rating) } };
}

/**
 * "Complete" of "Not enough data" (P11-E, M6-01-R8): P06 opens with the text of the record.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state; the same state if P06 cannot show
 */
export function completeFromReview(state, recordId) {
  return openRecordInput(state, recordId);
}

/**
 * "Cancel" of the missing items on P11 (P11-O): the App makes no review, and P08 of the hand shows.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function cancelReviewItems(state, recordId, nowMs) {
  const left = backToHand(state, recordId, nowMs);
  return { ...left, data: { ...left.data, tournament: cancelMissingItemsRequest(left.data.tournament, recordId) } };
}

/**
 * "Back to hand" (M6-01-R17): P08 of the hand. If P11 came from P08, the trail goes back.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function backToHand(state, recordId, nowMs) {
  const detailRoute = createRoute(PAGE_ID.HAND_DETAIL, recordId);
  const shown = routesEqual(previousRoute(state.trail), detailRoute)
    ? goBack(state)
    : { ...goBack(state), trail: pushRoute(popRoute(state.trail), detailRoute) };
  return reportLeft(state, shown, recordId, nowMs);
}

/**
 * "Back to quick input" (M6-01-R17): P06, where the player continues to record. The review continues (M6-01-R10).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function backToMainFromReview(state, recordId, nowMs) {
  return reportLeft(state, openLiveMain(state), recordId, nowMs);
}

/**
 * The back control of P11.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveHandReview(state, nowMs) {
  const recordId = Number(currentRoute(state.trail).param);
  return reportLeft(state, goBack(state), recordId, nowMs);
}

/** A player who leaves P11 while the review waits, for its result or for missing items, gives the event AI_REVIEW_LEFT (T12, abandon). */
function reportLeft(before, after, recordId, nowMs) {
  const entry = handReviewOf(before.data.tournament, recordId);
  if (after === before || !entry || !(isAiRequestPending(entry.request) || isWaitingForItems(entry))) {
    return after;
  }
  return reportEvent(after, createAppEvent(APP_EVENT.AI_REVIEW_LEFT, { recordId, text: '' }), nowMs);
}
