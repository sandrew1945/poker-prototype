/**
 * The transitions of the controls of P18 (Tournament review) and P19 (Result
 * card): "Generate review", "Generate message", "Retry", "Regenerate", the
 * text of the message with "Copy" and "Generate again", the
 * rating, the entries between P18, P19, and P08, a saved stage review (P18-P),
 * and the back control. Each function gets the state and gives a new state.
 *
 * Test tasks (Part 3, section 5.2, G1): a player who leaves P18 or P19 with the
 * back control while the AI part waits gives the event TOURNAMENT_REVIEW_LEFT
 * (T16) or RESULT_CARD_LEFT (T17). A key hand, "Result card", and "Tournament
 * review" do not stop the task: the request continues (M6-04-R4, M6-07-R9).
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { aiRequestInput, goBack, isRouteAvailable, navigateTo, registerKeyPress, reportEvent } from './app-state.js';
import { createRoute, currentRoute, routesEqual } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import {
  editPostMessage, isPostResultPending, postResultOf, POST_RESULT_KIND, ratePostResult, startPostResult,
} from './post-tournament-ai.js';
import {
  COPY_RESULT, endedTournamentOf, postViewOf, readPostTournamentParam, resultCardRoute, tournamentReviewRoute,
} from './post-tournament-route.js';
import { replaceTournament } from './tournaments.js';

/** The ID of the text box of the message for the counts of the test tasks. */
const MESSAGE_FIELD_ID = 'post-message-text';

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
 * "Generate message", "Retry", or "Replace" of P19: a new request of the message (M6-07-R1, R9, R13).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function requestPostMessage(state, nowMs) {
  return startRequest(withPostView(state, {}), POST_RESULT_KIND.MESSAGE, nowMs);
}

/**
 * "Generate again" of P19 (M6-07-R13): a new request, or the question "Replace your text?" if the player changed the
 * message.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function generateMessageAgain(state, nowMs) {
  const tournament = routeEndedTournament(state);
  const result = tournament ? postResultOf(tournament, POST_RESULT_KIND.MESSAGE)?.result : null;
  if (!result || isPostResultPending(tournament, POST_RESULT_KIND.MESSAGE)) {
    return state;
  }
  return result.isEdited ? withPostView(state, { isReplaceOpen: true }) : requestPostMessage(state, nowMs);
}

/**
 * "Cancel" of the question "Replace your text?": the text does not change.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function cancelReplace(state) {
  return withPostView(state, {});
}

/**
 * Saves each change of the player in the text box of the message (M6-07-R11).
 * @param {object} state - the state
 * @param {string} text - the text of the box
 * @param {number} nowMs - the time of the change
 * @returns {object} the new state
 */
export function editMessageText(state, text, nowMs) {
  const tournament = routeEndedTournament(state);
  const next = tournament ? editPostMessage(tournament, text) : tournament;
  if (next === tournament) {
    return state;
  }
  const changed = { ...withPostView(state, {}), data: replaceTournament(state.data, next) };
  return registerKeyPress(changed, MESSAGE_FIELD_ID, nowMs);
}

/**
 * Keeps the result of "Copy" for the page: "Copied", or the text that the copy failed (M6-07-R12).
 * @param {object} state - the state
 * @param {boolean} isCopied - true if the phone copied the text
 * @returns {object} the new state
 */
export function reportMessageCopy(state, isCopied) {
  return withPostView(state, { copyResult: isCopied ? COPY_RESULT.COPIED : COPY_RESULT.FAILED });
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
  return tournament ? navigateTo(withPostView(state, {}), tournamentReviewRoute(tournament.id)) : state;
}

/**
 * A row of a saved stage review on P18: the review as a page that the player cannot change (P18-P, M6-04-R11).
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
  return isRouteAvailable(state, route) ? navigateTo(withPostView(state, { scrollTo: state.postView?.scrollTo }), route) : state;
}

/**
 * The back control of P18 (or of an opened stage review, P18-P).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveTournamentReview(state, nowMs) {
  const { tournamentId, reviewId } = readPostTournamentParam(currentRoute(state.trail).param);
  if (reviewId) {
    // A saved stage review goes back to P18 of its tournament, also when the state list opened it (P18-P).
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
  const after = goBack(state);
  return reportLeft(state, after === state ? state : withPostView(after, {}), POST_RESULT_KIND.MESSAGE, APP_EVENT.RESULT_CARD_LEFT, nowMs);
}

// ---- Helpers ---------------------------------------------------------------

/** The state with a new page state of P18 and P19. The parts that "view" does not name are usual again. */
function withPostView(state, view) {
  return { ...state, postView: postViewOf(view) };
}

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
