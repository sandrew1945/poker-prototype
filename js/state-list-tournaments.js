/**
 * The states of the pages P01 (Account), P02 (Tournament list), and P03
 * (Tournament information) for the tool "State list": the states of the
 * drafts P01-account-v2-1 and -2, P02-tournament-list-v2-1 and -2, and
 * P03-tournament-info-v2-1 to -5 ("Poker PRD Part 1", section 7.3). P03-J to
 * P03-L replace P03-B, P03-O replaces P03-C, P03-M replaces P03-F, and P03-N
 * replaces P03-H, but the list of the currencies is still in P03-H. Each state
 * is data (see state-list.js). A state can also have:
 * - accountView, tournamentListView, tournamentInfoView: the page states of P01, P02, and P03 (part1-views.js),
 * - chipNotice: the question "You are out of chips" over P05 (P03-E, P03-I).
 */
import { CONDITION_ID, NETWORK, SIGN_IN } from './conditions.js';
import { deepFreeze } from './data-utils.js';
import { createRoute } from './navigation.js';
import { ACCOUNT_ERROR, ACCOUNT_SEGMENT, createInfoPanel, PANEL_KIND, PERIOD_OPTION } from './part1-views.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { SITUATION_ID } from './situations.js';
import { tournamentWithCurrentDraft } from './state-list-records.js';

const P01 = createRoute('P01');
const P02 = createRoute('P02');
const P05 = createRoute('P05');
/** The tournament "2026-11-28 MTT NLH" of the sample situations. */
const SAMPLE_TOURNAMENT_ROUTE = createRoute('P03', 'tournament-2026-11-28');
const NEW_TOURNAMENT_ROUTE = createRoute('P03', 'new');
const { part1 } = SAMPLE_DATA;
/** The nickname of a sample friend: a nickname that is taken (P01-E). The draft shows "JayMTT". */
const TAKEN_NICKNAME = SAMPLE_DATA.part3.friends[1].nickname;
/** P02-D and P02-E show no tournament in progress: the tournament of the situation "In progress" is not there. */
const NO_TOURNAMENT_IN_PROGRESS = Object.freeze([{ path: 'tournament', value: null }]);
/** The text of the Draft #28 of P03-J. */
const P03_DRAFT_TEXT = 'AKo r2.5bb';
const BUST_QUESTION = Object.freeze({ isDialogOpen: true, reason: 'bust' });

function accountState(stateId, name, { situationId = SITUATION_ID.NEW_PLAYER, conditions = {}, accountView = null } = {}) {
  return { stateId, name, group: 'P01', route: P01, situationId, conditions, changes: [], ...(accountView ? { accountView } : {}) };
}

function listState(stateId, name, { situationId = SITUATION_ID.IN_PROGRESS, changes = [], tournamentListView = null } = {}) {
  return { stateId, name, group: 'P02', route: P02, situationId, conditions: {}, changes, ...(tournamentListView ? { tournamentListView } : {}) };
}

function infoState(stateId, name, { situationId = SITUATION_ID.IN_PROGRESS, route = SAMPLE_TOURNAMENT_ROUTE, changes = [], ...views } = {}) {
  return { stateId, name, group: 'P03', route, situationId, conditions: {}, changes, ...views };
}

function periodView(period) {
  return { period, sheet: null, isSecondDialogOpen: false };
}

function infoPanel(kind, fields) {
  return { tournamentInfoView: { panel: createInfoPanel(kind, fields) } };
}

export const TOURNAMENT_PAGE_STATES = deepFreeze([
  accountState('P01-A', 'Sign up'),
  accountState('P01-C', 'Sign in: sign-in failed', {
    conditions: { [CONDITION_ID.SIGN_IN]: SIGN_IN.FAILS },
    accountView: { segment: ACCOUNT_SEGMENT.SIGN_IN, error: ACCOUNT_ERROR.SIGN_IN_FAILED },
  }),
  accountState('P01-F', 'Sign up: no network', {
    conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF },
    accountView: { nicknameText: part1.hero.nickname },
  }),
  accountState('P01-B', 'Profile', { situationId: SITUATION_ID.IN_PROGRESS }),
  accountState('P01-D', 'Edit of the nickname', {
    situationId: SITUATION_ID.IN_PROGRESS,
    accountView: { isEditing: true, editText: part1.hero.editedNickname },
  }),
  accountState('P01-E', 'Error of the nickname', {
    situationId: SITUATION_ID.IN_PROGRESS,
    accountView: { isEditing: true, editText: TAKEN_NICKNAME, editError: ACCOUNT_ERROR.TAKEN, rejectedText: TAKEN_NICKNAME },
  }),

  listState('P02-A', 'List with a tournament in progress'),
  listState('P02-B', 'Empty list', {
    situationId: SITUATION_ID.NEW_PLAYER,
    changes: [{ path: 'account', value: { nickname: part1.hero.nickname } }],
  }),
  listState('P02-C', 'Selection of the period', {
    tournamentListView: {
      period: null,
      sheet: { option: PERIOD_OPTION.RANGE, fromText: part1.periodSummary.period.from, toText: part1.periodSummary.period.to, hasError: false },
      isSecondDialogOpen: false,
    },
  }),
  listState('P02-D', 'Summary for a period', { changes: NO_TOURNAMENT_IN_PROGRESS, tournamentListView: periodView(part1.periodSummary.period) }),
  listState('P02-E', 'Summary: no tournament in the period', { changes: NO_TOURNAMENT_IN_PROGRESS, tournamentListView: periodView(part1.emptyPeriod) }),
  listState('P02-F', 'Second tournament in progress', { tournamentListView: { period: null, sheet: null, isSecondDialogOpen: true } }),

  infoState('P03-A', 'New tournament', { situationId: SITUATION_ID.ENDED, route: NEW_TOURNAMENT_ROUTE }),
  infoState('P03-J', 'Tournament in progress, with a Draft', {
    changes: [{ path: 'tournament', value: tournamentWithCurrentDraft(P03_DRAFT_TEXT) }],
  }),
  infoState('P03-K', 'Tournament in progress, no Draft'),
  infoState('P03-L', 'Buy-ins and prize', infoPanel(PANEL_KIND.MONEY)),
  infoState('P03-D', 'Edit and delete of one Buy-in', infoPanel(PANEL_KIND.BUY_IN, { index: 1, text: '500', isFromMoney: true })),
  infoState('P03-M', 'End: prize and result', infoPanel(PANEL_KIND.END)),
  infoState('P03-N', 'Edit of the tournament', { tournamentInfoView: { isEditing: true } }),
  infoState('P03-H', 'Edit: list of the currencies', {
    situationId: SITUATION_ID.ENDED,
    tournamentInfoView: { isEditing: true, isCurrencyListOpen: true },
  }),
  infoState('P03-O', 'Ended tournament', { situationId: SITUATION_ID.ENDED }),
  infoState('P03-E', 'Bust of Hero: Re-buy or end', { route: P05, chipNotice: BUST_QUESTION }),
  infoState('P03-I', 'Re-buy: amount (no earlier Buy-in)', {
    route: P05,
    changes: [{ path: 'tournament.buyIns', value: [] }],
    chipNotice: { ...BUST_QUESTION, isAmountOpen: true },
  }),
  infoState('P03-G', 'Delete of a tournament: confirmation', {
    situationId: SITUATION_ID.ENDED,
    tournamentInfoView: { isDeleteDialogOpen: true },
  }),
]);
