/**
 * The tool "State list": the state IDs of the page drafts in groups for each
 * page. A tap on a state opens its page in that state, in the free mode. It is
 * a prototype tool, not a page of the App.
 */
import { openListedState } from '../app-state.js';
import { TOOL_PAGE_ID } from '../page-map.js';
import { findSituation } from '../situations.js';
import { findListedState, groupStates } from '../state-list.js';
import { buildElement, onDataClick } from '../ui/dom.js';
import { buildNote, buildToolHeader, buildToolHeading } from './tool-view.js';

const SECTION_ID = 'screen-states';

export const STATES_TOOL = Object.freeze({
  id: TOOL_PAGE_ID.STATES,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, 'screen screen-tool');
    onDataClick(section, 'stateId', context.safely((stateId) => openState(context, stateId)));
    onDataClick(section, 'tool', context.safely(() => context.goBackFromPage()));
  },

  render(context) {
    const groups = groupStates().flatMap((group) => [
      buildToolHeading(group.title),
      ...group.states.map(buildStateButton),
    ]);
    context.ensureSection(SECTION_ID, 'screen screen-tool').replaceChildren(
      buildToolHeader('State list', { hasBack: true }),
      buildNote('A tap on a state opens its page in that state. The free mode starts again with a new copy of the sample data.'),
      ...groups,
    );
  },
});

function buildStateButton(listedState) {
  const detail = `${listedState.route.page} · ${findSituation(listedState.situationId).name}`;
  return buildElement(
    'button',
    { className: 'button button-block state-row', attributes: { type: 'button' }, data: { stateId: listedState.stateId } },
    [
      buildElement('span', { className: 'state-row-id', text: listedState.stateId }),
      buildElement('span', { className: 'state-row-name', text: listedState.name }),
      buildElement('span', { className: 'state-row-detail', text: detail }),
    ],
  );
}

function openState(context, stateId) {
  const listedState = findListedState(stateId);
  if (listedState) {
    context.commit(openListedState(listedState));
  }
}
