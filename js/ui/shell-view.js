/**
 * Shows the parts of the page shell that are not one page: the status bar and
 * the bars below it, the tab bar, the test banner, and the strip of the
 * prototype tools in the free mode.
 */
import { TAB_ENTRIES } from '../page-map.js';
import { buildButton, buildElement, getElement, setText, setVisible } from './dom.js';

/**
 * Shows the status bar (rule R10) or hides it.
 * @param {object | null} model - the content from buildStatusBar(), or null to hide the bar
 */
export function renderStatusBar(model) {
  setVisible(getElement('status-bar'), model !== null);
  renderNotices(model ? model.notices : []);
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
  getElement('status-zone-position').classList.toggle('is-highlighted', model.isPositionHighlighted);
}

/**
 * Shows the bars below the status bar. The bars stay the same elements while their content does not
 * change, so a tap on a control of a bar is not lost when the countdown changes.
 */
function renderNotices(notices) {
  const container = getElement('status-notices');
  setVisible(container, notices.length > 0);
  const key = JSON.stringify(notices);
  if (container.dataset.noticesKey === key) {
    return;
  }
  container.dataset.noticesKey = key;
  container.replaceChildren(...notices.map(buildNotice));
}

function buildNotice(notice) {
  const actions = notice.actions.map((action) =>
    buildButton(action.label, {
      className: action.isMain ? 'button button-accent button-small' : 'button button-small',
      data: { noticeAction: action.action, noticeValue: action.value ?? '' },
    }),
  );
  const isOptionList = notice.actions.length > 3;
  return buildElement('div', { className: 'status-notice', data: { notice: notice.id } }, [
    buildElement('span', { className: 'status-notice-text', text: notice.text }),
    buildElement('div', { className: isOptionList ? 'status-notice-options' : 'status-notice-actions' }, actions),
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
