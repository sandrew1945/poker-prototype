/**
 * The shared parts of an AI result on a page (P11, P12, and later P18 and
 * P19): the box of the wait, the box of a notice with the mark "!", the
 * conditions and the limits, the time of the result, and the one-tap rating.
 * Layout: the drafts P11-ai-hand-review-v2-1 to -3 and P12-stage-review-v2-1
 * to -4 of "Poker PRD Part 3". An AI result has no fixed statement (P3-C2).
 *
 * Text goes into the page only as text. A control has a data attribute that
 * the page reads: data-control for a tap, data-rating for a rating.
 */
import { RATING } from '../ai-request.js';
import { AI_RESULT_TEXT } from '../ai-result-labels.js';
import { buildElement } from './dom.js';

/** The kinds of a status box. */
export const STATUS_BOX_KIND = Object.freeze({ PROGRESS: 'progress', NOTICE: 'notice' });

/**
 * Makes the box of the state of a request: the wait with a spinner (P11-M, P12-N), or a notice with the mark
 * "!" (P11-D to P11-G, P12-R, P12-G to P12-I). An action is the main control of the state, for example "Retry".
 * @param {{ kind: string, title: string, lines: string[], action?: { control: string, text: string } | null }} box
 *   the box
 * @returns {HTMLElement} the box
 */
export function buildStatusBox({ kind, title, lines, action = null }) {
  const isProgress = kind === STATUS_BOX_KIND.PROGRESS;
  const mark = isProgress
    ? buildElement('span', { className: 'ai-spinner', attributes: { role: 'img', 'aria-label': AI_RESULT_TEXT.IN_PROGRESS_LABEL } })
    : buildElement('span', { className: 'ai-notice-mark', text: '!', attributes: { 'aria-hidden': 'true' } });
  return buildElement('div', { className: `ai-status-box is-${kind}`, attributes: { role: 'status' } }, [
    buildElement('div', { className: 'ai-status-head' }, [mark, buildElement('span', { className: 'ai-status-title', text: title })]),
    ...lines.map((line) => buildElement('p', { className: 'ai-status-line', text: line })),
    action ? buildAccentButton(action.text, action.control, 'ai-status-action') : null,
  ]);
}

/**
 * Makes the box "Conditions" and "Limits" of a result (M6-01-R4, M6-02-R8).
 * @param {{ conditionsTitle: string, conditions: string[], limitsTitle: string, limits: string[] }} result - the result
 * @returns {HTMLElement} the box
 */
export function buildConditionsBox({ conditionsTitle, conditions, limitsTitle, limits }) {
  return buildElement('div', { className: 'ai-conditions' }, [
    buildElement('h3', { className: 'ai-conditions-title', text: conditionsTitle }),
    ...conditions.map((line) => buildElement('p', { className: 'ai-conditions-line', text: line })),
    buildElement('h3', { className: 'ai-conditions-title', text: limitsTitle }),
    ...limits.map((line) => buildElement('p', { className: 'ai-conditions-line', text: line })),
  ]);
}

/**
 * Makes the line of the time of a result, for example "Generated 16:20".
 * @param {string} text - the text
 * @returns {HTMLElement} the line
 */
export function buildGeneratedLine(text) {
  return buildElement('p', { className: 'ai-generated', text });
}

/**
 * Makes the one-tap rating (metric G3): "Was this useful?", "Useful", and "Not useful". The selected value has a
 * different look. A rating is optional (M6-01-R15, M6-02-R16).
 * @param {string | null} rating - the selected RATING value, or null
 * @returns {HTMLElement} the row
 */
export function buildRatingRow(rating) {
  const option = (value, text) =>
    buildElement('button', {
      className: value === rating ? 'rating-button is-selected' : 'rating-button',
      text,
      attributes: { type: 'button', 'aria-pressed': String(value === rating) },
      data: { rating: value },
    });
  return buildElement('div', { className: 'rating-row' }, [
    buildElement('span', { className: 'rating-question', text: AI_RESULT_TEXT.WAS_THIS_USEFUL }),
    option(RATING.USEFUL, AI_RESULT_TEXT.USEFUL),
    option(RATING.NOT_USEFUL, AI_RESULT_TEXT.NOT_USEFUL),
  ]);
}

/**
 * Makes a wide button with the accent color, for the main action of a state.
 * @param {string} text - the text
 * @param {string} control - the value of data-control
 * @param {string} [className] - one more class
 * @returns {HTMLButtonElement} the button
 */
export function buildAccentButton(text, control, className = '') {
  return buildElement('button', {
    className: `button button-accent ${className}`.trim(),
    text,
    attributes: { type: 'button' },
    data: { control },
  });
}

/**
 * Makes the two keys at the bottom of a page: the main key and the second key (M6-01-R17).
 * @param {{ text: string, control: string, isAccent: boolean, isEnabled?: boolean }[]} keys - the keys
 * @returns {HTMLElement} the part
 */
export function buildBottomKeys(keys) {
  return buildElement(
    'div',
    { className: 'ai-bottom-keys' },
    keys.map((key) => {
      const button = buildElement('button', {
        className: key.isAccent ? 'button button-accent ai-bottom-key' : 'button ai-bottom-key',
        text: key.text,
        attributes: { type: 'button' },
        data: { control: key.control },
      });
      button.disabled = key.isEnabled === false;
      return button;
    }),
  );
}
