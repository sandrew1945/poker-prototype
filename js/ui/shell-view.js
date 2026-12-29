/**
 * Shows the parts of the page shell that are not one page: the status bar and
 * the strip below it, the tab bar, the test banner, and the strip of the
 * prototype tools in the free mode.
 */
import { TAB_ENTRIES } from '../page-map.js';
import { NOTICE_LAYOUT } from '../status-bar.js';
import { buildButton, buildElement, getElement, setText, setVisible } from './dom.js';

/**
 * Shows the status bar (rule R10) or hides it.
 * @param {object | null} model - the content from buildStatusBar(), or null to hide the bar
 */
export function renderStatusBar(model) {
  setVisible(getElement('status-bar'), model !== null);
  renderNotice(model ? model.notice : null);
  if (!model) {
    return;
  }
  setText(getElement('status-level'), model.level);
  setText(getElement('status-countdown'), model.time);
  setText(getElement('status-clock-label'), model.clockLabel);
  setText(getElement('status-blinds'), model.blinds);
  setText(getElement('status-blinds-label'), model.blindsLabel);
  setText(getElement('status-position'), model.position);
  setText(getElement('status-position-label'), model.positionLabel);
  setText(getElement('status-chips'), model.chips);
  setText(getElement('status-depth'), model.depth);
  getElement('status-depth').classList.toggle('is-pending', model.isPending);
  getElement('status-zone-position').classList.toggle('is-highlighted', model.isPositionHighlighted);
}

/**
 * Shows the strip below the status bar. The strip stays the same element while only its text changes, for example the
 * countdown of a break, so a tap on a control of the strip is not lost.
 */
function renderNotice(notice) {
  const container = getElement('status-notices');
  setVisible(container, notice !== null);
  const { text = '', ...otherParts } = notice ?? {};
  const key = JSON.stringify(otherParts);
  if (container.dataset.noticeKey !== key) {
    container.dataset.noticeKey = key;
    container.replaceChildren(...(notice ? [buildNotice(notice)] : []));
  }
  const textElement = container.querySelector('.status-notice-text');
  if (textElement && textElement.textContent !== text) {
    setText(textElement, text);
  }
}

const NOTICE_ACTIONS_CLASS = Object.freeze({
  [NOTICE_LAYOUT.LINE]: 'status-notice-actions',
  [NOTICE_LAYOUT.ROW]: 'status-notice-row',
  [NOTICE_LAYOUT.OPTIONS]: 'status-notice-options',
});

function buildNotice({ id, text, lines, layout, actions, isFailure }) {
  const buttons = actions.map((action) =>
    buildButton(action.label, {
      className: action.isLink ? 'button button-small is-link' : 'button button-small',
      data: { noticeAction: action.action, noticeValue: action.value ?? '' },
    }),
  );
  return buildElement('div', { className: 'status-notice', data: { notice: id }, attributes: { role: 'status' } }, [
    isFailure ? buildElement('span', { className: 'page-notice-mark', text: '!', attributes: { 'aria-hidden': 'true' } }) : null,
    buildElement('div', { className: 'status-notice-body' }, [
      buildElement('div', { className: 'status-notice-text', text }),
      ...lines.map((line) => buildElement('div', { className: 'status-notice-line', text: line })),
    ]),
    buttons.length > 0 ? buildElement('div', { className: NOTICE_ACTIONS_CLASS[layout] }, buttons) : null,
  ]);
}

/**
 * Shows the tab bar of the three first-level entries, or hides it. An entry can have a number: the entry
 * "Friends" shows the new friend requests and the unread messages ("Poker PRD Part 3", M7-01-R13, M7-02-R7).
 * @param {string | null} activePageId - the page of the active tab, or null to hide the bar
 * @param {Record<string, number>} [badges] - the number of each entry by page ID; 0 shows no number
 */
export function renderTabBar(activePageId, badges = {}) {
  const bar = getElement('tab-bar');
  setVisible(bar, activePageId !== null);
  if (activePageId === null) {
    return;
  }
  const tabs = TAB_ENTRIES.map((entry) => {
    const count = badges[entry.pageId] ?? 0;
    const tab = buildButton(entry.label, { className: 'tab', data: { tab: entry.pageId } });
    tab.setAttribute('aria-current', entry.pageId === activePageId ? 'page' : 'false');
    if (count > 0) {
      tab.append(buildElement('span', { className: 'count-badge tab-badge', text: String(count) }));
      tab.setAttribute('aria-label', `${entry.label}, ${count} new`);
    }
    return tab;
  });
  bar.replaceChildren(...tabs);
}

/**
 * Shows the instruction of the current test task during the task, or hides the banner.
 * @param {{ task: object, taskNumber: number, taskCount: number } | null} banner - the task, or null
 */
export function renderTestBanner(banner) {
  const element = getElement('test-banner');
  setVisible(element, banner !== null);
  if (!banner) {
    return;
  }
  const { task, taskNumber, taskCount } = banner;
  setText(getElement('test-banner-title'), `Test ${taskNumber}/${taskCount} · ${task.taskId} ${task.variant}`);
  setText(getElement('test-banner-hand'), task.reference ?? task.instruction);
}

/**
 * Shows the strip of the prototype tools in the free mode, or hides it.
 * @param {string | null} situationName - the name of the sample situation, or null to hide the strip
 */
export function renderToolsStrip(situationName) {
  setVisible(getElement('tools-strip'), situationName !== null);
  if (situationName !== null) {
    setText(getElement('tools-strip-text'), `Free mode · ${situationName}`);
  }
}
