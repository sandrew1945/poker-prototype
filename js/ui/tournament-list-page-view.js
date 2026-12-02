/**
 * Shows the page P02 (Tournament list) from its model
 * (tournament-list-model.js): the card "In progress", the summary, the list
 * "Ended", "+ New tournament" at the bottom, the selection of the period
 * (P02-C), and the question for a second tournament in progress (P02-F).
 */
import { buildButton, buildElement } from './dom.js';
import {
  buildBlockButton, buildDialogLayer, buildFieldMessage, buildSheetLayer, buildTextField, buildTitleBar,
} from './part1-view.js';

/** The IDs of the boxes of the selection of the period. */
export const PERIOD_INPUT_ID = Object.freeze({ FROM: 'p02-from', TO: 'p02-to' });

/**
 * Makes the children of the section of P02.
 * @param {object} model - the model of P02
 * @returns {(Node | null)[]} the children
 */
export function buildTournamentListPage(model) {
  const title = buildTitleBar({ title: model.title });
  if (model.empty) {
    return [title, buildEmpty(model)];
  }
  return [
    title,
    buildElement('div', { className: 'part1-body' }, [
      model.inProgress ? buildInProgress(model.inProgress) : null,
      model.summary ? buildSummary(model.summary) : null,
      model.ended ? buildEnded(model.ended) : null,
    ]),
    buildElement('div', { className: 'part1-footer' }, [
      buildBlockButton(model.newTournament.label, 'new', { isMain: model.newTournament.isMain }),
    ]),
    model.sheet ? buildPeriodSheet(model.sheet) : null,
    model.dialog ? buildSecondDialog(model.dialog) : null,
  ];
}

/** The first use: no tournament (P02-B). */
function buildEmpty(model) {
  return buildElement('div', { className: 'part1-body list-empty' }, [
    buildElement('p', { className: 'list-empty-title', text: model.empty.title }),
    buildElement('p', { className: 'muted', text: model.empty.line }),
    buildBlockButton(model.newTournament.label, 'new', { isMain: true }),
  ]);
}

/** The card of the tournament in progress. A tap on the card opens P03; "Continue" opens P06. */
function buildInProgress(card) {
  return buildElement('section', { className: 'part1-section' }, [
    buildElement('h2', { className: 'part1-section-label', text: card.label }),
    buildElement('div', { className: 'progress-card' }, [
      buildElement('button', { className: 'progress-card-main', attributes: { type: 'button' }, data: { tournament: card.id } }, [
        buildElement('span', { className: 'progress-card-name', text: card.name }),
        buildElement('span', { className: 'progress-card-detail', text: card.detail }),
        buildElement('span', { className: 'progress-card-detail', text: card.hands }),
      ]),
      buildButton(card.continueText, { className: 'button button-accent progress-card-continue', data: { control: 'continue' } }),
    ]),
  ]);
}

/** The summary with the selector of the period (M1-04). */
function buildSummary(summary) {
  const counts = summary.counts.map((cell) => buildCell(cell, 'summary-count'));
  const currencies = summary.currencies.map((group) =>
    buildElement('div', { className: 'summary-currency' }, [
      buildElement('div', { className: 'summary-currency-head', text: group.header }),
      buildElement('div', { className: 'summary-cells' }, group.cells.map((cell) => buildCell(cell, 'summary-cell'))),
    ]));
  return buildElement('section', { className: 'part1-section' }, [
    buildElement('div', { className: 'summary-head' }, [
      buildElement('h2', { className: 'part1-section-label', text: summary.label }),
      buildElement('button', {
        className: summary.isPeriodSet ? 'period-chip is-set' : 'period-chip',
        attributes: { type: 'button' },
        data: { control: 'period' },
      }, [buildElement('span', { text: summary.periodText }), buildElement('span', { className: 'select-arrow', text: '⌄', attributes: { 'aria-hidden': 'true' } })]),
    ]),
    buildElement('div', { className: 'summary-box' }, [
      buildElement('div', { className: 'summary-counts' }, counts),
      ...currencies,
      summary.emptyText ? buildElement('p', { className: 'summary-empty', text: summary.emptyText }) : null,
      summary.notCountedText ? buildElement('p', { className: 'summary-note' }, [buildElement('span', { className: 'summary-pill', text: summary.notCountedText })]) : null,
    ]),
  ]);
}

function buildCell(cell, className) {
  return buildElement('div', { className }, [
    buildElement('span', { className: `${className}-value`, text: cell.value }),
    buildElement('span', { className: `${className}-label`, text: cell.label }),
  ]);
}

/** The ended tournaments. A row opens P03 of the tournament. */
function buildEnded(ended) {
  const rows = ended.rows.map((row) =>
    buildElement('button', { className: 'ended-row', attributes: { type: 'button' }, data: { tournament: row.id } }, [
      buildElement('span', { className: 'ended-row-text' }, [
        buildElement('span', { className: 'ended-row-name', text: row.name }),
        buildElement('span', { className: 'ended-row-detail', text: row.detail }),
      ]),
      buildElement('span', { className: 'ended-row-net', text: row.net }),
      buildElement('span', { className: 'row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
    ]));
  return buildElement('section', { className: 'part1-section' }, [
    buildElement('h2', { className: 'part1-section-label', text: ended.label }),
    buildElement('div', { className: 'ended-list' }, rows),
  ]);
}

/** The selection of the period (P02-C): "All tournaments" or a date range, and "Apply". */
function buildPeriodSheet(sheet) {
  const options = sheet.options.map((option) =>
    buildElement('button', {
      className: 'period-option',
      attributes: { type: 'button', 'aria-pressed': String(option.isSelected) },
      data: { option: option.id },
    }, [buildElement('span', { className: 'picker-radio', attributes: { 'aria-hidden': 'true' } }), buildElement('span', { text: option.label })]));
  const range = sheet.range
    ? buildElement('div', { className: 'period-range' }, [
        buildTextField({ id: 'from', label: sheet.range.fromLabel, text: sheet.range.fromText, type: 'date' }, PERIOD_INPUT_ID.FROM),
        buildTextField({ id: 'to', label: sheet.range.toLabel, text: sheet.range.toText, type: 'date' }, PERIOD_INPUT_ID.TO),
      ])
    : null;
  return buildSheetLayer({ title: sheet.title, closeText: sheet.closeText, closeControl: 'period-close' }, [
    ...options,
    range,
    sheet.errorText ? buildFieldMessage(sheet.errorText) : null,
    buildBlockButton(sheet.applyText, 'apply', { isMain: true }),
  ]);
}

/** The question for a second tournament in progress (P02-F). */
function buildSecondDialog(dialog) {
  return buildDialogLayer(dialog.title, [
    buildElement('p', { className: 'dialog-line muted', text: dialog.line }),
    buildElement('p', { className: 'dialog-line dialog-strong', text: dialog.question }),
    buildBlockButton(dialog.endText, 'end-and-new', { isMain: true }),
    buildBlockButton(dialog.cancelText, 'second-cancel'),
  ]);
}
