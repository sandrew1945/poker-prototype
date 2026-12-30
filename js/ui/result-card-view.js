/**
 * Shows the page P19 (Result card) from its model (result-card-model.js): the
 * result card as a card graphic, the post-tournament message, and the key
 * "Tournament review". Layout: the drafts P19-result-card-v2-1 to -6 of
 * "Poker PRD Part 3". The page has no share control (M6-05-R7).
 *
 * The text box of the message stays in the page while the player types: only the text and the key "Copy" change
 * (updateMessageInPlace). A new box would close the system keyboard.
 *
 * Text goes into the page only as text. Each control has a data attribute that
 * pages/p19-result-card.js reads: data-control for a tap, data-key-hand for a
 * notable hand, and data-rating.
 */
import { POST_AI_KIND } from '../post-tournament-model.js';
import { buildGeneratedLine, buildRatingRow } from './ai-result-view.js';
import { buildElement } from './dom.js';
import { buildBlockButton, buildDialogLayer } from './part1-view.js';
import { buildChangedBar, buildKeyHandList, buildPostStatus, buildTournamentCurveSvg } from './post-tournament-view.js';

/** The rows of the text box before it gets the height of its text. */
const MESSAGE_ROWS = 5;
/** The two borders of the text box: scrollHeight does not include them. */
const BOX_BORDER_HEIGHT = 2;

/** The IDs of the parts of the page. */
export const CARD_PART_ID = Object.freeze({
  TITLE: 'result-card-title',
  BODY: 'result-card-body',
  STAGES: 'result-card-stages',
  MESSAGE: 'result-card-message',
  MESSAGE_TEXT: 'result-card-message-text',
  MESSAGE_KEYS: 'result-card-message-keys',
  LAYER: 'result-card-layer',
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
    buildElement('div', { attributes: { id: CARD_PART_ID.LAYER } }),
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
  fitMessageBox(messageBoxOf(section));
  section.querySelector(`#${CARD_PART_ID.LAYER}`).replaceChildren(...(model.replaceDialog ? [buildReplaceDialog(model.replaceDialog)] : []));
}

/**
 * Shows a change of the text or of the result of "Copy" with no new text box.
 * @param {HTMLElement} section - the section of the page
 * @param {object} message - the message of the model; the page shows its text box
 */
export function updateMessageInPlace(section, message) {
  const box = messageBoxOf(section);
  if (!box) {
    return;
  }
  if (box.value !== message.text) {
    box.value = message.text;
  }
  fitMessageBox(box);
  section.querySelector(`#${CARD_PART_ID.MESSAGE_KEYS}`).replaceWith(buildMessageKeys(message));
}

/**
 * Gives the text of the box of the message.
 * @param {HTMLElement} section - the section of the page
 * @returns {string} the text, or "" if the page has no box
 */
export function readMessageText(section) {
  return messageBoxOf(section)?.value ?? '';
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
      buildElement('h3', { className: 'post-section-title', text: message.title }),
      buildGeneratedLine(message.generatedText),
    ]),
    message.changed ? buildChangedBar(message.changed) : null,
    buildMessageBox(message),
    buildElement('p', { className: 'post-message-note', text: message.editNote }),
    message.status ? buildPostStatus(message.status, { hasInlineKey: false }) : null,
    buildMessageKeys(message),
    buildElement('div', { className: 'post-message-basis' }, message.basisLines.map((line) => buildElement('p', { className: 'post-message-basis-line', text: line }))),
    buildRatingRow(message.rating),
  ]);
}

/** The text box of the message (M6-07-R11). The value is text, not HTML. */
function buildMessageBox({ title, text, isReadOnly }) {
  const box = buildElement('textarea', {
    className: 'post-message-box',
    attributes: { id: CARD_PART_ID.MESSAGE_TEXT, rows: String(MESSAGE_ROWS), 'aria-label': title },
  });
  box.value = text;
  box.readOnly = isReadOnly;
  return box;
}

/** "Generate again", "Copy", and the result of the copy. */
function buildMessageKeys({ generateAgain, copy }) {
  const again = buildElement('button', { className: 'button', text: generateAgain.text, attributes: { type: 'button' }, data: { control: 'generate-again' } });
  again.disabled = !generateAgain.isEnabled;
  const copyKey = buildElement('button', { className: 'button button-accent', text: copy.text, attributes: { type: 'button' }, data: { control: 'copy' } });
  copyKey.disabled = !copy.isEnabled;
  return buildElement('div', { className: 'post-message-keys', attributes: { id: CARD_PART_ID.MESSAGE_KEYS } }, [
    again,
    copyKey,
    buildElement('p', { className: 'post-message-copied', text: copy.resultText, attributes: { role: 'status' } }),
  ]);
}

/** The question "Replace your text?" (P19-O). */
function buildReplaceDialog(dialog) {
  return buildDialogLayer(dialog.title, [
    ...dialog.lines.map((line) => buildElement('p', { className: 'dialog-line', text: line })),
    buildBlockButton(dialog.replaceText, 'replace', { isMain: true }),
    buildBlockButton(dialog.cancelText, 'replace-cancel'),
  ]);
}

function messageBoxOf(section) {
  return section.querySelector(`#${CARD_PART_ID.MESSAGE_TEXT}`);
}

/** Makes the box as high as its text, so that the page has one scroll only. */
function fitMessageBox(box) {
  if (!box) {
    return;
  }
  box.style.height = 'auto';
  box.style.height = `${box.scrollHeight + BOX_BORDER_HEIGHT}px`;
}
