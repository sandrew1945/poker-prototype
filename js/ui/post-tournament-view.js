/**
 * The parts that the pages P18 (Tournament review) and P19 (Result card)
 * share on the screen: the chip curve of the full tournament as an SVG line
 * chart (no chart package), the rows of the notable hands with the card graphics,
 * and the boxes of the AI part before a result. Text goes into the page only as
 * text. A row of a key hand has data-key-hand; a control has data-control.
 */
import { POST_AI_KIND } from '../post-tournament-model.js';
import { buildAccentButton, buildStatusBox, STATUS_BOX_KIND } from './ai-result-view.js';
import { buildCard } from './card-view.js';
import { buildElement } from './dom.js';
import { buildHandMark } from './tag-sheet-view.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const POINT_SIZE = 6;

/** The size of the chart with labels (P18) and without labels (P19), in the units of the viewBox. */
const LABELED_CURVE = Object.freeze({ width: 343, height: 190, left: 26, right: 30, top: 44, bottom: 52 });
const PLAIN_CURVE = Object.freeze({ width: 311, height: 80, left: 12, right: 12, top: 10, bottom: 8 });
const TIME_LABEL_Y = 16;
const MARKER_LABEL_Y = 16;
const DEPTH_ROW_GAP = 15;
const CHIPS_LABEL_GAP = 10;
const CHIPS_LABEL_BELOW_GAP = 18;
const TOP_GAP = 8;

/**
 * Makes the chip curve of the full tournament (drafts P18-K and P19-J).
 * @param {object} curve - the curve of post-tournament-model.js
 * @param {string} label - the name of the chart for a screen reader
 * @returns {SVGElement} the chart
 */
export function buildTournamentCurveSvg(curve, label) {
  const geometry = curve.withLabels ? LABELED_CURVE : PLAIN_CURVE;
  const plotWidth = geometry.width - geometry.left - geometry.right;
  const plotHeight = geometry.height - geometry.top - geometry.bottom;
  const toX = (x) => geometry.left + x * plotWidth;
  const toY = (y) => geometry.top + (1 - y) * plotHeight;
  const baseline = geometry.top + plotHeight + 4;
  const svg = svgElement('svg', { class: 'post-curve-svg', viewBox: `0 0 ${geometry.width} ${geometry.height}`, role: 'img', 'aria-label': label });
  if (curve.withLabels) {
    svg.append(svgText(curve.startText, { class: 'post-curve-time', x: 4, y: TIME_LABEL_Y }));
    svg.append(svgText(curve.endText, { class: 'post-curve-time is-end', x: geometry.width - 4, y: TIME_LABEL_Y }));
    for (const marker of curve.markers) {
      const x = toX(marker.x);
      svg.append(svgElement('line', { class: 'post-curve-marker', x1: x, y1: MARKER_LABEL_Y + 6, x2: x, y2: baseline }));
      svg.append(svgText(marker.text, { class: 'post-curve-marker-label', x, y: MARKER_LABEL_Y }));
    }
  }
  svg.append(svgElement('line', { class: 'post-curve-axis', x1: geometry.left - 8, y1: baseline, x2: geometry.width - geometry.right + 8, y2: baseline }));
  const coordinates = curve.points.map((point) => [toX(point.x), toY(point.y)]);
  if (coordinates.length > 1) {
    svg.append(svgElement('polyline', { class: 'post-curve-line', points: coordinates.map((pair) => pair.join(',')).join(' ') }));
  }
  curve.points.forEach((point, index) => {
    const [x, y] = coordinates[index];
    svg.append(svgElement('rect', { class: 'post-curve-point', x: x - POINT_SIZE / 2, y: y - POINT_SIZE / 2, width: POINT_SIZE, height: POINT_SIZE }));
    if (!curve.withLabels) {
      return;
    }
    if (point.chipsText) {
      const labelY = point.isChipsBelow ? y + CHIPS_LABEL_BELOW_GAP : y - CHIPS_LABEL_GAP;
      svg.append(svgText(point.chipsText, { class: 'post-curve-chips', x: Math.min(x + (point.isChipsBelow ? 8 : 0), geometry.width - 22), y: labelY }));
    }
    svg.append(svgText(point.depthText, { class: 'post-curve-depth', x, y: baseline + DEPTH_ROW_GAP * (point.depthRow + 1) }));
  });
  return svg;
}

/**
 * Makes the list of the notable hands, or the text of an empty list.
 * @param {object[]} rows - the rows of post-tournament-model.js
 * @param {string} emptyText - the text of an empty list
 * @param {{ isCompact: boolean }} options - true for the result card (P19)
 * @returns {HTMLElement} the list
 */
export function buildKeyHandList(rows, emptyText, { isCompact }) {
  if (rows.length === 0) {
    return buildElement('p', { className: 'post-empty', text: emptyText });
  }
  return buildElement('div', { className: isCompact ? 'post-key-hands is-compact' : 'post-key-hands' }, rows.map((row) => buildKeyHandRow(row, isCompact)));
}

/**
 * Makes the AI part of P18 or P19 before a result: the box before the request (with its key, or the key in the
 * bar of P18), the wait, or a notice with the mark "!".
 * @param {object} ai - the AI part of post-tournament-model.js
 * @param {{ hasInlineKey: boolean }} options - true when the key "Generate …" is in the box (P19)
 * @returns {HTMLElement} the box
 */
export function buildPostStatus(ai, { hasInlineKey }) {
  if (ai.kind === POST_AI_KIND.PROGRESS) {
    return buildStatusBox({ kind: STATUS_BOX_KIND.PROGRESS, title: ai.title, lines: ai.lines });
  }
  if (ai.kind === POST_AI_KIND.NOTICE) {
    return buildStatusBox({ kind: STATUS_BOX_KIND.NOTICE, title: ai.title, lines: ai.lines, action: ai.action });
  }
  return buildElement('div', { className: hasInlineKey ? 'post-not-made has-key' : 'post-not-made' }, [
    buildElement('div', { className: 'post-not-made-text' }, [
      ai.title ? buildElement('div', { className: 'post-not-made-title', text: ai.title }) : null,
      ...ai.lines.map((line) => buildElement('p', { className: 'post-not-made-line', text: line })),
      ai.network ? buildNetworkNote(ai.network) : null,
    ]),
    hasInlineKey ? buildAccentButton(ai.action.text, ai.action.control, 'post-not-made-action') : null,
  ]);
}

/**
 * Makes the bar "Record changed" above a saved result: with "Regenerate" on P18 (P18-I), and with no key on P19, where
 * "Generate again" is below the message (P19-R).
 * @param {{ title: string, text: string, actionText: string | null }} changed - the bar
 * @returns {HTMLElement} the bar
 */
export function buildChangedBar(changed) {
  return buildElement('div', { className: 'post-changed', attributes: { role: 'status' } }, [
    buildElement('div', { className: 'post-changed-text' }, [
      buildElement('div', { className: 'post-changed-title', text: changed.title }),
      buildElement('p', { className: 'post-changed-line', text: changed.text }),
    ]),
    changed.actionText ? buildAccentButton(changed.actionText, 'regenerate', 'post-changed-action') : null,
  ]);
}

/**
 * Gives the scroll position of a part of a page.
 * @param {HTMLElement} section - the section of the page
 * @param {string} id - the ID of the part that scrolls
 * @returns {number} the scroll position, or 0
 */
export function scrollTopOf(section, id) {
  const element = section.querySelector(`#${id}`);
  return element ? element.scrollTop : 0;
}

/**
 * Sets the scroll position of a part of a page.
 * @param {HTMLElement} section - the section of the page
 * @param {string} id - the ID of the part that scrolls
 * @param {number} scrollTop - the scroll position
 */
export function setScrollTop(section, id, scrollTop) {
  const element = section.querySelector(`#${id}`);
  if (element) {
    element.scrollTop = scrollTop;
  }
}

/**
 * Scrolls a part of a page so that one of its elements is at the top. The part that scrolls has
 * "position: relative", so the offset of an element is from the top of that part.
 * @param {HTMLElement} section - the section of the page
 * @param {string} bodyId - the ID of the part that scrolls
 * @param {string} targetId - the ID of the element
 */
export function scrollToPart(section, bodyId, targetId) {
  const body = section.querySelector(`#${bodyId}`);
  const target = section.querySelector(`#${targetId}`);
  if (body && target) {
    body.scrollTop = Math.max(target.offsetTop - TOP_GAP, 0);
  }
}

// ---- Helpers ---------------------------------------------------------------

function buildKeyHandRow(row, isCompact) {
  return buildElement('button', { className: 'post-key-hand', attributes: { type: 'button' }, data: { keyHand: String(row.recordId) } }, [
    buildElement('span', { className: 'post-key-cards' }, row.cards.map((card) => buildCard({ card, fieldId: null, isControl: false }))),
    buildElement('span', { className: 'post-key-text' }, [
      buildElement('span', { className: 'post-key-line', text: row.line }),
      isCompact ? null : buildElement('span', { className: 'post-key-net', text: row.status }),
    ]),
    row.marks.length > 0 ? buildElement('span', { className: 'post-key-tags' }, row.marks.map(buildHandMark)) : null,
    isCompact ? buildElement('span', { className: 'post-key-net', text: row.status }) : null,
    isCompact ? null : buildElement('span', { className: 'post-chevron', text: '›', attributes: { 'aria-hidden': 'true' } }),
  ]);
}

function buildNetworkNote(note) {
  return buildElement('div', { className: 'post-network', attributes: { role: 'status' } }, [
    buildElement('span', { className: 'ai-notice-mark', text: '!', attributes: { 'aria-hidden': 'true' } }),
    buildElement('div', { className: 'post-network-text' }, [
      buildElement('div', { className: 'post-network-title', text: note.title }),
      buildElement('div', { className: 'post-network-line', text: note.text }),
    ]),
  ]);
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
