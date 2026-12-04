/**
 * The page P13 (Friends): the drafts P13-friends-v2-1 to -6 of "Poker PRD
 * Part 3", section 5.3. It is a first-level page of the tab bar. It is not an
 * on-site page: it has no status bar (section 5.1 of Part 3).
 *
 * Screens: the friend list (route "#/P13"), "+ Add friend" ("#/P13/add"), the
 * scan of a QR code ("#/P13/scan"), and the block list ("#/P13/blocked"). A
 * tap on a friend opens the chat (P14). A press and hold on a friend, or the
 * key with three dots of a request, opens the menu (P13-C; P3-Q33).
 *
 * The prototype has no server and no second user: the friends and the requests
 * are sample data, and nobody answers a request. Each tap on a control is a
 * user action. A key press in the box of the nickname counts in its typed field.
 */
import { goBack } from '../app-state.js';
import { findMessage } from '../chat.js';
import {
  acceptFriendRequest, completeScan, countNicknameKey, declineFriendRequest, findPlayer, openAddFriend, openBlockList,
  openChat, openNotification, selectAddTab, sendRequestFromPanel, sendRequestToFoundPlayer, shareInviteLink, startScan,
  toggleNotification, unblock,
} from '../friends-state.js';
import { buildFriendsModel } from '../friends-model.js';
import { PAGE_ID } from '../page-map.js';
import { closeSocialSheet, isSocialNetworkOn, openPersonMenu } from '../social-state.js';
import { FRIENDS_SCREEN, MENU_SOURCE, socialViewOf } from '../social-view.js';
import { onDataClick } from '../ui/dom.js';
import { buildFriendsPage, FRIENDS_BODY_ID, NICKNAME_INPUT_ID } from '../ui/friends-page-view.js';
import { readInput, renderWhenChanged } from '../ui/part1-view.js';
import { onPressHold } from '../ui/press-hold.js';
import { SHEET_CONTROL } from '../ui/social-sheets-view.js';
import { bindSocialSheets, sheetTransitionOf, tapSheet } from './social-sheets.js';

const SECTION_ID = 'screen-friends';
const SECTION_CLASS = 'screen screen-social';

/** The controls of P13 and their transitions. Each gets the state after the tap and the time of the tap. */
const CONTROLS = Object.freeze({
  'add-friend': (state) => openAddFriend(state),
  'block-list': (state) => openBlockList(state),
  find: (state) => findPlayer(state, readInput(NICKNAME_INPUT_ID)),
  'request-send': (state, nowMs) => sendRequestToFoundPlayer(state, nowMs),
  scan: (state) => startScan(state),
  'scan-picture': (state) => completeScan(state),
  'invite-share': (state) => shareInviteLink(state),
  [SHEET_CONTROL.PLAYER_SEND]: (state, nowMs) => sendRequestFromPanel(state, nowMs),
});

export const P13_PAGE = Object.freeze({
  id: PAGE_ID.FRIENDS,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const onTap = (transition) => context.safely((value) => tapSheet(context, (state, nowMs) => transition(state, value, nowMs)));
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'friend', onTap(openChat));
    onPressHold(section, 'friend', onTap((state, nickname) => openPersonMenu(state, nickname, MENU_SOURCE.FRIEND)));
    onDataClick(section, 'requestMenu', onTap((state, nickname) => openPersonMenu(state, nickname, MENU_SOURCE.REQUEST)));
    onDataClick(section, 'accept', onTap(acceptFriendRequest));
    onDataClick(section, 'decline', onTap(declineFriendRequest));
    onDataClick(section, 'unblock', onTap(unblock));
    onDataClick(section, 'setting', onTap(toggleNotification));
    onDataClick(section, 'tab', onTap((state, tab) => selectAddTab(state, tab, readInput(NICKNAME_INPUT_ID))));
    onDataClick(section, 'notification', onTap((state, index) => openNotification(state, Number(index))));
    bindSocialSheets(context, section);
    section.addEventListener('input', context.safely((event) => countKeyPress(context, event.target)));
  },

  render(context, { route, isEntering }) {
    const state = context.getState();
    const { social, account } = state.data;
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const model = buildFriendsModel({
      social,
      view: state.socialView,
      screen: route.param,
      ownNickname: account ? account.nickname : '',
      isNetworkOn: isSocialNetworkOn(state),
      findMessage: (messageId) => findMessage(social, messageId),
    });
    const scrollTop = scrollTopOf(section);
    if (renderWhenChanged(section, model, isEntering, buildFriendsPage) && !isEntering) {
      // A new content keeps the scroll of the list, for example after "Accept".
      setScrollTop(section, scrollTop);
    }
  },

  /** The back control closes a panel first. */
  back(state) {
    return socialViewOf(state.socialView).sheet ? closeSocialSheet(state) : goBack(state);
  },

  /**
   * The tab bar shows on the friend list (draft P13-A), not on the other screens (POKER-22, F25). A panel, a
   * dialog, or the lock screen covers it (drafts P13-C, P13-J, P13-P).
   */
  shellBars(state, route) {
    const { sheet } = socialViewOf(state.socialView);
    return { statusBar: true, tabBar: route.param === FRIENDS_SCREEN.LIST && sheet === null };
  },
});

function handleControl(context, control) {
  if (control === 'friends-back' || control === 'scan-cancel') {
    context.goBackFromPage();
    return;
  }
  if (control === 'open-settings') {
    // The settings of the phone are a system screen. The prototype does not open them (P13-I, P13-Q).
    tapSheet(context, (state) => state);
    context.showNotInPrototype();
    return;
  }
  const transition = CONTROLS[control] ?? sheetTransitionOf(control);
  if (transition) {
    tapSheet(context, transition);
  }
}

/** A key press in the box of the nickname counts in its typed field. The page does not show a new content. */
function countKeyPress(context, target) {
  if (target.id !== NICKNAME_INPUT_ID) {
    return;
  }
  const state = context.getState();
  const next = countNicknameKey(state, context.now());
  if (next !== state) {
    context.commit(next);
  }
}

function scrollTopOf(section) {
  const body = section.querySelector(`#${FRIENDS_BODY_ID}`);
  return body ? body.scrollTop : 0;
}

function setScrollTop(section, scrollTop) {
  const body = section.querySelector(`#${FRIENDS_BODY_ID}`);
  if (body) {
    body.scrollTop = scrollTop;
  }
}
