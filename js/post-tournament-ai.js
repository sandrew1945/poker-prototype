/**
 * The two AI results of an ended tournament ("Poker PRD Part 3"): the AI
 * summary of the full tournament on P18 (M6-04) and the post-tournament
 * message on P19 (M6-07). They use the shared parts of ai-request.js.
 *
 * The tournament keeps one entry for each kind: "tournamentSummary" and
 * "postMessage". Shape of an entry: { request, result }
 * - request: the request of ai-request.js, or null.
 * - result: { generatedAt, basis, rating } after a result, or null. "basis" is
 *   the basis of tournament-facts.js: a later change of the records shows
 *   "Record changed" (M6-04-R10, M6-07-R10). The result of a message also has "text" and "isEdited": the App wrote the
 *   text (post-message.js), or the player changed it (M6-07-R11).
 *
 * Rules: a request starts only at a tap of the player (P3-C11). The App keeps
 * only the newest result and does not make a new one by itself. A request
 * continues on each page (M6-04-R4, M6-07-R9). A saved message with the changes
 * of the player stays until the new message is complete (M6-07-R9, R13). All
 * functions are pure.
 */
import {
  advanceAiRequest, AI_REQUEST_STATUS, createAiRequest, isAiRequestPending, isOptionalRating, isRating, isValidAiRequest,
} from './ai-request.js';
import { AI_RESULT } from './conditions.js';
import { isObject } from './data-utils.js';
import { messageTextOf } from './post-message.js';
import { clockTimeText } from './structure.js';
import { buildTournamentFacts, isValidBasis, tournamentBasis } from './tournament-facts.js';

/** The two kinds of AI results after a tournament, with the field of the tournament that keeps each. */
export const POST_RESULT_KIND = Object.freeze({ SUMMARY: 'tournamentSummary', MESSAGE: 'postMessage' });

const KINDS = Object.freeze(Object.values(POST_RESULT_KIND));

/**
 * Gives the entry of an AI result of a tournament.
 * @param {object} tournament - the tournament
 * @param {string} kind - a POST_RESULT_KIND value
 * @returns {{ request: object | null, result: object | null } | null} the entry, or null if the player never asked
 */
export function postResultOf(tournament, kind) {
  const entry = tournament[kind];
  return isObject(entry) ? entry : null;
}

/**
 * Tells if the data are sufficient for an AI result (M6-04-R9, M6-07-R8): the summary needs a hand with content;
 * the message needs a hand with content or a chip snapshot.
 * @param {object} facts - the facts of tournament-facts.js
 * @param {string} kind - a POST_RESULT_KIND value
 * @returns {boolean} true if the App can make the result
 */
export function hasEnoughPostData(facts, kind) {
  return kind === POST_RESULT_KIND.SUMMARY ? facts.hasContent : facts.hasContent || facts.hasSnapshot;
}

/**
 * Starts a request after a tap: "Generate review", "Generate message", "Retry", "Regenerate", or "Generate again". The
 * summary loses its earlier result. The message keeps it until the new message is complete (M6-07-R13).
 * @param {object} tournament - the tournament
 * @param {string} kind - a POST_RESULT_KIND value
 * @param {{ nowMs: number, isNetworkOn: boolean, outcome: string, waitMs?: number }} input - the time of the tap
 *   and the conditions
 * @returns {object} the new tournament
 */
export function startPostResult(tournament, kind, { nowMs, isNetworkOn, outcome, waitMs }) {
  const hasEnoughData = hasEnoughPostData(buildTournamentFacts(tournament), kind) && outcome !== AI_RESULT.NOT_ENOUGH_DATA;
  const request = createAiRequest({ nowMs, isNetworkOn, hasEnoughData, waitMs });
  const result = kind === POST_RESULT_KIND.MESSAGE ? postResultOf(tournament, kind)?.result ?? null : null;
  return { ...tournament, [kind]: { request, result } };
}

/**
 * Saves the text of the message after a change of the player (M6-07-R11). While a new message is in progress, the text
 * does not change.
 * @param {object} tournament - the tournament
 * @param {string} text - the text of the box
 * @returns {object} the new tournament; the same tournament if there is no message to change
 */
export function editPostMessage(tournament, text) {
  const kind = POST_RESULT_KIND.MESSAGE;
  const entry = postResultOf(tournament, kind);
  if (!entry || !entry.result || isPostResultPending(tournament, kind) || typeof text !== 'string') {
    return tournament;
  }
  return { ...tournament, [kind]: { ...entry, result: { ...entry.result, text, isEdited: true } } };
}

/**
 * Keeps the requests of a tournament current. A request that ends with a result saves the result, its time, and
 * the basis of the records now.
 * @param {object} tournament - the tournament
 * @param {{ nowMs: number, isNetworkOn: boolean, outcome: string }} input - the present time and the conditions
 * @returns {object} the new tournament; the same tournament if nothing changed
 */
export function advancePostResults(tournament, input) {
  return KINDS.reduce((current, kind) => {
    const entry = postResultOf(current, kind);
    if (!entry || !isAiRequestPending(entry.request)) {
      return current;
    }
    const request = advanceAiRequest(entry.request, input);
    if (request === entry.request) {
      return current;
    }
    return { ...current, [kind]: { request, result: resultAfter(request, current, kind) } };
  }, tournament);
}

/**
 * Keeps the requests of all tournaments of a session current: the tournament of "tournament" and the past
 * tournaments. A request of P18 or P19 continues when the player leaves the page (M6-04-R4, M6-07-R9).
 * @param {object} data - the session data
 * @param {object} input - the present time and the conditions
 * @returns {object} the new session data; the same data if nothing changed
 */
export function advancePostResultsOfData(data, input) {
  const tournament = data.tournament ? advancePostResults(data.tournament, input) : data.tournament;
  const past = Array.isArray(data.pastTournaments) ? data.pastTournaments : null;
  const pastTournaments = past ? past.map((candidate) => advancePostResults(candidate, input)) : past;
  const isPastChanged = past !== null && pastTournaments.some((candidate, index) => candidate !== past[index]);
  if (tournament === data.tournament && !isPastChanged) {
    return data;
  }
  return { ...data, tournament, pastTournaments: isPastChanged ? pastTournaments : data.pastTournaments };
}

/**
 * Saves the one-tap rating of a result (metric G3). A tap on the other value changes it.
 * @param {object} tournament - the tournament
 * @param {string} kind - a POST_RESULT_KIND value
 * @param {string} rating - a RATING value
 * @returns {object} the new tournament; the same tournament if there is no result or the value is not known
 */
export function ratePostResult(tournament, kind, rating) {
  const entry = postResultOf(tournament, kind);
  if (!entry || !entry.result || !isRating(rating)) {
    return tournament;
  }
  return { ...tournament, [kind]: { ...entry, result: { ...entry.result, rating } } };
}

/**
 * Tells if the request of an entry waits (for the network or for the result).
 * @param {object} tournament - the tournament
 * @param {string} kind - a POST_RESULT_KIND value
 * @returns {boolean} true while the request waits
 */
export function isPostResultPending(tournament, kind) {
  const entry = postResultOf(tournament, kind);
  return Boolean(entry) && isAiRequestPending(entry.request);
}

/**
 * Makes sure that the AI results of a tournament from the browser storage have the expected shape.
 * @param {object} tournament - the tournament
 * @returns {boolean} true if the values can be used
 */
export function isValidPostResults(tournament) {
  return KINDS.every((kind) => tournament[kind] === undefined || tournament[kind] === null || isValidEntry(tournament[kind], kind));
}

// ---- Helpers ---------------------------------------------------------------

/** The result after a change of a request: a new result, or the earlier result while there is no new one. */
function resultAfter(request, tournament, kind) {
  if (request.status !== AI_REQUEST_STATUS.READY) {
    return postResultOf(tournament, kind).result;
  }
  const result = { generatedAt: clockTimeText(request.completedAtMs), basis: tournamentBasis(tournament), rating: null };
  return kind === POST_RESULT_KIND.MESSAGE ? { ...result, text: messageTextOf(tournament), isEdited: false } : result;
}

function isValidEntry(entry, kind) {
  if (!isObject(entry) || !(entry.request === null || isValidAiRequest(entry.request))) {
    return false;
  }
  const { result } = entry;
  return (
    result === null ||
    (isObject(result) && typeof result.generatedAt === 'string' && isValidBasis(result.basis) &&
      isOptionalRating(result.rating) && hasValidText(result, kind))
  );
}

function hasValidText(result, kind) {
  return kind !== POST_RESULT_KIND.MESSAGE || (typeof result.text === 'string' && typeof result.isEdited === 'boolean');
}
