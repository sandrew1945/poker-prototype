/**
 * Shows the page P11 (AI hand review) from its model (hand-review-model.js):
 * the bar "Record changed", the summary of the hand, the state of the
 * request or the result, and the two keys at the bottom. Layout: the drafts
 * P11-ai-hand-review-v2-1 to -6 of "Poker PRD Part 3".
 *
 * Text goes into the page only as text. Each control has a data attribute
 * that pages/p11-ai-hand-review.js reads: data-control for a tap, data-rating
 * for a rating.
 */
import { REVIEW_STATUS_KIND } from '../hand-review-model.js';
import {
  buildAccentButton, buildBottomKeys, buildConditionsBox, buildGeneratedLine, buildRatingRow, buildStatusBox,
  STATUS_BOX_KIND,
} from './ai-result-view.js';
import { buildCardRow } from './card-view.js';
import { buildElement } from './dom.js';
import { buildMissingFooter, buildMissingItemRows } from './missing-items-view.js';

/**
 * Makes the fixed parts of the page one time: the title bar, the bar of a change, the body, and the keys.
 * @param {HTMLElement} section - the section of the page
 */
export function buildHandReviewFrame(section) {
  section.replaceChildren(
    buildElement('div', { className: 'title-bar' }, [
      buildElement('button', {
        className: 'title-back',
        text: '‹',
        attributes: { type: 'button', 'aria-label': 'Back' },
        data: { control: 'review-back' },
      }),
      buildElement('h1', { className: 'title-text', attributes: { id: 'review-title' } }),
      buildElement('span', { className: 'title-side' }),
    ]),
    buildElement('div', { className: 'review-changed-bar', attributes: { id: 'review-changed', hidden: '' } }),
    buildElement('div', { className: 'review-body', attributes: { id: 'review-body' } }),
    buildElement('div', { attributes: { id: 'review-keys' } }),
  );
}

/**
 * Shows the model of the page.
 * @param {HTMLElement} section - the section of the page
 * @param {object} model - the model of hand-review-model.js
 */
export function renderHandReviewPage(section, model) {
  section.querySelector('#review-title').textContent = model.title;
  const changed = section.querySelector('#review-changed');
  changed.hidden = model.changedBar === null;
  changed.replaceChildren(...(model.changedBar ? buildChangedBar(model.changedBar) : []));
  section.querySelector('#review-body').replaceChildren(
    buildSummary(model.summary),
    ...(model.status ? [buildStatus(model.status)] : []),
    ...(model.usedData ? buildUsedData(model.usedData) : []),
    ...(model.result ? buildResult(model.result) : []),
  );
  section.querySelector('#review-keys').replaceChildren(
    buildBottomKeys([
      {
        text: model.backToMain.text,
        control: 'back-to-main',
        isAccent: model.backToMain.isAccent,
        isEnabled: model.backToMain.isEnabled,
      },
      { text: model.backToHand.text, control: 'back-to-hand', isAccent: false },
    ]),
  );
}

/** The bar "Record changed" with "Review again" (P11-H, M6-01-R14). */
function buildChangedBar(bar) {
  return [
    buildElement('div', { className: 'review-changed-text' }, [
      buildElement('div', { className: 'review-changed-title', text: bar.title }),
      buildElement('div', { className: 'review-changed-line', text: bar.text }),
    ]),
    buildAccentButton(bar.actionText, 'review-again', 'review-changed-action'),
  ];
}

/** The summary of the hand (M6-01-R10): the cards, the number and the time, the context, the board, and the status. */
function buildSummary(summary) {
  const cards = summary.cards.map((card) => ({ card, fieldId: null, isControl: false }));
  const board = summary.board.map((card) => ({ card, fieldId: null, isControl: false }));
  return buildElement('div', { className: 'review-summary' }, [
    buildElement('div', { className: 'review-summary-top' }, [
      buildCardRow(cards, summary.cardKind),
      buildElement('div', { className: 'review-summary-text' }, [
        buildElement('div', { className: 'review-summary-title', text: summary.title }),
        buildElement('div', { className: 'review-summary-context', text: summary.context }),
      ]),
      summary.isDraft ? buildElement('span', { className: 'tag review-summary-tag', text: summary.draftText }) : null,
    ]),
    buildElement('div', { className: 'review-summary-bottom' }, [
      summary.boardLabel
        ? buildElement('span', { className: 'review-board' }, [
            buildElement('span', { className: 'review-board-label', text: summary.boardLabel }),
            buildCardRow(board),
          ])
        : buildElement('span', { className: 'review-summary-line', text: summary.line ?? '' }),
      summary.statusText ? buildElement('span', { className: 'review-summary-net', text: summary.statusText }) : null,
    ]),
  ]);
}

function buildStatus(status) {
  if (status.kind === REVIEW_STATUS_KIND.MISSING) {
    return buildMissingBox(status);
  }
  const kind = status.kind === REVIEW_STATUS_KIND.PROGRESS ? STATUS_BOX_KIND.PROGRESS : STATUS_BOX_KIND.NOTICE;
  return buildStatusBox({ kind, title: status.title, lines: status.lines, action: status.action });
}

/** P11-O: the parse is complete, and the hand has missing items (M6-01-R12). */
function buildMissingBox(status) {
  return buildElement('section', { className: 'review-missing' }, [
    buildElement('h3', { className: 'review-missing-title', text: status.title }),
    ...buildMissingItemRows(status.rows),
    ...buildMissingFooter(status),
  ]);
}

/** "The review will use" during the wait (M6-01-R2, P11-M). */
function buildUsedData(usedData) {
  return [
    buildElement('h3', { className: 'review-section-title', text: usedData.title }),
    buildElement(
      'ul',
      { className: 'review-used-list' },
      usedData.items.map((item) => buildElement('li', { text: item })),
    ),
    buildElement('p', { className: 'review-used-note', text: usedData.note }),
  ];
}

/** The result (P11-N): the conclusion, the problems and directions, the conditions and limits, the time, and the rating. */
function buildResult(result) {
  const head = result.conclusion
    ? [
        buildElement('h3', { className: 'review-section-title', text: result.conclusionTitle }),
        buildElement('p', { className: 'review-conclusion', text: result.conclusion }),
      ]
    : [buildElement('p', { className: 'review-prototype-line', text: result.prototypeLine })];
  const items =
    result.items.length > 0
      ? [
          buildElement('h3', { className: 'review-section-title', text: result.problemsTitle }),
          ...result.items.map((item) =>
            buildElement('div', { className: 'review-item' }, [
              buildElement('span', { className: 'review-item-label', text: item.label }),
              buildElement('p', { className: 'review-item-text', text: item.text }),
            ]),
          ),
        ]
      : [];
  return [...head, ...items, buildConditionsBox(result), buildGeneratedLine(result.generatedText), buildRatingRow(result.rating)];
}
