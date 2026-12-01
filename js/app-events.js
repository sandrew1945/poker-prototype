/**
 * The events that the App pages report. A page reports an event with the one
 * function reportEvent() of app-state.js. In the test mode, an event can end
 * the current test task (see session-plan.js).
 *
 * An event is { type, ...details }. A later card adds the events of its pages
 * here, for example "snapshotSaved".
 */

export const APP_EVENT = Object.freeze({
  /** P06: a one-tap record (Fold, Skip, or the old mark "played"). Details: kind, text. */
  ONE_TAP_RECORDED: 'oneTapRecorded',
  /** P07: the player saved the hand. Details: text. */
  HAND_SAVED: 'handSaved',
  /** P07: the player left the page before the save. Details: text (the auto-saved text, or ""). */
  HAND_INPUT_LEFT: 'handInputLeft',
});

/** The text of a one-tap record in the test results. */
const ONE_TAP_RESULT_TEXTS = Object.freeze({
  fold: 'Fold (hole cards unknown)',
  skip: 'Skip',
  played: 'Played (mark only)',
});

/**
 * Makes an event.
 * @param {string} type - an APP_EVENT value
 * @param {object} [details] - the details of the event
 * @returns {object} the event
 * @throws {RangeError} if the type is not known
 */
export function createAppEvent(type, details = {}) {
  if (!Object.values(APP_EVENT).includes(type)) {
    throw new RangeError(`Unknown App event "${type}".`);
  }
  return { ...details, type };
}

/**
 * Gives the text of a one-tap record for the test results.
 * @param {string} kind - the kind of the record
 * @returns {string} for example "Fold (hole cards unknown)"
 */
export function oneTapResultText(kind) {
  return ONE_TAP_RESULT_TEXTS[kind] ?? kind;
}
