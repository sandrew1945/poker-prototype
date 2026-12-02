/**
 * Shows the panels and the dialogs of the page P08 over the dark page:
 * - the readings of a field (P08-E) and the edit of an action (P08-F),
 * - the edit of a card (P2-Q34: the panel of P08-F with rank keys and suit keys),
 * - the edit of the context (P08-O),
 * - the confirmation of a delete (P08-P) and the question "Is this hand over?" (P08-Q).
 * Layout: the drafts P08-hand-detail-v2-2, -5, and -6 of "Poker PRD Part 2".
 * Typed text goes into the page only as text.
 */
import { DETAIL_TEXT } from '../hand-detail-labels.js';
import { PANEL_KIND } from '../hand-detail-view.js';
import { buildElement } from './dom.js';

/** The IDs of the boxes of the panels. The page reads them before it saves. */
export const PANEL_INPUT_ID = Object.freeze({
  AMOUNT: 'detail-amount',
  CONVERSION: 'detail-conversion',
  CONTEXT_PREFIX: 'detail-context-',
});

const SHEET_BUILDERS = Object.freeze({
  [PANEL_KIND.READINGS]: buildReadingsSheet,
  [PANEL_KIND.ACTION]: buildActionSheet,
  [PANEL_KIND.CARD]: buildCardSheet,
  [PANEL_KIND.CONTEXT]: buildContextSheet,
  [PANEL_KIND.DELETE]: buildDeleteDialog,
  [PANEL_KIND.HAND_OVER]: buildHandOverDialog,
});

const DIALOG_KINDS = Object.freeze([PANEL_KIND.DELETE, PANEL_KIND.HAND_OVER]);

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
    buildElement('div', { className: isDialog ? 'detail-dialog' : 'detail-sheet', attributes: sheetAttributes(panel) }, content),
  );
}

function sheetAttributes(panel) {
  return { role: DIALOG_KINDS.includes(panel.kind) ? 'alertdialog' : 'dialog', 'aria-label': panel.title };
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
    buildElement('button', {
      className: 'button button-block',
      text: DETAIL_TEXT.ENTER_DIFFERENT_VALUE,
      attributes: { type: 'button' },
      data: { control: 'readings-different' },
    }),
  ];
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

/** P08-O: Level, SB, BB, Ante, and the position of one hand. */
function buildContextSheet(panel) {
  const fields = panel.fields.map((field) => {
    const input = buildElement('input', {
      className: 'text-input',
      attributes: {
        id: `${PANEL_INPUT_ID.CONTEXT_PREFIX}${field.id}`,
        type: 'text',
        inputmode: field.isNumber ? 'numeric' : 'text',
        autocomplete: 'off',
        autocapitalize: 'characters',
        'aria-label': field.label,
      },
      data: { contextField: field.id },
    });
    input.value = field.text;
    return buildElement('label', { className: 'context-field' }, [
      buildElement('span', { className: 'sheet-label', text: field.label }),
      input,
    ]);
  });
  const positions = panel.positions.map((position) =>
    buildElement('button', {
      className: position.isSelected ? 'position-key is-selected' : 'position-key',
      text: position.name,
      attributes: { type: 'button', 'aria-pressed': String(position.isSelected) },
      data: { position: position.name },
    }),
  );
  return [
    buildSheetHeader(panel.title),
    buildElement('div', { className: 'context-fields' }, fields),
    buildElement('div', { className: 'sheet-label', text: DETAIL_TEXT.POSITION }),
    buildElement('div', { className: 'position-keys' }, positions),
    buildElement('p', { className: 'sheet-note', text: panel.note }),
    panel.errorText ? buildElement('p', { className: 'input-error', text: panel.errorText }) : null,
    buildElement('div', { className: 'sheet-footer sheet-footer-two' }, [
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
        data: { control: 'context-save' },
      }),
    ]),
  ];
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

/** P08-Q: "Is this hand over?", "Hand is over", and "Cancel" (Part 3, M6-01-R21). */
function buildHandOverDialog(panel) {
  return [
    buildElement('h2', { className: 'dialog-title', text: panel.title }),
    buildElement('p', { className: 'dialog-line', text: panel.text }),
    dialogButton(DETAIL_TEXT.HAND_IS_OVER, 'hand-over-confirm', true),
    dialogButton(DETAIL_TEXT.CANCEL, 'panel-close', false),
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
