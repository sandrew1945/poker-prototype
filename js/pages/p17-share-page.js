/**
 * The page P17 (Read-only share page): the drafts P17-share-page-v2-1 and -2
 * of "Poker PRD Part 3", section 5.3. It is a browser page, not a page of the
 * App. In the prototype it is a route of the one HTML file, for example
 * "#/P17/7Fq2x9". The prototype has no server and puts no page on an Internet
 * host.
 *
 * Entries: the control of the prototype on the example of the system share
 * sheet (P15-K), and the tool "State list". On a wide screen, the page uses the
 * full width of the browser (P17-C): the page sets a class on the element of
 * the App while it shows.
 */
import { navigateTo } from '../app-state.js';
import { createRoute } from '../navigation.js';
import { PAGE_ID } from '../page-map.js';
import { SHARE_PAGE_TEXT } from '../share-labels.js';
import { buildSharedHandModel } from '../shared-hand-model.js';
import { onDataClick } from '../ui/dom.js';
import { renderWhenChanged } from '../ui/part1-view.js';
import { buildSharedHandPage, SHARED_PAGE_CONTROL } from '../ui/shared-hand-view.js';

const SECTION_ID = 'screen-shared-hand';
const SECTION_CLASS = 'screen screen-shared-hand';
const APP_ELEMENT_ID = 'app';
const BROWSER_PAGE_CLASS = 'is-browser-page';

export const P17_PAGE = Object.freeze({
  id: PAGE_ID.SHARE_PAGE,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
  },

  render(context, { route, isEntering }) {
    document.getElementById(APP_ELEMENT_ID).classList.add(BROWSER_PAGE_CLASS);
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const model = buildSharedHandModel(context.getState().data, route.param ?? '');
    if (renderWhenChanged(section, model, isEntering, buildSharedHandPage)) {
      section.scrollTop = 0;
    }
  },

  leave() {
    document.getElementById(APP_ELEMENT_ID).classList.remove(BROWSER_PAGE_CLASS);
  },
});

/** The page has no control of the App: the back control is a prototype tool, and "Get the app" has no target yet. */
function handleControl(context, control) {
  if (control === SHARED_PAGE_CONTROL.BACK) {
    context.goBackFromPage();
    return;
  }
  if (control === SHARED_PAGE_CONTROL.GET_THE_APP) {
    context.showToast(SHARE_PAGE_TEXT.GET_THE_APP_MESSAGE);
    return;
  }
  if (control === SHARED_PAGE_CONTROL.OPEN_LINK) {
    const model = buildSharedHandModel(context.getState().data, context.getState().trail.at(-1).param ?? '');
    context.commit(navigateTo(context.getState(), createRoute(PAGE_ID.SHARE_PAGE, model.linkId)));
  }
}
