/**
 * Shows the page P09 (History) from its model (hand-list-model.js): the title bar with the filter, the statistics, the
 * two segments, the rows, and "Add a past hand". The same frame shows the list "Not recorded" (draft P09-K).
 * hand-list-panels.js shows the panels. Layout: the drafts P09-hand-list-v2-3 to -5 of "Poker PRD Part 2", section 4.4.
 *
 * The text of the player goes into the page only as text. Each control has a data attribute that pages/p09-hand-list.js
 * reads: data-control for a tap, data-segment for a segment, and data-record for a row.
 */
import { buildElement, setVisible } from './dom.js';
import { renderHandListPanel } from './hand-list-panels.js';
import { buildStar, buildStars } from './tag-sheet-view.js';

/**
 * Makes the fixed parts of the page one time: the title bar, the statistics and the segments at the top, the list that
 * scrolls, the control at the bottom, and the layer of the panels.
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
      buildElement('button', { className: 'tags-button', attributes: { type: 'button', id: 'hands-filter' }, data: { control: 'filter' } }),
    ]),
    buildElement('div', { className: 'hands-summary', attributes: { id: 'hands-summary' } }),
    buildElement('div', { className: 'hands-list', attributes: { id: 'hands-list' } }),
    buildElement('div', { className: 'hands-footer', attributes: { id: 'hands-footer' } }, [
      buildElement('button', {
        className: 'button button-accent hands-add-past',
        attributes: { type: 'button', id: 'hands-add-past' },
        data: { control: 'add-past-hand' },
      }),
    ]),
    buildElement('div', { className: 'detail-layer', attributes: { id: 'hands-layer', hidden: '' } }),
  );
}

/**
 * Shows the model of the page.
 * @param {HTMLElement} section - the section of the page
 * @param {object} model - the model of hand-list-model.js
 */
export function renderHandListPage(section, model) {
  section.querySelector('#hands-title').textContent = model.title;
  renderFilterButton(section.querySelector('#hands-filter'), model.filter);
  renderAddPastHand(section, model.addPastHand);
  section.querySelector('#hands-summary').replaceChildren(...buildSummary(model));
  section.querySelector('#hands-list').replaceChildren(
    model.rows.length > 0
      ? buildElement('ul', { className: 'hand-rows' }, model.rows.map(buildRow))
      : buildElement('p', { className: 'hands-empty', text: model.emptyText }),
  );
  renderHandListPanel(section.querySelector('#hands-layer'), model.panel);
}

function renderAddPastHand(section, addPastHand) {
  setVisible(section.querySelector('#hands-footer'), addPastHand !== null);
  if (addPastHand) {
    const button = section.querySelector('#hands-add-past');
    button.textContent = addPastHand.text;
    button.disabled = !addPastHand.isEnabled;
  }
}

function renderFilterButton(button, filter) {
  setVisible(button, filter !== null);
  button.replaceChildren(...(filter ? [...buildStars(filter.colors), buildElement('span', { text: filter.text })] : []));
}

function buildSummary({ statistics, segments, intro }) {
  return statistics
    ? [buildStatistics(statistics), buildSegments(segments)]
    : [buildElement('p', { className: 'hands-intro', text: intro })];
}

function buildStatistics({ recorded, shares, note }) {
  return buildElement('div', { className: 'hands-stats' }, [
    buildElement('div', { className: 'hands-stats-line', text: recorded }),
    buildElement('div', { className: 'hands-stats-line', text: shares }),
    buildElement('div', { className: 'hands-stats-note', text: note }),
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

/** A row is one control: it opens the hand. A past hand has the accent background (draft P09-L). */
function buildRow(row) {
  const hasOneTag = row.tags.length === 1;
  return buildElement('li', {}, [
    buildElement(
      'button',
      {
        className: row.isPastHand ? 'hand-row is-added-later' : 'hand-row',
        attributes: { type: 'button' },
        data: { record: String(row.recordId) },
      },
      [
        buildElement('span', { className: 'hand-row-line' }, [
          buildElement('span', { className: 'hand-row-head' }, buildRowHead(row)),
          buildElement('span', { className: row.isStatusUnsure ? 'hand-row-status is-unsure' : 'hand-row-status', text: row.status }),
        ]),
        buildElement('span', { className: 'hand-row-line' }, [
          buildElement('span', { className: row.isNotRecorded ? 'hand-row-text is-not-recorded' : 'hand-row-text', text: row.text }),
          buildElement('span', { className: 'hand-row-marks' }, [
            ...row.marks.map((mark) => buildElement('span', { className: 'tag', text: mark })),
            ...(hasOneTag ? row.tags.map(buildTag) : []),
          ]),
        ]),
        // Two or more tags have their own line (P2-Q58).
        row.tags.length > 1 ? buildElement('span', { className: 'hand-row-tags' }, row.tags.map(buildTag)) : null,
        row.missing ? buildElement('span', { className: 'hand-row-missing', text: row.missing }) : null,
        buildElement('span', { className: 'hand-row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
      ],
    ),
  ]);
}

function buildRowHead({ number, time, level, isLevelUnsure, position }) {
  return [
    buildElement('span', { className: 'hand-row-number', text: number }),
    time ? buildElement('span', { text: time }) : null,
    level ? buildElement('span', { className: isLevelUnsure ? 'is-unsure' : '', text: level }) : null,
    buildElement('span', { text: position }),
  ];
}

/** The star and its text: the color is not sufficient (M4-11-R12). */
function buildTag({ label, color }) {
  return buildElement('span', { className: 'hand-row-tag' }, [buildStar(color), buildElement('span', { text: label })]);
}
