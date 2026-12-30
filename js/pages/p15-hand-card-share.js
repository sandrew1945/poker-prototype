/**
 * The page P15 (Hand card and share): the drafts P15-card-share-v2-1 to -10 of "Poker PRD Part 3", section 5.3. It has two
 * pages (share-route.js): "Send to friend" ("#/P15/19") and "Share outside" ("#/P15/19-outside"). The route has the internal
 * number of the hand. It is an on-site page: it shows the status bar while a tournament is in progress.
 *
 * Entries: "Send to friend" and "Share outside" on P08 (after the pop-up
 * "Missing information" of P08-V, if necessary) and a hand of "Recent hands" after "+ Hand" on P14.
 *
 * Each tap on a control of the App is a user action. A key press in the box
 * of the note counts in its typed field. A tap on the example of the system
 * share sheet (P15-K) is not a user action of the App: the system screen is
 * not a part of the App (card POKER-35, measurement).
 */
import { registerTap } from '../app-state.js';
import { PAGE_ID } from '../page-map.js';
import { buildSharePageModel } from '../share-model.js';
import {
  closeShareSheet, confirmStopSharing, leaveSharePage, openAddFriend, openAllFriends, openFieldsSheet, openSharePage,
  openStopConfirm, pageNoteOf, selectFriend, sendHandCard, shareOutside, shareToTarget, toggleField, typeNote,
} from '../share-state.js';
import { openShareSheetOf, SHARE_SHEET } from '../share-view.js';
import { onDataClick } from '../ui/dom.js';
import { readInput, renderWhenChanged } from '../ui/part1-view.js';
import { buildSharePage, NOTE_INPUT_ID, SHARE_BODY_ID, SHARE_CONTROL } from '../ui/share-page-view.js';

const SECTION_ID = 'screen-share';
const SECTION_CLASS = 'screen screen-social screen-share';

/** The characters and the length of the ID of a new share link. Nobody can guess the ID (M7-06-R7). */
const LINK_ID_CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const LINK_ID_LENGTH = 6;

/** The controls of the App on P15. Each gets the state after the tap and the time of the tap. */
const APP_CONTROLS = Object.freeze({
  [SHARE_CONTROL.EDIT]: openFieldsSheet,
  [SHARE_CONTROL.ALL_FRIENDS]: openAllFriends,
  [SHARE_CONTROL.ADD_FRIEND]: openAddFriend,
  [SHARE_CONTROL.SEND]: (state, nowMs) => sendHandCard(state, readInput(NOTE_INPUT_ID), nowMs),
  [SHARE_CONTROL.STOP]: openStopConfirm,
  [SHARE_CONTROL.SHEET_DONE]: closeShareSheet,
  [SHARE_CONTROL.SHEET_CLOSE]: closeShareSheet,
  [SHARE_CONTROL.STOP_CONFIRM]: confirmStopSharing,
});

/** The controls that are not user actions of the App: the example of the system share sheet, and the tool of the prototype. */
const SYSTEM_CONTROLS = Object.freeze({
  [SHARE_CONTROL.SYSTEM_CLOSE]: closeShareSheet,
  [SHARE_CONTROL.OPEN_PAGE]: openSharePage,
});

export const P15_PAGE = Object.freeze({
  id: PAGE_ID.HAND_CARD_SHARE,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const onTap = (transition) => context.safely((value) => tap(context, (state, nowMs) => transition(state, value, nowMs)));
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'friend', onTap(selectFriend));
    onDataClick(section, 'pickFriend', onTap(selectFriend));
    onDataClick(section, 'field', onTap(toggleField));
    // The three methods of "Share outside", and "Retry" of the same method (M7-05-R1, R12).
    onDataClick(section, 'shareMethod', onTap((state, method, nowMs) => shareOutside(state, { method, linkId: newLinkId() }, nowMs)));
    onDataClick(section, 'shareTarget', context.safely(() => commitSystemTap(context, shareToTarget)));
    section.addEventListener('input', context.safely((event) => keepNote(context, event.target)));
  },

  render(context, { isEntering }) {
    const state = context.getState();
    const model = buildSharePageModel(state);
    if (!model) {
      return;
    }
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const hadFocus = Boolean(document.activeElement && document.activeElement.id === NOTE_INPUT_ID);
    const body = section.querySelector(`#${SHARE_BODY_ID}`);
    const scrollTop = body ? body.scrollTop : 0;
    if (!renderWhenChanged(section, model, isEntering, (shown) => buildSharePage(shown, pageNoteOf(state)))) {
      return;
    }
    section.querySelector(`#${SHARE_BODY_ID}`).scrollTop = isEntering ? 0 : scrollTop;
    const input = document.getElementById(NOTE_INPUT_ID);
    if (hadFocus && input) {
      input.focus({ preventScroll: true });
    }
  },

  /** The back control closes a panel or a dialog first (share-state.js, leaveSharePage). */
  back(state, nowMs) {
    return leaveSharePage(state, nowMs);
  },
});

function handleControl(context, control) {
  if (control === SHARE_CONTROL.BACK) {
    context.goBackFromPage();
    return;
  }
  if (SYSTEM_CONTROLS[control]) {
    commitSystemTap(context, SYSTEM_CONTROLS[control]);
    return;
  }
  if (control === SHARE_CONTROL.SOCIAL_SHEET_CLOSE) {
    // The close control of the system screen mark is not a user action; the "×" of "All friends" is one.
    const isSystemScreen = Boolean(openShareSheetOf(context.getState().shareView, SHARE_SHEET.SYSTEM_SHARE));
    if (isSystemScreen) {
      commitSystemTap(context, closeShareSheet);
    } else {
      tap(context, closeShareSheet);
    }
    return;
  }
  const transition = APP_CONTROLS[control];
  if (transition) {
    tap(context, transition);
  }
}

/** Runs a transition after the tap counts as a user action. */
function tap(context, transition) {
  const nowMs = context.now();
  context.commit(transition(registerTap(context.getState(), nowMs), nowMs));
}

/** Runs the transition of a tap on an example of a system screen. It is not a user action of the App. */
function commitSystemTap(context, transition) {
  context.commit(transition(context.getState(), context.now()));
}

/** A key press in the box of the note: it counts in the typed field, and the App keeps the text. */
function keepNote(context, target) {
  if (target.id !== NOTE_INPUT_ID) {
    return;
  }
  context.commit(typeNote(context.getState(), target.value, context.now()));
}

/** A new ID of a share link: random letters and digits from the random source of the browser. */
function newLinkId() {
  const values = new Uint32Array(LINK_ID_LENGTH);
  window.crypto.getRandomValues(values);
  return Array.from(values, (value) => LINK_ID_CHARACTERS[value % LINK_ID_CHARACTERS.length]).join('');
}
