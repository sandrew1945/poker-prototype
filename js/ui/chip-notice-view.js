/**
 * Shows the notice after "Save snapshot" on the page before P10: the result
 * strip (draft P10-C) and the question after a snapshot of 0 (draft P10-G).
 *
 * P06 shows the strip in the place of its record result strip, as the draft
 * P10-C shows. A different page shows the strip below the status bar. The
 * question is a dialog over the page. Its controls have the data attribute
 * data-chip-notice, which app.js reads.
 */
import { buildElement, getElement, setVisible } from './dom.js';

/** The controls of the question (drafts P10-G and P03-E) and of the amount of a Re-buy (P03-I). */
export const CHIP_NOTICE_CONTROL = Object.freeze({
  RE_BUY: 're-buy',
  END: 'end-tournament',
  CLOSE: 'close',
  AMOUNT_SKIP: 'amount-skip',
  AMOUNT_SAVE: 'amount-save',
});

/** The ID of the box of the amount of a Re-buy (P03-I). */
export const RE_BUY_AMOUNT_INPUT_ID = 'rebuy-amount';

/**
 * Shows the strip in an element, or hides the element.
 * @param {HTMLElement} element - the element of the strip
 * @param {string[] | null} lines - the lines of the strip, or null to hide it
 */
export function renderResultStrip(element, lines) {
  setVisible(element, lines !== null);
  element.replaceChildren(
    ...(lines ?? []).map((line, index) =>
      buildElement('div', { className: index === 0 ? 'chip-result-line is-first' : 'chip-result-line', text: line }),
    ),
  );
}

/**
 * Shows the parts of the notice that the shell shows: the strip below the
 * status bar (not on P06), and the question.
 * @param {{ lines: string[], dialog: object | null } | null} model - the model, or null
 * @param {{ isLiveMain: boolean }} page - isLiveMain is true when P06 shows (P06 shows the strip itself)
 */
export function renderShellChipNotice(model, { isLiveMain }) {
  renderResultStrip(getElement('chip-result-strip'), model && !isLiveMain ? model.lines : null);
  const layer = getElement('chip-dialog');
  const dialog = model ? model.dialog : null;
  setVisible(layer, dialog !== null);
  // The same dialog stays: a typed amount and the input focus stay (P03-I).
  const key = dialog ? JSON.stringify(dialog) : '';
  if (layer.dataset.dialogKey === key) {
    return;
  }
  layer.dataset.dialogKey = key;
  const typedAmount = readReBuyAmount();
  layer.replaceChildren(...(dialog ? [dialog.kind === 'amount' ? buildAmountDialog(dialog) : buildDialog(dialog)] : []));
  focusAmountInput(layer, typedAmount);
}

/**
 * Reads the typed amount of a Re-buy (P03-I).
 * @returns {string} the text of the box, or "" if the box does not show
 */
export function readReBuyAmount() {
  const input = document.getElementById(RE_BUY_AMOUNT_INPUT_ID);
  return input ? input.value : '';
}

/** The box of the amount of a Re-buy when the tournament had no Buy-in (draft P03-I). */
function buildAmountDialog(dialog) {
  const input = buildElement('input', {
    className: 'text-input',
    attributes: {
      id: RE_BUY_AMOUNT_INPUT_ID,
      type: 'text',
      inputmode: 'decimal',
      autocomplete: 'off',
      placeholder: dialog.placeholder,
      maxlength: '15',
      'aria-label': dialog.label,
    },
  });
  return buildElement('div', { className: 'detail-dialog chip-dialog form-dialog', attributes: { role: 'dialog', 'aria-label': dialog.title } }, [
    buildElement('h2', { className: 'dialog-title form-dialog-title', text: dialog.title }),
    buildElement('div', { className: 'form-field' }, [
      buildElement('label', { className: 'form-label', text: dialog.label, attributes: { for: RE_BUY_AMOUNT_INPUT_ID } }),
      input,
    ]),
    dialog.errorText ? buildElement('p', { className: 'input-error', text: dialog.errorText }) : null,
    buildElement('div', { className: 'sheet-footer sheet-footer-two' }, [
      buildElement('button', { className: 'button', text: dialog.skipText, attributes: { type: 'button' }, data: { chipNotice: CHIP_NOTICE_CONTROL.AMOUNT_SKIP } }),
      buildElement('button', {
        className: 'button button-accent',
        text: dialog.saveText,
        attributes: { type: 'button' },
        data: { chipNotice: CHIP_NOTICE_CONTROL.AMOUNT_SAVE },
      }),
    ]),
  ]);
}

/** The draft P03-I shows the number pad: the box has the input focus. A typed amount stays after a message. */
function focusAmountInput(layer, typedAmount) {
  const input = layer.querySelector(`#${RE_BUY_AMOUNT_INPUT_ID}`);
  if (input) {
    input.value = typedAmount;
    input.focus({ preventScroll: true });
  }
}

function buildDialog(dialog) {
  return buildElement('div', { className: 'detail-dialog chip-dialog', attributes: { role: 'alertdialog', 'aria-label': dialog.title } }, [
    buildElement('div', { className: 'chip-dialog-head' }, [
      buildElement('h2', { className: 'dialog-title', text: dialog.title }),
      buildElement('button', {
        className: 'picker-close',
        text: '×',
        attributes: { type: 'button', 'aria-label': dialog.closeText },
        data: { chipNotice: CHIP_NOTICE_CONTROL.CLOSE },
      }),
    ]),
    buildElement('p', { className: 'dialog-line muted', text: dialog.question }),
    buildElement('button', { className: 'button button-accent button-block chip-dialog-main', attributes: { type: 'button' }, data: { chipNotice: CHIP_NOTICE_CONTROL.RE_BUY } }, [
      buildElement('span', { className: 'chip-dialog-label', text: dialog.reBuyText }),
      buildElement('span', { className: 'chip-dialog-detail', text: dialog.reBuyDetail }),
    ]),
    buildElement('button', {
      className: 'button button-block',
      text: dialog.endText,
      attributes: { type: 'button' },
      data: { chipNotice: CHIP_NOTICE_CONTROL.END },
    }),
    buildElement('p', { className: 'sheet-note', text: dialog.keepText }),
  ]);
}
