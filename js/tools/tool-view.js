/**
 * Shared parts of the pages of the prototype tools. Each tool page has the
 * visible mark "Prototype tool", so a person sees that it is not a page of the App.
 */
import { buildElement } from '../ui/dom.js';

export const TOOL_MARK_TEXT = 'Prototype tool';

/**
 * Makes the header of a tool page.
 * @param {string} title - the title
 * @param {{ hasBack?: boolean }} [options] - hasBack: show the back control (data-tool="back")
 * @returns {HTMLElement} the header
 */
export function buildToolHeader(title, { hasBack = false } = {}) {
  const back = hasBack
    ? buildElement('button', {
        className: 'tool-back',
        text: '‹ Back',
        attributes: { type: 'button' },
        data: { tool: 'back' },
      })
    : null;
  return buildElement('header', { className: 'tool-header' }, [
    buildElement('div', { className: 'tool-header-row' }, [back, buildElement('span', { className: 'tool-mark', text: TOOL_MARK_TEXT })]),
    buildElement('h1', { className: 'page-title', text: title }),
  ]);
}

/**
 * Makes a heading of a part of a tool page.
 * @param {string} text - the text
 * @returns {HTMLElement} the heading
 */
export function buildToolHeading(text) {
  return buildElement('h2', { className: 'tool-heading', text });
}

/**
 * Makes a short note.
 * @param {string} text - the text
 * @returns {HTMLElement} the note
 */
export function buildNote(text) {
  return buildElement('p', { className: 'page-note', text });
}

/**
 * Makes a list of radio buttons.
 * @param {string} name - the name of the group
 * @param {{ value: string, label: string, detail: string }[]} options - the options
 * @param {string} selectedValue - the selected value
 * @returns {HTMLElement} the list
 */
export function buildRadioList(name, options, selectedValue) {
  const items = options.map((option) => {
    const input = buildElement('input', { attributes: { type: 'radio', name, value: option.value } });
    input.checked = option.value === selectedValue;
    return buildElement('label', { className: 'radio-row' }, [
      input,
      buildElement('span', { className: 'radio-text' }, [
        buildElement('span', { className: 'radio-label', text: option.label }),
        buildElement('span', { className: 'radio-detail', text: option.detail }),
      ]),
    ]);
  });
  return buildElement('div', { className: 'radio-list', attributes: { role: 'radiogroup' } }, items);
}

/**
 * Reads the selected value of a list of radio buttons.
 * @param {HTMLElement} root - the element that holds the list
 * @param {string} name - the name of the group
 * @returns {string | null} the selected value, or null
 */
export function readRadioValue(root, name) {
  const checked = root.querySelector(`input[type="radio"][name="${name}"]:checked`);
  return checked ? checked.value : null;
}
