/**
 * Shows the page P10 (Chips) from its model (chips-model.js): the balance with
 * its parts, the input of a snapshot with the number pad, the part with the
 * curve, the reconciliation, and the snapshots, and the edit panel. Layout: the
 * drafts P10-chips-v2-1 to -5 of "Poker PRD Part 2" and M8-01-save-failed-v2-1
 * of Part 3 (SF-2).
 *
 * Typed text goes into the page only as text. Each control has a data
 * attribute that pages/p10-chips.js reads: data-control for a tap,
 * data-chips-key for a key of the number pad, data-snapshot-edit for "Edit",
 * and data-pending-hand for "Open".
 */
import { CHIPS_KEY } from '../chips.js';
import { CHIPS_TEXT, depthText } from '../chips-labels.js';
import { formatChips } from '../amount.js';
import { buildElement } from './dom.js';
import { buildNoticeBox } from './notice-view.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** The size of the curve in SVG units, and the space for the labels around the plot. */
const CURVE = Object.freeze({ width: 320, height: 186, left: 30, right: 30, top: 44, bottom: 52, levelLabelY: 18, depthLabelY: 176 });
const POINT_SIZE = 9;
const LABEL_GAP = 9;
const LABEL_BELOW_GAP = 20;
/** The labels of two points need this distance, in SVG units. */
const LABEL_WIDTH = 38;

/** The keys of the number pad of the input (draft P10-A): grid area, key ID, label, and hint. */
const INPUT_PAD_KEYS = Object.freeze([
  { area: 'k1', key: '1' }, { area: 'k2', key: '2' }, { area: 'k3', key: '3' },
  { area: 'k4', key: '4' }, { area: 'k5', key: '5' }, { area: 'k6', key: '6' },
  { area: 'k7', key: '7' }, { area: 'k8', key: '8' }, { area: 'k9', key: '9' },
  { area: 'kk', key: CHIPS_KEY.THOUSAND, label: 'k', hint: CHIPS_TEXT.THOUSAND_HINT },
  { area: 'k0', key: '0' },
  { area: 'kp', key: CHIPS_KEY.POINT, label: '.' },
  { area: 'kd', key: CHIPS_KEY.DELETE, label: '⌫', hint: CHIPS_TEXT.DELETE_HINT },
]);

/** The keys of the number pad of the edit panel (draft P10-D): three columns, no "k". */
const EDIT_PAD_KEYS = Object.freeze([
  ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((key) => ({ key })),
  { key: CHIPS_KEY.POINT, label: '.', isSide: true },
  { key: '0' },
  { key: CHIPS_KEY.DELETE, label: CHIPS_TEXT.EDIT_DELETE_KEY, isSide: true },
]);

/**
 * Makes the fixed parts of the page one time: the title bar, the parts, the number pad, and the layer of the panel.
 * @param {HTMLElement} section - the section of the page
 */
export function buildChipsFrame(section) {
  section.replaceChildren(
    buildElement('div', { className: 'title-bar' }, [
      buildElement('button', {
        className: 'title-back',
        text: '‹',
        attributes: { type: 'button', 'aria-label': 'Back' },
        data: { control: 'chips-back' },
      }),
      buildElement('h1', { className: 'title-text', text: CHIPS_TEXT.TITLE }),
      buildElement('span', { className: 'title-side' }),
    ]),
    buildElement('div', { className: 'chips-input-part', attributes: { id: 'chips-input-part' } }, [
      buildElement('div', { className: 'chips-balance', attributes: { id: 'chips-balance' } }),
      buildElement('div', { className: 'chips-correct', attributes: { id: 'chips-correct' } }),
    ]),
    buildInputPad(),
    buildElement('button', {
      className: 'chips-review-link',
      attributes: { type: 'button', id: 'chips-review-link' },
      data: { control: 'show-review' },
    }),
    buildElement('div', { className: 'chips-review-part', attributes: { id: 'chips-review-part', hidden: '' } }),
    buildElement('div', { className: 'chips-footer', attributes: { id: 'chips-footer', hidden: '' } }, [
      buildElement('button', {
        className: 'button button-accent chips-footer-button',
        text: CHIPS_TEXT.RECORD_CHIPS,
        attributes: { type: 'button' },
        data: { control: 'record-chips' },
      }),
    ]),
    buildElement('div', { className: 'detail-layer', attributes: { id: 'chips-layer', hidden: '' } }),
  );
}

/**
 * Shows the model of the page.
 * @param {HTMLElement} section - the section of the page
 * @param {object} model - the model of chips-model.js
 */
export function renderChipsPage(section, model) {
  const isReview = model.isReviewShown;
  section.querySelector('#chips-input-part').hidden = isReview;
  section.querySelector('#chips-pad').hidden = isReview;
  section.querySelector('#chips-review-link').hidden = isReview;
  section.querySelector('#chips-review-part').hidden = !isReview;
  section.querySelector('#chips-footer').hidden = !isReview;
  section.querySelector('#chips-balance').replaceChildren(...buildBalance(model.balance));
  section.querySelector('#chips-correct').replaceChildren(...buildInputPart(model.input));
  section.querySelector('#chips-review-link').replaceChildren(
    buildElement('span', { text: model.input.reviewLink }),
    buildElement('span', { className: 'arrow-down', text: '›', attributes: { 'aria-hidden': 'true' } }),
  );
  section.querySelector('[data-control="save-snapshot"]').disabled = !model.input.isSaveEnabled;
  section.querySelector('#chips-review-part').replaceChildren(...(isReview ? buildReviewPart(model.review) : []));
  renderEditPanel(section.querySelector('#chips-layer'), model.edit);
}

// ---- The balance and its parts (drafts P10-J and P10-K) -----------------------

function buildBalance(balance) {
  const valueClass = ['chips-balance-value', balance.isPending ? 'is-pending' : '', balance.isUnsure ? 'is-unsure' : ''].filter(Boolean).join(' ');
  return [
    buildElement('div', { className: 'chips-balance-head' }, [
      buildElement('h2', { className: 'chips-balance-label', text: balance.label }),
      buildElement('span', { className: valueClass, text: balance.value }),
    ]),
    ...balance.lines.map(buildBalanceLine),
    ...balance.waits.map((wait) => buildWaitingHand(wait, balance.openText)),
    balance.note ? buildElement('p', { className: 'chips-balance-note', text: balance.note }) : null,
  ].filter((element) => element !== null);
}

function buildBalanceLine({ label, value, isUnsure }) {
  return buildElement('div', { className: 'chips-balance-line' }, [
    buildElement('span', { className: 'chips-balance-line-label', text: label }),
    buildElement('span', { className: isUnsure ? 'chips-balance-line-value is-unsure' : 'chips-balance-line-value', text: value }),
  ]);
}

function buildWaitingHand({ recordId, text }, openText) {
  return buildElement('div', { className: 'chips-balance-wait' }, [
    buildElement('span', { text }),
    buildElement('button', {
      className: 'button chips-balance-open',
      text: openText,
      attributes: { type: 'button', 'aria-label': `${openText}: ${text}` },
      data: { pendingHand: String(recordId) },
    }),
  ]);
}

// ---- Input of a snapshot ---------------------------------------------------

function buildInputPart(input) {
  return [
    buildElement('div', { className: 'chips-correct-head' }, [
      buildElement('h2', { className: 'chips-field-label', text: input.label }),
      input.reBuy ? buildElement('span', { className: 'tag', text: input.reBuy.tag }) : null,
    ]),
    buildElement('div', { className: 'chips-field', attributes: { role: 'textbox', 'aria-label': input.label } }, [
      buildElement('span', { className: 'chips-field-text', text: input.text }),
      buildElement('span', { className: 'chips-caret', attributes: { 'aria-hidden': 'true' } }),
      input.typedChips ? buildElement('span', { className: 'chips-field-value', text: input.typedChips }) : null,
    ]),
    ...input.notices.map(buildNoticeBox),
    ...(input.reBuy ? [input.reBuy.title, input.reBuy.note] : input.changes)
      .filter((line) => line !== null)
      .map((line) => buildElement('div', { className: 'chips-change', text: line })),
  ].filter((element) => element !== null);
}

function buildInputPad() {
  const keys = INPUT_PAD_KEYS.map((key) => buildPadKey(key, `chips-key chips-key-${key.area}`));
  const save = buildElement('button', {
    className: 'chips-key chips-key-save',
    text: CHIPS_TEXT.SAVE_SNAPSHOT,
    attributes: { type: 'button' },
    data: { control: 'save-snapshot' },
  });
  return buildElement('div', { className: 'chips-pad', attributes: { id: 'chips-pad', 'aria-label': 'Number pad' } }, [...keys, save]);
}

function buildPadKey(key, className) {
  const label = key.label ?? key.key;
  const children = [buildElement('span', { className: 'key-label', text: label })];
  if (key.hint) {
    children.push(buildElement('span', { className: 'key-hint', text: key.hint }));
  }
  const ariaLabel = key.hint ? `${label} ${key.hint}` : label;
  return buildElement(
    'button',
    { className, attributes: { type: 'button', 'aria-label': ariaLabel }, data: { chipsKey: key.key } },
    children,
  );
}

// ---- Curve, reconciliation, and snapshots ----------------------------------

function buildReviewPart(review) {
  return [
    buildElement('h2', { className: 'chips-heading', text: review.curveTitle }),
    buildElement('div', { className: 'chips-curve' }, [
      review.curve ? buildCurveSvg(review.curve) : buildElement('p', { className: 'chips-empty', text: review.noSnapshotText }),
    ]),
    buildElement('h2', { className: 'chips-heading', text: review.reconciliationTitle }),
    review.needsTwoText
      ? buildElement('p', { className: 'chips-note', text: review.needsTwoText })
      : buildReconciliationTable(review),
    ...(review.note ? [buildElement('p', { className: 'chips-note', text: review.note })] : []),
    buildElement('h2', { className: 'chips-heading', text: review.snapshotsTitle }),
    review.snapshots.length > 0
      ? buildElement('ul', { className: 'chips-snapshots' }, review.snapshots.map(buildSnapshotRow))
      : buildElement('p', { className: 'chips-note', text: review.noSnapshotsText }),
  ];
}

function buildReconciliationTable(review) {
  const head = review.headers.map((header, index) =>
    buildElement('span', { className: `recon-head${index === 0 ? '' : ' recon-number'}`, text: header }),
  );
  const rows = review.intervals.flatMap((row) => {
    const unsure = row.isLedgerUnsure ? ' is-unsure' : '';
    return [
      buildCell('recon-cell', row.interval, row.counts),
      buildCell('recon-cell recon-number', row.measured, row.measuredBigBlinds),
      buildCell(`recon-cell recon-number${unsure}`, row.ledger, row.ledgerBigBlinds),
      buildCell(`recon-cell recon-number recon-unexplained${unsure}`, row.unexplained, row.unexplainedBigBlinds),
    ];
  });
  return buildElement('div', { className: 'recon-table', attributes: { role: 'table' } }, [...head, ...rows]);
}

function buildCell(className, main, detail) {
  return buildElement('span', { className }, [
    buildElement('span', { className: 'recon-main', text: main }),
    buildElement('span', { className: 'recon-detail', text: detail }),
  ]);
}

function buildSnapshotRow(row) {
  return buildElement('li', { className: 'chips-snapshot' }, [
    buildElement('span', { className: 'chips-snapshot-text', text: row.text }),
    row.tag ? buildElement('span', { className: 'tag', text: row.tag }) : null,
    buildElement('button', {
      className: 'link-button',
      text: `${row.editText} ›`,
      attributes: { type: 'button' },
      data: { snapshotEdit: String(row.index) },
    }),
  ]);
}

/**
 * Draws the chip curve as a line chart with SVG elements (no chart package):
 * one column for each Level with a dashed line at its start, a point for each
 * snapshot with its chips, and the BB depth below each point (M5-02-R1 to R4).
 * The stage review (P12) uses it too: a column there has a label, for example "Break".
 * @param {{ columns: { levelId?: string, label?: string, x: number }[], points: object[] }} curve - the curve
 * @param {{ width: number, height: number, left: number, right: number, top: number, bottom: number,
 *   levelLabelY: number, depthLabelY: number }} [geometry] - the size of the chart and the space around the
 *   points, in the units of the viewBox. The default is the chart of P10.
 * @returns {SVGElement} the chart
 */
export function buildCurveSvg(curve, geometry = CURVE) {
  const plotWidth = geometry.width - geometry.left - geometry.right;
  const plotHeight = geometry.height - geometry.top - geometry.bottom;
  const toX = (x) => geometry.left + x * plotWidth;
  const toY = (y) => geometry.top + (1 - y) * plotHeight;
  const svg = svgElement('svg', {
    class: 'chips-curve-svg',
    viewBox: `0 0 ${geometry.width} ${geometry.height}`,
    role: 'img',
    'aria-label': CHIPS_TEXT.CHIP_CURVE,
  });
  curve.columns.forEach((column, index) => {
    const x = toX(column.x);
    if (index > 0) {
      svg.append(svgElement('line', { class: 'curve-level-line', x1: x, y1: 4, x2: x, y2: geometry.height - geometry.bottom + 8 }));
    }
    svg.append(svgText(column.label ?? column.levelId, { class: 'curve-level', x: x + 6, y: geometry.levelLabelY }));
  });
  const baseline = geometry.height - geometry.bottom + 8;
  svg.append(svgElement('line', { class: 'curve-axis', x1: geometry.left, y1: baseline, x2: geometry.width - geometry.right, y2: baseline }));
  const coordinates = curve.points.map((point) => [toX(point.x), toY(point.y)]);
  if (coordinates.length > 1) {
    svg.append(svgElement('polyline', { class: 'curve-line', points: coordinates.map((pair) => pair.join(',')).join(' ') }));
  }
  curve.points.forEach((point, index) => {
    const [x, y] = coordinates[index];
    const spaceBefore = index > 0 ? x - coordinates[index - 1][0] : LABEL_WIDTH;
    const spaceAfter = index < coordinates.length - 1 ? coordinates[index + 1][0] - x : LABEL_WIDTH;
    // Two points at almost the same time: the first label goes below its point, and the BB depths move apart (P10-M).
    const isLabelBelow = point.isLabelBelow || spaceAfter < LABEL_WIDTH;
    const depthX = x + (missingSpace(spaceBefore) - missingSpace(spaceAfter)) / 2;
    svg.append(svgElement('rect', { class: 'curve-point', x: x - POINT_SIZE / 2, y: y - POINT_SIZE / 2, width: POINT_SIZE, height: POINT_SIZE }));
    const labelY = isLabelBelow ? y + LABEL_BELOW_GAP : y - LABEL_GAP;
    svg.append(svgText(formatChips(point.chips), { class: 'curve-chips', x, y: labelY }));
    svg.append(svgText(depthText(point.chips, point.bigBlind), { class: 'curve-depth', x: depthX, y: geometry.depthLabelY }));
  });
  return svg;
}

/** The space that two adjacent labels do not have. */
function missingSpace(space) {
  return Math.max(LABEL_WIDTH - space, 0);
}

function svgElement(name, attributes) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [attribute, value] of Object.entries(attributes)) {
    element.setAttribute(attribute, String(value));
  }
  return element;
}

function svgText(text, attributes) {
  const element = svgElement('text', attributes);
  element.textContent = text;
  return element;
}

// ---- Edit panel (P10-D) ----------------------------------------------------

function renderEditPanel(layer, edit) {
  layer.hidden = edit === null;
  if (!edit) {
    layer.replaceChildren();
    return;
  }
  layer.className = 'detail-layer';
  const sheet = buildElement('div', { className: 'detail-sheet chips-edit-sheet', attributes: { role: 'dialog', 'aria-label': edit.title } }, [
    buildElement('div', { className: 'sheet-handle', attributes: { 'aria-hidden': 'true' } }),
    buildElement('div', { className: 'sheet-header' }, [
      buildElement('h2', { className: 'sheet-title', text: edit.title }),
      buildElement('button', {
        className: 'picker-close',
        text: '×',
        attributes: { type: 'button', 'aria-label': edit.closeText },
        data: { control: 'edit-close' },
      }),
    ]),
    buildElement('div', { className: 'sheet-label', text: edit.label }),
    buildElement('div', { className: 'chips-field chips-edit-field', attributes: { role: 'textbox', 'aria-label': edit.label } }, [
      buildElement('span', { className: 'chips-field-text', text: edit.valueText }),
      buildElement('span', { className: 'chips-caret', attributes: { 'aria-hidden': 'true' } }),
    ]),
    edit.errorText
      ? buildNoticeBox({ kind: 'error', title: edit.errorText, lines: [] })
      : buildElement('div', { className: 'sheet-note', text: edit.depth ?? '' }),
    buildElement('div', { className: 'sheet-footer sheet-footer-two' }, [
      buildElement('button', { className: 'button', text: edit.deleteText, attributes: { type: 'button' }, data: { control: 'edit-delete' } }),
      buildEditSaveButton(edit),
    ]),
    buildElement('div', { className: 'chips-edit-pad' }, EDIT_PAD_KEYS.map((key) =>
      buildPadKey(key, key.isSide ? 'chips-key chips-key-side' : 'chips-key'),
    )),
  ]);
  layer.replaceChildren(sheet);
}

function buildEditSaveButton(edit) {
  const button = buildElement('button', {
    className: 'button button-accent',
    text: edit.saveText,
    attributes: { type: 'button' },
    data: { control: 'edit-save' },
  });
  button.disabled = !edit.isSaveEnabled;
  return button;
}
