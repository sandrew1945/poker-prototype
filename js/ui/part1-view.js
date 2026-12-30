/**
 * The parts that the views of P01, P02, and P03 share: the title bar, a text
 * field, the currency field with its list, a row with a value, a panel and a
 * dialog over the dark page, and the render that keeps a typed text.
 *
 * A typed text stays in its box. A page shows a new content only when its
 * model changes, so a key press does not make the box again: the input focus
 * and the keyboard of the phone stay. Text goes into the page only as text.
 */
import { buildButton, buildElement } from './dom.js';
import { buildNoticeBox } from './notice-view.js';

/**
 * Shows a new content in a section only when the model changed, or when the page opens.
 * @param {HTMLElement} section - the section of the page
 * @param {object} model - the model of the page
 * @param {boolean} isEntering - true when the page opens
 * @param {(model: object) => (Node | null)[]} build - makes the children of the section
 * @returns {boolean} true if the section shows a new content
 */
export function renderWhenChanged(section, model, isEntering, build) {
  const key = JSON.stringify(model);
  if (!isEntering && section.dataset.modelKey === key) {
    return false;
  }
  section.dataset.modelKey = key;
  section.replaceChildren(...build(model).filter((child) => child !== null));
  return true;
}

/**
 * Makes the title bar: an optional back control, the title, and an optional control at the right.
 * @param {{ title: string, backControl?: string | null, side?: { control: string, label: string } | null }} bar - the parts
 * @returns {HTMLElement} the title bar
 */
export function buildTitleBar({ title, backControl = null, side = null }) {
  return buildElement('div', { className: 'title-bar' }, [
    backControl
      ? buildElement('button', { className: 'title-back', text: '‹', attributes: { type: 'button', 'aria-label': 'Back' }, data: { control: backControl } })
      : buildElement('span', { className: 'title-side' }),
    buildElement('h1', { className: 'title-text', text: title }),
    side
      ? buildElement('span', { className: 'title-side' }, [buildButton(side.label, { className: 'title-link', data: { control: side.control } })])
      : buildElement('span', { className: 'title-side' }),
  ]);
}

/**
 * Makes a text field: the label above the box, the box, an optional message, and an optional hint.
 * @param {{ id: string, label: string, text: string, type?: string, placeholder?: string, inputMode?: string,
 *   errorText?: string | null, hint?: string | null, isReadOnly?: boolean }} field - the field
 * @param {string} inputId - the ID of the box in the page
 * @returns {HTMLElement} the field
 */
export function buildTextField(field, inputId) {
  const input = buildElement('input', {
    className: field.isReadOnly ? 'text-input is-read-only' : 'text-input',
    attributes: {
      id: inputId,
      type: field.type ?? 'text',
      inputmode: field.inputMode ?? 'text',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      maxlength: '60',
      placeholder: field.placeholder ?? '',
    },
    data: { field: field.id ?? '' },
  });
  input.value = field.text;
  input.readOnly = Boolean(field.isReadOnly);
  return buildElement('div', { className: 'form-field' }, [
    buildElement('label', { className: 'form-label', text: field.label, attributes: { for: inputId } }),
    input,
    field.errorText ? buildFieldMessage(field.errorText) : null,
    field.hint ? buildElement('p', { className: 'form-hint', text: field.hint }) : null,
  ]);
}

/**
 * Makes the message of a field with the mark "!" (draft P01-E).
 * @param {string} text - the message
 * @returns {HTMLElement} the message
 */
export function buildFieldMessage(text) {
  return buildElement('p', { className: 'form-message', attributes: { role: 'status' } }, [
    buildElement('span', { className: 'form-message-mark', text: '!', attributes: { 'aria-hidden': 'true' } }),
    buildElement('span', { text }),
  ]);
}

/**
 * Makes a notice box with the mark "!" (drafts P01-C and P01-F).
 * @param {string} title - the title
 * @param {string} line - the line below the title
 * @returns {HTMLElement} the notice
 */
export function buildNotice(title, line) {
  return buildElement('div', { className: 'form-notice' }, [buildNoticeBox({ kind: 'info', title, lines: [line] })]);
}

/**
 * Makes the currency field: the selected currency, and the list when it is open (drafts P03-A, P03-H).
 * @param {{ label: string, value: string, isOpen: boolean, options: { value: string, isSelected: boolean }[] }} field - the field
 * @returns {HTMLElement} the field
 */
export function buildCurrencyField(field) {
  const box = buildElement(
    'button',
    {
      className: field.isOpen ? 'select-box is-open' : 'select-box',
      attributes: { type: 'button', 'aria-expanded': String(field.isOpen), 'aria-label': `${field.label}: ${field.value}` },
      data: { control: 'currency-list', value: field.value },
    },
    [buildElement('span', { text: field.value }), buildElement('span', { className: 'select-arrow', text: '⌄', attributes: { 'aria-hidden': 'true' } })],
  );
  const list = field.isOpen
    ? buildElement(
        'div',
        { className: 'select-list', attributes: { role: 'listbox' } },
        field.options.map((option) =>
          buildElement(
            'button',
            {
              className: option.isSelected ? 'select-option is-selected' : 'select-option',
              attributes: { type: 'button', role: 'option', 'aria-selected': String(option.isSelected) },
              data: { currency: option.value },
            },
            [buildElement('span', { text: option.value }), option.isSelected ? buildElement('span', { className: 'select-check', text: '✓' }) : null],
          )),
      )
    : null;
  return buildElement('div', { className: 'form-field' }, [buildElement('span', { className: 'form-label', text: field.label }), box, list]);
}

/**
 * Makes a row with a label and a value. A row with a control has the arrow ">". A row that is not available now, for
 * example "Result card" during the tournament (P03-J), is gray.
 * @param {{ label: string, value: string, control?: string | null, isUnavailable?: boolean }} row - the row
 * @param {Record<string, string>} [data] - the data attributes of a row with a control
 * @returns {HTMLElement} the row
 */
export function buildValueRow(row, data = null) {
  const children = [
    buildElement('span', { className: 'value-row-label', text: row.label }),
    buildElement('span', { className: 'value-row-value', text: row.value }),
  ];
  const rowData = data ?? (row.control ? { control: row.control } : null);
  if (!rowData) {
    return buildElement('div', { className: row.isUnavailable ? 'value-row is-unavailable' : 'value-row' }, children);
  }
  // A row with no value is a link, for example "Privacy notice" (draft P01-B): its label is not gray.
  const className = row.value === '' ? 'value-row is-control is-link' : 'value-row is-control';
  return buildElement('button', { className, attributes: { type: 'button' }, data: rowData }, [
    ...children,
    buildElement('span', { className: 'row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
  ]);
}

/**
 * Makes a panel at the bottom of the page over the dark page (drafts P02-C, P03-D, P03-L, P03-M).
 * @param {{ title: string, closeText: string, closeControl: string }} header - the title and the close control
 * @param {(Node | null)[]} children - the content of the panel
 * @returns {HTMLElement} the dark layer with the panel
 */
export function buildSheetLayer({ title, closeText, closeControl }, children) {
  return buildElement('div', { className: 'detail-layer part1-layer', data: { layer: closeControl } }, [
    buildElement('div', { className: 'detail-sheet', attributes: { role: 'dialog', 'aria-label': title } }, [
      buildElement('div', { className: 'sheet-handle' }),
      buildElement('div', { className: 'sheet-header' }, [
        buildElement('h2', { className: 'sheet-title', text: title }),
        buildElement('button', { className: 'picker-close', text: '×', attributes: { type: 'button', 'aria-label': closeText }, data: { control: closeControl } }),
      ]),
      ...children,
    ]),
  ]);
}

/**
 * Makes a dialog over the dark page (drafts P02-F, P03-G).
 * @param {string} title - the title of the dialog
 * @param {(Node | null)[]} children - the content of the dialog
 * @returns {HTMLElement} the dark layer with the dialog
 */
export function buildDialogLayer(title, children) {
  return buildElement('div', { className: 'detail-layer is-dialog part1-layer' }, [
    buildElement('div', { className: 'detail-dialog', attributes: { role: 'alertdialog', 'aria-label': title } }, [
      buildElement('h2', { className: 'dialog-title', text: title }),
      ...children,
    ]),
  ]);
}

/**
 * Makes a block button. The main button has the accent color.
 * @param {string} label - the text
 * @param {string} control - the value of data-control
 * @param {{ isMain?: boolean, isDisabled?: boolean }} [options] - the options
 * @returns {HTMLButtonElement} the button
 */
export function buildBlockButton(label, control, { isMain = false, isDisabled = false } = {}) {
  const className = isMain ? 'button button-accent button-block' : 'button button-block';
  return buildButton(label, { className, data: { control }, isDisabled });
}

/**
 * Reads the text of a box of the page.
 * @param {string} inputId - the ID of the box
 * @returns {string} the text, or "" if the box does not show
 */
export function readInput(inputId) {
  const input = document.getElementById(inputId);
  return input instanceof HTMLInputElement ? input.value : '';
}

/**
 * Puts the input focus in a box, with the caret at the end. The drafts show the keyboard of the phone.
 * @param {string} inputId - the ID of the box
 */
export function focusInput(inputId) {
  const input = document.getElementById(inputId);
  if (!(input instanceof HTMLInputElement) || document.activeElement === input) {
    return;
  }
  input.focus({ preventScroll: true });
  if (input.type === 'text') {
    input.setSelectionRange(input.value.length, input.value.length);
  }
}
