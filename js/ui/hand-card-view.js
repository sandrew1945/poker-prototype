/**
 * Shows a hand card (hand-card-model.js): the compact card of the chat
 * (drafts P14-A to P14-C) and the full record that the player cannot change
 * (P14-E, P14-F). The card uses the card shapes and the texts of P08
 * (M7-03-R15). The cards for P15 and P17 can use it too.
 *
 * The data of a card go into the page only as text.
 */
import { HAND_CARD_TEXT } from '../hand-card-labels.js';
import { DETAIL_TEXT } from '../hand-detail-labels.js';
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
    buildElement('div', { className: 'card-record-context' }, [
      model.tournamentName ? buildElement('div', { className: 'card-record-name', text: model.tournamentName }) : null,
      buildElement('div', { className: 'card-record-line', text: model.contextText }),
      ...model.stageLines.map((line) => buildElement('div', { className: 'card-record-line', text: line })),
    ]),
    model.isParsing ? buildParsing() : null,
    body ? buildElement('div', { className: 'record-streets' }, body.streets.map(buildStreet)) : null,
    body && body.showdown ? buildShowdown(body.showdown) : null,
    body && body.resultRow ? buildResultRow(body.resultRow) : null,
    model.actualText
      ? buildElement('div', { className: 'actual-result' }, [
          buildElement('div', { className: 'actual-result-head' }, [
            buildElement('span', { className: 'muted', text: DETAIL_TEXT.ACTUAL_RESULT }),
            buildElement('span', { className: 'actual-result-net', text: model.actualText }),
          ]),
        ])
      : null,
    model.hasLegend
      ? buildElement('div', { className: 'card-record-legend' }, [
          buildElement('span', { className: 'detail-legend-swatch is-unsure', attributes: { 'aria-hidden': 'true' } }),
          buildElement('span', { text: HAND_CARD_TEXT.LEGEND }),
        ])
      : null,
  ].filter((part) => part !== null);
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
