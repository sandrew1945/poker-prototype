/**
 * The page P02 (Tournament list): the drafts P02-tournament-list-v2-1 and -2
 * of "Poker PRD Part 1", section 7.3. P02 is the home page of the App and the
 * first entry of the tab bar.
 *
 * Entries: "Continue" opens P06 with the current Draft or the current hand (M4-09-R15). A tap on the card "In progress"
 * or on a row of "Ended" opens P03 of that tournament. "+ New tournament"
 * opens P03-A (T01, step 1), or first the question P02-F. The period changes
 * only the summary (M1-04-R10).
 *
 * Each tap on a control is a user action. A key press in a box counts in its typed field.
 */
import { registerKeyPress, registerTap } from '../app-state.js';
import { PAGE_ID } from '../page-map.js';
import { continueHand } from '../quick-input-state.js';
import {
  applyPeriod, cancelSecondTournament, closePeriodSheet, endAndStartNew, openPeriodSheet,
  openTournament, selectPeriodOption, tapNewTournament,
} from '../tournament-list-state.js';
import { buildTournamentListModel } from '../tournament-list-model.js';
import { onDataClick } from '../ui/dom.js';
import { readInput, renderWhenChanged } from '../ui/part1-view.js';
import { buildTournamentListPage, PERIOD_INPUT_ID } from '../ui/tournament-list-page-view.js';

const SECTION_ID = 'screen-tournaments';
const SECTION_CLASS = 'screen part1-page';

/** The controls of P02. Each gets the state after the tap and the time of the tap. */
const CONTROLS = Object.freeze({
  continue: continueHand,
  new: tapNewTournament,
  period: openPeriodSheet,
  'period-close': closePeriodSheet,
  apply: (state) => applyPeriod(state, readPeriodTexts()),
  'end-and-new': endAndStartNew,
  'second-cancel': cancelSecondTournament,
});

export const P02_PAGE = Object.freeze({
  id: PAGE_ID.TOURNAMENTS,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    onDataClick(section, 'control', context.safely((control) => tapControl(context, CONTROLS[control])));
    onDataClick(section, 'tournament', context.safely((tournamentId) =>
      tapControl(context, (state) => openTournament(state, tournamentId))));
    onDataClick(section, 'option', context.safely((option) =>
      tapControl(context, (state) => selectPeriodOption(state, option, readPeriodTexts()))));
    section.addEventListener('click', context.safely((event) => closeOnDarkPage(context, event)));
    section.addEventListener('input', context.safely((event) => countKeyPress(context, event.target)));
  },

  render(context, { isEntering }) {
    const state = context.getState();
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const model = buildTournamentListModel({ data: state.data, view: state.tournamentListView });
    renderWhenChanged(section, model, isEntering, buildTournamentListPage);
  },
});

/** Runs a transition after the tap counts as a user action. */
function tapControl(context, transition) {
  if (!transition) {
    return;
  }
  const nowMs = context.now();
  context.commit(transition(registerTap(context.getState(), nowMs), nowMs));
}

/** A tap on the dark page outside the selection of the period closes it, as the close control does. */
function closeOnDarkPage(context, event) {
  if (event.target.dataset && event.target.dataset.layer === 'period-close') {
    tapControl(context, closePeriodSheet);
  }
}

/** A key press in a date box counts in the typed field of the box. The page does not show a new content. */
function countKeyPress(context, target) {
  if (target.id !== PERIOD_INPUT_ID.FROM && target.id !== PERIOD_INPUT_ID.TO) {
    return;
  }
  const state = context.getState();
  const next = registerKeyPress(state, target.id, context.now());
  if (next !== state) {
    context.commit(next);
  }
}

function readPeriodTexts() {
  return { fromText: readInput(PERIOD_INPUT_ID.FROM), toText: readInput(PERIOD_INPUT_ID.TO) };
}
