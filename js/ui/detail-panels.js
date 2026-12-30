/**
 * Shows the panels and the pop-ups of the page P08 over the dark page (the models are in hand-detail-panels.js):
 * - the readings of a field (P08-E) and the edit of an action (P08-F),
 * - the edit of a card (P2-Q34: the panel of P08-F with rank keys and suit keys),
 * - the edit of the context with the start chips (P08-X, P08-Y), and the edit of the result (P08-Z),
 * - the tags (P06-K),
 * - the confirmation of a delete (P08-P) and the missing information before a request (P08-U to P08-W).
 * Layout: the drafts P08-hand-detail-v2-2, -6, -8, and -9 of "Poker PRD Part 2".
 * Typed text goes into the page only as text.
 */
import { DETAIL_TEXT } from '../hand-detail-labels.js';
import { PANEL_KIND } from '../hand-detail-view.js';
import { OUTCOME } from '../hand-record.js';
import { buildElement } from './dom.js';
import { buildMissingFooter, buildMissingItemRows } from './missing-items-view.js';
import { buildTagSheetContent } from './tag-sheet-view.js';

/** The IDs of the boxes of the panels. The page reads them before it saves. */
export const PANEL_INPUT_ID = Object.freeze({
  AMOUNT: 'detail-amount',
  CONVERSION: 'detail-conversion',
  CONTEXT_PREFIX: 'detail-context-',
  POSITIONS: 'detail-context-position-keys',
  START_CHIPS_BB: 'detail-start-chips-bb',
  NET: 'detail-result-net',
  NET_CONVERSION: 'detail-result-conversion',
});

const SHEET_BUILDERS = Object.freeze({
  [PANEL_KIND.READINGS]: buildReadingsSheet,
  [PANEL_KIND.ACTION]: buildActionSheet,
  [PANEL_KIND.CARD]: buildCardSheet,
  [PANEL_KIND.CONTEXT]: buildContextSheet,
  [PANEL_KIND.RESULT]: buildResultSheet,
  [PANEL_KIND.TAGS]: (panel) => buildTagSheetContent(panel, 'panel-close'),
  [PANEL_KIND.DELETE]: buildDeleteDialog,
  [PANEL_KIND.MISSING]: buildMissingDialog,
});

const DIALOG_KINDS = Object.freeze([PANEL_KIND.DELETE, PANEL_KIND.MISSING]);

/**
 * Shows the panel of the model, or hides the layer.
 * @param {HTMLElement} layer - the layer of the panels
 * @param {object | null} panel - the panel model, or null
 * @param {{ bigBlind: number | null }} context - the BB of the hand, for the line below the amount
 */
export function renderDetailPanel(layer, panel, { bigBlind }) {
  layer.hidden = panel === null;
  if (!panel) {
    layer.replaceChildren();
    return;
  }
  const isDialog = DIALOG_KINDS.includes(panel.kind);
  const content = SHEET_BUILDERS[panel.kind](panel, bigBlind);
  layer.className = isDialog ? 'detail-layer is-dialog' : 'detail-layer';
  layer.replaceChildren(
    buildElement('div', { className: containerClass(panel, isDialog), attributes: sheetAttributes(panel) }, content),
  );
}

function containerClass(panel, isDialog) {
  if (!isDialog) {
    return 'detail-sheet';
  }
  return panel.kind === PANEL_KIND.MISSING ? 'detail-dialog is-missing' : 'detail-dialog';
}

/**
 * Shows the position keys of the context panel again, for example after a new number of players.
 * @param {HTMLElement} container - the element of the keys (PANEL_INPUT_ID.POSITIONS)
 * @param {{ name: string, isSelected: boolean }[]} positions - the keys
 */
export function renderPositionKeys(container, positions) {
  container.replaceChildren(...positions.map(buildPositionKey));
}

function sheetAttributes(panel) {
  return { role: panel.kind === PANEL_KIND.DELETE ? 'alertdialog' : 'dialog', 'aria-label': panel.title };
}

function buildSheetHeader(title) {
  return buildElement('div', { className: 'sheet-header' }, [
    buildElement('h2', { className: 'sheet-title', text: title }),
    buildElement('button', {
      className: 'picker-close',
      text: '×',
      attributes: { type: 'button', 'aria-label': DETAIL_TEXT.CLOSE },
      data: { control: 'panel-close' },
    }),
  ]);
}

/** P08-E: the readings of a field that is not sure. The current reading is selected. */
function buildReadingsSheet(panel) {
  const options = panel.options.map((option) =>
    buildElement(
      'button',
      {
        className: 'reading',
        attributes: { type: 'button', 'aria-pressed': String(option.isSelected) },
        data: { reading: String(option.index) },
      },
      [
        buildElement('span', { className: 'picker-radio', attributes: { 'aria-hidden': 'true' } }),
        buildElement('span', { className: 'reading-text' }, [
          buildElement('span', { className: 'reading-main', text: option.mainText }),
          buildElement('span', { className: 'reading-detail', text: option.detailText }),
        ]),
      ],
    ),
  );
  return [
    buildSheetHeader(panel.title),
    buildElement('p', { className: 'sheet-subtitle', text: panel.subtitle }),
    ...options,
    panel.hasDifferentValue
      ? buildElement('button', {
          className: 'button button-block',
          text: DETAIL_TEXT.ENTER_DIFFERENT_VALUE,
          attributes: { type: 'button' },
          data: { control: 'readings-different' },
        })
      : null,
  ].filter((element) => element !== null);
}

/** P08-F: the kind of the action, the amount with its unit, and "Done". */
function buildActionSheet(panel, bigBlind) {
  const types = panel.types.map((type) =>
    buildElement('button', {
      className: type.isSelected ? 'chip is-selected' : 'chip',
      text: type.text,
      attributes: { type: 'button', 'aria-pressed': String(type.isSelected) },
      data: { actionType: type.type },
    }),
  );
  return [
    buildSheetHeader(panel.title),
    buildElement('div', { className: 'sheet-label', text: DETAIL_TEXT.ACTION }),
    buildElement('div', { className: 'chip-row' }, types),
    panel.showsAmount ? buildAmountPart(panel, bigBlind) : null,
    panel.errorText ? buildElement('p', { className: 'input-error', text: panel.errorText }) : null,
    buildElement('div', { className: 'sheet-footer' }, [
      buildElement('button', {
        className: 'button button-accent sheet-done',
        text: DETAIL_TEXT.DONE,
        attributes: { type: 'button' },
        data: { control: 'action-done' },
      }),
    ]),
  ];
}

function buildAmountPart(panel, bigBlind) {
  const input = buildElement('input', {
    className: 'text-input',
    attributes: {
      id: PANEL_INPUT_ID.AMOUNT,
      type: 'text',
      inputmode: 'decimal',
      autocomplete: 'off',
      'aria-label': DETAIL_TEXT.AMOUNT,
    },
    data: {
      inputUnit: panel.unit,
      inputType: panel.types.find((type) => type.isSelected).type,
      bigBlind: String(bigBlind ?? ''),
    },
  });
  input.value = panel.amountText;
  const units = panel.units.map((unit) =>
    buildElement('button', {
      className: unit.isSelected ? 'unit-option is-selected' : 'unit-option',
      text: unit.text,
      attributes: { type: 'button', 'aria-pressed': String(unit.isSelected) },
      data: { unit: unit.unit },
    }),
  );
  return buildElement('div', {}, [
    buildElement('div', { className: 'sheet-label', text: DETAIL_TEXT.AMOUNT }),
    buildElement('div', { className: 'input-row' }, [input, buildElement('div', { className: 'unit-switch' }, units)]),
    buildElement('p', {
      className: 'sheet-note',
      text: panel.conversionText,
      attributes: { id: PANEL_INPUT_ID.CONVERSION, 'aria-live': 'polite' },
    }),
  ]);
}

/** P2-Q34: the rank keys and the suit keys of one card. A second tap on the selected suit removes it. */
function buildCardSheet(panel) {
  const keys = (values, attribute) =>
    values.map((key) =>
      buildElement('button', {
        className: key.isSelected ? 'key card-key is-selected' : 'key card-key',
        text: key.value,
        attributes: { type: 'button', 'aria-pressed': String(key.isSelected) },
        data: { [attribute]: key.value },
      }),
    );
  const done = buildElement('button', {
    className: 'button button-accent sheet-done',
    text: DETAIL_TEXT.DONE,
    attributes: { type: 'button' },
    data: { control: 'card-done' },
  });
  done.disabled = !panel.canSave;
  return [
    buildSheetHeader(panel.title),
    buildElement('div', { className: 'sheet-label', text: DETAIL_TEXT.RANK }),
    buildElement('div', { className: 'card-panel-keys' }, keys(panel.ranks, 'rank')),
    buildElement('div', { className: 'sheet-label', text: DETAIL_TEXT.SUIT }),
    buildElement('div', { className: 'card-panel-keys card-panel-suits' }, keys(panel.suits, 'suit')),
    buildElement('div', { className: 'sheet-footer' }, [done]),
  ];
}

/** P08-X: the Level, the blinds, the players, the position, the start chips with their source, and the two options. */
function buildContextSheet(panel) {
  return [
    buildSheetHeader(panel.title),
    buildElement('div', { className: 'context-fields' }, panel.fields.map(buildContextField)),
    buildElement('div', { className: 'sheet-label', text: DETAIL_TEXT.POSITION }),
    buildElement('div', { className: 'position-keys', attributes: { id: PANEL_INPUT_ID.POSITIONS } }, panel.positions.map(buildPositionKey)),
    ...buildStartChipsPart(panel.startChips),
    buildElement(
      'div',
      { className: 'context-scopes', attributes: { role: 'radiogroup', 'aria-label': 'Change' } },
      panel.scopes.map(buildScopeOption),
    ),
    panel.errorText ? buildElement('p', { className: 'input-error', text: panel.errorText }) : null,
    buildCancelSaveKeys('context-save'),
  ].filter((element) => element !== null);
}

function buildContextInput(id, label, text, inputMode, placeholder = '') {
  const input = buildElement('input', {
    className: 'text-input',
    attributes: {
      id: `${PANEL_INPUT_ID.CONTEXT_PREFIX}${id}`,
      type: 'text',
      inputmode: inputMode,
      autocomplete: 'off',
      autocapitalize: 'characters',
      placeholder,
      'aria-label': label,
    },
    data: { contextField: id },
  });
  input.value = text;
  return input;
}

function buildContextField(field) {
  return buildElement('label', { className: 'context-field' }, [
    buildElement('span', { className: 'sheet-label', text: field.label }),
    buildContextInput(field.id, field.label, field.text, field.isNumber ? 'numeric' : 'text'),
  ]);
}

function buildPositionKey(position) {
  return buildElement('button', {
    className: position.isSelected ? 'position-key is-selected' : 'position-key',
    text: position.name,
    attributes: { type: 'button', 'aria-pressed': String(position.isSelected) },
    data: { position: position.name },
  });
}

function buildStartChipsPart(startChips) {
  return [
    buildElement('div', { className: 'sheet-label', text: DETAIL_TEXT.START_CHIPS }),
    buildElement('div', { className: 'input-row' }, [
      buildContextInput('startChipsText', DETAIL_TEXT.START_CHIPS, startChips.text, 'numeric', DETAIL_TEXT.EMPTY),
      buildInputSide(PANEL_INPUT_ID.START_CHIPS_BB, startChips.bigBlindsText),
    ]),
    buildElement('p', { className: 'sheet-note', text: startChips.sourceText }),
    buildElement('p', { className: 'sheet-note', text: DETAIL_TEXT.CAN_BE_EMPTY }),
  ];
}

/** The number of BB next to a box. The page changes it while the player types. */
function buildInputSide(id, text) {
  return buildElement('span', { className: 'input-side', text, attributes: { id, 'aria-live': 'polite' } });
}

/** "This hand only" or "This hand and the start chips of later hands" (M4-08-R12). */
function buildScopeOption(scope) {
  return buildElement(
    'button',
    {
      className: 'context-scope',
      attributes: { type: 'button', role: 'radio', 'aria-checked': String(scope.isSelected) },
      data: { scope: scope.appliesToLater ? 'later' : 'this' },
    },
    [
      buildElement('span', { className: 'picker-radio', attributes: { 'aria-hidden': 'true' } }),
      buildElement('span', { text: scope.text }),
    ],
  );
}

/** P08-Z: "Win", "Lose", or "Split pot", the net result with its number of BB, and the net that the App calculates. */
function buildResultSheet(panel) {
  const input = buildElement('input', {
    className: 'text-input',
    attributes: {
      id: PANEL_INPUT_ID.NET,
      type: 'text',
      inputmode: resultInputMode(panel.outcome),
      autocomplete: 'off',
      'aria-label': DETAIL_TEXT.NET_RESULT,
    },
  });
  input.value = panel.netText;
  return [
    buildSheetHeader(panel.title),
    buildElement('div', { className: 'result-options' }, panel.options.map((option) =>
      buildElement('button', {
        className: option.isSelected ? 'unit-option is-selected' : 'unit-option',
        text: option.text,
        attributes: { type: 'button', 'aria-pressed': String(option.isSelected) },
        data: { resultOption: option.outcome },
      }))),
    buildElement('div', { className: 'sheet-label', text: DETAIL_TEXT.NET_RESULT }),
    buildElement('div', { className: 'input-row' }, [
      input,
      buildInputSide(PANEL_INPUT_ID.NET_CONVERSION, panel.conversionText),
    ]),
    panel.calculatedText ? buildElement('p', { className: 'sheet-note', text: panel.calculatedText }) : null,
    panel.errorText ? buildElement('p', { className: 'input-error', text: panel.errorText }) : null,
    buildCancelSaveKeys('result-save'),
  ].filter((element) => element !== null);
}

/** With "Win" or "Lose", the App knows the sign: the number pad is sufficient. The number pad of iOS has no minus sign. */
function resultInputMode(outcome) {
  return outcome === OUTCOME.WON || outcome === OUTCOME.LOST ? 'numeric' : 'text';
}

function buildCancelSaveKeys(saveControl) {
  return buildElement('div', { className: 'sheet-footer sheet-footer-two' }, [
    buildElement('button', {
      className: 'button',
      text: DETAIL_TEXT.CANCEL,
      attributes: { type: 'button' },
      data: { control: 'panel-close' },
    }),
    buildElement('button', {
      className: 'button button-accent',
      text: DETAIL_TEXT.SAVE,
      attributes: { type: 'button' },
      data: { control: saveControl },
    }),
  ]);
}

/** P08-P: three lines, "Delete", and "Cancel" (M4-10-R17). */
function buildDeleteDialog(panel) {
  return [
    buildElement('h2', { className: 'dialog-title', text: panel.title }),
    ...panel.lines.map((line) => buildElement('p', { className: 'dialog-line', text: line })),
    dialogButton(DETAIL_TEXT.DELETE, 'delete-confirm', true),
    dialogButton(DETAIL_TEXT.CANCEL, 'panel-close', false),
  ];
}

/** P08-U, P08-V, and P08-W: the missing items, one line, and two keys (Part 3, M6-01-R23, M7-03-R16). */
function buildMissingDialog(panel) {
  return [
    buildElement('h2', { className: 'dialog-title', text: panel.title }),
    ...buildMissingItemRows(panel.rows),
    ...buildMissingFooter(panel),
  ];
}

function dialogButton(text, control, isAccent) {
  return buildElement('button', {
    className: isAccent ? 'button button-accent button-block' : 'button button-block',
    text,
    attributes: { type: 'button' },
    data: { control },
  });
}
