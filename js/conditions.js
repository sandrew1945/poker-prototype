/**
 * The conditions of the prototype. A condition simulates a state that the
 * prototype cannot cause, for example no network. The Human sets a condition
 * with the tool "Conditions"; a test task or a listed state can also set one.
 *
 * A later card adds a condition with one more entry in CONDITIONS. A page
 * reads a condition with conditionValue() or with a helper such as isNetworkOn().
 * All functions are pure.
 */
import { deepFreeze, isObject } from './data-utils.js';

export const CONDITION_ID = Object.freeze({
  NETWORK: 'network',
  STORAGE: 'storage',
  SIGN_IN: 'signIn',
  CLOCK_SCAN: 'clockScan',
  AI_RESULT: 'aiResult',
  CAMERA: 'camera',
  OUTSIDE_SHARE: 'outsideShare',
});
export const NETWORK = Object.freeze({ ON: 'on', OFF: 'off' });
/** The values of the condition "Phone storage" (card POKER-29; "Poker PRD Part 3", M8-01-R7). */
export const STORAGE = Object.freeze({ AVAILABLE: 'available', FULL: 'full' });
/** The values of the condition "Sign-in" (card POKER-30; "Poker PRD Part 1", M10-02-R6, draft P01-C). */
export const SIGN_IN = Object.freeze({ SUCCEEDS: 'succeeds', FAILS: 'fails' });
/**
 * The values of the condition "Clock scan" (card POKER-31; "Poker PRD Part 1", M2-01, drafts P04-B,
 * P04-K, P04-H, and P04-I). The prototype has no camera: the condition gives the result of the scan.
 */
export const CLOCK_SCAN = Object.freeze({ RESULT: 'result', UNKNOWN_BB: 'unknownBb', FAILED: 'failed', NO_CAMERA: 'noCamera' });
/**
 * The values of the condition "AI result" (card POKER-33; "Poker PRD Part 3", M6-01, M6-02). The prototype has
 * no AI service: the condition gives the result of an AI request after the short wait of the prototype.
 */
export const AI_RESULT = Object.freeze({ RESULT: 'result', NOT_ENOUGH_DATA: 'notEnoughData', FAILURE: 'failure', TIME_OUT: 'timeOut' });
/**
 * The values of the condition "Camera access" (card POKER-34; "Poker PRD Part 3", M7-01-R4, drafts P13-H and P13-I).
 * The prototype does not use the camera and does not ask for the permission: the condition gives the answer of the phone.
 */
export const CAMERA = Object.freeze({ ALLOWED: 'allowed', NONE: 'none' });
/**
 * The values of the condition "Share outside" (card POKER-71; "Poker PRD Part 3", M7-05-R12, draft P15-X). The prototype
 * makes no real link and saves no real image: the condition gives the result of the service and of the phone.
 */
export const OUTSIDE_SHARE = Object.freeze({ SUCCEEDS: 'succeeds', FAILS: 'fails' });

export const CONDITIONS = deepFreeze([
  {
    id: CONDITION_ID.NETWORK,
    name: 'Network',
    description: 'Simulates a phone with or without a network connection.',
    values: [
      { id: NETWORK.ON, label: 'On' },
      { id: NETWORK.OFF, label: 'Off' },
    ],
    defaultValue: NETWORK.ON,
  },
  {
    id: CONDITION_ID.STORAGE,
    name: 'Phone storage',
    description: 'Simulates a phone with full storage: "Save + next", "Fold", and the exit to P03 on P06, and "Save snapshot" on P10 fail (SF-1, SF-2).',
    values: [
      { id: STORAGE.AVAILABLE, label: 'Available' },
      { id: STORAGE.FULL, label: 'Full' },
    ],
    defaultValue: STORAGE.AVAILABLE,
  },
  {
    id: CONDITION_ID.SIGN_IN,
    name: 'Sign-in',
    description: 'Simulates the result of "Sign in" on P01. With "Fails", P01 shows "Sign-in failed" (P01-C).',
    values: [
      { id: SIGN_IN.SUCCEEDS, label: 'Succeeds' },
      { id: SIGN_IN.FAILS, label: 'Fails' },
    ],
    defaultValue: SIGN_IN.SUCCEEDS,
  },
  {
    id: CONDITION_ID.CLOCK_SCAN,
    name: 'Clock scan',
    description:
      'Simulates the scan of the tournament clock on P04: the sample result (P04-B), the result with an unknown BB ' +
      '(P04-K), a scan that failed (P04-H), or no camera access (P04-I).',
    values: [
      { id: CLOCK_SCAN.RESULT, label: 'Result' },
      { id: CLOCK_SCAN.UNKNOWN_BB, label: 'Result with unknown BB' },
      { id: CLOCK_SCAN.FAILED, label: 'Scan failed' },
      { id: CLOCK_SCAN.NO_CAMERA, label: 'No camera access' },
    ],
    defaultValue: CLOCK_SCAN.RESULT,
  },
  {
    id: CONDITION_ID.AI_RESULT,
    name: 'AI result',
    description:
      'Simulates the result of an AI request on P11, P12, P18, and P19 after the short wait: the sample result ' +
      '(P11-N, P12-O, P18-M, P19-K), not sufficient data (P11-E, P12-R, P18-O, P19-H), a failure (P11-G, P12-I, ' +
      'P18-F, P19-L), or the limit of the wait (P11-F, P12-H, P18-E, P19-E).',
    values: [
      { id: AI_RESULT.RESULT, label: 'Result' },
      { id: AI_RESULT.NOT_ENOUGH_DATA, label: 'Not sufficient data' },
      { id: AI_RESULT.FAILURE, label: 'Failure' },
      { id: AI_RESULT.TIME_OUT, label: 'Time-out' },
    ],
    defaultValue: AI_RESULT.RESULT,
  },
  {
    id: CONDITION_ID.CAMERA,
    name: 'Camera access',
    description:
      'Simulates the camera permission of the App for "Scan a QR code" on P13: the simulated scan (P13-H), or no ' +
      'camera permission (P13-I). The prototype does not use the camera.',
    values: [
      { id: CAMERA.ALLOWED, label: 'Allowed' },
      { id: CAMERA.NONE, label: 'None' },
    ],
    defaultValue: CAMERA.ALLOWED,
  },
  {
    id: CONDITION_ID.OUTSIDE_SHARE,
    name: 'Share outside',
    description:
      'Simulates the result of "Share outside" on P15. With "Fails", the service makes no link, and the App has no access ' +
      'to the photos: P15 shows "Failed" and "Retry" (P15-X).',
    values: [
      { id: OUTSIDE_SHARE.SUCCEEDS, label: 'Succeeds' },
      { id: OUTSIDE_SHARE.FAILS, label: 'Fails' },
    ],
    defaultValue: OUTSIDE_SHARE.SUCCEEDS,
  },
]);

/**
 * Gives the default value of each condition.
 * @returns {Record<string, string>} for example { network: "on" }
 */
export function defaultConditions() {
  return Object.fromEntries(CONDITIONS.map((condition) => [condition.id, condition.defaultValue]));
}

/**
 * Sets the value of a condition.
 * @param {Record<string, string>} conditions - the current conditions
 * @param {string} conditionId - the ID of the condition
 * @param {string} value - the new value
 * @returns {Record<string, string>} the new conditions
 * @throws {RangeError} if the condition or the value is not known
 */
export function withCondition(conditions, conditionId, value) {
  if (!isValidValue(conditionId, value)) {
    throw new RangeError(`"${value}" is not a value of the condition "${conditionId}".`);
  }
  return { ...conditions, [conditionId]: value };
}

/**
 * Reads the value of a condition. A missing value gives the default value.
 * @param {Record<string, string>} conditions - the conditions
 * @param {string} conditionId - the ID of the condition
 * @returns {string} the value
 * @throws {RangeError} if the condition is not known
 */
export function conditionValue(conditions, conditionId) {
  const condition = findCondition(conditionId);
  const value = isObject(conditions) ? conditions[conditionId] : undefined;
  return isValidValue(conditionId, value) ? value : condition.defaultValue;
}

/**
 * Tells if the simulated phone has a network connection.
 * @param {Record<string, string>} conditions - the conditions
 * @returns {boolean} true if the condition "Network" is on
 */
export function isNetworkOn(conditions) {
  return conditionValue(conditions, CONDITION_ID.NETWORK) === NETWORK.ON;
}

/**
 * Makes a complete set of conditions from values that are not trusted, for
 * example from the browser storage. Values that are not known are not used.
 * @param {unknown} value - the values
 * @returns {Record<string, string>} one valid value for each condition
 */
export function normalizeConditions(value) {
  return Object.fromEntries(CONDITIONS.map((condition) => [condition.id, conditionValue(value, condition.id)]));
}

function findCondition(conditionId) {
  const condition = CONDITIONS.find((candidate) => candidate.id === conditionId);
  if (!condition) {
    throw new RangeError(`No condition has the ID "${conditionId}".`);
  }
  return condition;
}

function isValidValue(conditionId, value) {
  return findCondition(conditionId).values.some((candidate) => candidate.id === value);
}
