/**
 * Shows a hand card (hand-card-model.js): the compact card of the chat
 * (drafts P14-A to P14-C), the full record that the player cannot change
 * (P14-E, P14-F), and the card of a share (P15, P17). The card uses the card
 * shapes and the texts of P08 (M7-03-R15).
 *
 * The data of a card go into the page only as text.
 */
import { HAND_CARD_TEXT } from '../hand-card-labels.js';
import { buildCardRow } from './card-view.js';
import { buildResultRow, buildShowdown, buildStreet } from './detail-view.js';
import { buildElement } from './dom.js';

/**
 * Makes the compact card.
 * @param {object} model - the model of buildHandCardModel()
 * @param {{ recordControl?: Record<string, string> | null, footer?: HTMLElement | null, isQueued?: boolean }} [options]
 *   the data attributes of "View full record" (null: no link), a footer in the card, and the dashed frame of a card
 *   that waits
 * @returns {HTMLElement} the card
 */
export function buildHandCard(model, { recordControl = null, footer = null, isQueued = false } = {}) {
  const children = [
    model.tournamentName ? buildElement('div', { className: 'hand-card-name', text: model.tournamentName }) : null,
    buildElement('div', { className: 'hand-card-top' }, [
      model.heroCards.length > 0 ? buildCardRow(model.heroCards, model.heroCardKind) : null,
      buildElement('div', { className: 'hand-card-context' }, [
        buildElement('div', { className: 'hand-card-line', text: model.contextText }),
        model.stackText ? buildElement('div', { className: 'hand-card-stack', text: model.stackText }) : null,
        model.heroNote ? buildElement('div', { className: 'hand-card-stack', text: model.heroNote }) : null,
      ]),
      model.isDraft ? buildElement('span', { className: 'tag', text: HAND_CARD_TEXT.DRAFT }) : null,
    ]),
    model.board ? buildBoard(model.board) : null,
    model.isParsing ? buildParsing() : null,
    model.result
      ? buildElement('div', { className: model.result.isUnsure ? 'hand-card-result is-unsure' : 'hand-card-result', text: model.result.text })
      : null,
    recordControl ? buildRecordLink(recordControl) : null,
    footer,
  ];
  return buildElement('div', { className: isQueued ? 'hand-card is-queued' : 'hand-card' }, children);
}

/**
 * Makes the body of the full record of a card (P14-E, P14-F): the line of the send, the context of the
 * tournament, the stage, the standard record by street, the result, and the legend of the highlight.
 * @param {object} model - the model of buildCardRecordModel()
 * @returns {HTMLElement[]} the parts of the body
 */
export function buildCardRecordBody(model) {
  const { body } = model;
  return [
    buildElement('div', { className: 'card-record-sent' }, [
      buildElement('span', { className: 'tag', text: model.tag }),
      buildElement('span', { text: model.sentAtText }),
    ]),
    model.statusText ? buildElement('div', { className: 'card-record-status', text: model.statusText }) : null,
    buildElement('div', { className: 'card-record-context' }, [
      model.tournamentName ? buildElement('div', { className: 'card-record-name', text: model.tournamentName }) : null,
      buildElement('div', { className: 'card-record-line', text: model.contextText }),
      model.heroNote ? buildElement('div', { className: 'card-record-line', text: model.heroNote }) : null,
      ...model.stageLines.map((line) => buildElement('div', { className: 'card-record-line', text: line })),
    ]),
    model.isParsing ? buildParsing() : null,
    model.opponents ? buildOpponentsRow(model.opponents) : null,
    body ? buildElement('div', { className: 'record-streets' }, body.streets.map(buildStreet)) : null,
    body && body.showdown ? buildShowdown(body.showdown) : null,
    body && body.resultRow ? buildResultRow(body.resultRow) : null,
    model.hasLegend
      ? buildElement('div', { className: 'card-record-legend' }, [
          buildElement('span', { className: 'detail-legend-swatch is-unsure', attributes: { 'aria-hidden': 'true' } }),
          buildElement('span', { text: HAND_CARD_TEXT.LEGEND }),
        ])
      : null,
  ].filter((part) => part !== null);
}

/**
 * Makes the card of a share (drafts P15-Q to P15-AA, P17-A, P17-C): the context of the tournament, the stage, the
 * streets with the cards at the left and the actions at the right, the opponents that the text does not give, the
 * showdown, and the result with the status of Hero.
 * @param {object} model - the model of buildShareCardModel()
 * @param {{ className?: string }} [options] - a class more, for example for the image card
 * @returns {HTMLElement} the card
 */
export function buildShareCard(model, { className = '' } = {}) {
  return buildElement('div', { className: className ? `share-card ${className}` : 'share-card' }, [
    model.tournamentName || model.isDraft
      ? buildElement('div', { className: 'share-card-head' }, [
          buildElement('span', { className: 'share-card-name', text: model.tournamentName ?? '' }),
          model.isDraft ? buildElement('span', { className: 'tag', text: HAND_CARD_TEXT.DRAFT }) : null,
        ])
      : null,
    model.sharedByText ? buildElement('div', { className: 'share-card-by', text: model.sharedByText }) : null,
    model.contextText || model.stackText
      ? buildElement('div', { className: 'share-card-context' }, [
          buildElement('span', { className: 'share-card-line', text: model.contextText }),
          model.stackText ? buildElement('span', { className: 'share-card-stack', text: model.stackText }) : null,
        ])
      : null,
    model.heroNote ? buildElement('div', { className: 'share-card-line', text: model.heroNote }) : null,
    model.stage ? buildShareStage(model.stage) : null,
    model.isParsing ? buildShareParsing(model.parsingLine) : null,
    model.streets.length > 0 ? buildElement('div', { className: 'share-card-streets' }, model.streets.map(buildShareStreet)) : null,
    model.showdown ? buildShareShowdown(model.showdown) : null,
    model.result ? buildShareResult(model.result) : null,
    model.notes
      ? buildElement('div', { className: 'share-card-notes' }, [
          buildElement('span', { className: 'share-card-label', text: HAND_CARD_TEXT.NOTES }),
          buildElement('span', { text: model.notes }),
        ])
      : null,
  ]);
}

function buildShareStage(stage) {
  const lines = [stage.countsText, ...stage.milestoneTexts].filter((line) => line);
  return buildElement('div', { className: 'share-card-stage' }, [
    buildElement('span', { className: 'share-card-label', text: HAND_CARD_TEXT.STAGE }),
    buildElement('span', { className: 'share-card-stage-lines' }, lines.map((line) => buildElement('span', { text: line }))),
  ]);
}

function buildShareParsing(line) {
  return buildElement('div', { className: 'share-card-parsing', attributes: { role: 'status' } }, [
    buildElement('span', { className: 'spinner', attributes: { 'aria-hidden': 'true' } }),
    buildElement('span', { className: 'share-card-parsing-text' }, [
      buildElement('span', { className: 'share-card-parsing-title', text: HAND_CARD_TEXT.PARSING }),
      buildElement('span', { className: 'muted', text: line }),
    ]),
  ]);
}

function buildShareStreet(street) {
  const actions = street.actions.map((action) =>
    buildElement('div', { className: 'share-action' }, [
      buildElement('span', { className: 'share-action-actor', text: action.actor }),
      buildElement('span', { className: action.isUnsure ? 'share-action-text is-unsure' : 'share-action-text', text: action.text }),
      buildElement('span', { className: 'share-action-semantic', text: action.semantic ?? '' }),
    ]),
  );
  return buildElement('div', { className: 'share-street', data: { street: street.street } }, [
    buildElement('div', { className: 'share-street-head' }, [
      buildElement('span', { className: 'share-street-label', text: street.label }),
      street.cards.length > 0 ? buildCardRow(street.cards, street.cardKind) : null,
    ]),
    buildElement('div', { className: 'share-street-actions' }, [
      ...actions,
      street.opponents ? buildOpponentsRow(street.opponents) : null,
      street.unknownText ? buildElement('div', { className: 'share-action muted', text: street.unknownText }) : null,
    ]),
  ]);
}

/** "Opponents Unknown", or the opponents that the player added (P15-R, M7-03-R16). */
function buildOpponentsRow({ label, text, isUnknown }) {
  return buildElement('div', { className: 'share-action is-opponents' }, [
    buildElement('span', { className: 'share-action-actor', text: label }),
    buildElement('span', { className: isUnknown ? 'share-action-text muted' : 'share-action-text', text }),
  ]);
}

function buildShareShowdown(showdown) {
  return buildElement('div', { className: 'share-showdown' }, [
    buildElement('span', { className: 'share-street-label', text: showdown.label }),
    buildElement('div', { className: 'share-showdown-players' }, showdown.players.map((player) =>
      buildElement('div', { className: 'share-showdown-player' }, [
        buildElement('span', { className: 'share-action-actor', text: player.actor }),
        buildCardRow(player.cards, player.cardKind),
        player.handName ? buildElement('span', { className: 'share-showdown-hand', text: player.handName }) : null,
      ]),
    )),
  ]);
}

function buildShareResult(result) {
  const valueClass = ['share-result-value', result.isUnsure ? 'is-unsure' : '', result.isUnknown ? 'muted' : ''].filter((name) => name).join(' ');
  return buildElement('div', { className: 'share-result' }, [
    buildElement('div', { className: 'share-result-row' }, [
      buildElement('span', { className: 'share-street-label', text: result.label }),
      buildElement('span', { className: valueClass, text: result.text }),
      result.statusText ? buildElement('span', { className: 'share-result-status', text: result.statusText }) : null,
    ]),
    result.noteText ? buildElement('div', { className: 'share-result-note', text: result.noteText }) : null,
  ]);
}

function buildBoard(board) {
  if (board.isUnknown) {
    return buildElement('div', { className: 'hand-card-board is-unknown', text: HAND_CARD_TEXT.BOARD_UNKNOWN });
  }
  return buildElement('div', { className: 'hand-card-board' }, [buildCardRow(board.cards)]);
}

function buildParsing() {
  return buildElement('div', { className: 'hand-card-parsing', attributes: { role: 'status' } }, [
    buildElement('span', { className: 'spinner', attributes: { 'aria-hidden': 'true' } }),
    buildElement('span', { text: HAND_CARD_TEXT.PARSING }),
  ]);
}

function buildRecordLink(data) {
  return buildElement('button', { className: 'hand-card-link', attributes: { type: 'button' }, data }, [
    buildElement('span', { text: HAND_CARD_TEXT.VIEW_FULL_RECORD }),
    buildElement('span', { className: 'row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
  ]);
}
