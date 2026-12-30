/**
 * Shows the rows of the missing items (missing-information.js): on P08 (P08-S), in the pop-up "Missing information"
 * (P08-U to P08-W), and on P11 (P11-O). A row has "+ Add", or the value that the player added. The values show in place.
 */
import { DETAIL_TEXT } from '../hand-detail-labels.js';
import { MISSING_ITEM } from '../hand-record.js';
import { buildElement } from './dom.js';

/**
 * Makes the rows.
 * @param {object[]} rows - the rows of buildMissingRows()
 * @returns {HTMLElement[]} one element for each row. "data-missing" opens the values, "data-outcome" selects a result, and
 *   "data-opponent" selects an opponent
 */
export function buildMissingItemRows(rows) {
  return rows.map((row) =>
    buildElement('div', { className: 'missing-row' }, [
      buildElement('span', { className: 'missing-row-text', text: row.text }),
      // While the values of a missing item show, they take the place of "+ Add" (P08-W).
      row.isOpen && row.value === null ? null : buildValueButton(row),
      row.isOpen ? buildChoices(row) : null,
    ]));
}

/**
 * Makes the line and the two keys of the missing information: "Cancel" and "Add now", or "Add now" and "Share anyway".
 * @param {{ note: string, buttons: { text: string, control: string }[] }} model - the pop-up, or the part of P11
 * @returns {HTMLElement[]} the parts; the last key is the main key
 */
export function buildMissingFooter({ note, buttons }) {
  return [
    buildElement('p', { className: 'missing-note', text: note }),
    buildElement('div', { className: 'missing-keys' }, buttons.map((button, index) =>
      buildElement('button', {
        className: index === buttons.length - 1 ? 'button button-accent' : 'button',
        text: button.text,
        attributes: { type: 'button' },
        data: { control: button.control },
      }))),
  ];
}

function buildValueButton({ id, text, value, isOpen }) {
  return buildElement('button', {
    className: value === null ? 'button button-small' : 'button button-small missing-row-value',
    text: value ?? DETAIL_TEXT.ADD,
    attributes: { type: 'button', 'aria-expanded': String(isOpen), 'aria-label': `${text}: ${value ?? DETAIL_TEXT.ADD}` },
    data: { missing: id },
  });
}

/** A tap on a value saves it at once. The positions of the opponents have the keys of P08-X. */
function buildChoices({ id, choices }) {
  const isOpponents = id === MISSING_ITEM.OPPONENTS;
  return buildElement('div', { className: isOpponents ? 'position-keys missing-choices' : 'missing-outcomes missing-choices' },
    choices.map((choice) =>
      buildElement('button', {
        className: `${isOpponents ? 'position-key' : 'button'}${choice.isSelected ? ' is-selected' : ''}`,
        text: choice.text,
        attributes: { type: 'button', 'aria-pressed': String(choice.isSelected) },
        data: isOpponents ? { opponent: choice.position } : { outcome: choice.outcome },
      })));
}
