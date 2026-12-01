/**
 * The home page of the prototype. It is a prototype tool, not a page of the App.
 * It has the free mode with the selection of a sample situation, the test
 * mode with the selection of a test set, and the entries to the other tools.
 */
import {
  MODE, navigateTo, resetFreeSession, returnToApp, startFreeSession, startTestSession,
} from '../app-state.js';
import { createRoute } from '../navigation.js';
import { TOOL_PAGE_ID } from '../page-map.js';
import { availableTestSets, DEFAULT_TEST_SET_ID, testTasksOfSet } from '../session-plan.js';
import { DEFAULT_SITUATION_ID, findSituation, SITUATIONS } from '../situations.js';
import { buildButton, buildElement, onDataClick } from '../ui/dom.js';
import { buildNote, buildRadioList, buildToolHeader, buildToolHeading, readRadioValue } from './tool-view.js';

const SECTION_ID = 'screen-home';
const SITUATION_FIELD = 'situation';
const SET_FIELD = 'test-set';
const LABEL_FIELD_ID = 'session-label';
const MAX_LABEL_LENGTH = 40;

const MESSAGES = Object.freeze({
  confirmReset: 'Set the data of the free mode back to the sample data? Your changes in the free mode go away.',
});

const TOOL_ROUTES = Object.freeze({
  states: createRoute(TOOL_PAGE_ID.STATES),
  conditions: createRoute(TOOL_PAGE_ID.CONDITIONS),
  results: createRoute(TOOL_PAGE_ID.RESULTS),
});

export const HOME_TOOL = Object.freeze({
  id: TOOL_PAGE_ID.HOME,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, 'screen screen-tool');
    onDataClick(section, 'home', context.safely((action) => handleAction(context, section, action)));
  },

  render(context) {
    const state = context.getState();
    const section = context.ensureSection(SECTION_ID, 'screen screen-tool');
    const children = [
      buildToolHeader('Poker APP prototype', { hasBack: false }),
      buildNote('A web page to test the pages of the App. This page is a prototype tool. It is not a page of the App.'),
      state.mode === MODE.FREE ? buildOpenSessionBox(state) : null,
      ...buildFreeModePart(state),
      ...buildTestModePart(),
      ...buildToolsPart(),
      buildNote('The results stay only in the browser of this phone. The prototype sends no data to a server.'),
    ];
    section.replaceChildren(...children.filter((child) => child !== null));
  },
});

function buildOpenSessionBox(state) {
  return buildElement('div', { className: 'tool-box' }, [
    buildElement('p', { className: 'page-text', text: `The free mode is open: ${findSituation(state.situationId).name}.` }),
    buildButton('Back to the App', { className: 'button button-primary button-block', data: { home: 'return' } }),
    buildButton('Reset data', { className: 'button button-block', data: { home: 'reset' } }),
  ]);
}

function buildFreeModePart(state) {
  const options = SITUATIONS.map((situation) => ({
    value: situation.id,
    label: situation.name,
    detail: `${situation.description} Start page: ${situation.startRoute.page}.`,
  }));
  const selected = state.mode === MODE.FREE ? state.situationId : DEFAULT_SITUATION_ID;
  return [
    buildToolHeading('Free mode'),
    buildNote('Use the pages with the sample data of a situation. The prototype does not measure.'),
    buildRadioList(SITUATION_FIELD, options, selected),
    buildButton('Start free mode', { className: 'button button-primary button-block', data: { home: 'start-free' } }),
  ];
}

function buildTestModePart() {
  const options = availableTestSets().map((set) => ({
    value: set.id,
    label: set.name,
    detail: `${testTasksOfSet(set).length} test tasks. ${set.description}`,
  }));
  const label = buildElement('input', {
    className: 'text-field',
    attributes: {
      id: LABEL_FIELD_ID,
      type: 'text',
      maxlength: String(MAX_LABEL_LENGTH),
      autocomplete: 'off',
      placeholder: 'For example: Player A practice',
    },
  });
  return [
    buildToolHeading('Test mode'),
    buildNote('The prototype measures each test task: the time, the user actions, the typed fields, and the key presses.'),
    buildRadioList(SET_FIELD, options, DEFAULT_TEST_SET_ID),
    buildElement('label', { className: 'field-label', text: 'Session label (optional)', attributes: { for: LABEL_FIELD_ID } }),
    label,
    buildNote('Write only a label. Do not write a name or other personal data.'),
    buildButton('Start test', { className: 'button button-primary button-block', data: { home: 'start-test' } }),
  ];
}

function buildToolsPart() {
  return [
    buildToolHeading('Tools'),
    buildButton('State list', { className: 'button button-block', data: { home: 'states' } }),
    buildButton('Conditions', { className: 'button button-block', data: { home: 'conditions' } }),
    buildButton('Results', { className: 'button button-block', data: { home: 'results' } }),
  ];
}

function handleAction(context, section, action) {
  const state = context.getState();
  if (action === 'start-free') {
    context.commit(startFreeSession(readRadioValue(section, SITUATION_FIELD) ?? DEFAULT_SITUATION_ID));
  } else if (action === 'start-test') {
    const setId = readRadioValue(section, SET_FIELD) ?? DEFAULT_TEST_SET_ID;
    context.commit(startTestSession({ sessionId: createSessionId(), label: readLabel(section), setId, nowMs: context.now() }));
  } else if (action === 'return') {
    context.commit(returnToApp(state));
  } else if (action === 'reset' && context.confirm(MESSAGES.confirmReset)) {
    context.commit(resetFreeSession(state));
  } else if (TOOL_ROUTES[action]) {
    context.commit(navigateTo(state, TOOL_ROUTES[action]));
  }
}

function readLabel(section) {
  const field = section.querySelector(`#${LABEL_FIELD_ID}`);
  return field ? field.value.trim().slice(0, MAX_LABEL_LENGTH) : '';
}

function createSessionId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
