/**
 * The transitions of the controls of P18 (Tournament review) and P19 (Result
 * card): "Generate review", "Generate message", "Retry", "Regenerate", the
 * rating, the entries between P18, P19, and P08, a saved stage review (P18-J),
 * and the back control. Each function gets the state and gives a new state.
 *
 * Test tasks (Part 3, section 5.2, G1): a player who leaves P18 or P19 with the
 * back control while the AI part waits gives the event TOURNAMENT_REVIEW_LEFT
 * (T16) or RESULT_CARD_LEFT (T17). A key hand, "Result card", and "Tournament
 * review" do not stop the task: the request continues (M6-04-R4, M6-07-R9).
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { aiRequestInput, goBack, isRouteAvailable, navigateTo, reportEvent } from './app-state.js';
import { createRoute, currentRoute, routesEqual } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { isPostResultPending, POST_RESULT_KIND, ratePostResult, startPostResult } from './post-tournament-ai.js';
import { endedTournamentOf, readPostTournamentParam, resultCardRoute, tournamentReviewRoute } from './post-tournament-route.js';
import { replaceTournament } from './tournaments.js';

/**
 * Gives the ended tournament of the current route of P18 or P19.
 * @param {object} state - the state
 * @returns {object | null} the tournament, or null if it does not exist or is not ended
 */
export function routeEndedTournament(state) {
  const { tournamentId } = readPostTournamentParam(currentRoute(state.trail).param);
  return endedTournamentOf(state.data, tournamentId);
}

/**
 * "Generate review", "Retry", or "Regenerate" of P18: a new request of the AI summary (M6-04-R4, R10).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function requestTournamentSummary(state, nowMs) {
  return startRequest(state, POST_RESULT_KIND.SUMMARY, nowMs);
}

/**
 * "Generate message", "Retry", or "Regenerate" of P19: a new request of the message (M6-07-R1, R9, R10).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function requestPostMessage(state, nowMs) {
  return startRequest(state, POST_RESULT_KIND.MESSAGE, nowMs);
}

/**
 * The one-tap rating of the AI summary (P18) or of the message (P19).
 * @param {object} state - the state
 * @param {string} kind - a POST_RESULT_KIND value
 * @param {string} rating - a RATING value
 * @returns {object} the new state
 */
export function ratePostTournamentResult(state, kind, rating) {
  const tournament = routeEndedTournament(state);
  if (!tournament) {
    return state;
  }
  const next = ratePostResult(tournament, kind, rating);
  return next === tournament ? state : { ...state, data: replaceTournament(state.data, next) };
}

/**
 * "Result card" in the header of P18: P19 of the same tournament (M6-04-R12).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openResultCard(state) {
  const tournament = routeEndedTournament(state);
  return tournament ? navigateTo(state, resultCardRoute(tournament.id)) : state;
}

/**
 * "Tournament review" of P19: P18 of the same tournament (M6-05-R8).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openTournamentReview(state) {
  const tournament = routeEndedTournament(state);
  return tournament ? navigateTo(state, tournamentReviewRoute(tournament.id)) : state;
}

/**
 * A row of a saved stage review on P18: the review as a page that the player cannot change (P18-J, M6-04-R11).
 * @param {object} state - the state
 * @param {string} reviewId - the ID of the review
 * @returns {object} the new state
 */
export function openSavedStageReview(state, reviewId) {
  const tournament = routeEndedTournament(state);
  if (!tournament) {
    return state;
  }
  const route = tournamentReviewRoute(tournament.id, reviewId);
  return isRouteAvailable(state, route) ? navigateTo(state, route) : state;
}

/**
 * A row of a key hand on P18 or P19: P08 of the hand (M6-04-R2, M6-05-R2).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state; the same state if P08 cannot show the hand
 */
export function openPostKeyHand(state, recordId) {
  const route = createRoute(PAGE_ID.HAND_DETAIL, recordId);
  return isRouteAvailable(state, route) ? navigateTo(state, route) : state;
}

/**
 * The back control of P18 (or of an opened stage review, P18-J).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveTournamentReview(state, nowMs) {
  const { tournamentId, reviewId } = readPostTournamentParam(currentRoute(state.trail).param);
  if (reviewId) {
    // A saved stage review goes back to P18 of its tournament, also when the state list opened it (P18-J).
    const parent = tournamentReviewRoute(tournamentId);
    const previous = state.trail.length > 1 ? state.trail[state.trail.length - 2] : null;
    return routesEqual(previous, parent) ? goBack(state) : navigateTo(goBack(state), parent);
  }
  return reportLeft(state, goBack(state), POST_RESULT_KIND.SUMMARY, APP_EVENT.TOURNAMENT_REVIEW_LEFT, nowMs);
}

/**
 * The back control of P19.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveResultCard(state, nowMs) {
  return reportLeft(state, goBack(state), POST_RESULT_KIND.MESSAGE, APP_EVENT.RESULT_CARD_LEFT, nowMs);
}

// ---- Helpers ---------------------------------------------------------------

function startRequest(state, kind, nowMs) {
  const tournament = routeEndedTournament(state);
  if (!tournament) {
    return state;
  }
  const next = startPostResult(tournament, kind, aiRequestInput(state, nowMs));
  return { ...state, data: replaceTournament(state.data, next) };
}

function reportLeft(before, after, kind, eventType, nowMs) {
  const tournament = routeEndedTournament(before);
  if (after === before || !tournament || !isPostResultPending(tournament, kind)) {
    return after;
  }
  return reportEvent(after, createAppEvent(eventType, { text: '' }), nowMs);
}
