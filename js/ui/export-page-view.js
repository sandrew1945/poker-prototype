/**
 * Shows the page P16 (Data export) from its model (export-model.js): the
 * range, the summary, the formats with "Preview", the list "Selected hands",
 * the result of a save, and the panels (P16-A to P16-H). Layout: the drafts
 * P16-export-v2-1 to -3 of "Poker PRD Part 3". "Save to Files" and "System
 * share" are at the bottom of the page.
 *
 * The examples of the system file page and of the system share sheet are not
 * pages of the App: they have the mark "System screen (example)". Each control
 * has a data attribute that pages/p16-data-export.js reads. Text goes into the
 * page only as text.
 */
import { EXPORT_RANGE } from '../export-data.js';
import { EXPORT_TEXT } from '../export-labels.js';
import { EXPORT_RESULT, EXPORT_SHEET } from '../export-view.js';
import { buildButton, buildElement } from './dom.js';
import { buildTitleBar } from './part1-view.js';
import { buildSystemScreenMark } from './social-sheets-view.js';

/** The ID of the scroll area of the page. */
export const EXPORT_BODY_ID = 'export-body';

/** The ID of the scroll area of the list "Selected hands": the range, the count, and the row "Format" stay (P16-B). */
export const EXPORT_ROWS_ID = 'export-rows';

/** The controls of P16. pages/p16-data-export.js maps them to their state transitions. */
export const EXPORT_CONTROL = Object.freeze({
  BACK: 'export-back',
  SELECT_ALL: 'export-select-all',
  FORMATS: 'export-formats',
  SAVE: 'export-save',
  SHARE: 'export-share',
  RETRY: 'export-retry',
  SHEET_CLOSE: 'export-sheet-close',
  FILES_SAVE: 'export-files-save',
  FILES_CANCEL: 'export-files-cancel',
  /** The close control of an example of a system screen (social-sheets-view.js). */
  SYSTEM_CLOSE: 'sheet-close',
});

/**
 * Makes the parts of P16.
 * @param {object} model - the model of buildExportModel()
 * @returns {HTMLElement[]} the parts: the title bar, the body, the controls, and the layer
 */
export function buildExportPage(model) {
  return [
    buildTitleBar({ title: model.title, backControl: EXPORT_CONTROL.BACK }),
    buildElement('div', { className: model.full ? 'export-body' : 'export-body is-selection', attributes: { id: EXPORT_BODY_ID } }, [
      buildElement('span', { className: 'export-label', text: EXPORT_TEXT.RANGE }),
      buildRangeSegments(model.range),
      ...(model.full ? buildFullPart(model) : buildSelectionPart(model)),
      model.result ? buildResult(model.result) : null,
    ]),
    buildElement('div', { className: 'export-actions' }, [
      model.blockedText ? buildElement('p', { className: 'export-blocked muted', text: model.blockedText }) : null,
      buildButton(EXPORT_TEXT.SAVE_TO_FILES, {
        className: 'button button-accent button-block button-tall',
        data: { control: EXPORT_CONTROL.SAVE },
        isDisabled: !model.canExport,
      }),
      buildButton(EXPORT_TEXT.SYSTEM_SHARE, {
        className: 'button button-block',
        data: { control: EXPORT_CONTROL.SHARE },
        isDisabled: !model.canExport,
      }),
    ]),
    buildLayer(model.sheet),
  ];
}

function buildRangeSegments(range) {
  const segment = (value, label) =>
    buildElement('button', {
      className: 'hand-segment',
      text: label,
      attributes: { type: 'button', 'aria-pressed': String(value === range) },
      data: { range: value },
    });
  // The segments have the look of the segments of P09 (draft P16-A).
  return buildElement('div', { className: 'hand-segments export-segments', attributes: { role: 'group' } }, [
    segment(EXPORT_RANGE.FULL, EXPORT_TEXT.FULL_TOURNAMENT),
    segment(EXPORT_RANGE.SELECTED, EXPORT_TEXT.SELECTED_HANDS),
  ]);
}

function buildFullPart(model) {
  const { full } = model;
  return [
    buildElement('div', { className: 'export-summary' }, [
      buildElement('span', { className: 'export-summary-name', text: full.name }),
      buildElement('span', { text: full.countsText }),
      buildElement('span', { text: full.marksText }),
      buildElement('span', { className: 'export-small muted', text: model.marksNote }),
    ]),
    full.inTheFiles
      ? buildElement('div', { className: 'export-part' }, [
          buildElement('span', { className: 'export-label', text: full.inTheFiles.title }),
          buildElement('span', { text: full.inTheFiles.text }),
        ])
      : null,
    buildElement('span', { className: 'export-label', text: EXPORT_TEXT.FORMAT_TITLE }),
    buildElement('div', { className: 'export-formats' }, full.formats.map(buildFormatRow)),
    buildElement('p', { className: 'export-note muted', text: model.noGuarantee }),
    full.onThisPhone ? buildElement('p', { className: 'export-note muted', text: full.onThisPhone }) : null,
  ];
}

function buildFormatRow(row) {
  return buildElement('div', { className: 'export-format' }, [
    buildCheck(row.isSelected, row.title, { format: row.format }),
    buildElement('span', { className: 'export-format-text' }, [
      buildElement('span', { className: 'export-format-title', text: row.title }),
      buildElement('span', { className: 'export-small muted', text: row.subtitle }),
    ]),
    buildButton(EXPORT_TEXT.PREVIEW, { className: 'link-button', data: { preview: row.format } }),
  ]);
}

function buildSelectionPart(model) {
  const { selection } = model;
  return [
    buildElement('div', { className: 'export-selection-head' }, [
      buildElement('span', { className: 'export-selected-count', text: selection.countText }),
      buildButton(EXPORT_TEXT.SELECT_ALL, { className: 'link-button', data: { control: EXPORT_CONTROL.SELECT_ALL } }),
    ]),
    buildElement('span', { className: 'export-small muted', text: selection.marksText }),
    buildElement('div', { className: 'export-rows', attributes: { id: EXPORT_ROWS_ID } }, selection.rows.map(buildHandRow)),
    buildElement('button', { className: 'export-format-row', attributes: { type: 'button' }, data: { control: EXPORT_CONTROL.FORMATS } }, [
      buildElement('span', { text: EXPORT_TEXT.FORMAT }),
      buildElement('span', { className: 'export-format-row-value', text: `${selection.formatsText} ›` }),
    ]),
  ];
}

function buildHandRow(row) {
  return buildElement('button', {
    className: 'export-row',
    attributes: { type: 'button', role: 'checkbox', 'aria-checked': String(row.isSelected) },
    data: { hand: String(row.handNumber) },
  }, [
    buildElement('span', { className: row.isSelected ? 'check-box is-on' : 'check-box', attributes: { 'aria-hidden': 'true' } }),
    buildElement('span', { className: 'export-row-number', text: row.numberText }),
    buildElement('span', { className: 'export-row-text', text: row.text }),
    ...row.marks.map((mark) => buildElement('span', { className: 'tag', text: mark })),
  ]);
}

function buildCheck(isOn, label, data) {
  return buildElement('button', {
    className: isOn ? 'check-box is-on' : 'check-box',
    attributes: { type: 'button', role: 'checkbox', 'aria-checked': String(isOn), 'aria-label': label },
    data,
  });
}

function buildResult(result) {
  if (result.kind === EXPORT_RESULT.SAVED) {
    return buildElement('div', { className: 'export-result', attributes: { role: 'status' } }, [
      buildElement('span', { className: 'export-result-title', text: `✓ ${result.title}` }),
      ...result.fileNames.map((name) => buildElement('span', { text: name })),
      buildElement('span', { className: 'muted', text: result.locationText }),
    ]);
  }
  return buildElement('div', { className: 'export-result is-failed', attributes: { role: 'alert' } }, [
    buildElement('span', { className: 'export-result-title' }, [
      buildElement('span', { className: 'page-notice-mark', text: '!', attributes: { 'aria-hidden': 'true' } }),
      buildElement('span', { text: result.title }),
    ]),
    ...result.lines.map((line) => buildElement('span', { className: 'muted', text: line })),
    buildButton(result.retryText, { className: 'button button-accent button-block', data: { control: EXPORT_CONTROL.RETRY } }),
  ]);
}

// ---- Panels ----------------------------------------------------------------

function buildLayer(sheet) {
  const layer = buildElement('div', { className: 'social-layer', attributes: { id: 'export-layer' } });
  layer.hidden = sheet === null;
  if (!sheet) {
    return layer;
  }
  const builders = {
    [EXPORT_SHEET.PREVIEW]: buildPreview,
    [EXPORT_SHEET.FORMATS]: buildFormatsSheet,
    [EXPORT_SHEET.FILES]: buildFilesPage,
    [EXPORT_SHEET.SHARE]: buildShareSheet,
  };
  layer.className = sheet.kind === EXPORT_SHEET.PREVIEW ? 'social-layer is-full' : 'social-layer';
  layer.append(builders[sheet.kind](sheet));
  return layer;
}

/** P16-D to P16-F: the example of a file. The prototype makes no file. */
function buildPreview(sheet) {
  return buildElement('div', { className: 'export-preview' }, [
    buildTitleBar({ title: sheet.title, backControl: EXPORT_CONTROL.SHEET_CLOSE }),
    buildElement('div', { className: 'export-preview-file' }, [
      buildElement('span', { className: 'export-preview-name', text: sheet.fileName }),
      buildElement('span', { className: 'muted', text: sheet.formatTitle }),
    ]),
    buildElement('div', { className: 'export-preview-body' }, sheet.csv ? buildCsvPreview(sheet.csv) : [buildText(sheet.lines)]),
  ]);
}

function buildText(lines) {
  return buildElement('pre', { className: 'export-preview-text', text: lines.join('\n') });
}

function buildCsvPreview(csv) {
  return [
    buildElement('p', { className: 'export-preview-summary', text: csv.summary }),
    buildElement('span', { className: 'export-label', text: csv.columnsTitle }),
    buildElement('p', { className: 'export-preview-columns', text: csv.columns }),
    buildElement('span', { className: 'export-label', text: csv.rowsTitle }),
    ...csv.tables.map((table) =>
      buildElement('table', { className: 'export-preview-table' }, [
        buildElement('thead', {}, [buildElement('tr', {}, table.head.map((cell) => buildElement('th', { text: cell })))]),
        buildElement('tbody', {}, table.rows.map((row) => buildElement('tr', {}, row.map((cell) => buildElement('td', { text: cell }))))),
      ]),
    ),
    buildElement('span', { className: 'export-label', text: csv.textTitle }),
    buildText(csv.textLines),
  ];
}

/** The formats of the range "Selected hands" (the row "Format" of P16-B). */
function buildFormatsSheet(sheet) {
  return buildElement('div', { className: 'social-sheet', attributes: { role: 'dialog', 'aria-label': sheet.title } }, [
    buildElement('div', { className: 'sheet-handle' }),
    buildElement('div', { className: 'social-sheet-head' }, [buildElement('h2', { className: 'sheet-title', text: sheet.title })]),
    buildElement('div', { className: 'export-formats' }, sheet.formats.map(buildFormatRow)),
    buildButton(EXPORT_TEXT.DONE, { className: 'button button-accent button-block', data: { control: EXPORT_CONTROL.SHEET_CLOSE } }),
  ]);
}

/** An example of the system file page: the player selects the place (M8-05-R2). It is not a page of the App. */
function buildFilesPage(sheet) {
  return buildElement('div', { className: 'social-sheet system-screen' }, [
    buildSystemScreenMark(),
    buildElement('div', { className: 'export-files-head' }, [
      buildButton(EXPORT_TEXT.FILES_CANCEL, { className: 'link-button', data: { control: EXPORT_CONTROL.FILES_CANCEL } }),
      buildElement('span', { className: 'sheet-title', text: sheet.title }),
      buildButton(EXPORT_TEXT.FILES_SAVE, { className: 'link-button is-strong', data: { control: EXPORT_CONTROL.FILES_SAVE } }),
    ]),
    buildElement('div', { className: 'share-item' }, [
      buildElement('div', { className: 'share-item-title', text: sheet.locationText }),
      ...sheet.fileNames.map((name) => buildElement('div', { className: 'share-item-link', text: name })),
    ]),
  ]);
}

/** An example of the system share sheet with the files (M8-05-R3). A target closes it, and the App stays on P16. */
function buildShareSheet(sheet) {
  return buildElement('div', { className: 'social-sheet system-screen' }, [
    buildSystemScreenMark(),
    buildElement('div', { className: 'share-item' }, [
      buildElement('div', { className: 'share-item-title', text: sheet.title }),
      ...sheet.fileNames.map((name) => buildElement('div', { className: 'share-item-link', text: name })),
    ]),
    buildElement('div', { className: 'share-targets' }, sheet.targets.map((target) =>
      buildButton(target, { className: 'share-target', data: { filesTarget: target } }))),
  ]);
}
