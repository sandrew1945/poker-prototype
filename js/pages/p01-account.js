/**
 * The page P01 (Account): the drafts P01-account-v2-1 and -2 of "Poker PRD
 * Part 1", section 7.3.
 *
 * Without an account, P01 shows the sign-up (P01-A) or the sign-in (P01-C).
 * The prototype has no account server: the account is only the nickname, and
 * it stays in the browser. After the sign-up or the sign-in, P02 shows
 * (M10-01-R3). With an account, P01 is the profile (P01-B), the third entry of
 * the tab bar. "Edit" opens the edit of the nickname (P01-D).
 *
 * Each tap on a control is a user action. A key press in a box counts in its typed field.
 */
import { buildAccountModel } from '../account-model.js';
import {
  closeNicknameEdit, isAccountNetworkOn, openNicknameEdit, saveNickname, selectAccountSegment, signIn, signUp,
} from '../account-state.js';
import { goBack, registerKeyPress, registerTap } from '../app-state.js';
import { PAGE_ID } from '../page-map.js';
import { ACCOUNT_TEXT } from '../part1-labels.js';
import { ACCOUNT_SEGMENT, accountViewOf } from '../part1-views.js';
import { onDataClick } from '../ui/dom.js';
import { ACCOUNT_INPUT_ID, buildAccountPage, updateSaveAvailability } from '../ui/account-page-view.js';
import { focusInput, readInput, renderWhenChanged } from '../ui/part1-view.js';

const SECTION_ID = 'screen-account';
const SECTION_CLASS = 'screen part1-page';

/** The controls of P01. Each gets the state after the tap. */
const CONTROLS = Object.freeze({
  main: (state) =>
    accountViewOf(state.accountView).segment === ACCOUNT_SEGMENT.SIGN_IN ? signIn(state) : signUp(state, readInput(ACCOUNT_INPUT_ID.NICKNAME)),
  edit: openNicknameEdit,
  cancel: closeNicknameEdit,
  save: (state) => saveNickname(state, readInput(ACCOUNT_INPUT_ID.EDIT)),
});

export const P01_PAGE = Object.freeze({
  id: PAGE_ID.ACCOUNT,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'segment', context.safely((segment) =>
      tap(context, (state) => selectAccountSegment(state, segment, readInput(ACCOUNT_INPUT_ID.NICKNAME)))));
    section.addEventListener('input', context.safely((event) => countKeyPress(context, section, event.target)));
  },

  render(context, { isEntering }) {
    const state = context.getState();
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const model = buildAccountModel({ account: state.data.account, view: state.accountView, isNetworkOn: isAccountNetworkOn(state) });
    if (renderWhenChanged(section, model, isEntering, buildAccountPage) && accountViewOf(state.accountView).isEditing) {
      // The draft P01-D shows the keyboard of the phone.
      focusInput(ACCOUNT_INPUT_ID.EDIT);
    }
  },

  /** The back control of the edit of the nickname closes the edit (as "Cancel"). */
  back(state) {
    return accountViewOf(state.accountView).isEditing ? closeNicknameEdit(state) : goBack(state);
  },

  /** The edit of the nickname covers the tab bar with the keyboard (draft P01-D). */
  shellBars(state) {
    return { statusBar: true, tabBar: !accountViewOf(state.accountView).isEditing };
  },
});

function handleControl(context, control) {
  if (control === 'edit-back') {
    context.goBackFromPage();
    return;
  }
  if (control === 'privacy') {
    // The PRD has no text for the privacy notice (M10-01-R9, P1-Q13). The prototype shows a short message.
    tap(context, (state) => state);
    context.showToast(ACCOUNT_TEXT.PRIVACY_PROTOTYPE);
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

/** A key press in a box of P01 counts in the typed field of the box. The page does not show a new content. */
function countKeyPress(context, section, target) {
  if (target.id === ACCOUNT_INPUT_ID.EDIT) {
    updateSaveAvailability(section);
  }
  if (target.id !== ACCOUNT_INPUT_ID.NICKNAME && target.id !== ACCOUNT_INPUT_ID.EDIT) {
    return;
  }
  const state = context.getState();
  const next = registerKeyPress(state, target.id, context.now());
  if (next !== state) {
    context.commit(next);
  }
}
