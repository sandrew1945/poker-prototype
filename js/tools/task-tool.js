/**
 * The card of a test task: the instruction before the task, and the controls
 * "Start" and "End test". It is a prototype tool, not a page of the App.
 */
import { beginCurrentTask, currentTask, endTestSessionEarly } from '../app-state.js';
import { TOOL_PAGE_ID } from '../page-map.js';
import { buildButton, buildElement, onDataClick } from '../ui/dom.js';
import { buildTaskCard } from '../ui/page-views.js';
import { buildToolHeader } from './tool-view.js';

const SECTION_ID = 'screen-task';
/** A second tap of a fast double tap must not start the next task by accident. */
const TASK_CARD_TAP_DELAY_MS = 600;
const CONFIRM_END_TEST = 'End this test? The tasks that you did not do are not recorded.';

let cardShownAtMs = 0;

export const TASK_TOOL = Object.freeze({
  id: TOOL_PAGE_ID.TASK,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, 'screen screen-tool');
    onDataClick(section, 'task', context.safely((action) => handleAction(context, action)));
  },

  render(context, { isEntering }) {
    const state = context.getState();
    const task = currentTask(state);
    if (!task) {
      return;
    }
    if (isEntering) {
      cardShownAtMs = context.now();
    }
    const card = buildTaskCard({
      task,
      taskNumber: state.test.taskIndex + 1,
      taskCount: state.test.taskIds.length,
      previousRow: state.test.rows.at(-1) ?? null,
    });
    context.ensureSection(SECTION_ID, 'screen screen-tool').replaceChildren(
      buildToolHeader('Test task'),
      ...card,
      buildElement('div', { className: 'page-spacer' }),
      buildButton('Start', { className: 'button button-primary button-block button-tall', data: { task: 'begin' } }),
      buildButton('End test', { className: 'button button-block', data: { task: 'end' } }),
    );
  },
});

function handleAction(context, action) {
  const nowMs = context.now();
  if (action === 'begin' && nowMs - cardShownAtMs >= TASK_CARD_TAP_DELAY_MS) {
    context.commit(beginCurrentTask(context.getState(), nowMs));
  } else if (action === 'end' && context.confirm(CONFIRM_END_TEST)) {
    context.commit(endTestSessionEarly(context.getState(), nowMs));
  }
}
