/**
 * The content of the page P16 (Data export): the model that
 * ui/export-page-view.js shows (drafts P16-export-v2-1 to -3 of "Poker PRD
 * Part 3"). The page is not an on-site page: it has no status bar.
 *
 * - Full tournament (P16-A): the summary, the content of the files, the
 *   formats with "Preview", and the notes.
 * - Selected hands (P16-B, P16-C): the number of selected hands, "Select
 *   all", the records with check boxes, and the row "Format".
 * - The result of the save (P16-G, P16-H), and the panels: the previews
 *   (P16-D to P16-F), the formats, and the examples of the system screens.
 *
 * The page does not show the words of an AI inference: the summary has
 * "Missing fields" and "Fields to check" (M8-06-R8). All functions are pure.
 */
import {
  EXPORT_FORMAT, EXPORT_FORMATS, EXPORT_RANGE, exportFileNames, exportRecordsOf, exportSummaryOf, listedRecordsOf, rangeRecordsOf,
  recordStartText,
} from './export-data.js';
import {
  EXPORT_TEXT, exportCountsText, exportMarksText, formatNamesText, formatTexts, locationText, rowNumberText,
  savedTitleText, selectedCountText, shareFilesTitleText,
} from './export-labels.js';
import { canExport, exportTournamentOf, selectedOf } from './export-state.js';
import { EXPORT_RESULT, EXPORT_SHEET, exportViewOf } from './export-view.js';
import { SAMPLE_DATA } from './sample-data/index.js';

/**
 * Builds the content of P16.
 * @param {object} state - the state of the prototype
 * @returns {object | null} the model, or null if the route has no tournament
 */
export function buildExportModel(state) {
  const tournament = exportTournamentOf(state);
  if (!tournament) {
    return null;
  }
  const view = exportViewOf(state.exportView);
  const selected = selectedOf(view, tournament);
  const rangeRecords = rangeRecordsOf(tournament, view.range, selected);
  const summary = exportSummaryOf(rangeRecords);
  const isFull = view.range === EXPORT_RANGE.FULL;
  const namesOf = (formats) => exportFileNames(tournament, { range: view.range, selectedHandNumbers: selected, formats });
  const isEnabled = canExport(view, tournament);
  return {
    title: EXPORT_TEXT.TITLE,
    range: view.range,
    full: isFull ? buildFullPart(tournament, summary, view) : null,
    selection: isFull ? null : buildSelectionPart(tournament, summary, view),
    marksNote: EXPORT_TEXT.MARKS_NOTE,
    noGuarantee: EXPORT_TEXT.NO_GUARANTEE,
    blockedText: blockedTextOf(view, isFull, selected.length, isEnabled),
    canExport: isEnabled,
    result: buildResult(view.result),
    sheet: buildSheet(view, namesOf),
  };
}

function buildFullPart(tournament, summary, view) {
  return {
    name: tournament.name,
    countsText: exportCountsText(summary.recordCount, Array.isArray(tournament.chipSnapshots) ? tournament.chipSnapshots.length : 0),
    marksText: exportMarksText(summary.missingCount, summary.checkCount),
    // After a save, the result takes the place of the content of the files and of the note about this phone (P16-G).
    inTheFiles: view.result ? null : { title: EXPORT_TEXT.IN_THE_FILES, text: EXPORT_TEXT.IN_THE_FILES_TEXT },
    onThisPhone: view.result ? null : EXPORT_TEXT.ON_THIS_PHONE,
    formats: formatRows(view.formats),
  };
}

function buildSelectionPart(tournament, summary, view) {
  return {
    countText: selectedCountText(summary.recordCount),
    marksText: exportMarksText(summary.missingCount, summary.checkCount),
    rows: listedRecordsOf(tournament).map((record) => ({
      handNumber: record.handNumber,
      numberText: rowNumberText(record.handNumber),
      text: recordStartText(record),
      marks: [record.isPastHand ? EXPORT_TEXT.ADDED_LATER : null, record.isDraft ? EXPORT_TEXT.DRAFT : null].filter((mark) => mark),
      isSelected: view.selected.includes(record.handNumber),
    })),
    formatsText: formatNamesText(view.formats),
    hasRecords: exportRecordsOf(tournament).length > 0,
  };
}

function formatRows(formats) {
  return EXPORT_FORMATS.map((format) => ({ format, ...formatTexts(format), isSelected: formats.includes(format) }));
}

/** The line below the list when the save controls are not available (P16-C, M8-02-R7). */
function blockedTextOf(view, isFull, selectedCount, isEnabled) {
  if (isEnabled) {
    return null;
  }
  return !isFull && selectedCount === 0 ? EXPORT_TEXT.NO_HAND : EXPORT_TEXT.NO_FORMAT;
}

function buildResult(result) {
  if (!result) {
    return null;
  }
  if (result.kind === EXPORT_RESULT.SAVED) {
    return {
      kind: result.kind,
      title: savedTitleText(result.fileNames.length),
      fileNames: [...result.fileNames],
      locationText: locationText(SAMPLE_DATA.exportFiles.saveLocation),
    };
  }
  return { kind: result.kind, title: EXPORT_TEXT.FAILED_TITLE, lines: [...EXPORT_TEXT.FAILED_LINES], retryText: EXPORT_TEXT.RETRY };
}

/**
 * The panel over the page.
 * @param {object} view - the page state
 * @param {(formats: string[]) => string[]} namesOf - gives the names of the files of formats in the range of the page
 */
function buildSheet(view, namesOf) {
  const { sheet } = view;
  if (!sheet) {
    return null;
  }
  const fileNames = namesOf(view.formats);
  switch (sheet.kind) {
    case EXPORT_SHEET.PREVIEW:
      return buildPreview(sheet.format, namesOf([sheet.format])[0]);
    case EXPORT_SHEET.FORMATS:
      return { kind: sheet.kind, title: EXPORT_TEXT.FORMAT_TITLE, formats: formatRows(view.formats) };
    case EXPORT_SHEET.FILES:
      return {
        kind: sheet.kind,
        title: EXPORT_TEXT.FILES_PAGE_TITLE,
        locationText: SAMPLE_DATA.exportFiles.saveLocation,
        fileNames,
      };
    case EXPORT_SHEET.SHARE:
      return { kind: sheet.kind, title: shareFilesTitleText(fileNames.length), fileNames, targets: [...EXPORT_TEXT.SHARE_TARGETS] };
    default:
      return null;
  }
}

/** The example of a file: the sample text of its draft (P16-D to P16-F). The name has the range of the page. */
function buildPreview(format, fileName) {
  const { exportFiles } = SAMPLE_DATA;
  const base = { kind: EXPORT_SHEET.PREVIEW, format, title: EXPORT_TEXT.PREVIEW, fileName, formatTitle: formatTexts(format).title };
  if (format === EXPORT_FORMAT.CSV) {
    return { ...base, csv: exportFiles.csv };
  }
  return { ...base, lines: format === EXPORT_FORMAT.TXT ? [...exportFiles.txtLines] : [...exportFiles.jsonLines] };
}
