/**
 * The routes of the pages after a tournament: P18 (Tournament review) and P19
 * (Result card). The parameter of a route is the ID of the ended tournament,
 * for example "#/P18/tournament-2026-11-28". A saved stage review that P18
 * opens (P18-J) adds its ID after two underscores:
 * "#/P18/tournament-2026-11-28__review-1". All functions are pure.
 */
import { createRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { findTournament } from './tournaments.js';
import { TOURNAMENT_STATUS } from './tournament-status.js';

const SEPARATOR = '__';

/**
 * Makes the route of P18 for a tournament, or of one of its saved stage reviews.
 * @param {string} tournamentId - the ID of the tournament
 * @param {string | null} [reviewId] - the ID of a saved stage review, or null for the page itself
 * @returns {{ page: string, param: string }} the route
 */
export function tournamentReviewRoute(tournamentId, reviewId = null) {
  return createRoute(PAGE_ID.TOURNAMENT_REVIEW, reviewId ? `${tournamentId}${SEPARATOR}${reviewId}` : tournamentId);
}

/**
 * Makes the route of P19 for a tournament.
 * @param {string} tournamentId - the ID of the tournament
 * @returns {{ page: string, param: string }} the route
 */
export function resultCardRoute(tournamentId) {
  return createRoute(PAGE_ID.RESULT_CARD, tournamentId);
}

/**
 * Reads the parameter of a route of P18 or P19.
 * @param {string | null} param - the parameter of the route
 * @returns {{ tournamentId: string | null, reviewId: string | null }} the ID of the tournament and the ID of a
 *   saved stage review (P18-J), or null
 */
export function readPostTournamentParam(param) {
  if (typeof param !== 'string' || param === '') {
    return { tournamentId: null, reviewId: null };
  }
  const index = param.indexOf(SEPARATOR);
  if (index === -1) {
    return { tournamentId: param, reviewId: null };
  }
  return { tournamentId: param.slice(0, index), reviewId: param.slice(index + SEPARATOR.length) || null };
}

/**
 * Finds an ended tournament of the session by its ID.
 * @param {object | null} data - the session data
 * @param {string | null} tournamentId - the ID
 * @returns {object | null} the tournament, or null if it does not exist or is not ended
 */
export function endedTournamentOf(data, tournamentId) {
  if (!data || !tournamentId) {
    return null;
  }
  const tournament = findTournament(data, tournamentId);
  return tournament && tournament.status === TOURNAMENT_STATUS.ENDED ? tournament : null;
}

/** The parts of P18 that a listed state can show at the top when it opens (P18-C: the lower part of the page). */
const POST_SCROLL_TARGETS = Object.freeze(['clockSync', 'ai']);

/**
 * Makes the page state of P18 for a listed state: the part that shows at the top when the page opens.
 * @param {{ scrollTo: string }} view - the page state
 * @returns {{ scrollTo: string | null }} the page state
 */
export function postViewOf(view) {
  return { scrollTo: POST_SCROLL_TARGETS.includes(view.scrollTo) ? view.scrollTo : null };
}

/**
 * Makes sure that a page state of P18 from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the page state can be used
 */
export function isValidPostView(value) {
  return typeof value === 'object' && value !== null && (value.scrollTo === null || POST_SCROLL_TARGETS.includes(value.scrollTo));
}
