/**
 * The state transitions of the page P11 (AI hand review) and of its entry
 * "AI review" on P08. All functions are pure: each takes the state of the
 * prototype and returns a new state. The page code counts each tap as a user
 * action before it calls them.
 *
 * Sources: "Poker PRD Part 3", M6-01-R1, R8 to R17, R22, the drafts
 * P11-ai-hand-review-v2-1 to -4, and the interruption table of section 5.2
 * (T12): a player who leaves P11 before the review shows stops the test task.
 */
import { isAiRequestPending } from './ai-request.js';
import { APP_EVENT, createAppEvent } from './app-events.js';
import { aiRequestInput, goBack, navigateTo, openRecordInput, reportEvent, returnToLiveMain } from './app-state.js';
import { handReviewOf, needsNewRequest, rateHandReview, startHandReview } from './hand-review.js';
import { createRoute, currentRoute, popRoute, previousRoute, pushRoute, routesEqual } from './navigation.js';
import { PAGE_ID } from './page-map.js';

/**
 * Opens P11 for a hand that is over: "AI review" on P08, or "Hand is over" in the question (M6-01-R1, R21).
 * A hand with no review gets a new request (M6-01-R9): the wait shows (P11-A). A saved review shows at once,
 * with no new request; a review that waits shows the wait.
 * @param {object} state - the state
 * @param {number} handNumber - the number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state, with P11
 */
export function openHandReview(state, handNumber, nowMs) {
  const { tournament } = state.data;
  const entry = handReviewOf(tournament, handNumber);
  const started = needsNewRequest(entry)
    ? { ...state, data: { ...state.data, tournament: startHandReview(tournament, handNumber, aiRequestInput(state, nowMs)) } }
    : state;
  return navigateTo(started, createRoute(PAGE_ID.AI_HAND_REVIEW, handNumber));
}

/**
 * "Retry" after a failure or a time-out (M6-01-R13, R22), or "Review again" after a change of the record
 * (M6-01-R14): a new request. The App keeps only the newest review.
 * @param {object} state - the state
 * @param {number} handNumber - the number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function requestNewHandReview(state, handNumber, nowMs) {
  const tournament = startHandReview(state.data.tournament, handNumber, aiRequestInput(state, nowMs));
  return { ...state, data: { ...state.data, tournament } };
}

/**
 * "Useful" or "Not useful" (M6-01-R15). One tap saves the rating; a tap on the other value changes it.
 * @param {object} state - the state
 * @param {number} handNumber - the number of the hand
 * @param {string} rating - a RATING value
 * @returns {object} the new state
 */
export function rateReviewOfHand(state, handNumber, rating) {
  return { ...state, data: { ...state.data, tournament: rateHandReview(state.data.tournament, handNumber, rating) } };
}

/**
 * "Complete" of "Not enough data" (P11-E, M6-01-R8): P07 opens with the text of the record.
 * @param {object} state - the state
 * @param {number} handNumber - the number of the hand
 * @returns {object} the new state; the same state if P07 cannot show
 */
export function completeFromReview(state, handNumber) {
  return openRecordInput(state, handNumber);
}

/**
 * "Back to hand" (M6-01-R17): P08 of the hand. If P11 came from P08, the trail goes back.
 * @param {object} state - the state
 * @param {number} handNumber - the number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function backToHand(state, handNumber, nowMs) {
  const detailRoute = createRoute(PAGE_ID.HAND_DETAIL, handNumber);
  const shown = routesEqual(previousRoute(state.trail), detailRoute)
    ? goBack(state)
    : { ...goBack(state), trail: pushRoute(popRoute(state.trail), detailRoute) };
  return reportLeft(state, shown, handNumber, nowMs);
}

/**
 * "Back to main screen" (M6-01-R17): P06, where the player continues to record. The review continues (M6-01-R10).
 * @param {object} state - the state
 * @param {number} handNumber - the number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function backToMainFromReview(state, handNumber, nowMs) {
  return reportLeft(state, returnToLiveMain(state), handNumber, nowMs);
}

/**
 * The back control of P11.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveHandReview(state, nowMs) {
  const handNumber = Number(currentRoute(state.trail).param);
  return reportLeft(state, goBack(state), handNumber, nowMs);
}

/** A player who leaves P11 while the review waits gives the event AI_REVIEW_LEFT (T12, abandon). */
function reportLeft(before, after, handNumber, nowMs) {
  const entry = handReviewOf(before.data.tournament, handNumber);
  if (after === before || !entry || !isAiRequestPending(entry.request)) {
    return after;
  }
  return reportEvent(after, createAppEvent(APP_EVENT.AI_REVIEW_LEFT, { handNumber, text: '' }), nowMs);
}
