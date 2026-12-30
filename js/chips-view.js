/**
 * The state of the page P10 (Chips) in the state of the prototype, and the
 * notice after "Save snapshot" (the result strip of P10-C and the question of
 * P10-G). The browser keeps them, so they are not trusted: each has a check.
 *
 * Shape of the page state "chipsInput":
 * { text, isNotSavedLastTime, hasSaveFailed, isReviewShown, edit: null | { index, text }, setupNext }
 * - text: the typed value of "Correct the balance". It stays when the player leaves P10
 *   without a save (M5-01-R10). After a Re-buy, it starts with the start chips (M5-01-R16).
 * - isNotSavedLastTime: the note "Not saved last time" (draft P10-H).
 * - hasSaveFailed: the notice of a save that failed (SF-2, M8-01-R7).
 * - isReviewShown: the part below the input shows (curve, reconciliation, snapshots).
 * - edit: the edit panel of one snapshot (draft P10-D) and its typed value.
 * - setupNext: the set-up of a table that shows after P10 (Part 1, M1-01-R11), or null: a RE_BUY_SETUP value.
 *
 * Shape of the notice "chipNotice": { isDialogOpen, reason?, isAmountOpen?, hasAmountError? }.
 * The result strip shows the last snapshot. isDialogOpen is true after a
 * snapshot of 0 (M5-01-R15). The same question shows after a bust of Hero
 * (Part 1, P03-E): then reason is "bust", and no result strip shows. "Re-buy" of
 * the strip "Chips 0" of P06 shows only the box of the amount: then reason is "balance".
 * isAmountOpen: the question shows the box of the amount of a Re-buy (P03-I).
 * All functions are pure.
 */
import { isObject } from './data-utils.js';
import { MAX_CHIPS_TEXT_LENGTH } from './chips.js';

/**
 * Why the question "You are out of chips" shows: a snapshot of 0 (P10-G), a bust of Hero (P03-E), or a settled balance
 * of 0 (the strip of P06-Q; only for the amount of a Re-buy, P03-I).
 */
export const CHIP_NOTICE_REASON = Object.freeze({ SNAPSHOT: 'snapshot', BUST: 'bust', BALANCE: 'balance' });

/**
 * The set-up of a table after P10 of a Re-buy (Part 1, M1-01-R11). After a bust, Hero gets a new seat: "Set up later"
 * keeps no table. After a balance of 0 or a snapshot of 0, the seat of Hero did not change: "Set up later" keeps the table.
 */
export const RE_BUY_SETUP = Object.freeze({ NEW_TABLE: 'newTable', SAME_TABLE: 'sameTable' });

const EMPTY_INPUT = Object.freeze({
  text: '',
  isNotSavedLastTime: false,
  hasSaveFailed: false,
  isReviewShown: false,
  edit: null,
  setupNext: null,
});

/**
 * Gives the page state of P10, with a value for each field.
 * @param {object | null} chipsInput - the page state, or null for a new one
 * @returns {object} the page state
 */
export function chipsInputOf(chipsInput) {
  return isObject(chipsInput) ? { ...EMPTY_INPUT, ...chipsInput } : { ...EMPTY_INPUT };
}

/**
 * Makes the page state of a listed state of P10 (tool "State list").
 * @param {object} spec - the fields to set, for example { text: "21.3k" }
 * @returns {object} the page state
 */
export function createChipsInput(spec = {}) {
  return chipsInputOf(spec);
}

/**
 * The page state when the player opens P10: the input shows first, with the
 * kept value (drafts P10-F and P10-I, note). An empty input gets the preset value.
 * @param {object | null} chipsInput - the page state
 * @param {string} presetText - the preset value after a Re-buy (chips.js, reBuyPresetText), or ""
 * @returns {object} the page state
 */
export function enterChipsInput(chipsInput, presetText) {
  const current = chipsInputOf(chipsInput);
  return { ...current, text: current.text || presetText, hasSaveFailed: false, isReviewShown: false, edit: null };
}

/**
 * The page state when the player leaves P10 without a save. A typed value stays
 * and shows the note "Not saved last time" at the next entry (M5-01-R10, A6).
 * The player did not type the preset value: it does not stay.
 * @param {object | null} chipsInput - the page state
 * @param {string} presetText - the preset value after a Re-buy (chips.js, reBuyPresetText), or ""
 * @returns {object} the page state
 */
export function leaveChipsInput(chipsInput, presetText) {
  const { text } = chipsInputOf(chipsInput);
  return text === presetText ? { ...EMPTY_INPUT } : { ...EMPTY_INPUT, text, isNotSavedLastTime: text !== '' };
}

/**
 * Makes sure that a page state of P10 from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the page state can be used
 */
export function isValidChipsInput(value) {
  if (!isObject(value) || !isChipsText(value.text)) {
    return false;
  }
  const flags = [value.isNotSavedLastTime, value.hasSaveFailed, value.isReviewShown];
  if (!flags.every((flag) => typeof flag === 'boolean') || ![null, ...Object.values(RE_BUY_SETUP)].includes(value.setupNext)) {
    return false;
  }
  return value.edit === null || (isObject(value.edit) && Number.isInteger(value.edit.index) && isChipsText(value.edit.text));
}

/**
 * Makes sure that a notice from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the notice can be used
 */
export function isValidChipNotice(value) {
  if (!isObject(value) || typeof value.isDialogOpen !== 'boolean') {
    return false;
  }
  const isReasonValid = value.reason === undefined || Object.values(CHIP_NOTICE_REASON).includes(value.reason);
  const flags = [value.isAmountOpen, value.hasAmountError];
  return isReasonValid && flags.every((flag) => flag === undefined || typeof flag === 'boolean');
}

function isChipsText(text) {
  return typeof text === 'string' && text.length <= MAX_CHIPS_TEXT_LENGTH;
}
