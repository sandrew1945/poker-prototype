/**
 * The content of the page P13 (Friends): the drafts P13-friends-v2-1 to -6
 * of "Poker PRD Part 3", section 5.3. The route gives the screen of the page
 * (social-view.js, FRIENDS_SCREEN): the friend list (P13-A), "+ Add friend"
 * (P13-B, P13-E to P13-G, P13-I, P13-K, P13-L), the scan of a QR code
 * (P13-H), and the block list (P13-O). All functions are pure.
 */
import { lastMessageOf, MESSAGE_FROM, MESSAGE_KIND } from './chat.js';
import { hasSentRequest, scannedPlayer, SEARCH_RESULT } from './friends.js';
import { cardSummaryText, HAND_CARD_TEXT } from './hand-card-labels.js';
import { blockedCountText, friendAlreadyText, friendRequestsTitle, FRIENDS_TEXT } from './social-labels.js';
import { buildSheetModel } from './social-sheets-model.js';
import { ADD_TAB, FRIENDS_SCREEN, socialViewOf } from './social-view.js';

/**
 * Builds the content of P13.
 * @param {{ social: object, view: object | null, screen: string | null, ownNickname: string, isNetworkOn: boolean,
 *   findMessage: (id: string) => object | null }} input - the social data, the page state, the screen
 *   (FRIENDS_SCREEN), the nickname of the player, the condition "Network", and the lookup of a reported message
 * @returns {object} the model of the page
 */
export function buildFriendsModel({ social, view, screen, ownNickname, isNetworkOn, findMessage }) {
  const pageView = socialViewOf(view);
  const base = {
    screen,
    sheet: buildSheetModel(pageView.sheet, { social, isNetworkOn, findMessage }),
  };
  if (screen === FRIENDS_SCREEN.ADD) {
    return { ...base, ...addFriendModel(social, pageView, ownNickname, isNetworkOn) };
  }
  if (screen === FRIENDS_SCREEN.SCAN) {
    return { ...base, scannedNickname: scannedPlayer() };
  }
  if (screen === FRIENDS_SCREEN.BLOCKED) {
    return { ...base, ...blockListModel(social, isNetworkOn) };
  }
  return { ...base, ...friendListModel(social, isNetworkOn) };
}

/**
 * The text and the time of the last message of a friend in the friend list (M7-01-R9).
 * @param {object} friend - the friend
 * @returns {{ text: string, time: string }} the summary; empty texts for a chat with no message
 */
export function friendSummary(friend) {
  const message = lastMessageOf(friend);
  if (!message) {
    return { text: '', time: '' };
  }
  const isOwn = message.from === MESSAGE_FROM.ME;
  const text =
    message.kind === MESSAGE_KIND.CARD
      ? cardSummaryText(message.card, isOwn)
      : `${isOwn ? `${HAND_CARD_TEXT.YOU}: ` : ''}${message.text}`;
  return { text, time: message.dateLabel ?? message.time };
}

function friendListModel(social, isNetworkOn) {
  const { notifications } = social;
  const canSet = isNetworkOn && !notifications.isOffInSystem;
  return {
    notice: isNetworkOn ? null : { title: FRIENDS_TEXT.NO_NETWORK, line: FRIENDS_TEXT.LIST_NEEDS_NETWORK },
    requests:
      social.requests.length > 0
        ? {
            title: friendRequestsTitle(social.requests.length),
            items: social.requests.map((request) => ({ nickname: request.nickname, canAnswer: isNetworkOn })),
          }
        : null,
    friends: social.friends.map((friend) => ({
      nickname: friend.nickname,
      isMuted: friend.isMuted,
      unread: friend.unread,
      ...friendSummary(friend),
    })),
    notifications: {
      allMessages: { isOn: notifications.allMessages && !notifications.isOffInSystem, isEnabled: canSet },
      silentInTournament: { isOn: notifications.silentInTournament, isEnabled: canSet },
      isOffInSystem: notifications.isOffInSystem,
    },
    blockedCount: social.blocked.length,
  };
}

function addFriendModel(social, view, ownNickname, isNetworkOn) {
  return {
    tab: view.addTab,
    notice: isNetworkOn ? null : { title: FRIENDS_TEXT.NO_NETWORK, line: FRIENDS_TEXT.REQUEST_NEEDS_NETWORK },
    search: view.addTab === ADD_TAB.NICKNAME ? searchModel(social, view, isNetworkOn) : null,
    qrCode: view.addTab === ADD_TAB.QR_CODE ? { nickname: ownNickname, isCameraNoticeShown: view.isCameraNoticeShown } : null,
    invite: view.addTab === ADD_TAB.INVITE_LINK ? { canShare: isNetworkOn } : null,
  };
}

/** The result of "Find" (P13-B, P13-E, P13-F, M7-01-R10). After "Send friend request", the key shows "Request sent". */
function searchModel(social, view, isNetworkOn) {
  const result = view.searchResult;
  if (!result) {
    return { text: view.searchText, result: null };
  }
  if (result.kind === SEARCH_RESULT.FOUND) {
    const isSent = hasSentRequest(social, result.nickname);
    return { text: view.searchText, result: { kind: result.kind, nickname: result.nickname, isSent, canSend: isNetworkOn && !isSent } };
  }
  const messages = {
    [SEARCH_RESULT.NONE]: { title: FRIENDS_TEXT.NO_PLAYER, line: FRIENDS_TEXT.TYPE_FULL_NICKNAME },
    [SEARCH_RESULT.OWN]: { error: FRIENDS_TEXT.OWN_NICKNAME },
    [SEARCH_RESULT.FRIEND]: { error: friendAlreadyText(result.nickname) },
  };
  return { text: view.searchText, result: { kind: result.kind, nickname: result.nickname, ...messages[result.kind] } };
}

function blockListModel(social, isNetworkOn) {
  return {
    countText: blockedCountText(social.blocked.length),
    items: social.blocked.map((entry) => ({ nickname: entry.nickname, canUnblock: isNetworkOn })),
  };
}
