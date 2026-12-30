/**
 * The state transitions of the page P03 (Tournament information): the new
 * tournament (P03-A), the edit (P03-N), the Buy-ins and the prize (P03-L, P03-D),
 * the end with the prize and the result (P03-M), the later change of the prize, "Open again",
 * the delete (P03-G), and the amount of a Re-buy (P03-I). All functions are
 * pure. The page code counts each tap as a user action before it calls them.
 * A typed text comes from its box with the tap of the control.
 *
 * The route of P03 has the ID of the tournament, for example
 * "#/P03/tournament-2026-11-28". The route "#/P03/new" is the new tournament.
 *
 * Sources: "Poker PRD Part 1", M1-01 to M1-04, section 7.2 (T01), P1-Q31,
 * P1-Q32, and the drafts P03-tournament-info-v2-1 to -5.
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { currentPageRoute, goBack, navigateTo, openLiveMain, reportEvent, startTrail } from './app-state.js';
import { withReBuySnapshotDue } from './chips.js';
import { ANTE_TYPE, DEFAULT_ANTE_TYPE } from './forced-bets.js';
import { clockTimeText } from './labels.js';
import { createRoute, popRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { moneyText } from './part1-labels.js';
import { createInfoPanel, FORM_FIELD, MAX_TEXT_LENGTH, PANEL_KIND, tournamentInfoViewOf } from './part1-views.js';
import { resultCardRoute } from './post-tournament-route.js';
import { withInputAsDraft, withOtherInputKept } from './quick-input.js';
import { activeTournament } from './situations.js';
import {
  addBuyIn, changeBuyIn, changeDetails, changePrize, createTournament, CURRENCIES, dateOfTime, deleteTournament,
  endTournament, findTournament, isInProgress, makeCurrent, NEW_TOURNAMENT_PARAM, readMoney, readTournamentForm,
  removeBuyIn, reopenTournament, replaceTournament, TOURNAMENT_RESULTS,
} from './tournaments.js';

const TOURNAMENT_LIST_ROUTE = createRoute(PAGE_ID.TOURNAMENTS);
const NEW_TOURNAMENT_ROUTE = createRoute(PAGE_ID.TOURNAMENT_INFO, NEW_TOURNAMENT_PARAM);

/**
 * Gives the tournament of the current route of P03.
 * @param {object} state - the state
 * @returns {object | null} the tournament, or null for the new tournament or a tournament that does not exist
 */
export function routeTournament(state) {
  const route = currentPageRoute(state);
  if (route.page !== PAGE_ID.TOURNAMENT_INFO || route.param === NEW_TOURNAMENT_PARAM) {
    return null;
  }
  return findTournament(state.data, route.param);
}

/**
 * Tells if the current route of P03 is the new tournament (P03-A).
 * @param {object} state - the state
 * @returns {boolean} true for "#/P03/new"
 */
export function isNewTournamentRoute(state) {
  const route = currentPageRoute(state);
  return route.page === PAGE_ID.TOURNAMENT_INFO && route.param === NEW_TOURNAMENT_PARAM;
}

// ---- New tournament (P03-A, T01) ---------------------------------------------------

/**
 * "Start tournament" (T01, step 3): the App saves the tournament, sets it in
 * progress, and shows P06 (M1-01-R3). The back control of P06 opens P03. With
 * a typed value that is not valid, the page shows the message, and the App
 * makes no tournament (M1-02-A5).
 * @param {object} state - the state
 * @param {{ name: string, date: string, currency: string, buyIn: string, startChips: string }} form - the typed texts
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if a tournament is in progress (M1-01-R6)
 */
export function startTournament(state, form, nowMs) {
  if (activeTournament(state.data)) {
    return state;
  }
  const kept = keptForm(form);
  const { errors, values } = readTournamentForm(kept, dateOfTime(nowMs));
  if (errors.length > 0) {
    return withInfoView(state, { form: kept, formErrors: errors, isCurrencyListOpen: false });
  }
  const tournament = createTournament({ ...values, id: `t${Math.trunc(nowMs)}`, startTime: clockTimeText(nowMs) });
  const withData = { ...state, data: makeCurrent(state.data, tournament) };
  const shown = openLiveMain({ ...withData, trail: popRoute(withData.trail) });
  const event = createAppEvent(APP_EVENT.TOURNAMENT_STARTED, {
    tournamentId: tournament.id,
    buyIn: values.buyIn,
    startChips: values.startChips,
    text: startedText(tournament, values),
  });
  return reportEvent(shown, event, nowMs);
}

/**
 * The back control of the new tournament: the App makes no tournament, and P02 shows again.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveNewTournament(state, nowMs) {
  return reportEvent(goBack(state), createAppEvent(APP_EVENT.NEW_TOURNAMENT_LEFT, { text: '' }), nowMs);
}

// ---- The currency list and the type of the Ante (P03-A, P03-N) ------------------------

/**
 * Opens or closes the list of the currencies (draft P03-H). The typed texts stay.
 * @param {object} state - the state
 * @param {object} form - the typed texts of the form
 * @returns {object} the new state
 */
export function toggleCurrencyList(state, form) {
  const view = tournamentInfoViewOf(state.tournamentInfoView);
  return withInfoView(state, { form: keptForm(form), isCurrencyListOpen: !view.isCurrencyListOpen });
}

/**
 * Selects a currency of the list. The list closes. A change does not convert the amounts (M1-02-R7).
 * @param {object} state - the state
 * @param {string} currency - the currency
 * @param {object} form - the typed texts of the form
 * @returns {object} the new state; the same state if the currency is not in the list
 */
export function selectCurrency(state, currency, form) {
  if (!CURRENCIES.includes(currency)) {
    return state;
  }
  return withInfoView(state, { form: { ...keptForm(form), currency }, isCurrencyListOpen: false });
}

/**
 * Selects the type of the Ante in the edit (P03-N, M1-01-R20). "Save" applies it. The typed texts stay.
 * @param {object} state - the state
 * @param {string} anteType - an ANTE_TYPE value
 * @param {object} form - the typed texts of the form
 * @returns {object} the new state; the same state if the type is not known
 */
export function selectAnteType(state, anteType, form) {
  if (!Object.values(ANTE_TYPE).includes(anteType)) {
    return state;
  }
  return withInfoView(state, { form: { ...keptForm(form), anteType } });
}

// ---- Edit (P03-N) ------------------------------------------------------------------

/**
 * "Edit" (or the rows "Starting chips" and "Ante type"): the edit of the name, the date, the starting chips,
 * the currency, and the type of the Ante (P03-N; M1-01-R9, R15, R20, M1-02-R7).
 * @param {object} state - the state
 * @param {object} form - the texts of the form with the values of the tournament
 * @returns {object} the new state
 */
export function openEdit(state, form) {
  return routeTournament(state) ? withInfoView(state, { isEditing: true, form: keptForm(form), formErrors: [] }) : state;
}

/**
 * "Cancel" or the back control of the edit: no change.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeEdit(state) {
  return withInfoView(state, { isEditing: false, form: null, formErrors: [], isCurrencyListOpen: false });
}

/**
 * "Save" of the edit. The records of the hands do not change (M1-01-R9).
 * @param {object} state - the state
 * @param {object} form - the typed texts
 * @returns {object} the new state
 */
export function saveEdit(state, form) {
  const tournament = routeTournament(state);
  if (!tournament) {
    return state;
  }
  const kept = keptForm(form);
  const { errors, values } = readTournamentForm({ ...kept, buyIn: '' }, tournament.date);
  if (errors.length > 0) {
    return withInfoView(state, { form: kept, formErrors: errors, isCurrencyListOpen: false });
  }
  return closeEdit(withTournament(state, changeDetails(tournament, values)));
}

// ---- Buy-ins and prize (P03-L, P03-D) ------------------------------------------------

/**
 * A tap on the row "Buy-ins": the panel of the Buy-ins, the prize, and the financial summary (P03-L).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openMoneyPanel(state) {
  return routeTournament(state) ? withPanel(state, createInfoPanel(PANEL_KIND.MONEY)) : state;
}

/**
 * A tap on a row of a Buy-in: the panel to change or delete it (P03-D).
 * @param {object} state - the state
 * @param {number} index - the index of the Buy-in
 * @param {string} text - the amount of the Buy-in, as a text for the box
 * @returns {object} the new state; the same state if the Buy-in does not exist
 */
export function openBuyIn(state, index, text) {
  const tournament = routeTournament(state);
  if (!tournament || !tournament.buyIns[index]) {
    return state;
  }
  return withPanel(state, createInfoPanel(PANEL_KIND.BUY_IN, { index, text: keptText(text), isFromMoney: isMoneyPanelOpen(state) }));
}

/**
 * "+ Add a Buy-in": the same panel, with no delete key (M1-02-R2).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openAddBuyIn(state) {
  if (!routeTournament(state)) {
    return state;
  }
  return withPanel(state, createInfoPanel(PANEL_KIND.BUY_IN, { isFromMoney: isMoneyPanelOpen(state) }));
}

/**
 * "Save" of the panel of a Buy-in. The amount is a number of 0 or more (M1-02-R3, A5).
 * A new Buy-in has the time of the save.
 * @param {object} state - the state
 * @param {string} text - the typed amount
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function saveBuyIn(state, text, nowMs) {
  const tournament = routeTournament(state);
  const { panel } = tournamentInfoViewOf(state.tournamentInfoView);
  if (!tournament || !panel || panel.kind !== PANEL_KIND.BUY_IN) {
    return state;
  }
  const amount = readMoney(text);
  if (!amount.isValid || amount.isEmpty) {
    return withPanel(state, { ...panel, text: keptText(text), hasError: true });
  }
  const changed = panel.index === null
    ? addBuyIn(tournament, { amount: amount.value, time: clockTimeText(nowMs) })
    : changeBuyIn(tournament, panel.index, amount.value);
  return leavePanel(withTournament(state, changed));
}

/**
 * "Delete this Buy-in". The delete has no confirmation (P1-Q32).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function deleteBuyInOfPanel(state) {
  const tournament = routeTournament(state);
  const { panel } = tournamentInfoViewOf(state.tournamentInfoView);
  if (!tournament || !panel || panel.kind !== PANEL_KIND.BUY_IN || panel.index === null) {
    return state;
  }
  return leavePanel(withTournament(state, removeBuyIn(tournament, panel.index)));
}

// ---- End, prize, and result (P03-M) ------------------------------------------------

/**
 * "End tournament": the panel of the prize and the result (P03-M; M1-01-R21, M1-03-R2, R7).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openEndPanel(state) {
  const tournament = routeTournament(state);
  if (!tournament || !isInProgress(tournament)) {
    return state;
  }
  return withPanel(state, createInfoPanel(PANEL_KIND.END));
}

/**
 * Opens P03 of the tournament in progress with the panel of the end. The
 * question "You are out of chips" and the strip "Chips 0" use it ("End tournament", M1-01-R12).
 * P03 is not a tool page: a text of the current hand becomes the current Draft (Part 2, M4-09-R8), and a text of a
 * different hand stays in its record (Part 2, section 4.3, T10).
 * @param {object} state - the state
 * @returns {object} the new state; the same state if no tournament is in progress
 */
export function openEndOfTournament(state) {
  const tournament = activeTournament(state.data);
  if (!tournament) {
    return state;
  }
  const kept = state.otherInput ? withOtherInputKept(tournament, state.otherInput) : tournament;
  const left = withTournament({ ...state, otherInput: null }, withInputAsDraft(kept));
  return openEndPanel(navigateTo(left, createRoute(PAGE_ID.TOURNAMENT_INFO, tournament.id)));
}

/**
 * A tap on the row "Prize" or "Result": the same fields as P03-M (M1-03-R3, R7).
 * During the tournament, the panel has only the prize. A result that is not recorded has no selected option.
 * @param {object} state - the state
 * @param {string} text - the prize as a text for the box
 * @returns {object} the new state
 */
export function openPrizePanel(state, text) {
  const tournament = routeTournament(state);
  if (!tournament) {
    return state;
  }
  const result = TOURNAMENT_RESULTS.includes(tournament.result) ? tournament.result : null;
  return withPanel(state, createInfoPanel(PANEL_KIND.PRIZE, { text: keptText(text), result, isFromMoney: isMoneyPanelOpen(state) }));
}

/**
 * Selects a result in the panel. The typed prize stays.
 * @param {object} state - the state
 * @param {string} result - a TOURNAMENT_RESULT value
 * @param {string} text - the typed prize
 * @returns {object} the new state; the same state if the result is not known
 */
export function selectPanelResult(state, result, text) {
  const { panel } = tournamentInfoViewOf(state.tournamentInfoView);
  if (!panel || ![PANEL_KIND.END, PANEL_KIND.PRIZE].includes(panel.kind) || !TOURNAMENT_RESULTS.includes(result)) {
    return state;
  }
  return withPanel(state, { ...panel, result, text: keptText(text) });
}

/**
 * "End tournament" of P03-M: the tournament ends with the prize and the result. An empty box records no prize.
 * The result card opens (M1-01-R21). After P02-F, the App shows P03-A (P1-Q31).
 * @param {object} state - the state
 * @param {string} text - the typed prize
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function endWithPrize(state, text, nowMs) {
  const prize = readMoney(text);
  const { panel } = tournamentInfoViewOf(state.tournamentInfoView);
  if (!panel || panel.kind !== PANEL_KIND.END) {
    return state;
  }
  if (!prize.isValid) {
    return withPanel(state, { ...panel, text: keptText(text), hasError: true });
  }
  return finishEnd(state, { prize: prize.value, result: panel.result }, nowMs);
}

/**
 * "Skip" of P03-M: the tournament ends, and the prize and the result are not recorded (M1-03-R7). The result card
 * opens, as after "End tournament".
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function endWithoutPrize(state, nowMs) {
  const { panel } = tournamentInfoViewOf(state.tournamentInfoView);
  return panel && panel.kind === PANEL_KIND.END ? finishEnd(state, { prize: null, result: null }, nowMs) : state;
}

/**
 * "Save" of the later change of the prize and the result. An empty box records no prize (M1-03-R4).
 * @param {object} state - the state
 * @param {string} text - the typed prize
 * @returns {object} the new state
 */
export function savePrize(state, text) {
  const tournament = routeTournament(state);
  const { panel } = tournamentInfoViewOf(state.tournamentInfoView);
  if (!tournament || !panel || panel.kind !== PANEL_KIND.PRIZE) {
    return state;
  }
  const prize = readMoney(text);
  if (!prize.isValid) {
    return withPanel(state, { ...panel, text: keptText(text), hasError: true });
  }
  const result = isInProgress(tournament) ? undefined : panel.result;
  return leavePanel(withTournament(state, changePrize(tournament, { prize: prize.value, result })));
}

/**
 * Closes the panel with no change (the close control, or a tap on the dark page). A panel that opened from P03-L
 * goes back to it. After the close of the end panel, the tournament is still in progress (M1-01-R21, A20).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closePanel(state) {
  return withInfoView(leavePanel(state), { endThenNew: false });
}

// ---- Open again, delete, and the entries ---------------------------------------------

/**
 * "Open again": the tournament is in progress again, and its data do not
 * change (M1-01-R5, A6). Only one tournament can be in progress (M1-01-R6).
 * @param {object} state - the state
 * @returns {object} the new state; the same state if a different tournament is in progress
 */
export function openAgain(state) {
  const tournament = routeTournament(state);
  if (!tournament || isInProgress(tournament) || activeTournament(state.data)) {
    return state;
  }
  return { ...state, data: makeCurrent(state.data, reopenTournament(tournament)), tournamentInfoView: null };
}

/**
 * "Delete tournament": the confirmation (P03-G, M1-01-R14).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openDeleteDialog(state) {
  return routeTournament(state) ? withInfoView(state, { isDeleteDialogOpen: true, panel: null }) : state;
}

/**
 * "Cancel" of the confirmation: the App deletes no data (M1-01-R14, A12).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeDeleteDialog(state) {
  return withInfoView(state, { isDeleteDialogOpen: false });
}

/**
 * "Delete" of the confirmation: the tournament and all its data go, and P02
 * shows the new list and the new summary (M1-01-R13, R14, A11).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function confirmDelete(state) {
  const tournament = routeTournament(state);
  if (!tournament) {
    return state;
  }
  return {
    ...state,
    data: deleteTournament(state.data, tournament.id),
    tournamentInfoView: null,
    otherInput: null,
    trail: [TOURNAMENT_LIST_ROUTE],
  };
}

// ---- The amount of a Re-buy (P03-I) --------------------------------------------------

/**
 * "Save" of the amount of a Re-buy when the tournament had no Buy-in (P03-I, M1-02-R6).
 * @param {object} state - the state
 * @param {string} text - the typed amount
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function saveReBuyAmount(state, text, nowMs) {
  const tournament = activeTournament(state.data);
  if (!tournament || !state.chipNotice) {
    return state;
  }
  const amount = readMoney(text);
  if (!amount.isValid || amount.isEmpty) {
    return { ...state, chipNotice: { ...state.chipNotice, hasAmountError: true } };
  }
  const changed = withReBuySnapshotDue(addBuyIn(tournament, { amount: amount.value, time: clockTimeText(nowMs) }));
  return closeQuestion({ ...state, data: replaceTournament(state.data, changed) });
}

/**
 * "Skip" of the amount of a Re-buy: the question closes, and the App records no
 * amount. The player can add the Buy-in later on P03 (M1-02-R6).
 * @param {object} state - the state, with a tournament in progress
 * @returns {object} the new state
 */
export function skipReBuyAmount(state) {
  return closeQuestion({ ...state, data: replaceTournament(state.data, withReBuySnapshotDue(state.data.tournament)) });
}

// ---- Helpers -------------------------------------------------------------------------

/**
 * Ends the tournament and opens its result card (M1-01-R21). The back control of the card shows P03 of the ended
 * tournament: the trail has no page of the quick input any more (M1-01-R23). After P02-F, the new tournament (P03-A)
 * shows, and no result card (M1-01-R6, A24).
 */
function finishEnd(state, { prize, result }, nowMs) {
  const tournament = routeTournament(state);
  const view = tournamentInfoViewOf(state.tournamentInfoView);
  if (!tournament || !isInProgress(tournament)) {
    return state;
  }
  const ended = endTournament(tournament, { prize, result, time: clockTimeText(nowMs) });
  const withEnd = withTournament(state, ended);
  if (view.endThenNew) {
    return navigateTo({ ...withEnd, trail: popRoute(withEnd.trail) }, NEW_TOURNAMENT_ROUTE);
  }
  const cardRoute = resultCardRoute(tournament.id);
  return { ...navigateTo(withEnd, cardRoute), trail: startTrail(withEnd, cardRoute) };
}

function isMoneyPanelOpen(state) {
  return tournamentInfoViewOf(state.tournamentInfoView).panel?.kind === PANEL_KIND.MONEY;
}

/** The panel closes, or P03-L shows again. */
function leavePanel(state) {
  const { panel } = tournamentInfoViewOf(state.tournamentInfoView);
  return withPanel(state, panel && panel.isFromMoney ? createInfoPanel(PANEL_KIND.MONEY) : null);
}

function closeQuestion(state) {
  return { ...state, chipNotice: null };
}

function withTournament(state, tournament) {
  return { ...state, data: replaceTournament(state.data, tournament) };
}

function withInfoView(state, changes) {
  return { ...state, tournamentInfoView: { ...tournamentInfoViewOf(state.tournamentInfoView), ...changes } };
}

function withPanel(state, panel) {
  return withInfoView(state, { panel, isDeleteDialogOpen: false });
}

/** The texts of the form, with a maximum length. The currency must be in the list. */
function keptForm(form) {
  const source = form ?? {};
  return {
    [FORM_FIELD.NAME]: keptText(source.name),
    [FORM_FIELD.DATE]: keptText(source.date),
    [FORM_FIELD.CURRENCY]: CURRENCIES.includes(source.currency) ? source.currency : CURRENCIES[0],
    [FORM_FIELD.BUY_IN]: keptText(source.buyIn),
    [FORM_FIELD.START_CHIPS]: keptText(source.startChips),
    [FORM_FIELD.ANTE_TYPE]: Object.values(ANTE_TYPE).includes(source.anteType) ? source.anteType : DEFAULT_ANTE_TYPE,
  };
}

function keptText(text) {
  return String(text ?? '').slice(0, MAX_TEXT_LENGTH);
}

/** The text of the test results for a new tournament, for example "2026-12-02 MTT NLH · Buy-in USD 500 · Starting chips 20,000". */
function startedText(tournament, values) {
  const parts = [tournament.name];
  if (values.buyIn !== null) {
    parts.push(`Buy-in ${moneyText(tournament.currency, values.buyIn)}`);
  }
  if (values.startChips !== null) {
    parts.push(`Starting chips ${values.startChips.toLocaleString('en-US')}`);
  }
  return parts.join(' · ');
}
