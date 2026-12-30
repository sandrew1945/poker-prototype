/**
 * The page P03 (Tournament information): the drafts P03-tournament-info-v2-1
 * to -5 of "Poker PRD Part 1", section 7.3. The route has the ID of the
 * tournament, for example "#/P03/tournament-2026-11-28". The route
 * "#/P03/new" is the new tournament (P03-A, T01).
 *
 * Entries: "+ New tournament" on P02 (P03-A), the card "In progress" and a row
 * of "Ended" on P02, the back control of P06, and "End tournament" of the question "You are out of
 * chips" (P03-M). "Start tournament" and "Continue" open P06. The row "Stage review" opens P12, and "History" opens P09.
 * After the end of a tournament, P19 opens, and "Tournament review" and "Result card" open the routes of P18 and P19.
 * The page has no "Export": the export is not in the product (card POKER-47).
 *
 * P03 of a tournament in progress shows the status bar. The new tournament,
 * and an ended tournament do not show it. The edit shows it only during the tournament (drafts P03-A, P03-N, P03-O).
 * Each tap on a control is a user action. A key press in a box counts in its typed field.
 */
import { goBack, navigateTo, openHandList, registerKeyPress, registerTap } from '../app-state.js';
import { createRoute } from '../navigation.js';
import { PAGE_ID } from '../page-map.js';
import { INFO_TEXT, numberInputText } from '../part1-labels.js';
import { resultCardRoute, tournamentReviewRoute } from '../post-tournament-route.js';
import { tournamentInfoViewOf } from '../part1-views.js';
import { continueHand } from '../quick-input-state.js';
import {
  closeDeleteDialog, closeEdit, closePanel, confirmDelete, deleteBuyInOfPanel, endWithoutPrize, endWithPrize,
  isNewTournamentRoute, leaveNewTournament, openAddBuyIn, openAgain, openBuyIn, openDeleteDialog, openEdit,
  openEndPanel, openMoneyPanel, openPrizePanel, routeTournament, saveBuyIn, saveEdit, savePrize, selectAnteType,
  selectCurrency, selectPanelResult,
  startTournament, toggleCurrencyList,
} from '../tournament-info-state.js';
import { buildTournamentInfoModel, editFormOf } from '../tournament-info-model.js';
import { dateOfTime, isInProgress } from '../tournaments.js';
import { onDataClick } from '../ui/dom.js';
import { focusInput, readInput, renderWhenChanged } from '../ui/part1-view.js';
import { buildTournamentInfoPage, INFO_INPUT_ID, readInfoForm } from '../ui/tournament-info-page-view.js';

const SECTION_ID = 'screen-tournament-info';
const SECTION_CLASS = 'screen part1-page';
const INPUT_IDS = Object.freeze(Object.values(INFO_INPUT_ID));

/** The routes of the entries: P12 of a tournament in progress, and P18 and P19 of an ended tournament. */
const ENTRY_ROUTES = Object.freeze({
  'stage-review': () => createRoute(PAGE_ID.STAGE_REVIEW),
  // P18 and P19 show the data of this tournament (M6-04-R1, M6-05-R1).
  review: (tournament) => (tournament ? tournamentReviewRoute(tournament.id) : null),
  'result-card': (tournament) => (tournament ? resultCardRoute(tournament.id) : null),
});

/** The controls of P03. Each gets the state after the tap, the time of the tap, and the section. */
const CONTROLS = Object.freeze({
  continue: continueHand,
  start: (state, nowMs, section) => startTournament(state, readInfoForm(section), nowMs),
  'currency-list': (state, nowMs, section) => toggleCurrencyList(state, readInfoForm(section)),
  edit: (state) => {
    const tournament = routeTournament(state);
    return tournament ? openEdit(state, editFormOf(tournament)) : state;
  },
  'edit-cancel': closeEdit,
  'edit-save': (state, nowMs, section) => saveEdit(state, readInfoForm(section)),
  history: (state) => openHandList(state, null),
  'buy-ins': openMoneyPanel,
  'add-buy-in': openAddBuyIn,
  'buy-in-save': (state, nowMs) => saveBuyIn(state, readInput(INFO_INPUT_ID.PANEL_AMOUNT), nowMs),
  'buy-in-delete': deleteBuyInOfPanel,
  prize: (state) => {
    const tournament = routeTournament(state);
    return tournament ? openPrizePanel(state, numberInputText(tournament.prize)) : state;
  },
  end: openEndPanel,
  'end-confirm': (state, nowMs) => endWithPrize(state, readInput(INFO_INPUT_ID.PANEL_AMOUNT), nowMs),
  'end-skip': endWithoutPrize,
  'prize-save': (state) => savePrize(state, readInput(INFO_INPUT_ID.PANEL_AMOUNT)),
  'panel-close': closePanel,
  delete: openDeleteDialog,
  'delete-confirm': confirmDelete,
  'delete-cancel': closeDeleteDialog,
});

export const P03_PAGE = Object.freeze({
  id: PAGE_ID.TOURNAMENT_INFO,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    onDataClick(section, 'control', context.safely((control) => handleControl(context, section, control)));
    onDataClick(section, 'currency', context.safely((currency) =>
      tap(context, (state) => selectCurrency(state, currency, readInfoForm(section)))));
    onDataClick(section, 'anteType', context.safely((anteType) =>
      tap(context, (state) => selectAnteType(state, anteType, readInfoForm(section)))));
    onDataClick(section, 'buyIn', context.safely((index) => tap(context, (state) => openBuyInRow(state, Number(index)))));
    onDataClick(section, 'result', context.safely((result) =>
      tap(context, (state) => selectPanelResult(state, result, readInput(INFO_INPUT_ID.PANEL_AMOUNT)))));
    section.addEventListener('click', context.safely((event) => closeOnDarkPage(context, event)));
    section.addEventListener('input', context.safely((event) => countKeyPress(context, event.target)));
  },

  render(context, { isEntering }) {
    const state = context.getState();
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const model = buildTournamentInfoModel({
      data: state.data,
      tournament: routeTournament(state),
      isNew: isNewTournamentRoute(state),
      view: state.tournamentInfoView,
      today: dateOfTime(context.now()),
    });
    if (!model) {
      return;
    }
    const isNewContent = renderWhenChanged(section, model, isEntering, buildTournamentInfoPage);
    if (isNewContent && model.panel) {
      // The drafts P03-D and P03-M show the number pad of the phone. P03-L has no box.
      focusInput(INFO_INPUT_ID.PANEL_AMOUNT);
    }
  },

  leave() {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  },

  /**
   * The back control: the new tournament stops the task T01; the edit, a panel,
   * and the confirmation close first. Else the page before P03 shows.
   */
  back(state, nowMs) {
    if (isNewTournamentRoute(state)) {
      return leaveNewTournament(state, nowMs);
    }
    const view = tournamentInfoViewOf(state.tournamentInfoView);
    if (view.isEditing) {
      return closeEdit(state);
    }
    if (view.panel) {
      return closePanel(state);
    }
    return view.isDeleteDialogOpen ? closeDeleteDialog(state) : goBack(state);
  },

  /** Only P03 of the tournament in progress shows the status bar, also during the edit (drafts P03-J to P03-O). */
  shellBars(state) {
    const tournament = routeTournament(state);
    return { statusBar: Boolean(tournament) && isInProgress(tournament), tabBar: true };
  },
});

function handleControl(context, section, control) {
  if (control === 'page-back' || control === 'edit-back') {
    context.goBackFromPage();
    return;
  }
  if (ENTRY_ROUTES[control]) {
    tap(context, (state) => {
      const route = ENTRY_ROUTES[control](routeTournament(state));
      return route ? navigateTo(state, route) : state;
    });
    return;
  }
  if (control === 'open-again') {
    tapOpenAgain(context);
    return;
  }
  const transition = CONTROLS[control];
  if (transition) {
    tap(context, (state, nowMs) => transition(state, nowMs, section));
  }
}

/** Runs a transition after the tap counts as a user action. */
function tap(context, transition) {
  const nowMs = context.now();
  context.commit(transition(registerTap(context.getState(), nowMs), nowMs));
}

/** "Open again" with a different tournament in progress: the App shows why nothing changed (M1-01-R6). */
function tapOpenAgain(context) {
  const nowMs = context.now();
  const tapped = registerTap(context.getState(), nowMs);
  const opened = openAgain(tapped);
  context.commit(opened);
  if (opened === tapped) {
    context.showToast(INFO_TEXT.ONLY_ONE_IN_PROGRESS);
  }
}

function openBuyInRow(state, index) {
  const tournament = routeTournament(state);
  const buyIn = tournament ? tournament.buyIns[index] : null;
  return buyIn ? openBuyIn(state, index, numberInputText(buyIn.amount)) : state;
}

/** A tap on the dark page outside a panel closes it, as the close control does. */
function closeOnDarkPage(context, event) {
  if (event.target.dataset && event.target.dataset.layer === 'panel-close') {
    tap(context, closePanel);
  }
}

/** A key press in a box of P03 counts in the typed field of the box. The page does not show a new content. */
function countKeyPress(context, target) {
  if (!INPUT_IDS.includes(target.id)) {
    return;
  }
  const state = context.getState();
  const next = registerKeyPress(state, target.id, context.now());
  if (next !== state) {
    context.commit(next);
  }
}
