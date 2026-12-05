/**
 * Shows the page P19 (Result card) from its model (result-card-model.js): the
 * result card as a card graphic, the post-tournament message, and the key
 * "Tournament review". Layout: the drafts P19-result-card-v2-1 to -3 of
 * "Poker PRD Part 3". The page has no share control (M6-05-R7).
 *
 * Text goes into the page only as text. Each control has a data attribute that
 * pages/p19-result-card.js reads: data-control for a tap, data-key-hand for a
 * key hand, and data-rating.
 */
import { POST_AI_KIND } from '../post-tournament-model.js';
import { buildGeneratedLine, buildRatingRow } from './ai-result-view.js';
import { buildElement } from './dom.js';
import { buildChangedBar, buildKeyHandList, buildPostStatus, buildTournamentCurveSvg } from './post-tournament-view.js';

/** The IDs of the parts of the page. */
export const CARD_PART_ID = Object.freeze({
  TITLE: 'result-card-title',
  BODY: 'result-card-body',
  STAGES: 'result-card-stages',
  MESSAGE: 'result-card-message',
});

/**
 * Makes the fixed parts of the page one time: the title bar and the body.
 * @param {HTMLElement} section - the section of the page
 */
export function buildResultCardFrame(section) {
  section.replaceChildren(
    buildElement('div', { className: 'title-bar post-title-bar' }, [
      buildElement('button', {
        className: 'title-back',
        text: '‹',
        attributes: { type: 'button', 'aria-label': 'Back' },
        data: { control: 'card-back' },
      }),
      buildElement('h1', { className: 'title-text', attributes: { id: CARD_PART_ID.TITLE } }),
      buildElement('span', { className: 'title-side' }),
    ]),
    buildElement('div', { className: 'post-body', attributes: { id: CARD_PART_ID.BODY } }),
  );
}

/**
 * Shows the model of P19.
 * @param {HTMLElement} section - the section of the page
 * @param {object} model - the model of buildResultCardModel
 */
export function renderResultCardPage(section, model) {
  section.querySelector(`#${CARD_PART_ID.TITLE}`).textContent = model.title;
  section.querySelector(`#${CARD_PART_ID.BODY}`).replaceChildren(
    buildCard(model.card),
    buildMessagePart(model.messageTitle, model.message),
    buildElement('button', { className: 'button post-review-key', text: model.reviewKeyText, attributes: { type: 'button' }, data: { control: 'tournament-review' } }),
  );
}

// ---- Result card -------------------------------------------------------------

function buildCard(card) {
  return buildElement('div', { className: 'result-card' }, [
    buildElement('h2', { className: 'result-card-name', text: card.name }),
    buildElement('p', { className: 'result-card-date', text: card.dateLine }),
    buildElement('div', { className: 'result-card-result' }, [
      buildElement('span', { className: 'result-card-result-label', text: card.result.label }),
      buildElement('span', { className: 'result-card-result-value', text: card.result.value }),
    ]),
    buildElement(
      'div',
      { className: 'result-card-grid' },
      card.cells.map((cell) =>
        buildElement('div', { className: 'result-card-cell' }, [
          buildElement('div', { className: 'result-card-value', text: cell.value }),
          buildElement('div', { className: 'result-card-label', text: cell.label }),
        ]),
      ),
    ),
    buildElement('h3', { className: 'post-section-title', text: card.trendTitle }),
    card.curve
      ? buildElement('div', { className: 'post-curve is-plain' }, [buildTournamentCurveSvg(card.curve, card.trendTitle)])
      : buildElement('div', { className: 'post-curve is-plain is-empty', text: card.curveEmptyText }),
    buildElement(
      'div',
      { className: 'result-card-trend' },
      card.trend.map((item) =>
        buildElement('div', { className: 'result-card-trend-item' }, [
          buildElement('div', { className: 'result-card-trend-label', text: item.label }),
          buildElement('div', { className: 'result-card-trend-value', text: item.value }),
        ]),
      ),
    ),
    buildElement('h3', { className: 'post-section-title', text: card.stagesTitle, attributes: { id: CARD_PART_ID.STAGES } }),
    card.stages.length > 0
      ? buildElement(
          'dl',
          { className: 'post-rows is-compact' },
          card.stages.flatMap((stage) => [
            buildElement('dt', { className: 'post-row-label', text: stage.label }),
            buildElement('dd', { className: 'post-row-value', text: stage.value }),
          ]),
        )
      : buildElement('p', { className: 'post-empty', text: card.emptyText }),
    buildElement('h3', { className: 'post-section-title', text: card.keyHandsTitle }),
    buildKeyHandList(card.keyHands, card.emptyText, { isCompact: true }),
  ]);
}

// ---- Message -----------------------------------------------------------------

function buildMessagePart(title, message) {
  if (message.kind !== POST_AI_KIND.RESULT) {
    return buildElement('div', { className: 'post-ai', attributes: { id: CARD_PART_ID.MESSAGE } }, [
      buildElement('h3', { className: 'post-section-title', text: title }),
      buildPostStatus(message, { hasInlineKey: true }),
    ]);
  }
  return buildElement('div', { className: 'post-ai', attributes: { id: CARD_PART_ID.MESSAGE } }, [
    buildElement('div', { className: 'post-section-head' }, [
      buildElement('h3', { className: 'post-section-title', text: title }),
      buildGeneratedLine(message.generatedText),
    ]),
    message.changed ? buildChangedBar(message.changed) : null,
    buildElement('p', { className: 'post-ai-text post-message-text', text: message.text ?? message.noSampleText }),
    buildElement('div', { className: 'post-message-basis' }, message.basisLines.map((line) => buildElement('p', { className: 'post-message-basis-line', text: line }))),
    buildRatingRow(message.rating),
  ]);
}
