/**
 * Shows the page P14 (Chat) from its model (chat-model.js): the messages,
 * the hand cards, the states of the own messages, and the input bar (P14-A to
 * P14-D, P14-G to P14-I), or the full record of a card that the player
 * cannot change (P14-E, P14-F). Layout: the drafts P14-chat-v2-1 to -3 of
 * "Poker PRD Part 3". The input bar, "+ Hand", and "Send" are in the lower
 * half of the page (M7-02-R9).
 *
 * Each control has a data attribute that pages/p14-chat.js reads. The text
 * of a message goes into the page only as text, never as HTML.
 */
import { MAX_MESSAGE_LENGTH, MESSAGE_STATUS } from '../chat.js';
import { CHAT_TEXT, FRIENDS_TEXT } from '../social-labels.js';
import { SHEET_KIND } from '../social-view.js';
import { renderDetailPanel } from './detail-panels.js';
import { buildButton, buildElement } from './dom.js';
import { buildCardRecordBody, buildHandCard } from './hand-card-view.js';
import { buildTitleBar } from './part1-view.js';
import { buildSheetHead, renderSocialLayer } from './social-sheets-view.js';

/** The ID of the box of a message. */
export const MESSAGE_INPUT_ID = 'chat-input';

/** The ID of the scroll area of the messages. */
export const CHAT_BODY_ID = 'chat-body';

/** The ID of the layer of the pop-up "Missing information" (M7-03-R16). */
export const CHAT_MISSING_LAYER_ID = 'chat-missing-layer';

/**
 * Makes the parts of the chat.
 * @param {object} model - the model of the chat
 * @param {string} unsentText - the text that the player did not send (M7-02-R10)
 * @returns {HTMLElement[]} the parts: the title bar, the notice, the messages, the input bar, and the two layers
 */
export function buildChatPage(model, unsentText) {
  const layer = buildElement('div', { className: 'social-layer', attributes: { id: 'chat-layer' } });
  renderSocialLayer(layer, model.sheet, buildHandsSheet);
  const missingLayer = buildElement('div', { className: 'detail-layer', attributes: { id: CHAT_MISSING_LAYER_ID } });
  renderDetailPanel(missingLayer, model.missing, { bigBlind: null });
  return [
    buildElement('div', { className: 'title-bar' }, [
      buildElement('button', {
        className: 'title-back',
        text: '‹',
        attributes: { type: 'button', 'aria-label': 'Back' },
        data: { control: 'chat-back' },
      }),
      buildElement('h1', { className: 'title-text', text: model.nickname }),
      buildElement('span', { className: 'title-side' }, [
        buildElement('button', {
          className: 'more-key',
          text: '•••',
          attributes: { type: 'button', 'aria-label': FRIENDS_TEXT.MENU_LABEL },
          data: { control: 'chat-menu' },
        }),
      ]),
    ]),
    model.notice ? buildElement('p', { className: 'chat-notice', text: model.notice, attributes: { role: 'status' } }) : null,
    buildElement('div', { className: 'chat-messages', attributes: { id: CHAT_BODY_ID } }, model.messages.map(buildMessage)),
    buildInputBar(unsentText),
    layer,
    missingLayer,
  ].filter((part) => part !== null);
}

/**
 * Makes the parts of the full record of a card (P14-E, P14-F).
 * @param {object} model - the model of the record
 * @returns {HTMLElement[]} the parts: the title bar and the body
 */
export function buildCardRecordPage(model) {
  return [
    buildTitleBar({ title: model.title, backControl: 'chat-back' }),
    buildElement('div', { className: 'social-body card-record', attributes: { id: CHAT_BODY_ID } }, buildCardRecordBody(model)),
  ];
}

function buildMessage(message) {
  const content = message.card ? buildCardMessage(message) : buildElement('div', { className: 'chat-bubble', text: message.text });
  // A press and hold on a message of the friend opens "Report this message" (P14-G; P3-Q37).
  const data = message.isOwn ? {} : { friendMessage: message.id };
  return buildElement('div', { className: message.isOwn ? 'chat-message is-own' : 'chat-message', data }, [
    content,
    message.isOwn && !message.isQueuedCard ? buildOwnStatus(message) : null,
    message.timeLine ? buildElement('div', { className: 'chat-time', text: message.timeLine }) : null,
  ]);
}

function buildCardMessage(message) {
  const footer = message.isQueuedCard
    ? buildElement('div', { className: 'hand-card-footer' }, [
        buildElement('span', { text: CHAT_TEXT.QUEUED_CARD }),
        buildButton(CHAT_TEXT.CANCEL, { className: 'button button-small', data: { cancelMessage: message.id } }),
      ])
    : null;
  return buildHandCard(message.card, {
    recordControl: message.canOpenRecord ? { cardRecord: message.id } : null,
    footer,
    isQueued: message.isQueuedCard,
  });
}

/** The state of an own message (M7-02-R4): "Queued" with "Cancel", or "Not sent" with "Send again" (P14-C). */
function buildOwnStatus(message) {
  if (message.status === MESSAGE_STATUS.QUEUED) {
    return buildElement('div', { className: 'chat-status' }, [
      buildElement('span', { className: 'muted', text: CHAT_TEXT.QUEUED }),
      buildButton(CHAT_TEXT.CANCEL, { className: 'link-button', data: { cancelMessage: message.id } }),
    ]);
  }
  if (message.status === MESSAGE_STATUS.NOT_SENT) {
    return buildElement('div', { className: 'chat-status' }, [
      buildElement('span', { className: 'tag', text: CHAT_TEXT.NOT_SENT }),
      buildButton(CHAT_TEXT.SEND_AGAIN, { className: 'button button-accent button-small', data: { sendAgain: message.id } }),
    ]);
  }
  return null;
}

function buildInputBar(unsentText) {
  const input = buildElement('input', {
    className: 'text-input chat-input',
    attributes: {
      id: MESSAGE_INPUT_ID,
      type: 'text',
      inputmode: 'text',
      autocomplete: 'off',
      maxlength: String(MAX_MESSAGE_LENGTH),
      placeholder: CHAT_TEXT.MESSAGE_PLACEHOLDER,
      'aria-label': CHAT_TEXT.MESSAGE_PLACEHOLDER,
    },
  });
  input.value = unsentText;
  return buildElement('div', { className: 'chat-input-bar' }, [
    buildButton(CHAT_TEXT.ADD_HAND, { className: 'button', data: { control: 'add-hand' } }),
    input,
    buildButton(CHAT_TEXT.SEND, { className: 'button button-accent', data: { control: 'send' } }),
  ]);
}

/** P14-D: the list "Recent hands" after "+ Hand" (M7-04-R10). */
function buildHandsSheet(sheet) {
  if (sheet.kind !== SHEET_KIND.HANDS) {
    return null;
  }
  const rows = sheet.rows.map((row) =>
    buildElement('button', { className: 'recent-hand', attributes: { type: 'button' }, data: { hand: String(row.recordId) } }, [
      buildElement('span', { className: 'recent-hand-head' }, [
        buildElement('span', { className: 'muted', text: row.text }),
        buildElement('span', { className: 'recent-hand-marks' }, row.marks.map((mark) => buildElement('span', { className: 'tag', text: mark }))),
      ]),
      buildElement('span', { className: 'recent-hand-text', text: row.shorthand }),
    ]),
  );
  return buildElement('div', { className: 'social-sheet hands-sheet', attributes: { role: 'dialog', 'aria-label': sheet.title } }, [
    buildElement('div', { className: 'sheet-handle', attributes: { 'aria-hidden': 'true' } }),
    buildSheetHead(sheet.title),
    buildElement('p', { className: 'sheet-label', text: sheet.subtitle }),
    sheet.emptyText ? buildElement('p', { className: 'social-empty', text: sheet.emptyText }) : null,
    buildElement('div', { className: 'recent-hands' }, rows),
    buildElement('p', { className: 'sheet-note', text: sheet.note }),
  ]);
}
