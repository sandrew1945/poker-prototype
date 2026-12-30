/**
 * Shows the input parts of the quick input page (P06): the shorthand box, the conversion bar, the poker keyboard, and
 * the record list of a missed hand. live-view.js shows the other parts of the page. Layout: the drafts
 * P06-quick-input-v2-1 to -6 of "Poker PRD Part 2", section 4.4. Typed text goes into the page only as text.
 */
import { keyboardRows, ROLE_KEYS, SPACE_KEY } from '../keyboard.js';
import { buildElement, createElement, getElement, setText, setVisible } from './dom.js';

const SMALL_LABEL_LENGTH = 3;
const HERO_HINT = 'Hero';

let builtKeyboardSignature = '';

/**
 * Shows the conversion bar and the keyboard. The text of the box is set by showEntry().
 * @param {{ conversion: string | null, usesSystemKeyboard: boolean, keyboard: { playerCount: number,
 *   heroKey: string | null } }} model - the model of the page
 */
export function renderInput({ conversion, usesSystemKeyboard, keyboard }) {
  setVisible(getElement('conversion-bar'), conversion !== null);
  setText(getElement('conversion-bar'), conversion ?? '');
  // The system keyboard covers the lower half: the row with "Poker keys" shows above it (P06-U, P2-Q32).
  setVisible(getElement('poker-keyboard'), !usesSystemKeyboard);
  setVisible(getElement('poker-keys-button'), usesSystemKeyboard);
  buildPokerKeys(keyboard.playerCount, keyboard.heroKey);
}

/** Builds the keys of row K6 one time: H, V, and the space key, after "ABC" (layout L1). */
export function buildRoleKeys() {
  const keys = [...ROLE_KEYS, SPACE_KEY].map((key) => createKeyButton(key, false, false));
  getElement('role-keys').append(...keys);
}

/**
 * Puts the text and the caret of the input into the shorthand box.
 * @param {{ text: string, caret: number }} input - the input
 */
export function showEntry(input) {
  const box = getShorthandBox();
  if (box.value !== input.text) {
    box.value = input.text;
  }
  box.setSelectionRange(input.caret, input.caret);
  if (input.caret === input.text.length) {
    box.scrollTop = box.scrollHeight;
  }
}

/**
 * Puts the input focus in the shorthand box (M4-01-R2). With the poker
 * keyboard, the box has the input mode "none": the caret shows, but the system
 * keyboard does not open.
 * @param {boolean} usesSystemKeyboard - true to open the system keyboard
 */
export function focusShorthandBox(usesSystemKeyboard) {
  const box = getShorthandBox();
  const inputMode = usesSystemKeyboard ? 'text' : 'none';
  if (box.getAttribute('inputmode') !== inputMode) {
    // A change of the input mode applies at the next focus.
    box.blur();
    box.setAttribute('inputmode', inputMode);
  }
  box.focus({ preventScroll: true });
}

/**
 * Reads the selection of the shorthand box.
 * @returns {{ start: number, end: number }} the selection
 */
export function readSelection() {
  const box = getShorthandBox();
  return { start: box.selectionStart, end: box.selectionEnd };
}

/**
 * Gives the shorthand box.
 * @returns {HTMLTextAreaElement} the box
 */
export function getShorthandBox() {
  return getElement('shorthand-input');
}

/** Builds rows K1 to K5 again only when the players or Hero's key change. */
function buildPokerKeys(playerCount, heroKey) {
  const signature = `${playerCount}:${heroKey}`;
  if (signature === builtKeyboardSignature) {
    return;
  }
  const rows = keyboardRows(playerCount).map(({ rowId, keys }) => {
    const row = createElement('div', { className: 'keyboard-row' });
    row.dataset.row = rowId;
    row.style.setProperty('--key-count', String(keys.length));
    row.append(...keys.map((key) => createKeyButton(key, rowId === 'K1', key.id === heroKey)));
    return row;
  });
  getElement('poker-keys').replaceChildren(...rows);
  builtKeyboardSignature = signature;
}

function createKeyButton(key, isPositionKey, isHeroPosition) {
  const button = createElement('button', { className: isHeroPosition ? 'key key-hero' : 'key' });
  button.type = 'button';
  button.dataset.key = key.id;
  button.setAttribute('aria-label', key.hint ? `${key.label} ${key.hint}` : key.label);
  const isSmall = isPositionKey || key.label.length >= SMALL_LABEL_LENGTH;
  button.append(createElement('span', { className: isSmall ? 'key-label key-label-small' : 'key-label', text: key.label }));
  const hint = isHeroPosition ? HERO_HINT : key.hint;
  if (hint) {
    button.append(createElement('span', { className: 'key-hint', text: hint }));
  }
  return button;
}

/**
 * Makes the record list of a missed hand: all records, the newest first. One tap selects a record.
 * @param {{ recordId: number, isSelected: boolean, head: string, main: string }[]} records - the rows
 * @returns {HTMLElement[]} the rows of the list
 */
export function buildPicker(records) {
  return records.map(({ recordId, isSelected, head, main }) =>
    buildElement('li', {}, [
      buildElement(
        'button',
        { className: 'picker-row', attributes: { type: 'button', 'aria-pressed': String(isSelected) }, data: { anchor: String(recordId) } },
        [
          buildElement('span', { className: 'picker-radio', attributes: { 'aria-hidden': 'true' } }),
          buildElement('span', { className: 'picker-row-text' }, [
            buildElement('span', { className: 'picker-row-head', text: head }),
            buildElement('span', { className: 'picker-row-main', text: main }),
          ]),
        ],
      ),
    ]),
  );
}
