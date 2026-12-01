/**
 * The page P07 (手牌录入). The page keeps the content of the card POKER-13.
 * The card for P06 and P07 changes the content to the revised PRD.
 *
 * The back control of the page and of the browser leaves the page with the
 * interruption rule: the input becomes a pending hand (leaveDraft).
 */
import {
  countSystemKeyPress, leaveDraft, pressDraftKey, registerTap, saveDraft, syncDraftText, toggleImportant,
  toggleSystemKeyboard,
} from '../app-state.js';
import { activeTournament } from '../situations.js';
import { getElement, onDataClick } from '../ui/dom.js';
import { focusShorthandBox, getShorthandBox, readSelection, renderInputScreen, showEntry } from '../ui/input-view.js';

const KEY_FEEDBACK_MS = 120;

export const P07_PAGE = Object.freeze({
  id: 'P07',
  sectionId: 'screen-input',

  bind(context) {
    onDataClick(getElement('screen-input'), 'control', context.safely((control) => handleControl(context, control)));
    bindKeyboard(context);
  },

  render(context, { isEntering }) {
    const state = context.getState();
    renderInputScreen(state.draft, activeTournament(state.data));
    if (isEntering) {
      showEntry(state.draft);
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
  } else if (control === 'important') {
    context.commit(toggleImportant(state));
    focusShorthandBox(context.getState().draft.usesSystemKeyboard);
  } else if (control === 'abc') {
    context.commit(toggleSystemKeyboard(state));
    focusShorthandBox(context.getState().draft.usesSystemKeyboard);
  } else {
    context.commit(state);
    context.showNotInPrototype();
  }
}

/**
 * The keys act at the touch start. The default action is stopped, so the
 * shorthand box keeps the input focus and the caret, and the system keyboard
 * does not open. Fast taps with two thumbs are not lost.
 */
function bindKeyboard(context) {
  const keyboard = getElement('poker-keyboard');
  const onKeyDown = context.safely((event) => {
    const keyButton = event.target.closest('[data-key]');
    if (!keyButton || !context.getState().draft) {
      return;
    }
    event.preventDefault();
    if (event.type === 'mousedown' && event.button !== 0) {
      return;
    }
    showKeyFeedback(keyButton);
    pressKeyButton(context, keyButton.dataset.key);
  });
  keyboard.addEventListener('touchstart', onKeyDown, { passive: false });
  keyboard.addEventListener('mousedown', onKeyDown);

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
  const box = getShorthandBox();
  const selection = document.activeElement === box ? readSelection() : null;
  context.commit(pressDraftKey(context.getState(), keyId, selection, context.now()));
  showEntry(context.getState().draft);
  if (document.activeElement !== box) {
    focusShorthandBox(context.getState().draft.usesSystemKeyboard);
  }
}

function showKeyFeedback(keyButton) {
  keyButton.classList.add('is-pressed');
  window.setTimeout(() => keyButton.classList.remove('is-pressed'), KEY_FEEDBACK_MS);
}
