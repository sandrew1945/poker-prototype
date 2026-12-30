/**
 * Shows the page P08 (Hand detail) from its model (hand-detail-model.js):
 * the title bar with the tags, the context with the start chips, the body with
 * the header, the standard record, and the block "Chips", and the three rows of
 * controls. The panels and the pop-ups are in detail-panels.js.
 * Layout: the drafts P08-hand-detail-v2-1 to -10 of "Poker PRD Part 2".
 *
 * Typed text and the text of the player go into the page only as text. Each
 * control has a data attribute that pages/p08-hand-detail.js reads.
 */
import { DETAIL_TEXT } from '../hand-detail-labels.js';
import { REVIEW_KEY_STATE } from '../hand-review.js';
import { buildCardRow } from './card-view.js';
import { buildElement } from './dom.js';
import { buildMissingItemRows } from './missing-items-view.js';
import { buildStars } from './tag-sheet-view.js';

/** The ID of the box "Type your net result". */
export const NET_INPUT_ID = 'detail-net-input';

/** The ID of the line that says why a control is not available. */
const NOTICE_ID = 'detail-notice';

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
      buildElement('div', { className: 'detail-title' }, [
        buildElement('h1', { className: 'title-text', attributes: { id: 'detail-title' } }),
        buildElement('span', { className: 'detail-badges', attributes: { id: 'detail-badges' } }),
      ]),
      buildElement('button', {
        className: 'tags-button',
        attributes: { type: 'button', id: 'detail-tags' },
        data: { control: 'tags' },
      }),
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
  section.querySelector('#detail-badges').replaceChildren(
    ...model.badges.map((badge) => buildElement('span', { className: 'tag', text: badge })));
  const tagsButton = section.querySelector('#detail-tags');
  tagsButton.setAttribute('aria-label', model.tags.label);
  tagsButton.replaceChildren(...buildStars(model.tags.colors), buildElement('span', { text: model.tags.text }));
  section.querySelector('#detail-context').replaceChildren(...buildContext(model.context, model.startChipsText));
  section.querySelector('#detail-body').replaceChildren(...buildBody(model));
  section.querySelector('#detail-actions').replaceChildren(...buildActions(model.buttons, model.notice));
}

// ---- Context ---------------------------------------------------------------

function buildContext(context, startChipsText) {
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
    context.addedText ? buildElement('div', { className: 'detail-context-added', text: context.addedText }) : null,
    buildElement('div', { className: 'detail-context-line' }, parts),
    buildElement('div', { className: 'detail-context-chips' }, [
      buildElement('span', { text: `${DETAIL_TEXT.START_CHIPS} ${startChipsText}` }),
      buildElement('button', {
        className: 'link-button',
        text: `${DETAIL_TEXT.EDIT_CONTEXT} ›`,
        attributes: { type: 'button', 'aria-label': DETAIL_TEXT.EDIT_CONTEXT },
        data: { control: 'context-edit' },
      }),
    ]),
  ].filter((element) => element !== null);
}

// ---- Header ----------------------------------------------------------------

/** The result with "Edit", and the four states (P08-R, M4-11-R17). */
function buildHeader(header) {
  return buildElement('section', { className: 'detail-header', data: { status: header.status } }, [
    buildElement('div', { className: 'detail-header-result' }, [
      buildElement('span', { className: 'detail-header-title', text: header.title }),
      header.changeText
        ? buildElement('span', { className: header.isUnsure ? 'detail-header-change is-unsure' : 'detail-header-change', text: header.changeText })
        : null,
      buildElement('button', {
        className: 'button button-small',
        text: DETAIL_TEXT.EDIT,
        attributes: { type: 'button', 'aria-label': 'Edit the result' },
        data: { control: 'result-edit' },
      }),
    ]),
    buildElement('dl', { className: 'detail-states' }, header.states.map((state) =>
      buildElement('div', { className: 'detail-state' }, [
        buildElement('dt', { text: state.label }),
        buildElement('dd', { text: state.value }),
      ]))),
  ]);
}

// ---- Body ------------------------------------------------------------------

function buildBody(model) {
  const chipsBlock = model.chipsBlock ? buildChipsBlock(model.chipsBlock, model.netInput) : null;
  return [
    buildHeader(model.header),
    model.parseBox ? buildParseBox(model.parseBox) : null,
    buildTextBox(model.text),
    model.hasLegend ? buildLegend() : null,
    // While the hand waits for the parse, the blind that Hero paid shows before the streets (P08-AA).
    model.showsParsePlaceholder ? chipsBlock : null,
    model.showsParsePlaceholder ? buildParsePlaceholder() : null,
    model.streets.length > 0 ? buildElement('div', { className: 'record-streets' }, model.streets.map(buildStreet)) : null,
    model.showdown ? buildShowdown(model.showdown) : null,
    model.showdown && model.showdown.hint ? buildElement('p', { className: 'detail-hint', text: model.showdown.hint }) : null,
    model.resultRow ? buildResultRow(model.resultRow) : null,
    model.showsParsePlaceholder ? null : chipsBlock,
    model.playerResultRow ? buildPlayerResultRow(model.playerResultRow) : null,
    buildMissing(model.missing),
  ].filter((element) => element !== null);
}

/** The meaning of the highlight (M4-11-R14). */
function buildLegend() {
  return buildElement('div', { className: 'detail-legend' }, [
    buildElement('span', { className: 'detail-legend-swatch is-unsure', attributes: { 'aria-hidden': 'true' } }),
    buildElement('span', { text: DETAIL_TEXT.CHECK_THIS }),
  ]);
}

function buildParseBox(box) {
  return buildElement('div', { className: 'parse-box is-accent', attributes: { role: 'status' } }, [
    buildElement('div', { className: 'parse-box-text' }, [
      box.title ? buildElement('div', { className: 'parse-box-title', text: box.title }) : null,
      ...box.lines.map((line) => buildElement('div', { className: 'parse-box-line', text: line })),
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
  return buildElement('div', { className: 'parse-placeholder muted', text: DETAIL_TEXT.STREETS_AFTER_PARSE });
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
    buildElement('span', { className: action.isActorUnsure ? 'action-actor is-unsure' : 'action-actor', text: action.actor }),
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

/**
 * The block "Chips" (P08-R, M4-12-R18): the parts of the chip change and the net. A hand that the App does not settle has
 * "Needs your check" and the box for the net (P08-J, M4-12-R8).
 */
function buildChipsBlock(block, netInput) {
  const row = ({ label, text, isUnsure = false }, className) =>
    buildElement('div', { className }, [
      buildElement('span', { className: 'chips-row-label', text: label }),
      buildElement('span', { className: isUnsure ? 'chips-row-value is-unsure' : 'chips-row-value', text }),
    ]);
  return buildElement('section', { className: 'chips-block', data: { street: 'chips' } }, [
    buildElement('div', { className: 'chips-block-title', text: DETAIL_TEXT.CHIPS }),
    buildElement('div', { className: 'chips-block-rows' }, [
      ...block.rows.map((part) => row(part, 'chips-row')),
      row({ label: DETAIL_TEXT.NET, ...block.net }, block.rows.length > 0 ? 'chips-row is-net' : 'chips-row'),
      block.needsCheck ? buildElement('span', { className: 'tag', text: DETAIL_TEXT.NEEDS_YOUR_CHECK }) : null,
      block.needsCheck ? buildElement('p', { className: 'actual-result-reason', text: block.needsCheck }) : null,
      block.needsCheck ? buildNetInput(netInput) : null,
      block.note ? buildElement('div', { className: 'showdown-note', text: block.note }) : null,
    ]),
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
        attributes: { type: 'button' },
        data: { control: 'result-edit' },
      }),
    ]),
    row.differs ? buildElement('span', { className: 'tag', text: DETAIL_TEXT.DIFFERS }) : null,
    row.hint ? buildElement('p', { className: 'detail-hint', text: row.hint }) : null,
  ]);
}

/** The box "Missing items" with "Stop completing" and one row for each item (P08-S). */
function buildMissing(missing) {
  if (missing.rows.length === 0 && !missing.canStopCompleting) {
    return null;
  }
  return buildElement('section', { className: missing.isMissing ? 'missing-items is-missing' : 'missing-items' }, [
    buildElement('div', { className: 'missing-head' }, [
      missing.isMissing ? buildElement('span', { className: 'missing-title', text: DETAIL_TEXT.MISSING_ITEMS }) : null,
      missing.canStopCompleting
        ? buildElement('button', {
            className: 'link-button stop-completing',
            text: DETAIL_TEXT.STOP_COMPLETING,
            attributes: { type: 'button' },
            data: { control: 'stop-completing' },
          })
        : null,
    ]),
    ...buildMissingItemRows(missing.rows),
  ]);
}

// ---- Controls --------------------------------------------------------------

/**
 * The three rows of controls (P08-R): "Edit text" or "Complete" and "Delete", "AI review", and the two shares. A line above
 * them says why a control is not available (P08-T, P11-P, P11-Q).
 */
function buildActions(buttons, notice) {
  const noticeLine = notice
    ? buildElement('p', {
        className: notice.isStrong ? 'detail-notice is-strong' : 'detail-notice',
        text: notice.text,
        attributes: { id: NOTICE_ID },
      })
    : null;
  const reviewKey = buildReviewKey(buttons.aiReview);
  const shareKeys = [
    actionButton(DETAIL_TEXT.SEND_TO_FRIEND, 'send-to-friend', buttons.share),
    actionButton(DETAIL_TEXT.SHARE_OUTSIDE, 'share-outside', buttons.share),
  ];
  for (const key of [reviewKey, ...shareKeys].filter((candidate) => notice && candidate.disabled)) {
    key.setAttribute('aria-describedby', NOTICE_ID);
  }
  return [
    noticeLine,
    actionButton(buttons.first.text, 'complete', { isAccent: buttons.first.isAccent }),
    actionButton(DETAIL_TEXT.DELETE, 'delete'),
    reviewKey,
    ...shareKeys,
  ].filter((element) => element !== null);
}

/**
 * The key "AI review" with the state of the review (Part 3, M6-01-R11): no review, "AI review · in progress"
 * with a spinner (P11-J), or "AI review · ready" with a check mark (P11-K). It has no sound and no pop-up.
 */
function buildReviewKey(key) {
  const button = actionButton(key.text, 'ai-review', key);
  button.classList.add('is-wide');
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

