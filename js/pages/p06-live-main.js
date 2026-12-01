/**
 * The page P06 (现场主屏). The page keeps the content of the card POKER-13.
 * The card for P06 and P07 changes the content to the revised PRD.
 *
 * Entries: 「记一手」 and 「继续」 open P07. 「筹码」 opens P10, 「手牌」 opens P09,
 * and 「阶段回顾」 opens P12. The status bar opens P04, P05, and P10 (shell).
 */
import {
  navigateTo, openContinuationDraft, openNewDraft, registerTap, tapOneTapButton, undoOneTap,
} from '../app-state.js';
import { createRoute } from '../navigation.js';
import { RECORD_KIND } from '../tournament.js';
import { activeTournament } from '../situations.js';
import { getElement, onDataClick } from '../ui/dom.js';
import { focusShorthandBox } from '../ui/input-view.js';
import { renderLiveScreen } from '../ui/live-view.js';

const ONE_TAP_CONTROLS = Object.freeze({
  fold: RECORD_KIND.FOLD,
  skip: RECORD_KIND.SKIP,
  played: RECORD_KIND.PLAYED,
});

const ENTRY_ROUTES = Object.freeze({
  chips: createRoute('P10'),
  hands: createRoute('P09'),
  review: createRoute('P12'),
});

export const P06_PAGE = Object.freeze({
  id: 'P06',
  sectionId: 'screen-live',

  bind(context) {
    onDataClick(getElement('screen-live'), 'control', context.safely((control) => handleControl(context, control)));
  },

  render(context) {
    renderLiveScreen(activeTournament(context.getState().data));
  },
});

/** Each tap on a control of P06 is a user action. */
function handleControl(context, control) {
  if (control === 'live-back') {
    context.goBackFromPage();
    return;
  }
  const nowMs = context.now();
  const state = registerTap(context.getState(), nowMs);
  if (ONE_TAP_CONTROLS[control]) {
    context.commit(tapOneTapButton(state, ONE_TAP_CONTROLS[control], nowMs));
  } else if (control === 'undo') {
    context.commit(undoOneTap(state));
  } else if (control === 'record') {
    context.commit(openNewDraft(state, nowMs));
    focusShorthandBox(false);
  } else if (control === 'continue') {
    context.commit(openContinuationDraft(state));
    focusShorthandBox(false);
  } else if (ENTRY_ROUTES[control]) {
    context.commit(navigateTo(state, ENTRY_ROUTES[control]));
  } else {
    context.commit(state);
    context.showNotInPrototype();
  }
}
