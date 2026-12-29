/**
 * Shows the page P08 (Hand detail) from its model (hand-detail-model.js):
 * the title bar, the context line, the body with the standard record, and the
 * two rows of controls. The panels and the dialogs are in detail-panels.js.
 * Layout: the drafts P08-hand-detail-v2-1 to -6 of "Poker PRD Part 2".
 *
 * Typed text and the text of the player go into the page only as text. Each
 * control has a data attribute that pages/p08-hand-detail.js reads.
 */
import { DETAIL_TEXT } from '../hand-detail-labels.js';
import { REVIEW_KEY_STATE } from '../hand-review.js';
import { KEY_HAND_LABEL } from '../tags.js';
import { buildCardRow } from './card-view.js';
import { buildElement } from './dom.js';

/** The ID of the box "Type your net result". */
export const NET_INPUT_ID = 'detail-net-input';

/** The ID of the line that says why "Share" is not available. */
const SHARE_REASON_ID = 'detail-share-reason';

/**
 * The keyboard of the box "Type your net result". A net result can be
 * negative (M4-12-R8). The number pads of Safari on iOS ("numeric",
 * "decimal") have no minus sign, so the box uses the text keyboard.
 */
export const NET_INPUT_MODE = 'text';

/**
 * Makes the fixed parts of the page one time: title bar, context, body, controls, and the layer of the panels.
 * @param {HTMLElement} section - the section of the page
 */
export function buildDetailFrame(section) {
  section.replaceChildren(
    buildElement('div', { className: 'title-bar' }, [
      buildElement('button', {
        className: 'title-back',
        text: '‹',
        attributes: { type: 'button', 'aria-label': 'Back' },
        data: { control: 'detail-back' },
      }),
      buildElement('h1', { className: 'title-text', attributes: { id: 'detail-title' } }),
      buildElement('span', { className: 'title-side' }, [
        buildElement('button', {
          className: 'title-key-hand',
          text: KEY_HAND_LABEL,
          attributes: { type: 'button', id: 'detail-key-hand', 'aria-pressed': 'false' },
          data: { control: 'key-hand' },
        }),
      ]),
    ]),
    buildElement('div', { className: 'detail-context', attributes: { id: 'detail-context' } }),
    buildElement('div', { className: 'detail-body', attributes: { id: 'detail-body' } }),
    buildElement('div', { className: 'detail-actions', attributes: { id: 'detail-actions' } }),
    buildElement('div', { className: 'detail-layer', attributes: { id: 'detail-layer', hidden: '' } }),
  );
}

/**
 * Shows the title, the context, the body, and the controls.
 * @param {HTMLElement} section - the section of the page
 * @param {object} model - the model of the page
 */
export function renderDetailPage(section, model) {
  section.querySelector('#detail-title').textContent = model.title;
  section.querySelector('#detail-key-hand').setAttribute('aria-pressed', String(model.isKeyHand));
  section.querySelector('#detail-context').replaceChildren(...buildContext(model.context));
  section.querySelector('#detail-body').replaceChildren(...buildBody(model));
  section.querySelector('#detail-actions').replaceChildren(...buildActions(model.buttons));
}

// ---- Context ---------------------------------------------------------------

function buildContext(context) {
  const parts = context.parts.map((part) =>
    part.isUnsure
      ? buildElement('button', {
          className: 'detail-context-part is-unsure',
          text: part.text,
          attributes: { type: 'button' },
          data: { control: 'context-edit' },
        })
      : buildElement('span', { className: 'detail-context-part', text: part.text }),
  );
  return [
    buildElement('div', { className: 'detail-context-text' }, [
      context.addedText ? buildElement('div', { className: 'detail-context-added', text: context.addedText }) : null,
      buildElement('div', { className: 'detail-context-line' }, parts),
    ]),
    buildElement('button', {
      className: 'link-button',
      text: DETAIL_TEXT.EDIT,
      attributes: { type: 'button' },
      data: { control: 'context-edit' },
    }),
  ];
}

// ---- Body ------------------------------------------------------------------

function buildBody(model) {
  return [
    buildMarks(model),
    model.parseBox ? buildParseBox(model.parseBox) : null,
    model.text ? buildTextBox(model.text) : null,
    model.showsParsePlaceholder ? buildParsePlaceholder() : null,
    model.streets.length > 0 ? buildElement('div', { className: 'record-streets' }, model.streets.map(buildStreet)) : null,
    model.showdown ? buildShowdown(model.showdown) : null,
    model.showdown && model.showdown.hint ? buildElement('p', { className: 'detail-hint', text: model.showdown.hint }) : null,
    model.resultRow ? buildResultRow(model.resultRow) : null,
    model.actualRow ? buildActualRow(model.actualRow, model) : null,
    model.playerResultRow ? buildPlayerResultRow(model.playerResultRow) : null,
    buildMissing(model.missing),
  ].filter((element) => element !== null);
}

function buildMarks(model) {
  if (model.marks.length === 0 && !model.hasLegend) {
    return null;
  }
  return buildElement('div', { className: 'detail-marks' }, [
    ...model.marks.map((mark) => buildElement('span', { className: 'tag', text: mark })),
    model.hasLegend
      ? buildElement('span', { className: 'detail-legend' }, [
          buildElement('span', { className: 'detail-legend-swatch is-unsure', attributes: { 'aria-hidden': 'true' } }),
          buildElement('span', { text: DETAIL_TEXT.CHECK_THIS }),
        ])
      : null,
  ]);
}

function buildParseBox(box) {
  return buildElement('div', { className: box.isAccent ? 'parse-box is-accent' : 'parse-box', attributes: { role: 'status' } }, [
    buildElement('div', { className: 'parse-box-text' }, [
      box.title ? buildElement('div', { className: 'parse-box-title', text: box.title }) : null,
      buildElement('div', { className: 'parse-box-line', text: box.text }),
    ]),
    box.hasRetry
      ? buildElement('button', {
          className: 'button button-accent',
          text: DETAIL_TEXT.RETRY,
          attributes: { type: 'button' },
          data: { control: 'retry' },
        })
      : null,
  ]);
}

function buildTextBox(text) {
  return buildElement('div', { className: 'your-text' }, [
    buildElement('div', { className: 'your-text-label', text: DETAIL_TEXT.YOUR_TEXT }),
    buildElement('div', { className: 'your-text-value', text }),
  ]);
}

function buildParsePlaceholder() {
  return buildElement('div', { className: 'parse-placeholder' }, [
    buildElement('div', { className: 'parse-placeholder-title', text: DETAIL_TEXT.STANDARD_RECORD }),
    buildElement('div', { className: 'muted', text: DETAIL_TEXT.SHOWS_AFTER_PARSE }),
  ]);
}

/**
 * Makes one street of the standard record: the cards, the pot, and the actions. The full record of a hand card
 * uses it too (P14-E, P14-F).
 * @param {object} street - the street of the model
 * @returns {HTMLElement} the street
 */
export function buildStreet(street) {
  const cards = street.hero
    ? [
        buildElement('span', { className: 'street-hero', text: street.hero.label }),
        buildCardRow(street.hero.cards, street.hero.kind),
      ]
    : [buildCardRow(street.board), street.isKnown ? null : buildElement('span', { className: 'muted', text: DETAIL_TEXT.UNKNOWN })];
  return buildElement('section', { className: 'street', data: { street: street.street } }, [
    buildElement('div', { className: 'street-head' }, [
      buildElement('span', { className: 'street-label', text: street.label }),
      buildElement('span', { className: 'street-cards' }, cards),
      street.pot ? buildElement('span', { className: 'street-pot' }, buildSegments(street.pot)) : null,
    ]),
    ...street.actions.map(buildActionRow),
  ]);
}

function buildActionRow(action) {
  const children = [
    buildElement('span', { className: 'action-actor', text: action.actor }),
    buildElement('span', { className: 'action-text' }, buildSegments(action.segments)),
    buildElement('span', { className: 'action-semantic', text: action.semantic ?? '' }),
  ];
  if (!action.isControl) {
    return buildElement('div', { className: 'action-row' }, children);
  }
  return buildElement(
    'button',
    { className: 'action-row is-control', attributes: { type: 'button' }, data: { field: action.fieldId } },
    children,
  );
}

/** A field that is not sure has a background color and an underline (M4-11-R7, R14). */
function buildSegments(segments) {
  return segments.map((segment) =>
    buildElement('span', { className: segment.isUnsure ? 'is-unsure' : '', text: segment.text }),
  );
}

/**
 * Makes the showdown: the board, the cards and the hand of each player, and the system decision.
 * @param {object} showdown - the showdown of the model
 * @returns {HTMLElement} the showdown
 */
export function buildShowdown(showdown) {
  const decisionValue = buildElement('span', {
    className: showdown.decision.isUnsure ? 'showdown-decision is-unsure' : 'showdown-decision',
    text: showdown.decision.text,
  });
  return buildElement('section', { className: 'showdown', data: { street: 'showdown' } }, [
    buildElement('div', { className: 'showdown-head' }, [
      buildElement('span', { className: 'showdown-title', text: DETAIL_TEXT.SHOWDOWN }),
      buildCardRow(showdown.board),
    ]),
    ...showdown.players.map((player) =>
      buildElement('div', { className: 'showdown-player' }, [
        buildElement('span', { className: 'showdown-actor', text: player.actor }),
        buildCardRow(player.cards, player.kind),
        buildElement('span', { className: 'showdown-hand', text: player.handName }),
        player.markText ? buildElement('span', { className: 'tag', text: player.markText }) : null,
      ]),
    ),
    buildElement('div', { className: 'showdown-decision-row' }, [
      buildElement('span', { className: 'muted', text: DETAIL_TEXT.SYSTEM_DECISION }),
      decisionValue,
    ]),
    showdown.decision.note ? buildElement('div', { className: 'showdown-note', text: showdown.decision.note }) : null,
  ]);
}

/**
 * Makes the row "Result" of a hand with no showdown.
 * @param {{ text: string, isUnknown: boolean }} row - the row
 * @returns {HTMLElement} the row
 */
export function buildResultRow(row) {
  return buildElement('div', { className: 'result-line' }, [
    buildElement('span', { className: 'result-line-label', text: DETAIL_TEXT.RESULT }),
    buildElement('span', { className: row.isUnknown ? 'result-line-value muted' : 'result-line-value', text: row.text }),
  ]);
}

function buildActualRow(row, model) {
  if (row.isInput) {
    return buildElement('div', { className: 'actual-result' }, [
      buildElement('div', { className: 'actual-result-head' }, [
        buildElement('span', { className: 'muted', text: DETAIL_TEXT.ACTUAL_RESULT }),
        row.needsCheck ? buildElement('span', { className: 'tag', text: DETAIL_TEXT.NEEDS_YOUR_CHECK }) : null,
      ]),
      row.needsCheck ? buildElement('p', { className: 'actual-result-reason', text: row.needsCheck }) : null,
      buildNetInput(model.netInput),
    ]);
  }
  return buildElement('div', { className: 'actual-result' }, [
    buildElement('div', { className: 'actual-result-head' }, [
      buildElement('span', { className: 'muted', text: DETAIL_TEXT.ACTUAL_RESULT }),
      buildElement('span', { className: 'actual-result-net' }, buildSegments(row.segments)),
      buildElement('button', {
        className: 'button button-small',
        text: DETAIL_TEXT.EDIT,
        attributes: { type: 'button' },
        data: { control: 'net-edit' },
      }),
    ]),
    row.note ? buildElement('div', { className: 'showdown-note', text: row.note }) : null,
  ]);
}

function buildNetInput(netInput) {
  const input = buildElement('input', {
    className: 'text-input',
    attributes: {
      id: NET_INPUT_ID,
      type: 'text',
      inputmode: NET_INPUT_MODE,
      autocomplete: 'off',
      placeholder: DETAIL_TEXT.TYPE_NET_RESULT,
      'aria-label': DETAIL_TEXT.TYPE_NET_RESULT,
    },
  });
  input.value = netInput.text;
  return buildElement('div', {}, [
    buildElement('div', { className: 'input-row' }, [
      input,
      buildElement('button', {
        className: 'button',
        text: DETAIL_TEXT.SAVE,
        attributes: { type: 'button' },
        data: { control: 'net-save' },
      }),
    ]),
    netInput.hasError ? buildElement('p', { className: 'input-error', text: DETAIL_TEXT.NET_ERROR }) : null,
  ]);
}

function buildPlayerResultRow(row) {
  return buildElement('div', { className: 'actual-result' }, [
    buildElement('div', { className: 'actual-result-head' }, [
      buildElement('span', { className: 'muted', text: DETAIL_TEXT.YOUR_RESULT }),
      buildElement('span', { className: 'actual-result-net', text: row.text }),
      buildElement('button', {
        className: 'button button-small',
        text: DETAIL_TEXT.EDIT,
        attributes: { type: 'button', 'aria-expanded': String(row.choices !== null) },
        data: { control: 'player-result-edit' },
      }),
    ]),
    row.differs ? buildElement('span', { className: 'tag', text: DETAIL_TEXT.DIFFERS }) : null,
    row.hint ? buildElement('p', { className: 'detail-hint', text: row.hint }) : null,
    row.choices ? buildChoices(row.choices) : null,
  ]);
}

function buildMissing(missing) {
  if (missing.items.length === 0 && !missing.canStopCompleting) {
    return null;
  }
  const items = missing.items.map((item) =>
    buildElement('button', {
      className: item.isOpen ? 'chip is-open' : 'chip',
      text: item.text,
      attributes: { type: 'button', 'aria-expanded': String(item.isOpen) },
      data: { missing: item.id },
    }),
  );
  return buildElement('div', { className: 'missing-items' }, [
    missing.items.length > 0 ? buildElement('div', { className: 'missing-title', text: DETAIL_TEXT.MISSING_ITEMS }) : null,
    missing.items.length > 0 ? buildElement('div', { className: 'chip-row' }, items) : null,
    missing.choices ? buildChoices(missing.choices) : null,
    missing.canStopCompleting
      ? buildElement('button', {
          className: 'link-button stop-completing',
          text: DETAIL_TEXT.STOP_COMPLETING,
          attributes: { type: 'button' },
          data: { control: 'stop-completing' },
        })
      : null,
  ]);
}

/** P08-C: the values of "+ Result" in place. A tap on a value saves at once. */
function buildChoices(choices) {
  return buildElement('div', { className: 'choice-box' }, [
    buildElement('div', { className: 'choice-title', text: choices.title }),
    buildElement(
      'div',
      { className: 'choice-row' },
      choices.options.map((option) =>
        buildElement('button', {
          className: 'chip',
          text: option.text,
          attributes: { type: 'button' },
          data: { outcome: option.outcome },
        }),
      ),
    ),
  ]);
}

// ---- Controls --------------------------------------------------------------

/**
 * The two rows of controls (P08-A and P08-B): "Complete" or "Edit text", "Delete", "AI review", "Share". When "Share"
 * is not available for a record with no content, a line below the controls gives the reason (Part 3, M7-03-R10, A5).
 */
function buildActions(buttons) {
  const shareButton = actionButton(DETAIL_TEXT.SHARE, 'share', buttons.share);
  const reason = buttons.share.reasonText
    ? buildElement('p', { className: 'detail-action-reason', text: buttons.share.reasonText, attributes: { id: SHARE_REASON_ID } })
    : null;
  if (reason) {
    shareButton.setAttribute('aria-describedby', SHARE_REASON_ID);
  }
  return [
    actionButton(buttons.first.text, 'complete', { isAccent: buttons.first.isAccent }),
    actionButton(DETAIL_TEXT.DELETE, 'delete'),
    buildReviewKey(buttons.aiReview),
    shareButton,
    reason,
  ].filter((element) => element !== null);
}

/**
 * The key "AI review" with the state of the review (Part 3, M6-01-R11): no review, "AI review · in progress"
 * with a spinner (P11-J), or "AI review · ready" with a check mark (P11-K). It has no sound and no pop-up.
 */
function buildReviewKey(key) {
  const button = actionButton(key.text, 'ai-review', key);
  if (key.state !== REVIEW_KEY_STATE.NONE) {
    button.classList.add('review-key', key.state === REVIEW_KEY_STATE.READY ? 'is-ready' : 'is-in-progress');
    const mark = buildElement('span', { className: 'review-key-mark', attributes: { 'aria-hidden': 'true' } });
    button.prepend(mark);
  }
  return button;
}

function actionButton(text, control, { isAccent = false, isEnabled = true } = {}) {
  const button = buildElement('button', {
    className: isAccent && isEnabled ? 'button button-accent' : 'button',
    text,
    attributes: { type: 'button' },
    data: { control },
  });
  button.disabled = !isEnabled;
  return button;
}

