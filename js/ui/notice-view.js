/**
 * A notice on a page, with the mark "!": for example a value that is not a
 * number (draft P10-E), a value that the player did not save (P10-H), or a
 * save that failed (SF-1 and SF-2, "Poker PRD Part 3", M8-01-R7). The notice
 * is a part of the page, not a dialog: it does not cover the input or the
 * keyboard. Text goes into the page only as text.
 */
import { buildElement } from './dom.js';

/**
 * Makes a notice.
 * @param {{ kind: string, title: string, lines: string[] }} notice - the kind ("error" or "info"), the title,
 *   and the lines below the title
 * @returns {HTMLElement} the notice
 */
export function buildNoticeBox({ kind, title, lines }) {
  return buildElement('div', { className: `page-notice is-${kind}`, attributes: { role: 'status' } }, [
    buildElement('span', { className: 'page-notice-mark', text: '!', attributes: { 'aria-hidden': 'true' } }),
    buildElement('div', { className: 'page-notice-text' }, [
      buildElement('div', { className: 'page-notice-title', text: title }),
      ...lines.map((line, index) =>
        buildElement('div', { className: index === 0 && lines.length > 1 ? 'page-notice-line is-strong' : 'page-notice-line', text: line }),
      ),
    ]),
  ]);
}
