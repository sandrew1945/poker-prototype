/**
 * Entry of the prototype: the page shell. It keeps the state, saves it in the
 * browser after each change, mirrors the trail of the pages in the browser
 * history, shows the current page, and connects the controls of the shell
 * (status bar, tab bar, and the strip of the prototype tools).
 *
 * The pages are in js/pages/ (App pages) and js/tools/ (prototype tools). Each
 * page gets a context object with the functions of the shell.
 */
import {
  createInitialAppState, currentPageRoute, currentTask, goBack, isMeasuring, isRouteAvailable, MODE, navigateTo,
  openHandList, recoverAfterReload, registerKeyPress, registerTap, sessionSnapshot, tickAppState,
} from './app-state.js';
import { closeOutOfChips, endTournamentFromQuestion, openChipsAfterReBuy, reBuy, reBuyFromStrip } from './chips-state.js';
import { undoLevelChange } from './clock-page-state.js';
import { saveReBuyAmount, skipReBuyAmount } from './tournament-info-state.js';
import { buildChipNoticeModel } from './chips-model.js';
import { CHIP_NOTICE_REASON } from './chips-view.js';
import { friendsBadgeCount } from './friends.js';
import { HAND_LIST_SEGMENT } from './hand-list-model.js';
import {
  createRoute, formatRoute, HOME_ROUTE, parseRoute, planHistorySync, previousRoute, routesEqual,
} from './navigation.js';
import { isAppPageId, PAGE_ID, showsStatusBar, showsTabBar } from './page-map.js';
import { allAppPages, appPageFor } from './pages/index.js';
import { closeCardKeys, closeZeroBalance, endTournamentFromStrip } from './quick-input-state.js';
import { activeTournament, findSituation, sessionFacts } from './situations.js';
import { buildStatusBar, NOTICE_ACTION } from './status-bar.js';
import { calibrateFromBar, openSetupAfterReBuy } from './table-page-state.js';
import { isBrowserStorageAvailable, loadAppState, saveAppState, saveSession } from './storage.js';
import { allToolPages, toolPageFor } from './tools/index.js';
import {
  CHIP_NOTICE_CONTROL, RE_BUY_AMOUNT_INPUT_ID, readReBuyAmount, renderShellChipNotice,
} from './ui/chip-notice-view.js';
import { getElement, onDataClick, setVisible, showToast } from './ui/dom.js';
import { renderStatusBar, renderTabBar, renderTestBanner, renderToolsStrip } from './ui/shell-view.js';
import { startViewportSync } from './ui/viewport.js';

const MESSAGES = Object.freeze({
  notInPrototype: 'This control is not in the prototype yet.',
  unexpectedError: 'Something went wrong. Open the prototype home and try again.',
});

const STATUS_ZONE_ROUTES = Object.freeze({
  'status-clock': createRoute('P04'),
  'status-position': createRoute('P05'),
  'status-chips': createRoute('P10'),
});

/**
 * The controls of the question after a snapshot of 0 or a bust (drafts P10-G
 * and P03-E), and of the amount of a Re-buy (P03-I). Each gets the state after
 * the tap, the time of the tap, and the typed amount.
 */
const CHIP_NOTICE_TRANSITIONS = Object.freeze({
  [CHIP_NOTICE_CONTROL.RE_BUY]: reBuy,
  [CHIP_NOTICE_CONTROL.END]: endTournamentFromQuestion,
  [CHIP_NOTICE_CONTROL.CLOSE]: closeOutOfChips,
  [CHIP_NOTICE_CONTROL.AMOUNT_SAVE]: (state, nowMs, amountText) => saveReBuyAmount(state, amountText, nowMs),
  [CHIP_NOTICE_CONTROL.AMOUNT_SKIP]: skipReBuyAmount,
});

/** The answers that add a Re-buy. Then a different page can show: AFTER_RE_BUY. */
const RE_BUY_CONTROLS = Object.freeze([CHIP_NOTICE_CONTROL.RE_BUY, CHIP_NOTICE_CONTROL.AMOUNT_SAVE, CHIP_NOTICE_CONTROL.AMOUNT_SKIP]);

/**
 * The page after a Re-buy, by the reason of the question: the set-up of a table on P05 after a bust of Hero (P03-E,
 * M1-01-R11), and P10 after a balance of 0 (M5-01-R16): the strip "Chips 0" of P06, or a snapshot of 0.
 */
const AFTER_RE_BUY = Object.freeze({
  [CHIP_NOTICE_REASON.BUST]: openSetupAfterReBuy,
  [CHIP_NOTICE_REASON.BALANCE]: openChipsAfterReBuy,
  [CHIP_NOTICE_REASON.SNAPSHOT]: openChipsAfterReBuy,
});

/** The ID of the typed field of the amount of a Re-buy in the measurement (P03-I). */
const RE_BUY_AMOUNT_FIELD_ID = 'reBuyAmount';

/**
 * How often the shell keeps the clock current: the countdown of the status bar (M2-07-R4: each second),
 * the automatic change of the Level (M2-08-R1), and the simulated readings of P04.
 */
const CLOCK_TICK_MS = 500;

const NOTICE_ROUTES = Object.freeze({
  [NOTICE_ACTION.SCAN_CLOCK]: createRoute('P04'),
  [NOTICE_ACTION.ENTER_MANUALLY]: createRoute('P04'),
  [NOTICE_ACTION.SET_UP_TABLE]: createRoute('P05'),
});

/**
 * The other controls of the strip below the status bar. Each gets the state after the tap, the time of the tap, and the
 * value of the control. The card keys of P06 close before (M4-04-R13).
 */
const NOTICE_TRANSITIONS = Object.freeze({
  // A position of the calibration strip SB-5 saves at once. The player stays on the page (M3-04-R2).
  [NOTICE_ACTION.CALIBRATE]: (state, nowMs, value) => calibrateFromBar(state, value ?? '', nowMs),
  // "Undo" of the strip after "Next level" (SB-11, M2-08-R12).
  [NOTICE_ACTION.UNDO_LEVEL]: undoLevelChange,
  // The strip of a break opens the hands to complete (P06-P).
  [NOTICE_ACTION.TO_COMPLETE]: (state) => openHandList(state, HAND_LIST_SEGMENT.TO_COMPLETE),
  // The strip of a settled balance of 0 (P06-Q, M4-01-R13).
  [NOTICE_ACTION.END_TOURNAMENT]: endTournamentFromStrip,
  [NOTICE_ACTION.RE_BUY]: reBuyFromStrip,
  [NOTICE_ACTION.NOT_NOW]: closeZeroBalance,
});

let appState = createInitialAppState();
let shownPage = null;
/** The hash that the next popstate event gives after the prototype called history.back(). */
let expectedPopHash = null;

const context = Object.freeze({
  getState: () => appState,
  commit,
  now: () => Date.now(),
  safely,
  showToast,
  showNotInPrototype: () => showToast(MESSAGES.notInPrototype),
  confirm: (message) => window.confirm(message),
  goBackFromPage,
  ensureSection,
  rerender: () => render(appState),
});

start();

function start() {
  startViewportSync(getElement('app'));
  for (const page of [...allAppPages(), ...allToolPages()]) {
    page.bind(context);
  }
  bindShellControls();
  window.addEventListener('popstate', safely(onPopState));
  // A browser can block the storage for a file:// address. The data then stay until the page closes.
  setVisible(getElement('storage-notice'), !isBrowserStorageAvailable());
  appState = tickAppState(loadStartState(), Date.now());
  saveAppState(appState);
  replaceHistoryEntry();
  render(null);
  window.setInterval(safely(tickClock), CLOCK_TICK_MS);
}

/**
 * Keeps the clock current. A change of the state (for example the next Level) shows the page again;
 * else only the countdown of the status bar changes.
 */
function tickClock() {
  const next = tickAppState(appState, Date.now());
  if (next === appState) {
    // Only the countdown changes. The other parts of the shell stay the same elements, so a tap is not lost.
    renderStatusBar(statusBarModel(currentPageRoute(appState)));
    return;
  }
  commit(next, { isHistorySynced: true });
}

/** Reads the kept state, applies the interruption rules, and opens the route of the address. */
function loadStartState() {
  let state;
  try {
    state = recoverAfterReload(loadAppState());
  } catch (error) {
    console.error('The kept state could not be used. The prototype starts again.', error);
    state = createInitialAppState();
  }
  if (!isRouteAvailable(state, currentPageRoute(state))) {
    state = { ...state, trail: [HOME_ROUTE] };
  }
  const addressRoute = parseRoute(window.location.hash);
  const isNewRoute = addressRoute && !state.trail.some((route) => routesEqual(route, addressRoute));
  return isNewRoute && isRouteAvailable(state, addressRoute) ? navigateTo(state, addressRoute) : state;
}

/**
 * Keeps a new state, saves it in the browser, and shows it.
 * @param {object} nextState - the new state
 * @param {{ isHistorySynced?: boolean }} [options] - isHistorySynced: the browser history already agrees
 */
function commit(nextState, { isHistorySynced = false } = {}) {
  const previous = appState;
  appState = tickAppState(nextState, Date.now());
  saveAppState(appState);
  const session = sessionSnapshot(appState);
  if (session) {
    saveSession(session);
  }
  if (isHistorySynced) {
    replaceHistoryEntryIfDifferent();
  } else {
    syncHistory(previous.trail, appState.trail);
  }
  render(previous);
}

// ---- Browser history -------------------------------------------------------

function syncHistory(previousTrail, nextTrail) {
  const plan = planHistorySync(previousTrail, nextTrail);
  const firstDepth = nextTrail.length - (plan.routes ? plan.routes.length : 0);
  if (plan.action === 'push') {
    plan.routes.forEach((route, index) => pushHistoryEntry(route, firstDepth + index));
  } else if (plan.action === 'back' && historyDepth() > 0) {
    expectedPopHash = formatRoute(plan.routes[0]);
    window.history.back();
  } else if (plan.action === 'back') {
    replaceHistoryEntry();
  } else if (plan.action === 'replace') {
    const [first, ...rest] = plan.routes;
    window.history.replaceState({ depth: firstDepth }, '', formatRoute(first));
    rest.forEach((route, index) => pushHistoryEntry(route, firstDepth + index + 1));
  }
}

function pushHistoryEntry(route, depth) {
  window.history.pushState({ depth }, '', formatRoute(route));
}

function historyDepth() {
  const entry = window.history.state;
  return entry && Number.isInteger(entry.depth) ? entry.depth : 0;
}

function replaceHistoryEntry() {
  window.history.replaceState({ depth: appState.trail.length - 1 }, '', formatRoute(currentPageRoute(appState)));
}

function replaceHistoryEntryIfDifferent() {
  if (window.location.hash !== formatRoute(currentPageRoute(appState))) {
    replaceHistoryEntry();
  }
}

/** The back control of the browser does the same as the back control of the page. */
function onPopState() {
  if (expectedPopHash !== null) {
    expectedPopHash = null;
    replaceHistoryEntryIfDifferent();
    return;
  }
  const route = parseRoute(window.location.hash);
  if (routesEqual(route, currentPageRoute(appState))) {
    return;
  }
  if (route && routesEqual(route, previousRoute(appState.trail))) {
    goBackFromHistory();
  } else if (route && isRouteAvailable(appState, route)) {
    commit(navigateTo(appState, route), { isHistorySynced: true });
  } else {
    replaceHistoryEntry();
  }
}

/**
 * The browser is on the entry before the page. If the page does not close, for example because the save of the hand
 * failed (M4-09-R13), it gets its entry back. Thus the next back control also starts from the page.
 */
function goBackFromHistory() {
  const next = backTransition(appState);
  if (next.trail.length === appState.trail.length && routesEqual(currentPageRoute(next), currentPageRoute(appState))) {
    pushHistoryEntry(currentPageRoute(appState), appState.trail.length - 1);
  }
  commit(next, { isHistorySynced: true });
}

// ---- Pages -----------------------------------------------------------------

function pageFor(pageId) {
  return isAppPageId(pageId) ? appPageFor(pageId) : toolPageFor(pageId);
}

/** The back control of the current page. On an App page, the tap is a user action. */
function goBackFromPage() {
  commit(backTransition(appState));
}

function backTransition(state) {
  const nowMs = Date.now();
  const page = pageFor(currentPageRoute(state).page);
  const tapped = registerTap(state, nowMs);
  return page.back ? page.back(tapped, nowMs) : goBack(tapped);
}

/**
 * Gives the section of a page. A page that has no section in index.html gets a new one.
 * @param {string} sectionId - the ID of the section
 * @param {string} className - the class of a new section
 * @returns {HTMLElement} the section
 */
function ensureSection(sectionId, className) {
  const existing = document.getElementById(sectionId);
  if (existing) {
    return existing;
  }
  const section = document.createElement('section');
  section.id = sectionId;
  section.className = className;
  section.hidden = true;
  getElement('screens').append(section);
  return section;
}

function render(previous) {
  const route = currentPageRoute(appState);
  const page = pageFor(route.page);
  const isEntering = page !== shownPage || !previous || !routesEqual(currentPageRoute(previous), route);
  if (shownPage && shownPage !== page && shownPage.leave) {
    shownPage.leave(context);
  }
  for (const section of getElement('screens').children) {
    setVisible(section, section.id === page.sectionId);
  }
  renderShell(route);
  page.render(context, { route, isEntering });
  shownPage = page;
}

function renderShell(route) {
  const isAppPage = isAppPageId(route.page);
  const facts = sessionFacts(appState.data);
  const isTaskShown = isAppPage && isMeasuring(appState);
  renderTestBanner(
    isTaskShown
      ? { task: currentTask(appState), taskNumber: appState.test.taskIndex + 1, taskCount: appState.test.taskIds.length }
      : null,
  );
  const showsToolsStrip = isAppPage && appState.mode === MODE.FREE;
  renderToolsStrip(showsToolsStrip ? findSituation(appState.situationId).name : null);
  renderStatusBar(statusBarModel(route));
  const tabBadges = { [PAGE_ID.FRIENDS]: friendsBadgeCount(appState.data ? appState.data.social : null) };
  renderTabBar(showsTabBar(route.page, facts.hasAccount) && shellBarsOf(route).tabBar ? route.page : null, tabBadges);
  const tournament = isAppPage && appState.data ? appState.data.tournament : null;
  renderShellChipNotice(buildChipNoticeModel(tournament, appState.chipNotice), { isLiveMain: route.page === PAGE_ID.LIVE_MAIN });
}

/** A page can hide a bar in a state, for example P03 of an ended tournament (no status bar). */
function shellBarsOf(route) {
  const page = pageFor(route.page);
  return page.shellBars ? page.shellBars(appState, route) : { statusBar: true, tabBar: true };
}

/** The content of the status bar with the countdown now, or null if the page does not show the status bar. */
function statusBarModel(route) {
  const facts = sessionFacts(appState.data);
  const isShown = showsStatusBar(route.page, facts.isTournamentInProgress) && shellBarsOf(route).statusBar;
  if (!isShown) {
    return null;
  }
  const nowMs = Date.now();
  const model = buildStatusBar(activeTournament(appState.data), nowMs);
  const page = pageFor(route.page);
  return page.strip ? { ...model, notice: page.strip(appState, nowMs) } : model;
}

// ---- Shell controls --------------------------------------------------------

function bindShellControls() {
  onDataClick(getElement('status-bar'), 'control', safely((control) => openAppRoute(STATUS_ZONE_ROUTES[control])));
  onDataClick(getElement('status-notices'), 'noticeAction', safely((action, target) => handleNoticeAction(action, target.dataset.noticeValue)));
  onDataClick(getElement('tab-bar'), 'tab', safely((pageId) => openAppRoute(createRoute(pageId))));
  onDataClick(getElement('tools-strip'), 'shell', safely(() => commit(navigateTo(appState, HOME_ROUTE))));
  onDataClick(getElement('storage-notice'), 'shell', () => setVisible(getElement('storage-notice'), false));
  onDataClick(getElement('chip-dialog'), 'chipNotice', safely(handleChipNoticeControl));
  getElement('chip-dialog').addEventListener('input', safely(countReBuyAmountKey));
}

/** A key press in the box of the amount of a Re-buy counts in the measurement (P03-I). */
function countReBuyAmountKey(event) {
  if (event.target.id !== RE_BUY_AMOUNT_INPUT_ID) {
    return;
  }
  const next = registerKeyPress(appState, RE_BUY_AMOUNT_FIELD_ID, Date.now());
  if (next !== appState) {
    commit(next);
  }
}

/** A tap on a control of the question after a snapshot of 0 is a user action (draft P10-G). */
function handleChipNoticeControl(control) {
  const transition = CHIP_NOTICE_TRANSITIONS[control];
  if (!transition) {
    return;
  }
  const nowMs = Date.now();
  const afterReBuy = RE_BUY_CONTROLS.includes(control) ? AFTER_RE_BUY[appState.chipNotice?.reason ?? CHIP_NOTICE_REASON.SNAPSHOT] : null;
  const next = transition(registerTap(appState, nowMs), nowMs, readReBuyAmount());
  commit(afterReBuy ? afterReBuy(next) : next);
}

/** A tap on a control of the shell on an App page is a user action. */
function openAppRoute(route) {
  if (!route) {
    return;
  }
  const nowMs = Date.now();
  commit(navigateTo(registerTap(appState, nowMs), route));
}

function handleNoticeAction(action, value) {
  if (NOTICE_ROUTES[action]) {
    openAppRoute(NOTICE_ROUTES[action]);
    return;
  }
  const transition = NOTICE_TRANSITIONS[action];
  if (transition) {
    const nowMs = Date.now();
    commit(transition(closeCardKeys(registerTap(appState, nowMs)), nowMs, value));
  }
}

/** Runs an event handler. An error does not stop the prototype. */
function safely(handler) {
  return (...args) => {
    try {
      handler(...args);
    } catch (error) {
      console.error(error);
      showToast(MESSAGES.unexpectedError);
    }
  };
}
