/**
 * The state transitions of the page P02 (Tournament list): the card of the
 * tournament in progress, the selection of the period of the summary, the
 * list of the ended tournaments, and "+ New tournament". All functions are
 * pure. The page code counts each tap as a user action before it calls them.
 *
 * Sources: "Poker PRD Part 1", M1-01-R1, R6, R7, R8, M1-04-R10, P1-Q31, and
 * the drafts P02-tournament-list-v2-1 and -2.
 */
import { navigateTo } from './app-state.js';
import { createRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import {
  DEFAULT_RESULT, MAX_TEXT_LENGTH, PANEL_KIND, PERIOD_OPTION, tournamentInfoViewOf, tournamentListViewOf,
} from './part1-views.js';
import { activeTournament } from './situations.js';
import { readPeriod } from './summary.js';
import { findTournament, NEW_TOURNAMENT_PARAM } from './tournaments.js';

const LIVE_MAIN_ROUTE = createRoute(PAGE_ID.LIVE_MAIN);
const NEW_TOURNAMENT_ROUTE = createRoute(PAGE_ID.TOURNAMENT_INFO, NEW_TOURNAMENT_PARAM);

/**
 * "Continue" on the card of the tournament in progress opens P06 (M1-01-R7).
 * @param {object} state - the state
 * @returns {object} the new state; the same state if no tournament is in progress
 */
export function continueTournament(state) {
  return activeTournament(state.data) ? navigateTo(state, LIVE_MAIN_ROUTE) : state;
}

/**
 * Opens P03 of a tournament: a row of "Ended", or the card "In progress".
 * @param {object} state - the state
 * @param {string} tournamentId - the ID of the tournament
 * @returns {object} the new state; the same state if the tournament does not exist
 */
export function openTournament(state, tournamentId) {
  return findTournament(state.data, tournamentId) ? navigateTo(state, createRoute(PAGE_ID.TOURNAMENT_INFO, tournamentId)) : state;
}

/**
 * "+ New tournament" (T01, step 1). With a tournament in progress, the App asks
 * first if the player ends it (P02-F, M1-01-R6). Else it shows P03-A.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function tapNewTournament(state) {
  if (activeTournament(state.data)) {
    return withListView(state, { isSecondDialogOpen: true });
  }
  return navigateTo(state, NEW_TOURNAMENT_ROUTE);
}

/**
 * "Cancel" of the question P02-F: the tournament in progress does not change (M1-01-A5).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function cancelSecondTournament(state) {
  return withListView(state, { isSecondDialogOpen: false });
}

/**
 * "End it and start a new one" (P02-F): the App shows the prize and the result
 * of the tournament in progress (P03-F), then the new tournament (P03-A) (P1-Q31).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function endAndStartNew(state) {
  const tournament = activeTournament(state.data);
  if (!tournament) {
    return navigateTo(state, NEW_TOURNAMENT_ROUTE);
  }
  const opened = navigateTo(state, createRoute(PAGE_ID.TOURNAMENT_INFO, tournament.id));
  const panel = { kind: PANEL_KIND.END, index: null, text: '', result: DEFAULT_RESULT, hasError: false };
  return { ...opened, tournamentInfoView: { ...tournamentInfoViewOf(opened.tournamentInfoView), panel, endThenNew: true } };
}

/**
 * Opens the selection of the period (P02-C). It shows the period now.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openPeriodSheet(state) {
  const { period } = tournamentListViewOf(state.tournamentListView);
  const sheet = period
    ? { option: PERIOD_OPTION.RANGE, fromText: period.from, toText: period.to, hasError: false }
    : { option: PERIOD_OPTION.ALL, fromText: '', toText: '', hasError: false };
  return withListView(state, { sheet });
}

/**
 * Selects "All tournaments" or "Date range" in the selection of the period. The typed dates stay.
 * @param {object} state - the state
 * @param {string} option - a PERIOD_OPTION value
 * @param {{ fromText: string, toText: string }} texts - the typed dates
 * @returns {object} the new state; the same state if the option is not known or the selection is not open
 */
export function selectPeriodOption(state, option, texts) {
  const { sheet } = tournamentListViewOf(state.tournamentListView);
  if (!sheet || !Object.values(PERIOD_OPTION).includes(option)) {
    return state;
  }
  return withListView(state, { sheet: { ...sheet, ...keptTexts(texts), option, hasError: false } });
}

/**
 * Closes the selection of the period with no change.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closePeriodSheet(state) {
  return withListView(state, { sheet: null });
}

/**
 * "Apply": the summary uses the period (M1-04-R10). The list does not change.
 * Dates that are not valid show a message, and the period does not change.
 * @param {object} state - the state
 * @param {{ fromText: string, toText: string }} texts - the typed dates
 * @returns {object} the new state
 */
export function applyPeriod(state, texts) {
  const { sheet } = tournamentListViewOf(state.tournamentListView);
  if (!sheet) {
    return state;
  }
  if (sheet.option === PERIOD_OPTION.ALL) {
    return withListView(state, { period: null, sheet: null });
  }
  const typed = keptTexts(texts);
  const period = readPeriod(typed.fromText, typed.toText);
  return period
    ? withListView(state, { period, sheet: null })
    : withListView(state, { sheet: { ...sheet, ...typed, hasError: true } });
}

function withListView(state, changes) {
  return { ...state, tournamentListView: { ...tournamentListViewOf(state.tournamentListView), ...changes } };
}

function keptTexts({ fromText, toText }) {
  return { fromText: String(fromText ?? '').slice(0, MAX_TEXT_LENGTH), toText: String(toText ?? '').slice(0, MAX_TEXT_LENGTH) };
}
