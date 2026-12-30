/**
 * Shows the segment "Structure" of the page P04 from its model
 * (structure-page-model.js): the structure with its panels, the edit of a
 * Level, a new Level before a Level, the change log, the past structures, the
 * simulated camera and photo library, and the structure sheet. It also reads
 * the typed texts, and updates the messages of the edit of a Level while the
 * player types (P04-Q).
 * Text goes into the page only as text.
 */
import { CLOCK_PANEL } from '../clock-view.js';
import { levelTextMessages, STRUCTURE_PAGE_KIND } from '../structure-page-model.js';
import { buildP04Notice, buildSegments } from './clock-page-view.js';
import { buildButton, buildElement } from './dom.js';
import { buildBlockButton, buildFieldMessage, buildSheetLayer, buildTitleBar, readInput } from './part1-view.js';

/** The IDs of the boxes of the segment "Structure". */
export const STRUCTURE_INPUT_ID = Object.freeze({
  LEVEL: Object.freeze({
    smallBlind: 'p04-level-small-blind',
    bigBlind: 'p04-level-big-blind',
    ante: 'p04-level-ante',
    minutes: 'p04-level-minutes',
  }),
  PANEL_MINUTES: 'p04-panel-minutes',
  PANEL_AFTER: 'p04-panel-after',
  PANEL_TIME: 'p04-panel-time',
  CURRENT: Object.freeze({
    level: 'p04-current-level',
    timeText: 'p04-current-time',
    smallBlind: 'p04-current-small-blind',
    bigBlind: 'p04-current-big-blind',
    ante: 'p04-current-ante',
  }),
  SHEET_CELL: 'p04-sheet-input',
});

/** The SB, the BB, and the Ante are in the first row of the edit of a Level; the duration is below them. */
const BLIND_FIELD_COUNT = 3;
/** The place of the Ante in the values of a row, after the Level. */
const ANTE_COLUMN = 2;

const BUILDERS = Object.freeze({
  [STRUCTURE_PAGE_KIND.MAIN]: buildStructureMain,
  [STRUCTURE_PAGE_KIND.LEVEL_EDIT]: buildLevelEdit,
  [STRUCTURE_PAGE_KIND.CHANGE_LOG]: buildChangeLog,
  [STRUCTURE_PAGE_KIND.PAST_LIST]: buildPastList,
  [STRUCTURE_PAGE_KIND.CAPTURE]: buildCapture,
  [STRUCTURE_PAGE_KIND.SHEET_READING]: buildSheetReading,
  [STRUCTURE_PAGE_KIND.SHEET_RESULT]: buildSheetResult,
});

/**
 * Makes the children of the section for the segment "Structure".
 * @param {object} model - the model (a STRUCTURE_PAGE_KIND)
 * @returns {(Node | null)[]} the children
 */
export function buildStructurePage(model) {
  return BUILDERS[model.kind](model);
}

/**
 * Reads the typed texts of the edit of a Level.
 * @returns {{ smallBlind: string, bigBlind: string, ante: string, minutes: string }} the texts
 */
export function readLevelTexts() {
  return Object.fromEntries(Object.entries(STRUCTURE_INPUT_ID.LEVEL).map(([field, inputId]) => [field, readInput(inputId)]));
}

/**
 * Reads the typed texts of the panel "Confirm the Level now" (P04-W).
 * @returns {{ timeText: string, smallBlindText: string, bigBlindText: string, anteText: string }} the texts
 */
export function readCurrentLevelTexts() {
  const { timeText, smallBlind, bigBlind, ante } = STRUCTURE_INPUT_ID.CURRENT;
  return { timeText: readInput(timeText), smallBlindText: readInput(smallBlind), bigBlindText: readInput(bigBlind), anteText: readInput(ante) };
}

/**
 * Shows the messages of the edit of a Level for the typed texts, and makes "Save" available or not (P04-Q).
 * @param {HTMLElement} section - the section of P04
 * @param {string} anteType - the ANTE_TYPE value of the tournament: with "Each player", the Ante can be empty
 */
export function refreshLevelMessages(section, anteType) {
  const { messages, isSaveAvailable } = levelTextMessages(readLevelTexts(), anteType);
  for (const holder of section.querySelectorAll('[data-message-for]')) {
    const text = messages[holder.dataset.messageFor] ?? null;
    holder.replaceChildren(...(text ? [buildFieldMessage(text)] : []));
    const box = document.getElementById(STRUCTURE_INPUT_ID.LEVEL[holder.dataset.messageFor]);
    if (box) {
      box.classList.toggle('has-error', text !== null);
    }
  }
  const save = section.querySelector('[data-control="level-save"]');
  if (save instanceof HTMLButtonElement) {
    save.disabled = !isSaveAvailable;
  }
}

// ---- P04-C, P04-S, P04-U, P04-X ----------------------------------------------------------

function buildStructureMain(model) {
  return [
    buildTitleBar({ title: 'Clock and structure', backControl: 'page-back' }),
    buildElement('div', { className: 'p04-body' }, [
      buildSegments(model.segments),
      buildElement('div', { className: 'p04-source' }, [
        buildElement('div', { className: 'p04-source-line' }, [
          buildElement('span', { className: 'p04-source-label', text: model.source.label }),
          buildElement('span', { className: 'p04-source-name', text: model.source.name }),
        ]),
        model.source.note ? buildElement('div', { className: 'p04-note', text: model.source.note }) : null,
      ]),
      model.networkNotice ? buildP04Notice(model.networkNotice) : null,
      buildElement('div', { className: 'p04-three-buttons' }, [
        buildButton(model.sheetButtons.scanText, { className: 'button button-small', data: { control: 'scan-sheet' }, isDisabled: !model.sheetButtons.isScanAvailable }),
        buildButton(model.sheetButtons.chooseText, { className: 'button button-small', data: { control: 'choose-image' }, isDisabled: !model.sheetButtons.isScanAvailable }),
        buildButton(model.sheetButtons.pastText, { className: 'button button-small', data: { control: 'use-past' } }),
      ]),
      buildLevelTable(model),
      buildElement('div', { className: 'p04-three-buttons' }, [
        buildButton(model.actions.addLevelText, { className: 'button button-small', data: { control: 'add-level' } }),
        buildButton(model.actions.addBreakText, { className: 'button button-small', data: { control: 'add-break' }, isDisabled: !model.actions.isAddBreakAvailable }),
        buildButton(model.actions.sameDurationText, { className: 'button button-small', data: { control: 'same-duration' }, isDisabled: !model.actions.isSameDurationAvailable }),
      ]),
      buildMilestones(model.milestones),
      buildElement('button', { className: 'value-row is-control', attributes: { type: 'button' }, data: { control: 'change-log' } }, [
        buildElement('span', { className: 'p04-row-text', text: model.changeLog.label }),
        buildElement('span', { className: 'p04-row-detail', text: model.changeLog.countText }),
        buildElement('span', { className: 'row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
      ]),
    ]),
    model.panel ? buildPanel(model.panel) : null,
  ];
}

function buildLevelTable(model) {
  const head = buildElement('div', { className: 'p04-table-row is-head' }, model.columns.map((column, index) =>
    buildElement('span', { className: index === 0 ? 'p04-cell p04-cell-level' : 'p04-cell', text: column })));
  head.append(buildElement('span'));
  const rows = model.rows.map((row) => {
    const classes = ['p04-table-row'];
    if (row.kind === 'break') {
      classes.push('is-break');
    }
    if (row.isOver) {
      classes.push('is-over');
    }
    if (row.isNow) {
      classes.push('is-now');
    }
    const [first, ...rest] = row.cells;
    const firstCell = buildElement('span', { className: 'p04-cell p04-cell-level' }, [
      buildElement('span', { text: first }),
      row.isNow ? buildElement('span', { className: 'p04-tag is-check', text: model.nowText }) : null,
    ]);
    const arrow = buildElement('span', { className: 'row-arrow', text: row.isTappable ? '›' : '', attributes: { 'aria-hidden': 'true' } });
    const cells = [firstCell, ...rest.map((text, index) => buildValueCell(text, row.isAnteUnknown && index === ANTE_COLUMN)), arrow];
    if (!row.isTappable) {
      return buildElement('div', { className: classes.join(' ') }, cells);
    }
    return buildElement('button', {
      className: `${classes.join(' ')} is-control`,
      attributes: { type: 'button' },
      data: { control: 'structure-row', kind: row.isNow ? 'now' : row.kind, level: row.levelId },
    }, cells);
  });
  return buildElement('div', { className: 'p04-table', attributes: { role: 'table' } }, [head, ...rows]);
}

/** A value of a row. An Ante that is not known has the dashed box of the structure sheet (M2-04-R9). */
function buildValueCell(text, isUnknown) {
  return isUnknown
    ? buildElement('span', { className: 'p04-cell' }, [buildElement('span', { className: 'p04-cell-value is-unknown', text })])
    : buildElement('span', { className: 'p04-cell', text });
}

function buildMilestones(milestones) {
  return buildElement('div', { className: 'p04-milestones' }, [
    buildElement('h2', { className: 'p04-label', text: milestones.label }),
    buildElement('button', { className: 'value-row is-control', attributes: { type: 'button' }, data: { control: 'registration-closes' } }, [
      buildElement('span', { className: 'p04-row-text', text: milestones.registrationCloses.label }),
      buildElement('span', { className: 'p04-row-detail', text: milestones.registrationCloses.value }),
      buildElement('span', { className: 'row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
    ]),
    ...milestones.entries.map(buildMilestoneEntry),
  ]);
}

function buildMilestoneEntry(entry) {
  const text = buildElement('span', { className: 'p04-milestone-text' }, [
    buildElement('span', { className: 'p04-row-text', text: entry.label }),
    entry.sub ? buildElement('span', { className: 'p04-note', text: entry.sub }) : null,
  ]);
  if (entry.time) {
    return buildElement('div', { className: 'p04-milestone' }, [
      text,
      buildElement('span', { className: 'p04-milestone-time', text: entry.time }),
      buildButton(entry.editText, { className: 'button button-small', data: { control: 'milestone-edit', milestone: entry.milestone } }),
    ]);
  }
  return buildElement('div', { className: 'p04-milestone' }, [
    text,
    buildButton(entry.keyText, { className: 'button button-small button-accent', data: { control: 'milestone-record', milestone: entry.milestone } }),
  ]);
}

function buildPanel(panel) {
  const header = { title: panel.title, closeText: panel.closeText, closeControl: 'panel-close' };
  return buildSheetLayer(header, panelChildren(panel));
}

function panelChildren(panel) {
  const error = panel.error ? buildFieldMessage(panel.error) : null;
  if (panel.kind === CLOCK_PANEL.ADD_BREAK) {
    return [
      buildElement('div', { className: 'form-columns' }, [
        buildSelectField(panel.afterLabel, STRUCTURE_INPUT_ID.PANEL_AFTER, panel.options),
        buildNumberField(panel.durationLabel, STRUCTURE_INPUT_ID.PANEL_MINUTES, panel.minutesText),
      ]),
      error,
      buildTwoButtons(panel.cancelText, 'panel-close', panel.saveText, 'panel-save'),
    ];
  }
  if (panel.kind === CLOCK_PANEL.BREAK_EDIT) {
    return [
      buildNumberField(panel.durationLabel, STRUCTURE_INPUT_ID.PANEL_MINUTES, panel.minutesText),
      error,
      buildBlockButton(panel.saveText, 'panel-save', { isMain: true }),
      buildBlockButton(panel.deleteText, 'panel-delete'),
    ];
  }
  if (panel.kind === CLOCK_PANEL.SAME_DURATION) {
    return [
      buildNumberField(panel.fieldLabel, STRUCTURE_INPUT_ID.PANEL_MINUTES, panel.minutesText),
      buildElement('p', { className: 'form-hint', text: panel.note }),
      error,
      buildTwoButtons(panel.cancelText, 'panel-close', panel.applyText, 'panel-save'),
    ];
  }
  if (panel.kind === CLOCK_PANEL.CURRENT_LEVEL) {
    return currentLevelChildren(panel, error);
  }
  if (panel.kind === CLOCK_PANEL.REGISTRATION) {
    return [
      buildElement('div', { className: 'select-list', attributes: { role: 'listbox' } }, panel.options.map((option) =>
        buildElement('button', {
          className: option.isSelected ? 'select-option is-selected' : 'select-option',
          attributes: { type: 'button', role: 'option', 'aria-selected': String(option.isSelected) },
          data: { control: 'registration-option', value: option.value },
        }, [buildElement('span', { text: option.label }), option.isSelected ? buildElement('span', { className: 'select-check', text: '✓' }) : null]))),
    ];
  }
  return [
    buildNumberField(panel.fieldLabel, STRUCTURE_INPUT_ID.PANEL_TIME, panel.timeText, 'decimal'),
    error,
    buildTwoButtons(panel.cancelText, 'panel-close', panel.saveText, 'panel-save'),
  ];
}

/** "Confirm the Level now" (draft P04-W): the Level, the time left, and the blinds. */
function currentLevelChildren(panel, error) {
  const ids = STRUCTURE_INPUT_ID.CURRENT;
  const time = buildNumberField(panel.timeLabel, ids.timeText, panel.timeText, 'decimal');
  time.querySelector('input').placeholder = panel.timePlaceholder;
  return [
    buildElement('div', { className: 'form-columns' }, [buildSelectField(panel.levelLabel, ids.level, panel.options), time]),
    buildElement('div', { className: 'p04-blinds-row' }, panel.blinds.map(({ field, label, text }) => buildNumberField(label, ids[field], text))),
    buildElement('p', { className: 'form-hint', text: panel.note }),
    error,
    buildTwoButtons(panel.cancelText, 'panel-close', panel.confirmText, 'current-confirm'),
  ];
}

function buildTwoButtons(firstText, firstControl, secondText, secondControl) {
  return buildElement('div', { className: 'sheet-footer sheet-footer-two' }, [
    buildButton(firstText, { className: 'button', data: { control: firstControl } }),
    buildButton(secondText, { className: 'button button-accent', data: { control: secondControl } }),
  ]);
}

function buildSelectField(label, inputId, options) {
  const select = buildElement('select', { className: 'text-input p04-select', attributes: { id: inputId } },
    options.map((option) => {
      const element = buildElement('option', { text: option.label, attributes: { value: option.value } });
      element.selected = option.isSelected;
      return element;
    }));
  return buildElement('div', { className: 'form-field' }, [
    buildElement('label', { className: 'form-label', text: label, attributes: { for: inputId } }),
    select,
  ]);
}

function buildNumberField(label, inputId, text, inputMode = 'numeric') {
  const input = buildElement('input', {
    className: 'text-input',
    attributes: { id: inputId, type: 'text', inputmode: inputMode, autocomplete: 'off', maxlength: '12' },
  });
  input.value = text;
  return buildElement('div', { className: 'form-field' }, [
    buildElement('label', { className: 'form-label', text: label, attributes: { for: inputId } }),
    input,
  ]);
}

// ---- P04-V, P04-Q, P04-Y --------------------------------------------------------------------

function buildLevelEdit(model) {
  const fields = model.fields.map((field) => {
    const inputId = STRUCTURE_INPUT_ID.LEVEL[field.field];
    const box = buildElement('input', {
      className: field.message ? 'text-input has-error' : 'text-input',
      attributes: { id: inputId, type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: '12' },
    });
    box.value = field.text;
    return buildElement('div', { className: 'form-field' }, [
      buildElement('label', { className: 'form-label', text: field.label, attributes: { for: inputId } }),
      box,
      buildElement('div', { data: { messageFor: field.field } }, field.message ? [buildFieldMessage(field.message)] : []),
    ]);
  });
  return [
    buildTitleBar({ title: model.title, backControl: 'page-back' }),
    buildElement('div', { className: 'p04-body' }, [
      model.insert ? buildElement('p', { className: 'p04-insert-position', text: model.insert.positionText }) : null,
      buildElement('div', { className: 'p04-blinds-row' }, fields.slice(0, BLIND_FIELD_COUNT)),
      buildElement('div', { className: 'form-columns' }, fields.slice(BLIND_FIELD_COUNT)),
      ...(model.insert ? insertChildren(model) : [buildLevelSave(model)]),
      ...(model.changes ? changesChildren(model.changes) : []),
      ...model.notes.map((note) => buildElement('p', { className: 'p04-note', text: note })),
    ]),
  ];
}

function buildLevelSave(model) {
  return buildBlockButton(model.saveText, 'level-save', { isMain: true, isDisabled: !model.isSaveAvailable });
}

/** The preview, "Cancel", and "Save" of a new Level before a Level (draft P04-Y). */
function insertChildren(model) {
  return [
    buildElement('div', { className: 'p04-preview-box' }, [
      buildElement('p', { className: 'p04-preview', text: model.insert.preview }),
      ...model.insert.notes.map((note) => buildElement('p', { className: 'p04-note', text: note })),
    ]),
    buildElement('div', { className: 'p04-two-buttons' }, [
      buildButton(model.insert.cancelText, { className: 'button', data: { control: 'level-cancel' } }),
      buildButton(model.saveText, { className: 'button button-accent', data: { control: 'level-save' }, isDisabled: !model.isSaveAvailable }),
    ]),
  ];
}

/** The keys that change the structure, each with the preview of the new numbers below it (draft P04-V). */
function changesChildren(changes) {
  return [
    buildElement('h2', { className: 'p04-label p04-changes', text: changes.label }),
    ...changes.items.flatMap((item) => [
      buildButton(item.label, { className: 'button button-block', data: { control: 'level-change', change: item.change } }),
      item.preview ? buildElement('p', { className: 'p04-preview', text: item.preview }) : null,
    ]),
  ];
}

// ---- P04-Z, P04-T --------------------------------------------------------------------

function buildChangeLog(model) {
  const entries = model.entries.map((entry) =>
    buildElement('div', { className: 'p04-log-entry' }, [
      buildElement('div', { className: 'p04-log-head' }, [
        buildElement('span', { className: 'p04-log-time', text: entry.time }),
        entry.mark ? buildElement('span', { className: 'p04-tag is-check', text: entry.mark }) : null,
      ]),
      buildElement('div', { className: 'p04-log-text', text: entry.text }),
    ]));
  return [
    buildTitleBar({ title: model.title, backControl: 'page-back' }),
    buildElement('div', { className: 'p04-body' }, [
      buildElement('p', { className: 'p04-note', text: model.note }),
      ...(entries.length > 0 ? entries : [buildElement('p', { className: 'p04-note', text: model.emptyText })]),
    ]),
  ];
}

function buildPastList(model) {
  const rows = model.rows.map((row) =>
    buildElement('button', { className: 'p04-past-row', attributes: { type: 'button' }, data: { control: 'past-row', tournamentId: row.id } }, [
      buildElement('span', { className: 'p04-past-text' }, [
        buildElement('span', { className: 'p04-past-name', text: row.name }),
        buildElement('span', { className: 'p04-note', text: row.detail }),
      ]),
      buildElement('span', { className: 'row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
    ]));
  return [
    buildTitleBar({ title: model.title, backControl: 'page-back' }),
    buildElement('div', { className: 'p04-body' }, [
      buildElement('h2', { className: 'p04-label', text: model.label }),
      ...(rows.length > 0 ? rows : [buildElement('p', { className: 'p04-note', text: model.emptyText })]),
      ...model.notes.map((note) => buildElement('p', { className: 'p04-note', text: note })),
    ]),
  ];
}

// ---- Structure sheet ------------------------------------------------------------------

/** The simulated camera or photo library of the phone. They are not pages of the App. */
function buildCapture(model) {
  const content = model.isCamera
    ? [
        buildElement('div', { className: 'p04-capture-view' }, [buildElement('div', { className: 'p04-camera-hint', text: model.hint })]),
        buildElement('button', { className: 'p04-shutter', attributes: { type: 'button', 'aria-label': model.shutterLabel }, data: { control: 'capture-take' } }),
      ]
    : [
        buildElement('button', { className: 'p04-capture-image', attributes: { type: 'button' }, data: { control: 'capture-take' } }, [
          buildElement('span', { className: 'p04-photo' }, [buildElement('span', { text: 'Sheet' })]),
          buildElement('span', { text: model.sampleImageText }),
        ]),
      ];
  return [
    buildElement('div', { className: 'p04-capture' }, [
      buildElement('p', { className: 'tool-mark', text: 'Prototype tool' }),
      buildElement('p', { className: 'p04-capture-title', text: model.toolText }),
      ...content,
      buildButton(model.cancelText, { className: 'button', data: { control: 'capture-cancel' } }),
    ]),
  ];
}

function buildSheetReading(model) {
  return [
    buildTitleBar({ title: model.title, backControl: 'page-back' }),
    buildElement('div', { className: 'p04-body p04-sheet-reading' }, [
      buildElement('div', { className: 'p04-sheet-image', attributes: { 'aria-hidden': 'true' } }, [buildElement('span', { text: model.imageText })]),
      buildElement('div', { className: 'p04-reading-title', text: model.readingText }),
      buildElement('div', { className: 'p04-progress', attributes: { role: 'progressbar', 'aria-label': model.readingText } }, [
        buildElement('div', { className: 'p04-progress-bar' }),
      ]),
      ...model.notes.map((note) => buildElement('p', { className: 'p04-note', text: note })),
    ]),
  ];
}

function buildSheetResult(model) {
  const head = buildElement('div', { className: 'p04-sheet-row is-head' }, [
    ...model.columns.map((column, index) => buildElement('span', { className: index === 0 ? 'p04-cell p04-cell-level' : 'p04-cell', text: column })),
    buildElement('span', { className: 'p04-cell' }),
  ]);
  const rows = model.rows.map((row) => buildSheetRow(row, model.texts));
  return [
    buildTitleBar({ title: model.title, backControl: 'page-back' }),
    buildElement('div', { className: 'p04-body' }, [
      buildElement('div', { className: 'p04-sheet-head' }, [
        buildElement('span', { className: 'p04-sheet-thumb', text: String(model.imageCount), attributes: { 'aria-hidden': 'true' } }),
        buildButton(model.addImageText, { className: 'button button-small', data: { control: 'sheet-add-image' } }),
        buildElement('div', { className: 'p04-sheet-summary' }, [
          buildElement('span', { className: 'p04-sheet-count', text: model.summaryText }),
          buildElement('span', { className: 'p04-sheet-tags' }, [
            buildElement('span', { className: 'p04-tag is-check', text: model.checkText }),
            buildElement('span', { className: 'p04-tag is-unknown', text: model.unknownText }),
          ]),
        ]),
      ]),
      buildElement('div', { className: 'p04-table' }, [head, ...rows]),
      buildButton(model.addRowText, { className: 'button button-small p04-add-row', data: { control: 'sheet-add-row' } }),
      model.error ? buildFieldMessage(model.error) : null,
      buildBlockButton(model.useText, 'sheet-use', { isMain: true }),
      buildBlockButton(model.discardText, 'sheet-discard'),
    ]),
  ];
}

function buildSheetRow(row, texts) {
  const cells = row.cells.map((cell) => {
    if (cell.isEmpty) {
      return buildElement('span', { className: 'p04-cell' });
    }
    if (cell.isEditing) {
      const input = buildElement('input', {
        className: 'text-input p04-cell-input',
        attributes: { id: STRUCTURE_INPUT_ID.SHEET_CELL, type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: '12' },
      });
      input.value = cell.editingText;
      return buildElement('span', { className: 'p04-cell' }, [input]);
    }
    const classes = ['p04-cell-value'];
    if (cell.text === null) {
      classes.push('is-unknown');
    } else if (cell.isCheck) {
      classes.push('is-check');
    }
    return buildElement('span', { className: 'p04-cell' }, [
      buildElement('button', {
        className: classes.join(' '),
        text: cell.text ?? texts.unknown,
        attributes: { type: 'button' },
        data: { control: 'sheet-cell', index: String(row.index), field: cell.field },
      }),
    ]);
  });
  return buildElement('div', { className: row.kind === 'break' ? 'p04-sheet-row is-break' : 'p04-sheet-row' }, [
    buildElement('span', { className: 'p04-cell p04-cell-level', text: row.label }),
    ...cells,
    buildElement('span', { className: 'p04-cell' }, [
      buildElement('button', {
        className: 'p04-row-delete',
        text: '×',
        attributes: { type: 'button', 'aria-label': `${texts.deleteRow} ${row.label}` },
        data: { control: 'sheet-delete-row', index: String(row.index) },
      }),
    ]),
  ]);
}
