/**
 * The page P07 (Hand input): the drafts P07-hand-input-v2-1 to -4 of "Poker
 * PRD Part 2", section 4.4.
 *
 * The back control of the page and of the browser leaves the page with the
 * interruption rule: an input that is not empty becomes a Draft (leaveDraft).
 */
import {
  countSystemKeyPress, leaveDraft, pressDraftKey, registerTap, saveDraft, selectPastHandAnchor, syncDraftText,
  toggleImportant, togglePastHandPicker, toggleSystemKeyboard,
} from '../app-state.js';
import { PAGE_ID } from '../page-map.js';
import { activeTournament } from '../situations.js';
import { getElement, onDataClick } from '../ui/dom.js';
import {
  focusShorthandBox, getShorthandBox, readSelection, renderInputScreen, showEntry,
} from '../ui/input-view.js';
import { onKeyPress } from '../ui/key-press.js';

/** The controls that change the draft and keep the input focus in the shorthand box. */
const DRAFT_CONTROLS = Object.freeze({
  important: toggleImportant,
  abc: toggleSystemKeyboard,
  'poker-keys': toggleSystemKeyboard,
  'change-anchor': togglePastHandPicker,
  'close-picker': togglePastHandPicker,
});

export const P07_PAGE = Object.freeze({
  id: PAGE_ID.HAND_INPUT,
  sectionId: 'screen-input',

  bind(context) {
    const section = getElement('screen-input');
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'anchor', context.safely((handNumber) => handleAnchorTap(context, Number(handNumber))));
    bindKeyboard(context);
  },

  render(context, { isEntering }) {
    const state = context.getState();
    renderInputScreen(state.draft, activeTournament(state.data));
    if (isEntering) {
      showEntry(state.draft);
      // P07 opens in the input state, with the poker keyboard (M4-01-R2).
      focusInput(state.draft);
    }
  },

  leave() {
    getShorthandBox().blur();
  },

  /** The transition of the back control. */
  back: leaveDraft,
});

/** Each tap on a control of P07 is a user action. */
function handleControl(context, control) {
  if (control === 'input-back') {
    context.goBackFromPage();
    return;
  }
  const nowMs = context.now();
  const state = registerTap(context.getState(), nowMs);
  if (control === 'save') {
    context.commit(saveDraft(state, nowMs));
  } else if (DRAFT_CONTROLS[control]) {
    context.commit(DRAFT_CONTROLS[control](state));
    focusInput(context.getState().draft);
  } else {
    context.commit(state);
    context.showNotInPrototype();
  }
}

/** A tap on a record of the list of a past hand selects it and closes the list (P07-J). */
function handleAnchorTap(context, handNumber) {
  const nowMs = context.now();
  context.commit(selectPastHandAnchor(registerTap(context.getState(), nowMs), handNumber));
  focusInput(context.getState().draft);
}

/** While the record list of a past hand shows, the shorthand box has no focus. */
function focusInput(draft) {
  if (!draft) {
    return;
  }
  if (draft.pastHand && draft.pastHand.isPickerOpen) {
    getShorthandBox().blur();
    return;
  }
  focusShorthandBox(draft.usesSystemKeyboard);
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
    context.safely(() => context.commit(syncDraftText(context.getState(), box.value, box.selectionStart))),
  );
}

function pressKeyButton(context, keyId) {
  if (!context.getState().draft) {
    return;
  }
  const box = getShorthandBox();
  const selection = document.activeElement === box ? readSelection() : null;
  context.commit(pressDraftKey(context.getState(), keyId, selection, context.now()));
  showEntry(context.getState().draft);
  if (document.activeElement !== box) {
    focusShorthandBox(context.getState().draft.usesSystemKeyboard);
  }
}
