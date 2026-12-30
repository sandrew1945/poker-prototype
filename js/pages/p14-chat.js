/**
 * The page P14 (Chat): the drafts P14-chat-v2-1 to -3 of "Poker PRD Part 3",
 * section 5.3. It is an on-site page: it shows the status bar while a
 * tournament is in progress (M7-02-R9), and no status bar with no tournament
 * in progress (P14-I).
 *
 * The route "#/P14/Mika" is the chat with a friend. The route
 * "#/P14/card-Mika-5" is the full record of a hand card that the player
 * cannot change (P14-E, P14-F). "+ Hand" shows the list "Recent hands" (P14-D);
 * a hand opens "Send to friend" of P15, or first the pop-up "Missing information"
 * of P08-V (M7-03-R16). A press and hold on a message of the friend
 * opens "Report this message" (P14-G; P3-Q37).
 *
 * The prototype has no chat server and no second user: the friend does not
 * answer. Each tap on a control is a user action. A key press in the box of the
 * message counts in its typed field, and the App keeps the text (M7-02-R10).
 */
import { goBack, registerTap } from '../app-state.js';
import { findFriend } from '../chat.js';
import { buildCardRecordPageModel, buildChatModel } from '../chat-model.js';
import {
  cancelMessage, openCardRecord, openRecentHands, selectRecentHand, sendMessage, sendMessageAgain, typeMessage,
} from '../chat-state.js';
import { PANEL_KIND } from '../hand-detail-view.js';
import { addOpponent, addResult, cancelRequest, shareAnyway, toggleMissingItem } from '../hand-request-state.js';
import { PAGE_ID } from '../page-map.js';
import { openRecordInput } from '../quick-input-state.js';
import { closeSocialSheet, isSocialNetworkOn, openPersonMenu, openReport } from '../social-state.js';
import { cardMessageIdOf, MENU_SOURCE, socialViewOf } from '../social-view.js';
import {
  buildCardRecordPage, buildChatPage, CHAT_BODY_ID, CHAT_MISSING_LAYER_ID, MESSAGE_INPUT_ID,
} from '../ui/chat-page-view.js';
import { onDataClick } from '../ui/dom.js';
import { readInput, renderWhenChanged } from '../ui/part1-view.js';
import { onPressHold } from '../ui/press-hold.js';
import { bindSocialSheets, sheetTransitionOf, tapSheet } from './social-sheets.js';

const SECTION_ID = 'screen-chat';
const SECTION_CLASS = 'screen screen-social screen-chat';

/** The controls of P14 and their transitions. Each gets the state after the tap, the friend, and the time of the tap. */
const CONTROLS = Object.freeze({
  'chat-menu': (state, nickname) => openPersonMenu(state, nickname, MENU_SOURCE.CHAT),
  'add-hand': (state) => openRecentHands(state),
  send: (state, nickname, nowMs) => sendMessage(state, nickname, readInput(MESSAGE_INPUT_ID), nowMs),
});

/** The two keys of the pop-up "Missing information" (P08-V). Each gets the internal number of the hand. */
const MISSING_CONTROLS = Object.freeze({
  complete: openRecordInput,
  'share-anyway': shareAnyway,
});

export const P14_PAGE = Object.freeze({
  id: PAGE_ID.CHAT,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const onTap = (transition) =>
      context.safely((value) => tapSheet(context, (state, nowMs) => transition(state, nicknameOf(state), value, nowMs)));
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'cardRecord', onTap((state, nickname, messageId) => openCardRecord(state, messageId)));
    onDataClick(section, 'cancelMessage', onTap(cancelMessage));
    onDataClick(section, 'sendAgain', onTap(sendMessageAgain));
    onDataClick(section, 'hand', onTap((state, nickname, recordId, nowMs) => selectRecentHand(state, Number(recordId), nowMs)));
    bindMissingPopUp(context, section);
    onPressHold(section, 'friendMessage', onTap((state, nickname, messageId) => openReport(state, nickname, messageId)));
    bindSocialSheets(context, section);
    section.addEventListener('input', context.safely((event) => keepTypedText(context, event.target)));
    // "Send" keeps the input focus in the box, so the keyboard of the phone stays open for the next message.
    section.addEventListener('pointerdown', (event) => {
      if (event.target.closest('[data-control="send"]') && document.activeElement && document.activeElement.id === MESSAGE_INPUT_ID) {
        event.preventDefault();
      }
    });
  },

  render(context, { route, isEntering }) {
    const state = context.getState();
    const { social } = state.data;
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const messageId = cardMessageIdOf(route.param);
    if (messageId !== null) {
      const recordModel = buildCardRecordPageModel(social, messageId);
      if (recordModel && renderWhenChanged(section, recordModel, isEntering, buildCardRecordPage)) {
        scrollBodyTo(section, 0);
      }
      return;
    }
    renderChat(context, section, route.param, isEntering);
  },

  /** The back control closes a panel or the pop-up first. */
  back(state, nowMs) {
    if (state.handDetail?.panel?.kind === PANEL_KIND.MISSING) {
      return cancelRequest(state, state.handDetail.recordId, nowMs);
    }
    return socialViewOf(state.socialView).sheet ? closeSocialSheet(state) : goBack(state);
  },
});

/** The pop-up "Missing information" of a hand of "Recent hands" (M7-03-R16). A tap outside it closes it, as on P08. */
function bindMissingPopUp(context, section) {
  const onTap = (transition) => context.safely((value) => tapMissing(context, (state, recordId, nowMs) => transition(state, recordId, value, nowMs)));
  onDataClick(section, 'missing', onTap(toggleMissingItem));
  onDataClick(section, 'opponent', onTap(addOpponent));
  onDataClick(section, 'outcome', onTap(addResult));
  section.addEventListener('click', context.safely((event) => {
    if (event.target.id === CHAT_MISSING_LAYER_ID) {
      tapMissing(context, cancelRequest);
    }
  }));
}

/** Runs a transition of the pop-up after the tap counts as a user action. */
function tapMissing(context, transition) {
  const state = context.getState();
  if (!state.handDetail) {
    return;
  }
  const nowMs = context.now();
  context.commit(transition(registerTap(state, nowMs), state.handDetail.recordId, nowMs));
}

/**
 * Shows the chat. The box of the message keeps its text: the page shows a new content only when the messages or
 * the panel change, so a key press does not make the box again.
 */
function renderChat(context, section, nickname, isEntering) {
  const state = context.getState();
  const { social } = state.data;
  const model = buildChatModel({
    social,
    nickname,
    view: state.socialView,
    isNetworkOn: isSocialNetworkOn(state),
    tournament: state.data.tournament,
    handDetail: state.handDetail,
  });
  const friend = findFriend(social, nickname);
  if (!model || !friend) {
    return;
  }
  const hadFocus = Boolean(document.activeElement && document.activeElement.id === MESSAGE_INPUT_ID);
  const previousCount = Number(section.dataset.messageCount ?? -1);
  const scrollTop = scrollTopOf(section);
  if (!renderWhenChanged(section, model, isEntering, (shown) => buildChatPage(shown, friend.unsentText))) {
    return;
  }
  section.dataset.messageCount = String(model.messages.length);
  const isNewMessage = model.messages.length !== previousCount;
  scrollBodyTo(section, isEntering || isNewMessage ? Number.MAX_SAFE_INTEGER : scrollTop);
  if (hadFocus) {
    document.getElementById(MESSAGE_INPUT_ID).focus();
  }
}

function handleControl(context, control) {
  if (control === 'chat-back') {
    context.goBackFromPage();
    return;
  }
  if (MISSING_CONTROLS[control]) {
    tapMissing(context, MISSING_CONTROLS[control]);
    return;
  }
  const transition = CONTROLS[control];
  if (transition) {
    tapSheet(context, (state, nowMs) => transition(state, nicknameOf(state), nowMs));
    return;
  }
  const sheetTransition = sheetTransitionOf(control);
  if (sheetTransition) {
    tapSheet(context, sheetTransition);
  }
}

/** A key press in the box of the message: it counts in the typed field, and the App keeps the text. */
function keepTypedText(context, target) {
  if (target.id !== MESSAGE_INPUT_ID) {
    return;
  }
  const state = context.getState();
  context.commit(typeMessage(state, nicknameOf(state), target.value, context.now()));
}

/** The friend of the chat: the parameter of the route. */
function nicknameOf(state) {
  return state.trail[state.trail.length - 1].param;
}

function scrollTopOf(section) {
  const body = section.querySelector(`#${CHAT_BODY_ID}`);
  return body ? body.scrollTop : 0;
}

function scrollBodyTo(section, scrollTop) {
  const body = section.querySelector(`#${CHAT_BODY_ID}`);
  if (body) {
    body.scrollTop = scrollTop;
  }
}
