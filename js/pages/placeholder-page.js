/**
 * The page for each App page that no card made yet. It shows the page ID, the
 * page name, the text "This page is not in the prototype yet.", and a back
 * control. A box with the mark "Prototype tool" gives the links of the page
 * map, so the Human can follow the page relations of section 8 of the main page.
 */
import { navigateTo, registerTap } from '../app-state.js';
import { createRoute } from '../navigation.js';
import { availableLinks, findAppPage } from '../page-map.js';
import { sessionFacts } from '../situations.js';
import { buildButton, buildElement, onDataClick } from '../ui/dom.js';

export const NOT_IN_PROTOTYPE_TEXT = 'This page is not in the prototype yet.';

const SECTION_ID = 'screen-placeholder';

export const PLACEHOLDER_PAGE = Object.freeze({
  id: '*',
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, 'screen screen-app-page');
    onDataClick(section, 'control', context.safely((control, target) => handleControl(context, control, target)));
  },

  render(context, { route }) {
    const page = findAppPage(route.page);
    const links = availableLinks(page.id, sessionFacts(context.getState().data));
    const section = context.ensureSection(SECTION_ID, 'screen screen-app-page');
    section.replaceChildren(buildTitleBar(page.name), buildBody(page, route, links));
  },
});

function buildTitleBar(title) {
  return buildElement('div', { className: 'title-bar' }, [
    buildElement('button', {
      className: 'title-back',
      text: '‹',
      attributes: { type: 'button', 'aria-label': 'Back' },
      data: { control: 'page-back' },
    }),
    buildElement('h1', { className: 'title-text', text: title }),
    buildElement('span', { className: 'title-side' }),
  ]);
}

function buildBody(page, route, links) {
  const parameterText = route.param === null ? null : buildElement('p', { className: 'page-note', text: `Parameter: ${route.param}` });
  return buildElement('div', { className: 'placeholder-body' }, [
    buildElement('p', { className: 'placeholder-id', text: page.id }),
    buildElement('p', { className: 'placeholder-name', text: page.name }),
    buildElement('p', { className: 'placeholder-text', text: NOT_IN_PROTOTYPE_TEXT }),
    parameterText,
    links.length > 0 ? buildLinks(links) : null,
  ]);
}

function buildLinks(links) {
  const buttons = links.map((link) =>
    buildButton(`${link.to} ${link.label}`, {
      className: 'button button-block',
      data: { control: 'page-link', page: link.to, param: link.param ?? '' },
    }),
  );
  return buildElement('div', { className: 'tool-box' }, [
    buildElement('p', { className: 'tool-mark', text: 'Prototype tool' }),
    buildElement('p', { className: 'page-note', text: 'Links of the page map (section 8 of the main page):' }),
    ...buttons,
  ]);
}

/** Each tap is a user action: the back control is an App control, and a link takes the place of one. */
function handleControl(context, control, target) {
  if (control === 'page-back') {
    context.goBackFromPage();
    return;
  }
  if (control === 'page-link') {
    const route = createRoute(target.dataset.page, target.dataset.param || null);
    const nowMs = context.now();
    context.commit(navigateTo(registerTap(context.getState(), nowMs), route));
  }
}
