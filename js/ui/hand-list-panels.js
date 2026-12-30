/**
 * Shows the panels of the page P09 (History) over the dark page (the models are in hand-list-panels.js): the filter
 * (draft P09-I), "Add a past hand" with the preview of the new numbers (draft P09-J), and the list for "After hand".
 *
 * Each control has a data attribute that pages/p09-hand-list.js reads: data-control for a tap, data-tag for a tag of the
 * filter, and data-after-hand for a hand of the list. Typed text goes into the page only as text.
 */
import { HAND_LIST_TEXT } from '../hand-list-labels.js';
import { HAND_LIST_PANEL } from '../hand-list-view.js';
import { buildButton, buildElement } from './dom.js';
import { buildTagRow } from './tag-sheet-view.js';

const PANEL_BUILDERS = Object.freeze({
  [HAND_LIST_PANEL.FILTER]: buildFilterSheet,
  [HAND_LIST_PANEL.ADD_PAST_HAND]: buildAddPastHandSheet,
  [HAND_LIST_PANEL.AFTER_HAND]: buildAfterHandSheet,
});

/**
 * Shows the panel of the model, or hides the layer.
 * @param {HTMLElement} layer - the layer of the panels
 * @param {object | null} panel - the panel model, or null
 */
export function renderHandListPanel(layer, panel) {
  layer.hidden = panel === null;
  // The same panel stays, so its scroll position stays.
  const key = JSON.stringify(panel);
  if (layer.dataset.modelKey === key) {
    return;
  }
  layer.dataset.modelKey = key;
  if (!panel) {
    layer.replaceChildren();
    return;
  }
  const attributes = { role: 'dialog', 'aria-label': panel.title };
  layer.replaceChildren(buildElement('div', { className: 'detail-sheet history-sheet', attributes }, PANEL_BUILDERS[panel.kind](panel)));
}

/** The filter: "All hands" removes the selection; the four tags are a multiple selection (M4-10-R21). */
function buildFilterSheet({ title, allHands, rows }) {
  return [
    buildElement('div', { className: 'sheet-header' }, [
      buildElement('h2', { className: 'sheet-title', text: title }),
      buildButton('Done', { className: 'button button-accent tag-sheet-done', data: { control: 'panel-close' } }),
    ]),
    buildElement(
      'button',
      {
        className: 'tag-row hands-filter-all',
        attributes: { type: 'button', role: 'radio', 'aria-checked': String(allHands.isSelected) },
        data: { control: 'all-hands' },
      },
      [
        buildElement('span', { className: 'picker-radio', attributes: { 'aria-hidden': 'true' } }),
        buildElement('span', { className: 'tag-row-label', text: allHands.label }),
      ],
    ),
    ...rows.map(buildTagRow),
  ];
}

function buildAddPastHandSheet({ title, complete, insert }) {
  return [
    buildSheetHeader(title),
    buildCompleteMethod(complete),
    buildInsertMethod(insert),
    buildElement('div', { className: 'sheet-footer sheet-footer-two' }, [
      buildButton(HAND_LIST_TEXT.CANCEL, { data: { control: 'panel-close' } }),
      buildButton(HAND_LIST_TEXT.INSERT, {
        className: 'button button-accent', data: { control: 'insert-and-write' }, isDisabled: !insert.isEnabled,
      }),
    ]),
  ];
}

/** Method 1 is one control: it opens the list "Not recorded". */
function buildCompleteMethod({ title, note, isEnabled }) {
  const button = buildElement(
    'button',
    { className: 'past-hand-method is-control', attributes: { type: 'button' }, data: { control: 'complete-not-recorded' } },
    [
      buildElement('span', { className: 'past-hand-method-text' }, [
        buildElement('span', { className: 'past-hand-method-title', text: title }),
        buildElement('span', { className: 'past-hand-method-note', text: note }),
      ]),
      buildElement('span', { className: 'past-hand-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
    ],
  );
  button.disabled = !isEnabled;
  return button;
}

function buildInsertMethod({ title, emptyText, afterLabel, afterNumber, preview, notes }) {
  const heading = buildElement('h3', { className: 'past-hand-method-title', text: title });
  if (emptyText) {
    return buildElement('div', { className: 'past-hand-method' }, [heading, buildElement('p', { className: 'past-hand-note', text: emptyText })]);
  }
  return buildElement('div', { className: 'past-hand-method' }, [
    heading,
    buildElement('div', { className: 'past-hand-after' }, [
      buildElement('span', { text: afterLabel }),
      buildElement(
        'button',
        {
          className: 'past-hand-select',
          attributes: { type: 'button', 'aria-haspopup': 'dialog', 'aria-label': `${afterLabel} ${afterNumber}` },
          data: { control: 'after-hand' },
        },
        [
          buildElement('span', { text: afterNumber }),
          buildElement('span', { className: 'arrow-down', text: '›', attributes: { 'aria-hidden': 'true' } }),
        ],
      ),
    ]),
    buildElement('div', { className: 'past-hand-preview' }, [
      buildElement('div', { className: 'past-hand-preview-title', text: HAND_LIST_TEXT.PREVIEW }),
      ...preview.map(buildPreviewRow),
    ]),
    ...notes.map((note) => buildElement('p', { className: 'past-hand-note', text: note })),
  ]);
}

function buildPreviewRow({ from, to }) {
  return buildElement('div', { className: 'past-hand-preview-row' }, [
    buildElement('span', { text: from }),
    buildElement('span', { text: '→' }),
    buildElement('span', { className: 'past-hand-preview-to', text: to }),
  ]);
}

function buildAfterHandSheet({ title, records }) {
  return [
    buildSheetHeader(title),
    buildElement('ul', { className: 'picker-records' }, records.map((record) => buildElement('li', {}, [buildRecordRow(record)]))),
  ];
}

function buildRecordRow({ recordId, isSelected, head, main }) {
  return buildElement(
    'button',
    { className: 'picker-row', attributes: { type: 'button', 'aria-pressed': String(isSelected) }, data: { afterHand: String(recordId) } },
    [
      buildElement('span', { className: 'picker-radio', attributes: { 'aria-hidden': 'true' } }),
      buildElement('span', { className: 'picker-row-text' }, [
        buildElement('span', { className: 'picker-row-head', text: head }),
        buildElement('span', { className: 'picker-row-main', text: main }),
      ]),
    ],
  );
}

function buildSheetHeader(title) {
  return buildElement('div', { className: 'sheet-header' }, [
    buildElement('h2', { className: 'sheet-title', text: title }),
    buildElement('button', {
      className: 'picker-close',
      text: '×',
      attributes: { type: 'button', 'aria-label': HAND_LIST_TEXT.CLOSE },
      data: { control: 'panel-close' },
    }),
  ]);
}
