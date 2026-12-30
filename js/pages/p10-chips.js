/**
 * The page P10 (Chips): the drafts P10-chips-v2-1 to -5 of "Poker PRD Part 2",
 * section 4.4, and the save-failed notice SF-2 of "Poker PRD Part 3".
 *
 * Entries: the chip zone of the status bar (M5-01-R2), a "Re-buy" with a balance
 * of 0 (M5-01-R16), and "Record chips" on P12. The page opens with the balance of
 * now, "Correct the balance" in the input state, and the number pad (M5-01-R3,
 * M5-05-R9). "Save snapshot" goes back to the page before P10.
 *
 * Each tap on a control is a user action. A key of the number pad is a key
 * press in the typed field: the key acts at the touch start, as the keys of P06.
 */
import { registerTap } from '../app-state.js';
import {
  closeSnapshotEdit, deleteSnapshotInEdit, leaveChips, openPendingHand, openSnapshotEdit, pressChipsKey, saveSnapshot,
  saveSnapshotEdit, showChipsInput, showChipsReview,
} from '../chips-state.js';
import { buildChipsModel } from '../chips-model.js';
import { PAGE_ID } from '../page-map.js';
import { buildChipsFrame, renderChipsPage } from '../ui/chips-page-view.js';
import { onDataClick } from '../ui/dom.js';
import { onKeyPress } from '../ui/key-press.js';

const SECTION_ID = 'screen-chips';
const SECTION_CLASS = 'screen screen-chips';

/** The controls of P10 and their transitions. Each gets the state after the tap and the time of the tap. */
const CONTROLS = Object.freeze({
  'save-snapshot': saveSnapshot,
  'show-review': showChipsReview,
  'record-chips': showChipsInput,
  'edit-close': closeSnapshotEdit,
  'edit-save': saveSnapshotEdit,
  'edit-delete': deleteSnapshotInEdit,
});

export const P10_PAGE = Object.freeze({
  id: PAGE_ID.CHIPS,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    buildChipsFrame(section);
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'snapshotEdit', context.safely((index) => tap(context, (state) => openSnapshotEdit(state, Number(index)))));
    onDataClick(section, 'pendingHand', context.safely((recordId) => tap(context, (state) => openPendingHand(state, Number(recordId)))));
    onKeyPress(section, 'chipsKey', context.safely((keyId) => context.commit(pressChipsKey(context.getState(), keyId, context.now()))));
    bindLayer(context, section);
  },

  render(context, { isEntering }) {
    const state = context.getState();
    const tournament = state.data ? state.data.tournament : null;
    if (!tournament) {
      return;
    }
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const review = section.querySelector('#chips-review-part');
    const scrollTop = review.scrollTop;
    const wasReviewShown = !review.hidden;
    renderChipsPage(section, buildChipsModel(tournament, state.chipsInput));
    review.scrollTop = isEntering || !wasReviewShown ? 0 : scrollTop;
  },

  /** The transition of the back control: no snapshot; a typed value stays (M5-01-R10). */
  back: leaveChips,
});

function handleControl(context, control) {
  if (control === 'chips-back') {
    context.goBackFromPage();
    return;
  }
  const transition = CONTROLS[control];
  if (transition) {
    tap(context, transition);
  }
}

/** Runs a transition after the tap counts as a user action. */
function tap(context, transition) {
  const nowMs = context.now();
  context.commit(transition(registerTap(context.getState(), nowMs), nowMs));
}

/** A tap on the dark page outside the edit panel closes it, as the close control does. */
function bindLayer(context, section) {
  const layer = section.querySelector('#chips-layer');
  layer.addEventListener(
    'click',
    context.safely((event) => {
      if (event.target === layer) {
        tap(context, closeSnapshotEdit);
      }
    }),
  );
}
