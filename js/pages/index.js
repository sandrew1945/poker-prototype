/**
 * The registry of the App pages that the prototype has. Each page is in its
 * own file. A page that is not in this list shows the placeholder page.
 *
 * To add a page, a later card adds its file and one line in PAGES. A page is
 * { id, sectionId, bind(context), render(context, { route, isEntering }),
 * leave?(context), back?(state, nowMs), shellBars?(state, route), strip?(state, nowMs) }. A page that
 * has no section in index.html makes its section with context.ensureSection()
 * in bind(). shellBars gives { statusBar, tabBar }: false hides a bar that the
 * page map shows, for example P03 of an ended tournament. strip gives the one strip
 * below the status bar in the place of the strip of status-bar.js (P06).
 *
 * P07 is not a page: P06 has its input (card POKER-66). Its file p07-hand-input.js stays
 * in the folder, but this list does not import it.
 * P16 is not in the product (card POKER-47). Its file p16-data-export.js stays
 * in the folder, but this list does not import it.
 */
import { P01_PAGE } from './p01-account.js';
import { P02_PAGE } from './p02-tournament-list.js';
import { P03_PAGE } from './p03-tournament-info.js';
import { P04_PAGE } from './p04-clock-structure.js';
import { P05_PAGE } from './p05-table-position.js';
import { P06_PAGE } from './p06-live-main.js';
import { P08_PAGE } from './p08-hand-detail.js';
import { P09_PAGE } from './p09-hand-list.js';
import { P10_PAGE } from './p10-chips.js';
import { P11_PAGE } from './p11-ai-hand-review.js';
import { P12_PAGE } from './p12-stage-review.js';
import { P13_PAGE } from './p13-friends.js';
import { P14_PAGE } from './p14-chat.js';
import { P15_PAGE } from './p15-hand-card-share.js';
import { P17_PAGE } from './p17-share-page.js';
import { P18_PAGE } from './p18-tournament-review.js';
import { P19_PAGE } from './p19-result-card.js';
import { PLACEHOLDER_PAGE } from './placeholder-page.js';

const PAGES = Object.freeze([
  P01_PAGE, P02_PAGE, P03_PAGE, P04_PAGE, P05_PAGE, P06_PAGE, P08_PAGE, P09_PAGE, P10_PAGE, P11_PAGE, P12_PAGE,
  P13_PAGE, P14_PAGE, P15_PAGE, P17_PAGE, P18_PAGE, P19_PAGE,
]);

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
