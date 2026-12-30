/**
 * The shared parts of an AI result of the prototype: the request, the
 * simulated wait, the result states, and the one-tap rating. The pages P11
 * (AI hand review) and P12 (Stage review) use them. The later pages P18 and
 * P19 use them too.
 *
 * The prototype has no AI service and makes no network call (POKER-24, B5).
 * A result is the sample text of a page draft. The condition "AI result"
 * (conditions.js) gives the result of a request after the short wait.
 *
 * Shape of a request: { status, waitMs, endsAtMs, completedAtMs }
 * - status: an AI_REQUEST_STATUS value.
 * - waitMs: the length of the simulated wait.
 * - endsAtMs: the time stamp at which the wait ends, or null. A listed state
 *   has a request in progress with no endsAtMs: the wait starts when the App
 *   shows it first, as the clock of a sample situation does (clock.js).
 * - completedAtMs: the time stamp of the end of the request, or null.
 *
 * Rules ("Poker PRD Part 3", M6-01-R9 to R13, R22, M6-02-R12 to R14, R19):
 * - A request starts only at a tap of the player (P3-C11).
 * - Without network, the request waits for the network (P11-D, P12-G). The
 *   network that goes off during the wait also keeps the request.
 * - The limit of the wait in the App is 60 seconds. The prototype shows the
 *   state "Timed out" after the short wait when the condition says so.
 * - The App does not try again by itself after a failure or a time-out.
 * All functions are pure.
 */
import { AI_RESULT } from './conditions.js';
import { isObject } from './data-utils.js';

export const AI_REQUEST_STATUS = Object.freeze({
  WAITING_NETWORK: 'waitingNetwork',
  IN_PROGRESS: 'inProgress',
  READY: 'ready',
  NOT_ENOUGH_DATA: 'notEnoughData',
  /** The hand has missing items: the player adds them first (M6-01-R12, R23). Only the hand review uses it. */
  MISSING_ITEMS: 'missingItems',
  FAILED: 'failed',
  TIMED_OUT: 'timedOut',
});

/** The short wait of the prototype before a result (card POKER-33: "for example 3 seconds"). */
export const AI_WAIT_MS = 3000;

/** The limit of the wait in the App (M6-01-R22). The prototype gives it only in the text of "Timed out". */
export const AI_WAIT_LIMIT_SECONDS = 60;

/** The one-tap rating (metric G3, M11-01-R9). */
export const RATING = Object.freeze({ USEFUL: 'useful', NOT_USEFUL: 'notUseful' });

const PENDING_STATUSES = Object.freeze([AI_REQUEST_STATUS.WAITING_NETWORK, AI_REQUEST_STATUS.IN_PROGRESS]);

/** The status of a request at the end of the wait, for each value of the condition "AI result". */
const OUTCOME_STATUS = Object.freeze({
  [AI_RESULT.RESULT]: AI_REQUEST_STATUS.READY,
  [AI_RESULT.NOT_ENOUGH_DATA]: AI_REQUEST_STATUS.NOT_ENOUGH_DATA,
  [AI_RESULT.FAILURE]: AI_REQUEST_STATUS.FAILED,
  [AI_RESULT.TIME_OUT]: AI_REQUEST_STATUS.TIMED_OUT,
});

/**
 * Makes a new request after a tap of the player ("AI review", "Generate review", "Retry", and so on).
 * @param {{ nowMs: number, isNetworkOn: boolean, hasEnoughData: boolean, waitMs?: number }} input - the time of
 *   the tap, the condition "Network", and false when the data are not sufficient (M6-01-R8, M6-02-R11)
 * @returns {object} the request: "not enough data" at once, a request that waits for the network, or a
 *   request in progress
 */
export function createAiRequest({ nowMs, isNetworkOn, hasEnoughData, waitMs = AI_WAIT_MS }) {
  if (!hasEnoughData) {
    return { status: AI_REQUEST_STATUS.NOT_ENOUGH_DATA, waitMs, endsAtMs: null, completedAtMs: nowMs };
  }
  if (!isNetworkOn) {
    return { status: AI_REQUEST_STATUS.WAITING_NETWORK, waitMs, endsAtMs: null, completedAtMs: null };
  }
  return { status: AI_REQUEST_STATUS.IN_PROGRESS, waitMs, endsAtMs: nowMs + waitMs, completedAtMs: null };
}

/**
 * Makes the request of a hand with missing items: the App makes no result until the player adds them (P11-O).
 * @param {number} nowMs - the present time
 * @returns {object} the request
 */
export function createMissingItemsRequest(nowMs) {
  return { status: AI_REQUEST_STATUS.MISSING_ITEMS, waitMs: 0, endsAtMs: null, completedAtMs: nowMs };
}

/**
 * Keeps a request current. The shell calls it at each change and each half second, on each page:
 * the wait continues when the player leaves the page (M6-01-R10, M6-02-R13).
 * @param {object} request - the request
 * @param {{ nowMs: number, isNetworkOn: boolean, outcome: string }} input - the present time, the condition
 *   "Network", and the value of the condition "AI result"
 * @returns {object} the new request; the same request if nothing changed
 */
export function advanceAiRequest(request, { nowMs, isNetworkOn, outcome }) {
  if (request.status === AI_REQUEST_STATUS.WAITING_NETWORK) {
    return isNetworkOn ? { ...request, status: AI_REQUEST_STATUS.IN_PROGRESS, endsAtMs: nowMs + request.waitMs } : request;
  }
  if (request.status !== AI_REQUEST_STATUS.IN_PROGRESS) {
    return request;
  }
  if (!isNetworkOn) {
    // The network went off during the wait: the App keeps the request (Part 3, section 5.2, interruptions).
    return { ...request, status: AI_REQUEST_STATUS.WAITING_NETWORK, endsAtMs: null };
  }
  if (!Number.isFinite(request.endsAtMs)) {
    return { ...request, endsAtMs: nowMs + request.waitMs };
  }
  if (nowMs < request.endsAtMs) {
    return request;
  }
  const status = OUTCOME_STATUS[outcome] ?? AI_REQUEST_STATUS.READY;
  return { ...request, status, completedAtMs: request.endsAtMs };
}

/**
 * Tells if a request waits: for the network or for the result.
 * @param {object | null} request - the request
 * @returns {boolean} true while the request waits
 */
export function isAiRequestPending(request) {
  return Boolean(request) && PENDING_STATUSES.includes(request.status);
}

/**
 * Tells if the App needs a tap of the player to make a new request: "Retry" after a failure or a time-out
 * (M6-01-R13, R22). The App does not try again by itself.
 * @param {object | null} request - the request
 * @returns {boolean} true after a failure or a time-out
 */
export function needsRetry(request) {
  return Boolean(request) && (request.status === AI_REQUEST_STATUS.FAILED || request.status === AI_REQUEST_STATUS.TIMED_OUT);
}

/**
 * Makes sure that a request from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the request can be used
 */
export function isValidAiRequest(value) {
  return (
    isObject(value) &&
    Object.values(AI_REQUEST_STATUS).includes(value.status) &&
    Number.isFinite(value.waitMs) &&
    (value.endsAtMs === null || Number.isFinite(value.endsAtMs)) &&
    (value.completedAtMs === null || Number.isFinite(value.completedAtMs))
  );
}

/**
 * Tells if a value is a rating ("Useful" or "Not useful").
 * @param {unknown} value - the value
 * @returns {boolean} true for a rating
 */
export function isRating(value) {
  return Object.values(RATING).includes(value);
}

/**
 * Tells if a value is a rating or no rating (null). The player can change a rating; a rating is optional (M6-01-R15).
 * @param {unknown} value - the value
 * @returns {boolean} true for a rating or null
 */
export function isOptionalRating(value) {
  return value === null || isRating(value);
}
