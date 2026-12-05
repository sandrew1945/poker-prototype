/**
 * The page state of P16 (Data export) in the state of the prototype:
 * "exportView". The browser keeps it, so it is not trusted: it has a check.
 *
 * Shape: { range, selected, formats, sheet, result }
 * - range: EXPORT_RANGE. The default is the full tournament (M8-02-R2).
 * - selected: the numbers of the selected hands of the range "Selected hands".
 * - formats: the selected formats. The default is TXT and JSON, as the draft
 *   P16-A shows the page when it opens.
 * - sheet: the panel over the page, or null. { kind } with kind = EXPORT_SHEET:
 *   - PREVIEW: the example of a file (P16-D to P16-F). format.
 *   - FORMATS: the formats of the range "Selected hands" (the row "Format" of P16-B).
 *   - FILES: an example of the system file page after "Save to Files".
 *   - SHARE: an example of the system share sheet after "System share".
 * - result: the result of the last save, or null: { kind: EXPORT_RESULT, fileNames }.
 *
 * A different page closes the sheet. All functions are pure.
 */
import { isObject } from './data-utils.js';
import { EXPORT_FORMAT, EXPORT_FORMATS, EXPORT_RANGE } from './export-data.js';

export const EXPORT_SHEET = Object.freeze({ PREVIEW: 'preview', FORMATS: 'formats', FILES: 'files', SHARE: 'share' });

export const EXPORT_RESULT = Object.freeze({ SAVED: 'saved', FAILED: 'failed' });

const DEFAULT_FORMATS = Object.freeze([EXPORT_FORMAT.TXT, EXPORT_FORMAT.JSON]);
const MAX_FILE_NAME_LENGTH = 80;

/**
 * Gives the page state with a value for each field.
 * @param {object | null} view - the page state, or null
 * @returns {{ range: string, selected: number[], formats: string[], sheet: object | null, result: object | null }}
 *   the page state
 */
export function exportViewOf(view) {
  if (!isValidExportView(view)) {
    return { range: EXPORT_RANGE.FULL, selected: [], formats: [...DEFAULT_FORMATS], sheet: null, result: null };
  }
  return { ...view };
}

/**
 * Closes the sheet. A different page uses it.
 * @param {object | null} view - the page state, or null
 * @returns {object | null} the page state with no sheet, or null
 */
export function withExportSheetClosed(view) {
  return isObject(view) ? { ...exportViewOf(view), sheet: null } : null;
}

/**
 * Makes sure that a page state from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the page state can be used
 */
export function isValidExportView(value) {
  if (!isObject(value) || !Object.values(EXPORT_RANGE).includes(value.range)) {
    return false;
  }
  const isSelectionValid = Array.isArray(value.selected) && value.selected.every((handNumber) => Number.isInteger(handNumber));
  const areFormatsValid =
    Array.isArray(value.formats) &&
    value.formats.every((format) => EXPORT_FORMATS.includes(format)) &&
    new Set(value.formats).size === value.formats.length;
  return isSelectionValid && areFormatsValid && isValidSheet(value.sheet) && isValidResult(value.result);
}

function isValidSheet(sheet) {
  if (sheet === null) {
    return true;
  }
  if (!isObject(sheet) || !Object.values(EXPORT_SHEET).includes(sheet.kind)) {
    return false;
  }
  return sheet.kind !== EXPORT_SHEET.PREVIEW || EXPORT_FORMATS.includes(sheet.format);
}

function isValidResult(result) {
  if (result === null) {
    return true;
  }
  if (!isObject(result) || !Object.values(EXPORT_RESULT).includes(result.kind) || !Array.isArray(result.fileNames)) {
    return false;
  }
  return result.fileNames.every((name) => typeof name === 'string' && name.length <= MAX_FILE_NAME_LENGTH);
}
