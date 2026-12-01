/**
 * The tool "Conditions": the Human sets the simulated conditions of the free
 * mode, for example "Network: on or off". It is a prototype tool, not a page of the App.
 */
import { MODE, readCondition, setCondition } from '../app-state.js';
import { CONDITIONS } from '../conditions.js';
import { TOOL_PAGE_ID } from '../page-map.js';
import { buildButton, buildElement, onDataClick } from '../ui/dom.js';
import { buildNote, buildToolHeader, buildToolHeading } from './tool-view.js';

const SECTION_ID = 'screen-conditions';

export const CONDITIONS_TOOL = Object.freeze({
  id: TOOL_PAGE_ID.CONDITIONS,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, 'screen screen-tool');
    onDataClick(section, 'conditionValue', context.safely((value, target) => {
      context.commit(setCondition(context.getState(), target.dataset.conditionId, value));
    }));
    onDataClick(section, 'tool', context.safely(() => context.goBackFromPage()));
  },

  render(context) {
    const state = context.getState();
    const isFreeMode = state.mode === MODE.FREE;
    const parts = CONDITIONS.flatMap((condition) => [
      buildToolHeading(condition.name),
      buildNote(condition.description),
      buildValueButtons(condition, readCondition(state, condition.id), isFreeMode),
    ]);
    const children = [
      buildToolHeader('Conditions', { hasBack: true }),
      buildNote('A condition simulates a state that the prototype cannot cause. It applies to the free mode. A test task sets its own conditions.'),
      isFreeMode ? null : buildNote('Start the free mode first. Then you can change the conditions.'),
      ...parts,
    ];
    context.ensureSection(SECTION_ID, 'screen screen-tool').replaceChildren(...children.filter((child) => child !== null));
  },
});

function buildValueButtons(condition, currentValue, isEnabled) {
  const buttons = condition.values.map((value) => {
    const button = buildButton(value.label, {
      className: 'segment',
      data: { conditionValue: value.id, conditionId: condition.id },
      isDisabled: !isEnabled,
    });
    button.setAttribute('aria-pressed', String(value.id === currentValue));
    return button;
  });
  return buildElement('div', { className: 'segments', attributes: { role: 'group', 'aria-label': condition.name } }, buttons);
}
