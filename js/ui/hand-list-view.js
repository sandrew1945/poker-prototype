/**
 * Shows the page P09 (Hand list and queue) from its model (hand-list-model.js):
 * the title bar with "Export", the statistics card, the two segments, the rows,
 * and "Add a past hand". Layout: the drafts P09-hand-list-v2-1 and -2 of
 * "Poker PRD Part 2", section 4.4.
 *
 * The text of the player goes into the page only as text. Each control has a
 * data attribute that pages/p09-hand-list.js reads: data-control for a tap,
 * data-segment for a segment, and data-record for a row.
 */
import { buildElement } from './dom.js';

/**
 * Makes the fixed parts of the page one time: the title bar, the statistics
 * and the segments at the top, the list that scrolls, and the control at the
 * bottom (draft P09-D: the list scrolls below the statistics card).
 * @param {HTMLElement} section - the section of the page
 */
export function buildHandListFrame(section) {
  section.replaceChildren(
    buildElement('div', { className: 'title-bar' }, [
      buildElement('button', {
        className: 'title-back',
        text: '‹',
        attributes: { type: 'button', 'aria-label': 'Back' },
        data: { control: 'hands-back' },
      }),
      buildElement('h1', { className: 'title-text', attributes: { id: 'hands-title' } }),
      buildElement('span', { className: 'title-side' }, [
        buildElement('button', {
          className: 'title-link',
          attributes: { type: 'button', id: 'hands-export' },
          data: { control: 'export' },
        }),
      ]),
    ]),
    buildElement('div', { className: 'hands-summary', attributes: { id: 'hands-summary' } }),
    buildElement('div', { className: 'hands-list', attributes: { id: 'hands-list' } }),
    buildElement('div', { className: 'hands-footer' }, [
      buildElement('button', {
        className: 'button hands-add-past',
        attributes: { type: 'button', id: 'hands-add-past' },
        data: { control: 'add-past-hand' },
      }),
    ]),
  );
}

/**
 * Shows the model of the page.
 * @param {HTMLElement} section - the section of the page
 * @param {object} model - the model of hand-list-model.js
 */
export function renderHandListPage(section, model) {
  section.querySelector('#hands-title').textContent = model.title;
  section.querySelector('#hands-export').textContent = model.exportText;
  const addPastHand = section.querySelector('#hands-add-past');
  addPastHand.textContent = model.addPastHand.text;
  addPastHand.disabled = !model.addPastHand.isEnabled;
  section.querySelector('#hands-summary').replaceChildren(buildStatistics(model.statistics), buildSegments(model.segments));
  section.querySelector('#hands-list').replaceChildren(
    model.rows.length > 0
      ? buildElement('ul', { className: 'hand-rows' }, model.rows.map(buildRow))
      : buildElement('p', { className: 'hands-empty', text: model.emptyText }),
  );
}

function buildStatistics(statistics) {
  return buildElement('div', { className: 'hands-stats' }, [
    buildElement('div', { className: 'hands-stats-columns' }, [
      buildStatisticColumn(statistics.coverageLabel, statistics.coverage, statistics.coverageDetail),
      buildStatisticColumn(statistics.completenessLabel, statistics.completeness, statistics.completenessDetail),
    ]),
    buildElement('div', { className: 'hands-stats-counts', text: statistics.counts }),
    buildElement('div', { className: 'hands-stats-note', text: statistics.note }),
  ]);
}

function buildStatisticColumn(label, value, detail) {
  return buildElement('div', { className: 'hands-stat' }, [
    buildElement('div', { className: 'hands-stat-label', text: label }),
    buildElement('div', { className: 'hands-stat-value', text: value }),
    buildElement('div', { className: 'hands-stat-detail', text: detail }),
  ]);
}

function buildSegments(segments) {
  return buildElement(
    'div',
    { className: 'hand-segments', attributes: { role: 'group' } },
    segments.map((segment) =>
      buildElement('button', {
        className: 'hand-segment',
        text: segment.text,
        attributes: { type: 'button', 'aria-pressed': String(segment.isSelected) },
        data: { segment: segment.id },
      }),
    ),
  );
}

/** A row is one control: it opens P08 (M4-10-R5). A past hand has the accent background (draft P09-D). */
function buildRow(row) {
  const tags = row.tags.map((tag) => buildElement('span', { className: 'tag', text: tag }));
  return buildElement('li', {}, [
    buildElement(
      'button',
      {
        className: row.isPastHand ? 'hand-row is-added-later' : 'hand-row',
        attributes: { type: 'button' },
        data: { record: String(row.handNumber) },
      },
      [
        buildElement('span', { className: 'hand-row-top' }, [
          buildElement('span', { className: 'hand-row-head', text: row.head }),
          buildElement('span', { className: 'hand-row-tags' }, tags),
        ]),
        buildElement('span', { className: 'hand-row-main', text: row.main }),
        row.missing ? buildElement('span', { className: 'hand-row-missing', text: row.missing }) : null,
        buildElement('span', { className: 'hand-row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
      ],
    ),
  ]);
}
