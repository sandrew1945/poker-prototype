/**
 * Shows the page P03 (Tournament information) from its model
 * (tournament-info-model.js): the new tournament (P03-A), the edit (P03-N),
 * the information of a tournament (P03-J, P03-K, P03-O), the panel of the Buy-ins
 * and the prize (P03-L), of one Buy-in (P03-D), of the end (P03-M), and of the
 * prize, and the confirmation of the delete (P03-G).
 */
import { PANEL_KIND } from '../part1-views.js';
import { INFO_PAGE_KIND } from '../tournament-info-model.js';
import { buildButton, buildElement } from './dom.js';
import {
  buildBlockButton, buildCurrencyField, buildDialogLayer, buildFieldMessage, buildSheetLayer, buildTextField,
  buildTitleBar, buildValueRow, readInput,
} from './part1-view.js';

/** The IDs of the boxes of P03. */
export const INFO_INPUT_ID = Object.freeze({
  NAME: 'p03-name',
  DATE: 'p03-date',
  BUY_IN: 'p03-buy-in',
  START_CHIPS: 'p03-start-chips',
  PANEL_AMOUNT: 'p03-panel-amount',
});

/**
 * Makes the children of the section of P03.
 * @param {object} model - the model of P03
 * @returns {(Node | null)[]} the children
 */
export function buildTournamentInfoPage(model) {
  if (model.kind === INFO_PAGE_KIND.NEW) {
    return [buildTitleBar({ title: model.title, backControl: 'page-back' }), buildNewForm(model)];
  }
  if (model.kind === INFO_PAGE_KIND.EDIT) {
    return [buildTitleBar({ title: model.title, backControl: 'edit-back' }), buildEditForm(model)];
  }
  return [
    buildTitleBar({ title: model.title, backControl: 'page-back', side: { control: 'edit', label: model.editText } }),
    model.currentHand ? buildCurrentHand(model.currentHand) : null,
    buildInfo(model),
    model.panel ? buildPanel(model.panel) : null,
    model.deleteDialog ? buildDeleteDialog(model.deleteDialog) : null,
  ];
}

/**
 * Reads the texts of the form of P03-A or P03-N.
 * @param {HTMLElement} section - the section of P03
 * @returns {{ name: string, date: string, currency: string, buyIn: string, startChips: string, anteType: string }} the
 *   texts; "anteType" is "" on P03-A, which has no control for it
 */
export function readInfoForm(section) {
  const currency = section.querySelector('[data-control="currency-list"]');
  const anteType = section.querySelector('[data-ante-type][aria-pressed="true"]');
  return {
    name: readInput(INFO_INPUT_ID.NAME),
    date: readInput(INFO_INPUT_ID.DATE),
    currency: currency ? currency.dataset.value : '',
    buyIn: readInput(INFO_INPUT_ID.BUY_IN),
    startChips: readInput(INFO_INPUT_ID.START_CHIPS),
    anteType: anteType ? anteType.dataset.anteType : '',
  };
}

// ---- New tournament and edit -------------------------------------------------------

/** P03-A: the name, the date and the game, the currency and the Buy-in, the starting chips, and "Start tournament". */
function buildNewForm(model) {
  const { fields } = model;
  return buildElement('div', { className: 'part1-body' }, [
    buildTextField(fields.name, INFO_INPUT_ID.NAME),
    buildElement('div', { className: 'form-columns' }, [
      buildTextField(fields.date, INFO_INPUT_ID.DATE),
      buildTextField({ id: 'game', label: fields.game.label, text: fields.game.text, isReadOnly: true }, 'p03-game'),
    ]),
    buildElement('div', { className: 'form-columns' }, [
      buildCurrencyField(fields.currency),
      buildTextField(fields.buyIn, INFO_INPUT_ID.BUY_IN),
    ]),
    buildTextField(fields.startChips, INFO_INPUT_ID.START_CHIPS),
    buildBlockButton(model.startText, 'start', { isMain: true }),
  ]);
}

/** P03-N: the name, the date, the starting chips, the currency with its list and its note, and the type of the Ante. */
function buildEditForm(model) {
  const { fields } = model;
  return buildElement('div', { className: 'part1-body' }, [
    buildTextField(fields.name, INFO_INPUT_ID.NAME),
    buildTextField(fields.date, INFO_INPUT_ID.DATE),
    buildTextField(fields.startChips, INFO_INPUT_ID.START_CHIPS),
    buildCurrencyField(fields.currency),
    buildElement('p', { className: 'form-hint', text: model.currencyNote }),
    buildAnteTypeField(model.anteType),
    buildElement('div', { className: 'sheet-footer sheet-footer-two' }, [
      buildButton(model.cancelText, { className: 'button', data: { control: 'edit-cancel' } }),
      buildButton(model.saveText, { className: 'button button-accent', data: { control: 'edit-save' } }),
    ]),
  ]);
}

/** The two types of the Ante and their notes (M1-01-R20). */
function buildAnteTypeField({ label, options, notes }) {
  return buildElement('div', { className: 'form-field' }, [
    buildElement('span', { className: 'form-label', text: label }),
    buildElement('div', { className: 'chip-row ante-type-options', attributes: { role: 'group', 'aria-label': label } }, options.map((option) =>
      buildElement('button', {
        className: option.isSelected ? 'chip is-selected' : 'chip',
        text: option.label,
        attributes: { type: 'button', 'aria-pressed': String(option.isSelected) },
        data: { anteType: option.value },
      }))),
    ...notes.map((note) => buildElement('p', { className: 'form-hint', text: note })),
  ]);
}

// ---- Information -------------------------------------------------------------------

/** The row of the current hand (drafts P03-J and P03-K). */
function buildCurrentHand({ title, isDraft, text, continueText }) {
  return buildElement('div', { className: 'current-hand' }, [
    buildElement('div', { className: 'current-hand-text' }, [
      buildElement('div', { className: 'current-hand-title' }, [
        buildElement('span', { text: title }),
        isDraft ? buildElement('span', { className: 'tag', text: 'Draft' }) : null,
      ]),
      text ? buildElement('div', { className: 'current-hand-raw', text }) : null,
    ]),
    buildButton(continueText, { className: 'button button-accent current-hand-continue', data: { control: 'continue' } }),
  ]);
}

function buildInfo(model) {
  return buildElement('div', { className: 'part1-body' }, [
    buildElement('h2', { className: 'part1-section-label', text: model.review.label }),
    buildElement('div', { className: 'value-rows' }, model.review.rows.map((row) => buildValueRow(row))),
    buildElement('div', { className: 'value-rows history-row' }, [buildValueRow(model.historyRow)]),
    buildElement('h2', { className: 'part1-section-label', text: model.basicLabel }),
    buildElement('div', { className: 'value-rows' }, model.basicRows.map((row) => buildValueRow(row))),
    ...(model.financial ? buildFinancial(model.financial) : []),
    buildActions(model.actions),
  ]);
}

/** The financial summary: the total of the Buy-ins, the prize, and the net result (M1-04-R2). */
function buildFinancial({ label, cells }) {
  return [
    buildElement('h2', { className: 'part1-section-label', text: label }),
    buildElement('div', { className: 'financial-box' }, cells.map((cell) =>
      buildElement('div', { className: 'financial-cell' }, [
        buildElement('span', { className: 'financial-value', text: cell.value }),
        buildElement('span', { className: 'financial-label', text: cell.label }),
      ]))),
  ];
}

/** The controls at the bottom: "End tournament" or "Open again", and the link of the delete. */
function buildActions({ main, link }) {
  return buildElement('div', { className: 'info-actions' }, [
    buildBlockButton(main.label, main.control, { isMain: main.isMain }),
    buildButton(link.label, { className: 'link-button info-delete-link', data: { control: link.control } }),
  ]);
}

// ---- Panels and the confirmation -------------------------------------------------------

function buildPanel(panel) {
  if (panel.kind === PANEL_KIND.MONEY) {
    return buildMoneyPanel(panel);
  }
  const amount = buildTextField(
    { id: 'panelAmount', label: panel.label, text: panel.text, placeholder: panel.placeholder, inputMode: 'decimal' },
    INFO_INPUT_ID.PANEL_AMOUNT,
  );
  const header = { title: panel.title, closeText: panel.closeText, closeControl: 'panel-close' };
  if (panel.kind === PANEL_KIND.BUY_IN) {
    return buildSheetLayer(header, [
      amount,
      panel.note ? buildElement('p', { className: 'form-hint', text: panel.note }) : null,
      panel.errorText ? buildFieldMessage(panel.errorText) : null,
      buildPanelFooter(
        panel.deleteText ? { label: panel.deleteText, control: 'buy-in-delete' } : null,
        { label: panel.saveText, control: 'buy-in-save' },
      ),
    ]);
  }
  const results = panel.results.map((result) =>
    buildElement('button', {
      className: result.isSelected ? 'chip is-selected' : 'chip',
      text: result.value,
      attributes: { type: 'button', 'aria-pressed': String(result.isSelected) },
      data: { result: result.value },
    }));
  const isEnd = panel.kind === PANEL_KIND.END;
  return buildSheetLayer(header, [
    amount,
    buildElement('p', { className: 'form-hint', text: panel.note }),
    panel.errorText ? buildFieldMessage(panel.errorText) : null,
    panel.resultLabel ? buildElement('span', { className: 'form-label', text: panel.resultLabel }) : null,
    results.length > 0 ? buildElement('div', { className: 'chip-row result-options' }, results) : null,
    panel.endNote ? buildElement('p', { className: 'form-hint', text: panel.endNote }) : null,
    buildPanelFooter(
      panel.skipText ? { label: panel.skipText, control: 'end-skip' } : null,
      { label: panel.saveText, control: isEnd ? 'end-confirm' : 'prize-save' },
    ),
  ]);
}

/** The Buy-ins with "+ Add a Buy-in", the prize, and the financial summary (P03-L). */
function buildMoneyPanel({ title, closeText, buyIns, prizeRow, financial }) {
  return buildSheetLayer({ title, closeText, closeControl: 'panel-close' }, [
    buildElement('div', { className: 'value-rows' }, [
      ...buyIns.rows.map((row) => buildValueRow(row, { buyIn: String(row.index) })),
      buyIns.emptyText ? buildValueRow({ label: buyIns.label, value: buyIns.emptyText }) : null,
    ]),
    buildBlockButton(buyIns.addText, 'add-buy-in'),
    buildElement('div', { className: 'value-rows' }, [buildValueRow(prizeRow)]),
    ...buildFinancial(financial),
  ]);
}

function buildPanelFooter(secondary, main) {
  const mainButton = buildButton(main.label, { className: 'button button-accent', data: { control: main.control } });
  if (!secondary) {
    return buildElement('div', { className: 'sheet-footer' }, [mainButton]);
  }
  return buildElement('div', { className: 'sheet-footer sheet-footer-two' }, [
    buildButton(secondary.label, { className: 'button', data: { control: secondary.control } }),
    mainButton,
  ]);
}

/** The confirmation of the delete (P03-G). */
function buildDeleteDialog(dialog) {
  return buildDialogLayer(dialog.title, [
    ...dialog.strongLines.map((line) => buildElement('p', { className: 'dialog-line dialog-strong', text: line })),
    ...dialog.lines.map((line) => buildElement('p', { className: 'dialog-line muted', text: line })),
    buildBlockButton(dialog.deleteText, 'delete-confirm', { isMain: true }),
    buildBlockButton(dialog.cancelText, 'delete-cancel'),
  ]);
}
