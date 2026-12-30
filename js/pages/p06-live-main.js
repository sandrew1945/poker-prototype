/**
 * The page P06 (Quick input): the drafts P06-quick-input-v2-1 to -6 of "Poker PRD Part 2", section 4.4. It is the
 * page of the on-site use: the poker keyboard is always open, and the player records one hand after the other.
 *
 * Entries: "Continue" on P02 and P03, "Start tournament", and "Back to quick input" on P11 and P12. The route
 * "#/P06/22" shows a hand of the history ("Complete" or "Edit text" on P08), and "#/P06/past-hand" shows a missed hand
 * ("Add a past hand" on P09).
 *
 * "History" opens P09, "Check" opens P08, and the status bar opens P04, P05, and P10 (shell). These pages do not end the
 * hand (M4-09-R12). The back control of the page and of the browser opens P03 and ends a hand with a text (M4-09-R8).
 */
import { navigateTo, openHandList, readCondition, registerTap } from '../app-state.js';
import { buildChipNoticeModel } from '../chips-model.js';
import { CONDITION_ID, NETWORK } from '../conditions.js';
import { createRoute } from '../navigation.js';
import { PAGE_ID } from '../page-map.js';
import { lastHandOf } from '../quick-input.js';
import { ACTION_KEY, buildQuickInputModel } from '../quick-input-model.js';
import {
  closeCardKeys, countSystemKeyPress, isOtherHandShown, leaveQuickInput, openCardKeys, pressCardKey, pressInputKey,
  saveAndNext, saveOtherHand, selectPastHandAnchor, shownInputOf, syncInputText, tapFold, toggleInputTag,
  togglePastHandPicker, toggleSystemKeyboard, toggleTagPanel, undoFold,
} from '../quick-input-state.js';
import { quickInputStrip } from '../quick-strip.js';
import { activeTournament } from '../situations.js';
import { getElement, onDataClick } from '../ui/dom.js';
import { buildRoleKeys, focusShorthandBox, getShorthandBox, readSelection, showEntry } from '../ui/input-view.js';
import { onKeyPress } from '../ui/key-press.js';
import { buildCardKeys, renderQuickInputPage } from '../ui/live-view.js';

const TAG_LAYER = 'tags-close';

/** The controls of the page. Each gets the state after the tap and the time of the tap. */
const CONTROLS = Object.freeze({
  [ACTION_KEY.FOLD]: tapFold,
  [ACTION_KEY.SAVE_NEXT]: saveAndNext,
  [ACTION_KEY.SAVE]: saveOtherHand,
  undo: undoFold,
  'add-cards': openCardKeys,
  'card-keys-done': closeCardKeys,
  check: openLastHand,
  history: (state) => openHandList(state, null),
  tags: toggleTagPanel,
  abc: toggleSystemKeyboard,
  'poker-keys': toggleSystemKeyboard,
  'change-anchor': togglePastHandPicker,
  'close-picker': togglePastHandPicker,
});

/** True while a panel or a dialog covers the box. The input focus comes back when it closes. */
let isBoxCovered = false;

export const P06_PAGE = Object.freeze({
  id: PAGE_ID.LIVE_MAIN,
  sectionId: 'screen-live',

  bind(context) {
    const section = getElement('screen-live');
    buildCardKeys();
    buildRoleKeys();
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'tag', context.safely((tagId) => tap(context, (state) => toggleInputTag(state, tagId))));
    onDataClick(section, 'anchor', context.safely((recordId) =>
      tap(context, (state) => selectPastHandAnchor(state, Number(recordId)))));
    getElement('tag-panel').addEventListener('click', context.safely((event) => closeOnDarkPage(context, event)));
    // A card key is a key press in the typed field of the card keys, not a tap (M4-04-A9).
    onKeyPress(getElement('card-keys'), 'cardKey', context.safely((keyId) =>
      context.commit(pressCardKey(context.getState(), keyId, context.now()))));
    bindKeyboard(context);
  },

  render(context, { isEntering }) {
    const state = context.getState();
    const input = shownInputOf(state);
    renderQuickInputPage(buildQuickInputModel(activeTournament(state.data), isOtherHandShown(state) ? input : null));
    if (isEntering || getShorthandBox().value !== input.text) {
      showEntry(input);
    }
    updateFocus(state, input, isEntering);
  },

  leave() {
    getShorthandBox().blur();
  },

  /** The transition of the back control. */
  back: leaveQuickInput,

  /** The one strip below the status bar (M4-01-R12). The shell shows it and keeps its countdown current. */
  strip(state, nowMs) {
    const tournament = activeTournament(state.data);
    const chipNotice = buildChipNoticeModel(tournament, state.chipNotice);
    return quickInputStrip({
      tournament,
      input: shownInputOf(state),
      isOtherHand: isOtherHandShown(state),
      nowMs,
      isNetworkOn: readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON,
      snapshotLines: chipNotice ? chipNotice.lines : null,
    });
  },
});

function handleControl(context, control) {
  if (control === 'live-back') {
    context.goBackFromPage();
  } else if (CONTROLS[control]) {
    tap(context, CONTROLS[control]);
  }
}

/** Each tap on a control of the page is a user action. */
function tap(context, transition) {
  const nowMs = context.now();
  context.commit(transition(registerTap(context.getState(), nowMs), nowMs));
}

/** "Check" opens the standard record of the last hand (P06-C22, O9). */
function openLastHand(state) {
  return navigateTo(state, createRoute(PAGE_ID.HAND_DETAIL, lastHandOf(state.data.tournament).id));
}

/** A tap on the dark page above the tag panel closes it, as "Done" does. */
function closeOnDarkPage(context, event) {
  if (event.target.dataset && event.target.dataset.layer === TAG_LAYER) {
    tap(context, toggleTagPanel);
  }
}

function bindKeyboard(context) {
  onKeyPress(getElement('poker-keyboard'), 'key', context.safely((keyId) => pressKeyButton(context, keyId)));

  const box = getShorthandBox();
  box.addEventListener(
    'beforeinput',
    context.safely(() => context.commit(countSystemKeyPress(context.getState(), context.now()))),
  );
  box.addEventListener(
    'input',
    context.safely(() => context.commit(syncInputText(context.getState(), box.value, box.selectionStart, context.now()))),
  );
}

function pressKeyButton(context, keyId) {
  const selection = document.activeElement === getShorthandBox() ? readSelection() : null;
  context.commit(pressInputKey(context.getState(), keyId, selection, context.now()));
  showEntry(shownInputOf(context.getState()));
}

/**
 * The box is always in the input state (M4-01-R2). With the poker keyboard, the box gets the focus back after each tap.
 * The system keyboard opens again only when the page or a panel gives the box back, because the player can close it.
 */
function updateFocus(state, input, isEntering) {
  const box = getShorthandBox();
  const wasCovered = isBoxCovered;
  isBoxCovered = input.isTagPanelOpen || Boolean(input.pastHand && input.pastHand.isPickerOpen)
    || Boolean(state.chipNotice && state.chipNotice.isDialogOpen);
  if (isBoxCovered) {
    box.blur();
    return;
  }
  const hasPokerKeyboard = !input.usesSystemKeyboard;
  const isKeyboardNew = (box.getAttribute('inputmode') === 'none') !== hasPokerKeyboard;
  if (isEntering || wasCovered || isKeyboardNew || (hasPokerKeyboard && document.activeElement !== box)) {
    focusShorthandBox(input.usesSystemKeyboard);
  }
}
