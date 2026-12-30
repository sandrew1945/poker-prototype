/**
 * Shows the result strip on P08 after a send (draft P15-AD of "Poker PRD Part 3"): "Sent to Mika" with "Go to chat". The
 * strip is above the buttons of P08. It does not block the next action, and it makes no sound (the notes below the draft).
 */
import { SHARE_TEXT } from '../share-labels.js';
import { buildButton, buildElement } from './dom.js';

const STRIP_ID = 'detail-share-strip';

/** The control "Go to chat" of the strip. pages/p08-hand-detail.js maps it to its state transition. */
export const GO_TO_CHAT_CONTROL = 'share-go-to-chat';

/**
 * Shows the strip, or hides it.
 * @param {HTMLElement} section - the section of P08
 * @param {{ text: string, simulationText: string } | null} model - the model of buildShareStripModel(), or null
 */
export function renderShareStrip(section, model) {
  let strip = section.querySelector(`#${STRIP_ID}`);
  if (!strip) {
    strip = buildElement('div', { className: 'share-strip', attributes: { id: STRIP_ID, role: 'status' } });
    section.querySelector('#detail-actions').before(strip);
  }
  strip.hidden = model === null;
  if (!model) {
    strip.replaceChildren();
    return;
  }
  strip.replaceChildren(
    buildElement('span', { className: 'share-strip-text' }, [
      buildElement('span', { text: model.text }),
      buildElement('span', { className: 'share-simulated', text: model.simulationText }),
    ]),
    buildButton(SHARE_TEXT.GO_TO_CHAT, { className: 'button button-accent button-small', data: { control: GO_TO_CHAT_CONTROL } }),
  );
}
