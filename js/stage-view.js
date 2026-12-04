/**
 * The page state of P12 (Stage review) in the state of the prototype:
 * "stageView". The browser keeps it, so it is not trusted: it has a check.
 *
 * Shape: { selection, isSheetOpen }
 * - selection: the stage that the player selected: { kind, levelId }. The
 *   default is "Since last review" (M6-02-R2). levelId is the Level of a
 *   stage of one Level, else null.
 * - isSheetOpen: the sheet "Select a stage" shows (P12-D, P12-E).
 *
 * P12 opens with the default stage each time the player opens it from a
 * different page. The back control from P08 or P10 keeps the stage.
 * All functions are pure.
 */
import { isObject } from './data-utils.js';
import { STAGE_KIND } from './stage-data.js';
import { DEFAULT_STAGE_SELECTION } from './stage-review.js';

const LEVEL_ID_PATTERN = /^L[1-9]\d?$/;

/**
 * Gives the page state of P12 with a value for each field.
 * @param {object | null} view - the page state, or null
 * @returns {{ selection: { kind: string, levelId: string | null }, isSheetOpen: boolean }} the page state
 */
export function stageViewOf(view) {
  if (!isObject(view)) {
    return { selection: { ...DEFAULT_STAGE_SELECTION }, isSheetOpen: false };
  }
  const selection = isValidSelection(view.selection)
    ? { kind: view.selection.kind, levelId: view.selection.levelId ?? null }
    : { ...DEFAULT_STAGE_SELECTION };
  return { selection, isSheetOpen: Boolean(view.isSheetOpen) };
}

/**
 * Closes the sheet "Select a stage". A different page or the back control uses it.
 * @param {object | null} view - the page state, or null
 * @returns {object | null} the page state with the sheet closed, or null
 */
export function withSheetClosed(view) {
  return isObject(view) ? { ...stageViewOf(view), isSheetOpen: false } : null;
}

/**
 * Makes sure that a page state from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the page state can be used
 */
export function isValidStageView(value) {
  return isObject(value) && isValidSelection(value.selection) && typeof value.isSheetOpen === 'boolean';
}

function isValidSelection(selection) {
  if (!isObject(selection) || !Object.values(STAGE_KIND).includes(selection.kind)) {
    return false;
  }
  if (selection.kind === STAGE_KIND.LEVEL) {
    return typeof selection.levelId === 'string' && LEVEL_ID_PATTERN.test(selection.levelId);
  }
  return selection.levelId === null || selection.levelId === undefined;
}
