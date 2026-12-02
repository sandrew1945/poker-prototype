/**
 * The page P06 (On-site main screen): the drafts P06-live-main-v2-1 to -3 of
 * "Poker PRD Part 2", section 4.4.
 *
 * Entries: "Record hand", "Continue", and a Draft in the last records open P07.
 * A different record opens P08. "Chips" and "Record chips" open P10, "Hands"
 * opens P09, "Complete" opens the segment "To complete" of P09, and
 * "Stage review" opens P12. The status bar opens P04, P05, and P10 (shell).
 */
import {
  closeCardKeys, navigateTo, openContinuationDraft, openLastRecord, openNewDraft, pressCardKey, readCondition,
  registerTap, tapOneTapButton, toggleCardKeys, undoOneTap,
} from '../app-state.js';
import { CONDITION_ID, NETWORK } from '../conditions.js';
import { createRoute } from '../navigation.js';
import { PAGE_ID } from '../page-map.js';
import { activeTournament } from '../situations.js';
import { RECORD_KIND } from '../tournament.js';
import { getElement, onDataClick } from '../ui/dom.js';
import { onKeyPress } from '../ui/key-press.js';
import { buildCardKeys, renderLiveScreen } from '../ui/live-view.js';

/** The parameter of the route of P09 for its segment "To complete". The card for P09 reads it. */
export const TO_COMPLETE_SEGMENT = 'to-complete';

const ONE_TAP_CONTROLS = Object.freeze({
  fold: RECORD_KIND.FOLD,
  skip: RECORD_KIND.SKIP,
});

const ENTRY_ROUTES = Object.freeze({
  chips: createRoute(PAGE_ID.CHIPS),
  'record-chips': createRoute(PAGE_ID.CHIPS),
  hands: createRoute(PAGE_ID.HAND_LIST),
  complete: createRoute(PAGE_ID.HAND_LIST, TO_COMPLETE_SEGMENT),
  review: createRoute(PAGE_ID.STAGE_REVIEW),
});

export const P06_PAGE = Object.freeze({
  id: PAGE_ID.LIVE_MAIN,
  sectionId: 'screen-live',

  bind(context) {
    const section = getElement('screen-live');
    buildCardKeys();
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'record', context.safely((handNumber) => handleRecordTap(context, Number(handNumber))));
    onKeyPress(getElement('card-keys'), 'cardKey', context.safely((keyId) => handleCardKey(context, keyId)));
  },

  render(context) {
    const state = context.getState();
    const isNetworkOn = readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON;
    renderLiveScreen(activeTournament(state.data), { isNetworkOn });
  },
});

/** Each tap on a control of P06 is a user action. A tap on a different control closes the card keys. */
function handleControl(context, control) {
  if (control === 'live-back') {
    context.goBackFromPage();
    return;
  }
  const nowMs = context.now();
  const state = registerTap(context.getState(), nowMs);
  if (ONE_TAP_CONTROLS[control]) {
    context.commit(tapOneTapButton(state, ONE_TAP_CONTROLS[control], nowMs));
  } else if (control === 'add-cards') {
    context.commit(toggleCardKeys(state));
  } else if (control === 'undo') {
    context.commit(undoOneTap(state));
  } else if (control === 'record') {
    context.commit(openNewDraft(state, nowMs));
  } else if (control === 'continue') {
    context.commit(openContinuationDraft(state, nowMs));
  } else if (ENTRY_ROUTES[control]) {
    context.commit(navigateTo(state, ENTRY_ROUTES[control]));
  } else {
    context.commit(closeCardKeys(state));
    context.showNotInPrototype();
  }
}

/** A tap on a row of the last records is a user action (M4-04-R12). */
function handleRecordTap(context, handNumber) {
  const nowMs = context.now();
  context.commit(openLastRecord(registerTap(context.getState(), nowMs), handNumber, nowMs));
}

/** A card key is a key press in the typed field of the card keys, not a tap (M4-04-A9). */
function handleCardKey(context, keyId) {
  context.commit(pressCardKey(context.getState(), keyId, context.now()));
}
