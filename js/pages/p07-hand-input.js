/**
 * The App does not use this file (card POKER-66): the quick input page (p06-live-main.js) has the input of P07, and
 * pages/index.js does not import this page. The file stays in the repository. It uses the new names of the
 * transitions, so it still loads. Its section "screen-input" is not in index.html.
 *
 * The page P07 (Hand input): the drafts P07-hand-input-v2-1 to -4 of "Poker
 * PRD Part 2", section 4.4.
 *
 * The back control of the page and of the browser leaves the page with the
 * interruption rule: an input that is not empty becomes a Draft (leaveQuickInput).
 */
import { registerTap } from '../app-state.js';
import { buildQuickInputModel } from '../quick-input-model.js';
import {
  countSystemKeyPress, leaveQuickInput, pressInputKey, saveOtherHand, selectPastHandAnchor, syncInputText,
  toggleInputTag, togglePastHandPicker, toggleSystemKeyboard,
} from '../quick-input-state.js';
import { activeTournament } from '../situations.js';
import { TAG_ID } from '../tags.js';
import { getElement, onDataClick } from '../ui/dom.js';
import {
  focusShorthandBox, getShorthandBox, readSelection, renderInput, showEntry,
} from '../ui/input-view.js';
import { onKeyPress } from '../ui/key-press.js';

/** The controls that change the draft and keep the input focus in the shorthand box. */
const DRAFT_CONTROLS = Object.freeze({
  'key-hand': (state) => toggleInputTag(state, TAG_ID.KEY_HAND),
  abc: toggleSystemKeyboard,
  'poker-keys': toggleSystemKeyboard,
  'change-anchor': togglePastHandPicker,
  'close-picker': togglePastHandPicker,
});

export const P07_PAGE = Object.freeze({
  id: 'P07',
  sectionId: 'screen-input',

  bind(context) {
    const section = getElement('screen-input');
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'anchor', context.safely((recordId) => handleAnchorTap(context, Number(recordId))));
    bindKeyboard(context);
  },

  render(context, { isEntering }) {
    const state = context.getState();
    renderInput(buildQuickInputModel(activeTournament(state.data), state.otherInput));
    if (isEntering) {
      showEntry(state.otherInput);
      // P07 opens in the input state, with the poker keyboard (M4-01-R2).
      focusInput(state.otherInput);
    }
  },

  leave() {
    getShorthandBox().blur();
  },

  /** The transition of the back control. */
  back: leaveQuickInput,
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
    context.commit(saveOtherHand(state, nowMs));
  } else if (DRAFT_CONTROLS[control]) {
    context.commit(DRAFT_CONTROLS[control](state));
    focusInput(context.getState().otherInput);
  } else {
    context.commit(state);
    context.showNotInPrototype();
  }
}

/** A tap on a record of the list of a past hand selects it and closes the list (P07-J). */
function handleAnchorTap(context, recordId) {
  const nowMs = context.now();
  context.commit(selectPastHandAnchor(registerTap(context.getState(), nowMs), recordId));
  focusInput(context.getState().otherInput);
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
    context.safely(() => context.commit(syncInputText(context.getState(), box.value, box.selectionStart, context.now()))),
  );
}

function pressKeyButton(context, keyId) {
  if (!context.getState().otherInput) {
    return;
  }
  const box = getShorthandBox();
  const selection = document.activeElement === box ? readSelection() : null;
  context.commit(pressInputKey(context.getState(), keyId, selection, context.now()));
  showEntry(context.getState().otherInput);
  if (document.activeElement !== box) {
    focusShorthandBox(context.getState().otherInput.usesSystemKeyboard);
  }
}
