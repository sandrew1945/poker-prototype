/**
 * Small helpers for data that must not change: the sample data and the
 * definitions of the prototype. All functions are pure.
 */

/**
 * Freezes an object and all the objects in it.
 * @template T
 * @param {T} value - the object
 * @returns {T} the same object, frozen
 */
export function deepFreeze(value) {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) {
    return value;
  }
  for (const child of Object.values(value)) {
    deepFreeze(child);
  }
  return Object.freeze(value);
}

/**
 * Makes a copy that a session can change. The source stays the same.
 * @template T
 * @param {T} value - plain data: objects, arrays, strings, numbers, booleans, and null
 * @returns {T} the copy
 */
export function deepCopy(value) {
  return JSON.parse(JSON.stringify(value));
}

/**
 * Tells if a value is an object that is not null.
 * @param {unknown} value - the value
 * @returns {boolean} true for an object or an array
 */
export function isObject(value) {
  return typeof value === 'object' && value !== null;
}
