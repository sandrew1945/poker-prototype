/**
 * Shows the result strip on P08 after a send or a system share (drafts P15-N
 * and P15-O of "Poker PRD Part 3"): "Sent to Mika" with "Go to chat", or
 * "Shared". The strip is below the title bar of P08. It does not block the
 * next action, and it makes no sound (the notes below the draft).
 */
import { SHARE_TEXT } from '../share-labels.js';
import { buildButton, buildElement } from './dom.js';

const STRIP_ID = 'detail-share-strip';

/** The control "Go to chat" of the strip. pages/p08-hand-detail.js maps it to its state transition. */
export const GO_TO_CHAT_CONTROL = 'share-go-to-chat';

/**
 * Shows the strip, or hides it.
 * @param {HTMLElement} section - the section of P08
 * @param {{ text: string, hasChatControl: boolean } | null} model - the model of buildShareStripModel(), or null
 */
export function renderShareStrip(section, model) {
  let strip = section.querySelector(`#${STRIP_ID}`);
  if (!strip) {
    strip = buildElement('div', { className: 'share-strip', attributes: { id: STRIP_ID, role: 'status' } });
    section.querySelector('.title-bar').after(strip);
  }
  strip.hidden = model === null;
  if (!model) {
    strip.replaceChildren();
    return;
  }
  const text = buildElement('span', { className: 'share-strip-text', text: model.text });
  if (!model.hasChatControl) {
    strip.replaceChildren(text);
    return;
  }
  const chat = buildButton(SHARE_TEXT.GO_TO_CHAT, { className: 'button button-accent button-small', data: { control: GO_TO_CHAT_CONTROL } });
  strip.replaceChildren(text, chat);
}
