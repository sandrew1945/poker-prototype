/**
 * The page map of the App (section 8 of the main page "Poker PRD") and the
 * pages of the prototype tools.
 *
 * Each App page has:
 * - parentId: the page that the back control opens when the player came from
 *   no other page (for example after the start of a sample situation).
 * - hasStatusBar: the page shows the on-site status bar while a tournament is
 *   in progress (rule R10).
 * - tabBar: when the page shows the tab bar of the three first-level entries.
 * - links: the page relations of section 8. A page that no card made yet shows
 *   them as prototype links, so the Human can follow the page map.
 *
 * P07 (Hand input) is not a page: the quick input page P06 has its input (card
 * POKER-66, answer O2 of POKER-54). Thus the route "#/P07" is not a route of the
 * prototype.
 *
 * P16 (Data export) is not in the product (card POKER-47, decision O2): the
 * map has no row P16 and no link to it. Thus the route "#/P16/..." is not a
 * route of the prototype. The files of P16 stay in the repository (O4), but no
 * module of the App imports them.
 *
 * All functions are pure.
 */
import { deepFreeze } from './data-utils.js';

/** When a page shows the tab bar. */
export const TAB_BAR_RULE = Object.freeze({ ALWAYS: 'always', WITH_ACCOUNT: 'withAccount', NEVER: 'never' });

/** When a link of the page map is available. */
export const LINK_RULE = Object.freeze({
  ALWAYS: 'always',
  HAS_TOURNAMENT: 'hasTournament',
  TOURNAMENT_IN_PROGRESS: 'tournamentInProgress',
  TOURNAMENT_ENDED: 'tournamentEnded',
});

/** The IDs of the pages of the prototype tools. They are not pages of the App. */
export const TOOL_PAGE_ID = Object.freeze({
  HOME: 'home',
  TASK: 'task',
  RESULTS: 'results',
  STATES: 'states',
  CONDITIONS: 'conditions',
});

/** The IDs of the App pages that the code names directly. */
export const PAGE_ID = Object.freeze({
  ACCOUNT: 'P01',
  TOURNAMENTS: 'P02',
  TOURNAMENT_INFO: 'P03',
  CLOCK: 'P04',
  TABLE: 'P05',
  LIVE_MAIN: 'P06',
  HAND_DETAIL: 'P08',
  HAND_LIST: 'P09',
  CHIPS: 'P10',
  AI_HAND_REVIEW: 'P11',
  STAGE_REVIEW: 'P12',
  FRIENDS: 'P13',
  CHAT: 'P14',
  HAND_CARD_SHARE: 'P15',
  SHARE_PAGE: 'P17',
  TOURNAMENT_REVIEW: 'P18',
  RESULT_CARD: 'P19',
});

const SAMPLE_HAND = '19';
const SAMPLE_KEY_HAND = '89';

function page(id, name, { parentId = null, hasStatusBar = false, tabBar = TAB_BAR_RULE.NEVER, links = [] } = {}) {
  return { id, name, parentId, hasStatusBar, tabBar, links };
}

function link(to, label, { when = LINK_RULE.ALWAYS, param = null } = {}) {
  return { to, label, when, param };
}

export const APP_PAGES = deepFreeze([
  page('P01', 'Account', { tabBar: TAB_BAR_RULE.WITH_ACCOUNT }),
  page('P02', 'Tournament list', {
    tabBar: TAB_BAR_RULE.ALWAYS,
    links: [
      link('P06', 'Continue', { when: LINK_RULE.TOURNAMENT_IN_PROGRESS }),
      link('P03', 'Tournament information', { when: LINK_RULE.HAS_TOURNAMENT }),
    ],
  }),
  page('P03', 'Tournament information', {
    parentId: 'P02',
    hasStatusBar: true,
    links: [
      link('P06', 'Continue', { when: LINK_RULE.TOURNAMENT_IN_PROGRESS }),
      link('P12', 'Stage review', { when: LINK_RULE.TOURNAMENT_IN_PROGRESS }),
      link('P18', 'Tournament review', { when: LINK_RULE.TOURNAMENT_ENDED }),
      link('P19', 'Result card', { when: LINK_RULE.TOURNAMENT_ENDED }),
    ],
  }),
  page('P04', 'Clock and structure', { parentId: 'P06', hasStatusBar: true }),
  page('P05', 'Table and position', { parentId: 'P06', hasStatusBar: true }),
  page('P06', 'Quick input', { parentId: 'P03', hasStatusBar: true }),
  page('P08', 'Hand detail', {
    parentId: 'P09',
    hasStatusBar: true,
    links: [link('P11', 'AI review'), link('P15', 'Send to friend'), link('P15', 'Share outside')],
  }),
  page('P09', 'Hand list and queue', {
    parentId: 'P06',
    hasStatusBar: true,
    links: [link('P08', 'Hand detail (hand 19)', { param: SAMPLE_HAND })],
  }),
  page('P10', 'Chips', { parentId: 'P06', hasStatusBar: true }),
  page('P11', 'AI hand review', { parentId: 'P08', hasStatusBar: true }),
  page('P12', 'Stage review', { parentId: 'P03', hasStatusBar: true }),
  page('P13', 'Friends', { tabBar: TAB_BAR_RULE.ALWAYS, links: [link('P14', 'Chat')] }),
  page('P14', 'Chat', {
    parentId: 'P13',
    hasStatusBar: true,
    links: [link('P08', 'Hand card (hand 19)', { param: SAMPLE_HAND })],
  }),
  page('P15', 'Hand card and share', {
    parentId: 'P08',
    hasStatusBar: true,
    links: [link('P14', 'Send to a friend'), link('P17', 'Open the share link')],
  }),
  page('P17', 'Read-only share page'),
  page('P18', 'Tournament review', {
    parentId: 'P03',
    // A saved stage review opens in P18 as a page that the player cannot change (P18-J, M6-04-R11).
    links: [link('P19', 'Result card'), link('P08', 'Key hand (hand 89)', { param: SAMPLE_KEY_HAND })],
  }),
  page('P19', 'Result card and message', {
    parentId: 'P03',
    links: [link('P18', 'Tournament review'), link('P08', 'Key hand (hand 89)', { param: SAMPLE_KEY_HAND })],
  }),
]);

export const TOOL_PAGES = deepFreeze([
  { id: TOOL_PAGE_ID.HOME, name: 'Prototype home' },
  { id: TOOL_PAGE_ID.TASK, name: 'Test task' },
  { id: TOOL_PAGE_ID.RESULTS, name: 'Test results' },
  { id: TOOL_PAGE_ID.STATES, name: 'State list' },
  { id: TOOL_PAGE_ID.CONDITIONS, name: 'Conditions' },
]);

/** The three first-level entries of the App, in the order of the tab bar. */
export const TAB_ENTRIES = deepFreeze([
  { pageId: 'P02', label: 'Tournaments' },
  { pageId: 'P13', label: 'Friends' },
  { pageId: 'P01', label: 'Account' },
]);

/**
 * Tells if an ID is the ID of an App page.
 * @param {string} pageId - the ID
 * @returns {boolean} true for P01 to P06, P08 to P15, and P17 to P19
 */
export function isAppPageId(pageId) {
  return APP_PAGES.some((candidate) => candidate.id === pageId);
}

/**
 * Tells if an ID is the ID of a page of the prototype tools.
 * @param {string} pageId - the ID
 * @returns {boolean} true for a tool page
 */
export function isToolPageId(pageId) {
  return TOOL_PAGES.some((candidate) => candidate.id === pageId);
}

/**
 * Tells if an ID is the ID of a page of the prototype.
 * @param {string} pageId - the ID
 * @returns {boolean} true for an App page or a tool page
 */
export function isKnownPageId(pageId) {
  return isAppPageId(pageId) || isToolPageId(pageId);
}

/**
 * Finds the information of an App page.
 * @param {string} pageId - the ID, for example "P08"
 * @returns {object} the page information
 * @throws {RangeError} if no App page has this ID
 */
export function findAppPage(pageId) {
  const found = APP_PAGES.find((candidate) => candidate.id === pageId);
  if (!found) {
    throw new RangeError(`No App page has the ID "${pageId}".`);
  }
  return found;
}

/**
 * Gives the name of a page of the prototype.
 * @param {string} pageId - the ID of an App page or of a tool page
 * @returns {string} the name, for example "Hand detail"
 */
export function pageName(pageId) {
  const found = [...APP_PAGES, ...TOOL_PAGES].find((candidate) => candidate.id === pageId);
  return found ? found.name : pageId;
}

/**
 * Tells if a page shows the status bar now.
 * @param {string} pageId - the ID of the page
 * @param {boolean} isTournamentInProgress - true while a tournament is in progress
 * @returns {boolean} true if the page shows the status bar
 */
export function showsStatusBar(pageId, isTournamentInProgress) {
  return isAppPageId(pageId) && findAppPage(pageId).hasStatusBar && isTournamentInProgress;
}

/**
 * Tells if a page shows the tab bar now.
 * @param {string} pageId - the ID of the page
 * @param {boolean} hasAccount - true if the player has an account
 * @returns {boolean} true if the page shows the tab bar
 */
export function showsTabBar(pageId, hasAccount) {
  if (!isAppPageId(pageId)) {
    return false;
  }
  const rule = findAppPage(pageId).tabBar;
  return rule === TAB_BAR_RULE.ALWAYS || (rule === TAB_BAR_RULE.WITH_ACCOUNT && hasAccount);
}

/**
 * Gives the links of the page map that are available now.
 * @param {string} pageId - the ID of the App page
 * @param {{ hasTournament: boolean, isTournamentInProgress: boolean }} facts - the facts of the session
 * @returns {object[]} the links: { to, label, param }
 */
export function availableLinks(pageId, facts) {
  return findAppPage(pageId).links.filter((candidate) => isLinkAvailable(candidate.when, facts));
}

function isLinkAvailable(rule, { hasTournament, isTournamentInProgress }) {
  switch (rule) {
    case LINK_RULE.HAS_TOURNAMENT:
      return hasTournament;
    case LINK_RULE.TOURNAMENT_IN_PROGRESS:
      return isTournamentInProgress;
    case LINK_RULE.TOURNAMENT_ENDED:
      return hasTournament && !isTournamentInProgress;
    default:
      return true;
  }
}
