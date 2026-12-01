/**
 * The results page of the test mode: one row for each task, the median time of
 * the tasks T09, the copy of all results as text, and the delete of all
 * results. It is a prototype tool, not a page of the App.
 */
import { closeSession, closeSessionOnResultsPage, goBack, MODE } from '../app-state.js';
import { TOOL_PAGE_ID } from '../page-map.js';
import { formatResultsText } from '../results.js';
import { deleteAllSessions, loadSessions } from '../storage.js';
import { copyText } from '../ui/clipboard.js';
import { buildButton, buildElement, onDataClick, setText } from '../ui/dom.js';
import { buildResultSessions } from '../ui/page-views.js';
import { buildToolHeader } from './tool-view.js';

const SECTION_ID = 'screen-results';
const TEXT_ID = 'results-text';
const STATUS_ID = 'copy-status';

const MESSAGES = Object.freeze({
  copied: 'All results are copied.',
  copyFailed: 'The automatic copy did not work. Select the results text below by hand.',
  confirmDelete: 'Delete all the test results on this phone? You cannot get them back.',
});

export const RESULTS_TOOL = Object.freeze({
  id: TOOL_PAGE_ID.RESULTS,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, 'screen screen-tool');
    onDataClick(section, 'results', context.safely((action) => handleAction(context, section, action)));
    onDataClick(section, 'tool', context.safely(() => context.goBackFromPage()));
  },

  render(context) {
    const isTestMode = context.getState().mode === MODE.TEST;
    const sessions = loadSessions();
    const text = buildElement('textarea', {
      className: 'results-text',
      attributes: { id: TEXT_ID, readonly: '' },
    });
    text.value = formatResultsText(sessions, context.now());
    context.ensureSection(SECTION_ID, 'screen screen-tool').replaceChildren(
      buildToolHeader('Test results', { hasBack: !isTestMode }),
      buildButton('Copy all results', { className: 'button button-primary button-block', data: { results: 'copy' } }),
      buildElement('p', { className: 'page-note', attributes: { id: STATUS_ID, role: 'status', 'aria-live': 'polite' } }),
      buildElement('div', { className: 'results-sessions' }, buildResultSessions(sessions)),
      buildElement('label', {
        className: 'field-label',
        text: 'Results text (if the copy does not work, select this text by hand)',
        attributes: { for: TEXT_ID },
      }),
      text,
      buildButton(isTestMode ? 'Back to the prototype home' : 'Back', { className: 'button button-block', data: { results: 'home' } }),
      buildButton('Delete all results', { className: 'button button-block button-danger', data: { results: 'delete' } }),
    );
  },
});

function handleAction(context, section, action) {
  if (action === 'copy') {
    copyAllResults(context, section);
  } else if (action === 'home') {
    const state = context.getState();
    context.commit(state.mode === MODE.TEST ? closeSession() : goBack(state));
  } else if (action === 'delete' && context.confirm(MESSAGES.confirmDelete)) {
    // Close the test session first, so the next save does not keep it again.
    const state = context.getState();
    context.commit(state.mode === MODE.TEST ? closeSessionOnResultsPage() : state);
    deleteAllSessions();
    context.rerender();
  }
}

function copyAllResults(context, section) {
  const text = formatResultsText(loadSessions(), context.now());
  section.querySelector(`#${TEXT_ID}`).value = text;
  const status = section.querySelector(`#${STATUS_ID}`);
  copyText(text)
    .then((isCopied) => setText(status, isCopied ? MESSAGES.copied : MESSAGES.copyFailed))
    .catch((error) => {
      console.error(error);
      setText(status, MESSAGES.copyFailed);
    });
}
