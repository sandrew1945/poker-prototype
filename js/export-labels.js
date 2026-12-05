/**
 * The English texts of the page P16 (Data export). The texts come from the
 * tables of the texts below the drafts P16-export-v2-1 to -3 of "Poker PRD
 * Part 3", section 5.3. A few texts of the prototype are not in the drafts:
 * they are marked "prototype" below. All functions are pure.
 */
import { EXPORT_FORMAT } from './export-data.js';

export const EXPORT_TEXT = Object.freeze({
  TITLE: 'Export',
  RANGE: 'Range',
  FULL_TOURNAMENT: 'Full tournament',
  SELECTED_HANDS: 'Selected hands',
  MARKS_NOTE: 'The files mark these fields. The App does not add data.',
  IN_THE_FILES: 'In the files',
  IN_THE_FILES_TEXT: 'Tournament, structure, clock syncs, table events, all records, chip snapshots, AI results',
  FORMAT_TITLE: 'Format (one or more)',
  FORMAT: 'Format',
  PREVIEW: 'Preview',
  NO_GUARANTEE: 'The App does not guarantee that other software can import these files.',
  ON_THIS_PHONE: 'The App makes the files on this phone. No network is necessary.',
  SAVE_TO_FILES: 'Save to Files',
  SYSTEM_SHARE: 'System share',
  SELECT_ALL: 'Select all',
  DRAFT: 'Draft',
  ADDED_LATER: 'Added later',
  NO_HAND: 'Select one hand or more.',
  /** Prototype: the line when no format is selected (the save controls are not available). */
  NO_FORMAT: 'Select one format or more.',
  FAILED_TITLE: 'Files not saved',
  FAILED_LINES: Object.freeze(['Reason: the phone storage is full.', 'Make space on the phone. Then try again.']),
  RETRY: 'Retry',
  DONE: 'Done',
  CLOSE_LABEL: 'Close',
  /** Prototype: the texts of the example of the system file page and of the system share sheet. */
  FILES_PAGE_TITLE: 'Save to Files',
  FILES_SAVE: 'Save',
  FILES_CANCEL: 'Cancel',
  SHARE_TARGETS: Object.freeze(['Mail', 'Cloud drive', 'Messages', 'More']),
});

const FORMAT_TEXTS = Object.freeze({
  [EXPORT_FORMAT.TXT]: { title: 'TXT Hand History', subtitle: 'Text for you to read', shortName: 'TXT' },
  [EXPORT_FORMAT.JSON]: { title: 'JSON', subtitle: 'All data, with all marks', shortName: 'JSON' },
  [EXPORT_FORMAT.CSV]: { title: 'CSV', subtitle: 'One row for each record, for statistics', shortName: 'CSV' },
});

/**
 * The texts of a format (draft P16-A).
 * @param {string} format - an EXPORT_FORMAT value
 * @returns {{ title: string, subtitle: string, shortName: string }} the texts
 */
export function formatTexts(format) {
  return FORMAT_TEXTS[format];
}

/**
 * The short names of the formats, for the row "Format" (draft P16-B) and the test results.
 * @param {string[]} formats - the formats, in the order of the page
 * @returns {string} for example "TXT, JSON"
 */
export function formatNamesText(formats) {
  return formats.map((format) => FORMAT_TEXTS[format].shortName).join(', ');
}

/**
 * The counts of the summary of the full tournament (M8-02-R6).
 * @param {number} recordCount - the number of records
 * @param {number} snapshotCount - the number of chip snapshots
 * @returns {string} for example "28 records · 4 chip snapshots"
 */
export function exportCountsText(recordCount, snapshotCount) {
  return `${countText(recordCount, 'record', 'records')} · ${countText(snapshotCount, 'chip snapshot', 'chip snapshots')}`;
}

/**
 * The marks of the summary (M8-02-R6, M8-06-R8). The page does not show the words of an AI inference.
 * @param {number} missingCount - the number of records with missing fields
 * @param {number} checkCount - the number of records with fields to check
 * @returns {string} for example "Missing fields: 19 records · Fields to check: 2 records"
 */
export function exportMarksText(missingCount, checkCount) {
  return `Missing fields: ${countText(missingCount, 'record', 'records')} · Fields to check: ${countText(checkCount, 'record', 'records')}`;
}

/**
 * The number of selected hands (M8-02-A2).
 * @param {number} count - the number
 * @returns {string} for example "3 selected"
 */
export function selectedCountText(count) {
  return `${count} selected`;
}

/**
 * The number of a record in a row of the list.
 * @param {number} handNumber - the number of the hand
 * @returns {string} for example "#21"
 */
export function rowNumberText(handNumber) {
  return `#${handNumber}`;
}

/**
 * The title of a save that completed (M8-05-R5, R6).
 * @param {number} fileCount - the number of files
 * @returns {string} for example "Saved 3 files"
 */
export function savedTitleText(fileCount) {
  return `Saved ${countText(fileCount, 'file', 'files')}`;
}

/**
 * The place of the saved files (M8-05-R5).
 * @param {string} location - the place, for example "On My iPhone › Poker APP"
 * @returns {string} for example "Location: On My iPhone › Poker APP"
 */
export function locationText(location) {
  return `Location: ${location}`;
}

/**
 * The title of the example of the system share sheet of the files.
 * @param {number} fileCount - the number of files
 * @returns {string} for example "2 files"
 */
export function shareFilesTitleText(fileCount) {
  return countText(fileCount, 'file', 'files');
}

function countText(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`;
}
