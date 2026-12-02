/**
 * The registry of the App pages that the prototype has. Each page is in its
 * own file. A page that is not in this list shows the placeholder page.
 *
 * To add a page, a later card adds its file and one line in PAGES. A page is
 * { id, sectionId, bind(context), render(context, { route, isEntering }),
 * leave?(context), back?(state, nowMs) }. A page that has no section in
 * index.html makes its section with context.ensureSection() in bind().
 */
import { P06_PAGE } from './p06-live-main.js';
import { P07_PAGE } from './p07-hand-input.js';
import { P08_PAGE } from './p08-hand-detail.js';
import { P09_PAGE } from './p09-hand-list.js';
import { P10_PAGE } from './p10-chips.js';
import { PLACEHOLDER_PAGE } from './placeholder-page.js';

const PAGES = Object.freeze([P06_PAGE, P07_PAGE, P08_PAGE, P09_PAGE, P10_PAGE]);

/**
 * Gives the page of an App page ID.
 * @param {string} pageId - the ID, for example "P06"
 * @returns {object} the page, or the placeholder page if no card made the page yet
 */
export function appPageFor(pageId) {
  return PAGES.find((candidate) => candidate.id === pageId) ?? PLACEHOLDER_PAGE;
}

/**
 * Gives all the App pages, with the placeholder page.
 * @returns {object[]} the pages
 */
export function allAppPages() {
  return [...PAGES, PLACEHOLDER_PAGE];
}
