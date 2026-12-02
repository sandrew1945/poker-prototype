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

/** The controls of the question (draft P10-G). */
export const CHIP_NOTICE_CONTROL = Object.freeze({ RE_BUY: 're-buy', END: 'end-tournament', CLOSE: 'close' });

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
  layer.replaceChildren(...(dialog ? [buildDialog(dialog)] : []));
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
