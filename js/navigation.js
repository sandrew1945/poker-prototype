/**
 * The routes of the prototype and the trail of the pages.
 *
 * A route is { page, param }: the ID of an App page (P01 to P19) or of a tool
 * page, and an optional parameter, for example the internal number of a hand. The
 * address of a route is a hash, for example "#/P08/19".
 *
 * The trail is the list of the routes from which the player came, the current
 * route last. The back control of a page and the back control of the browser
 * both go to the route before the current route. The page code mirrors the
 * trail in the browser history (see planHistorySync).
 *
 * All functions are pure.
 */
import { isKnownPageId, TOOL_PAGE_ID } from './page-map.js';

const PARAM_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const MAX_TRAIL_LENGTH = 50;

/**
 * Makes a route.
 * @param {string} page - the page ID
 * @param {string | number | null} [param] - the optional parameter
 * @returns {{ page: string, param: string | null }} the route
 */
export function createRoute(page, param = null) {
  return Object.freeze({ page, param: param === null || param === undefined ? null : String(param) });
}

export const HOME_ROUTE = createRoute(TOOL_PAGE_ID.HOME);
export const TASK_ROUTE = createRoute(TOOL_PAGE_ID.TASK);
export const RESULTS_ROUTE = createRoute(TOOL_PAGE_ID.RESULTS);

/**
 * Reads a route from the hash of the address. The address is not trusted.
 * @param {string} hash - for example "#/P08/19"
 * @returns {{ page: string, param: string | null } | null} the route, or null if the hash is not a route
 */
export function parseRoute(hash) {
  if (typeof hash !== 'string' || !hash.startsWith('#/')) {
    return null;
  }
  const parts = hash.slice(2).split('/');
  if (parts.length > 2 || !isKnownPageId(parts[0])) {
    return null;
  }
  const param = parts.length === 2 ? parts[1] : null;
  if (param !== null && !PARAM_PATTERN.test(param)) {
    return null;
  }
  return createRoute(parts[0], param);
}

/**
 * Gives the hash of a route.
 * @param {{ page: string, param: string | null }} route - the route
 * @returns {string} for example "#/P08/19"
 */
export function formatRoute(route) {
  return route.param === null ? `#/${route.page}` : `#/${route.page}/${route.param}`;
}

/**
 * Tells if two routes are the same.
 * @param {object | null} first - a route
 * @param {object | null} second - a route
 * @returns {boolean} true if the page and the parameter are the same
 */
export function routesEqual(first, second) {
  return Boolean(first && second && first.page === second.page && first.param === second.param);
}

/**
 * Tells if a value is a route that the prototype knows.
 * @param {unknown} value - the value
 * @returns {boolean} true for a valid route
 */
export function isValidRoute(value) {
  return (
    typeof value === 'object' &&
    value !== null &&
    isKnownPageId(value.page) &&
    (value.param === null || (typeof value.param === 'string' && PARAM_PATTERN.test(value.param)))
  );
}

/**
 * Tells if a value is a valid trail.
 * @param {unknown} value - the value
 * @returns {boolean} true for a list of 1 to 50 valid routes
 */
export function isValidTrail(value) {
  return Array.isArray(value) && value.length > 0 && value.length <= MAX_TRAIL_LENGTH && value.every(isValidRoute);
}

/**
 * Gives the current route of a trail.
 * @param {object[]} trail - the trail
 * @returns {object} the last route
 */
export function currentRoute(trail) {
  return trail[trail.length - 1];
}

/**
 * Gives the route before the current route.
 * @param {object[]} trail - the trail
 * @returns {object | null} the route, or null if the trail has one route
 */
export function previousRoute(trail) {
  return trail.length > 1 ? trail[trail.length - 2] : null;
}

/**
 * Adds a route at the end of the trail. The same route as the current route adds nothing.
 * @param {object[]} trail - the trail
 * @param {object} route - the new route
 * @returns {object[]} the new trail
 */
export function pushRoute(trail, route) {
  if (routesEqual(currentRoute(trail), route)) {
    return trail;
  }
  return [...trail, route].slice(-MAX_TRAIL_LENGTH);
}

/**
 * Removes the current route. A trail with one route stays the same.
 * @param {object[]} trail - the trail
 * @returns {object[]} the new trail
 */
export function popRoute(trail) {
  return trail.length > 1 ? trail.slice(0, -1) : trail;
}

/**
 * Gives the change of the browser history that makes it agree with a new trail.
 * @param {object[]} previousTrail - the trail before the change
 * @param {object[]} nextTrail - the trail after the change
 * @returns {{ action: 'none' | 'push' | 'back' | 'replace', routes?: object[] }}
 *   push: add an entry for each route; back: go one entry back to routes[0];
 *   replace: replace the current entry with routes[0], then add an entry for each other route
 */
export function planHistorySync(previousTrail, nextTrail) {
  if (trailsEqual(previousTrail, nextTrail)) {
    return { action: 'none' };
  }
  const shared = sharedLength(previousTrail, nextTrail);
  if (shared === previousTrail.length) {
    return { action: 'push', routes: nextTrail.slice(shared) };
  }
  if (shared === nextTrail.length && nextTrail.length === previousTrail.length - 1) {
    return { action: 'back', routes: [currentRoute(nextTrail)] };
  }
  return { action: 'replace', routes: nextTrail.slice(Math.min(shared, nextTrail.length - 1)) };
}

function sharedLength(first, second) {
  let length = 0;
  while (length < first.length && length < second.length && routesEqual(first[length], second[length])) {
    length += 1;
  }
  return length;
}

function trailsEqual(first, second) {
  return first.length === second.length && first.every((route, index) => routesEqual(route, second[index]));
}
