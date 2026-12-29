/**
 * The states of the pages P13 (Friends) and P14 (Chat) for the tool "State
 * list": the 17 states of the drafts P13-friends-v2-1 to -6 and the 9 states
 * of the drafts P14-chat-v2-1 to -3 ("Poker PRD Part 3", section 5.3). Each
 * state is data (see state-list.js). A state of P13 or P14 can also have
 * "socialView": the page state of the two pages (social-view.js).
 *
 * The drafts of P14 give chats with Mika that differ from the chat of the
 * friend list (P13-A). The states of P14 put the chat of their draft in the
 * place of the chat with Mika (social-data.js, CHAT_SET). P13-P (the lock
 * screen) and P13-Q (notifications off in the settings of the phone) are
 * screens or settings of the phone: they open only from this list.
 */
import { CAMERA, CONDITION_ID, NETWORK } from './conditions.js';
import { deepFreeze } from './data-utils.js';
import { REPORT_REASON, SEARCH_RESULT } from './friends.js';
import { createRoute } from './navigation.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { createSessionData, SITUATION_ID } from './situations.js';
import { CHAT_SET, sampleChat } from './social-data.js';
import { ADD_TAB, cardRouteParam, FRIENDS_SCREEN, MENU_SOURCE, SHEET_KIND } from './social-view.js';
import { sampleTournament, tournamentChange } from './state-list-records.js';
import { deleteRecord } from './tournament.js';

const MIKA = 'Mika';
/** Mika is the first friend of the sample data (sample-data/part3.js). */
const MIKA_PATH = 'social.friends.0';
const OWN_NICKNAME = SAMPLE_DATA.part1.hero.nickname;
const { notFriend: FOUND_PLAYER, noResult: PARTIAL_NICKNAME } = SAMPLE_DATA.part3.friendSearch;
const REQUEST_SENDER = SAMPLE_DATA.part3.friendRequests[0];
const FRIEND_OF_MENU = SAMPLE_DATA.part3.friends[1].nickname;
/** In each sample chat of P14, the second message is the hand card of P14-E and P14-F. */
const CARD_MESSAGE_ID = `${MIKA}-2`;

/** The sample tournament of the own hand cards (social-data.js). */
const CARD_TOURNAMENT = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;

const P13 = createRoute('P13');
const P13_ADD = createRoute('P13', FRIENDS_SCREEN.ADD);
const P14_MIKA = createRoute('P14', MIKA);

/** A complete page state of P13 and P14 (social-view.js). */
function view(fields) {
  return { addTab: ADD_TAB.NICKNAME, searchText: '', searchResult: null, isCameraNoticeShown: false, sheet: null, ...fields };
}

function searchView(text, kind, nickname) {
  return view({ searchText: text, searchResult: { kind, nickname } });
}

function friendsState(stateId, name, { route = P13, socialView = null, conditions = {}, changes = [] } = {}) {
  return { stateId, name, group: 'P13', route, situationId: SITUATION_ID.IN_PROGRESS, conditions, changes, socialView };
}

/** The chat of a draft of P14 in the place of the chat with Mika. The chat is read. */
function mikaChat(chatSet, { unsentText = '' } = {}) {
  const { messages, nextMessageNumber } = sampleChat(MIKA, chatSet, CARD_TOURNAMENT);
  return [
    { path: `${MIKA_PATH}.messages`, value: messages },
    { path: `${MIKA_PATH}.nextMessageNumber`, value: nextMessageNumber },
    { path: `${MIKA_PATH}.unread`, value: 0 },
    { path: `${MIKA_PATH}.unsentText`, value: unsentText },
  ];
}

function chatState(stateId, name, chatSet, options = {}) {
  const { route = P14_MIKA, situationId = SITUATION_ID.IN_PROGRESS, socialView = null, conditions = {}, changes = [], unsentText = '' } = options;
  return { stateId, name, group: 'P14', route, situationId, conditions, changes: [...mikaChat(chatSet, { unsentText }), ...changes], socialView };
}

export const SOCIAL_STATES = deepFreeze([
  friendsState('P13-A', 'Friend list and friend requests'),
  friendsState('P13-C', 'Menu of a friend: block and report', {
    socialView: view({ sheet: { kind: SHEET_KIND.MENU, nickname: FRIEND_OF_MENU, source: MENU_SOURCE.FRIEND } }),
  }),
  friendsState('P13-D', 'Block: confirmation', {
    socialView: view({ sheet: { kind: SHEET_KIND.CONFIRM_BLOCK, nickname: FRIEND_OF_MENU, isFromChat: false } }),
  }),
  friendsState('P13-B', 'Add a friend: full nickname, player found', {
    route: P13_ADD,
    socialView: searchView(FOUND_PLAYER, SEARCH_RESULT.FOUND, FOUND_PLAYER),
  }),
  friendsState('P13-E', 'Add a friend: no result', {
    route: P13_ADD,
    socialView: searchView(PARTIAL_NICKNAME, SEARCH_RESULT.NONE, PARTIAL_NICKNAME),
  }),
  friendsState('P13-F', 'Add a friend: own nickname', {
    route: P13_ADD,
    socialView: searchView(OWN_NICKNAME, SEARCH_RESULT.OWN, OWN_NICKNAME),
  }),
  friendsState('P13-G', 'Add a friend: own QR code', { route: P13_ADD, socialView: view({ addTab: ADD_TAB.QR_CODE }) }),
  friendsState('P13-H', 'Add a friend: scan of a QR code', { route: createRoute('P13', FRIENDS_SCREEN.SCAN) }),
  friendsState('P13-I', 'Add a friend: no camera permission', {
    route: P13_ADD,
    socialView: view({ addTab: ADD_TAB.QR_CODE, isCameraNoticeShown: true }),
    conditions: { [CONDITION_ID.CAMERA]: CAMERA.NONE },
  }),
  friendsState('P13-J', 'Player from a QR code or an invite link', {
    socialView: view({ sheet: { kind: SHEET_KIND.PLAYER, nickname: FOUND_PLAYER } }),
  }),
  friendsState('P13-K', 'Add a friend: invite link', { route: P13_ADD, socialView: view({ addTab: ADD_TAB.INVITE_LINK }) }),
  friendsState('P13-L', 'Add a friend: no network', {
    route: P13_ADD,
    socialView: searchView(FOUND_PLAYER, SEARCH_RESULT.FOUND, FOUND_PLAYER),
    conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF },
  }),
  friendsState('P13-M', 'Report: reason and details', {
    socialView: view({
      sheet: { kind: SHEET_KIND.REPORT, nickname: REQUEST_SENDER, messageId: null, reason: REPORT_REASON.ABUSE, details: '' },
    }),
  }),
  friendsState('P13-N', 'Report received: block also?', {
    socialView: view({ sheet: { kind: SHEET_KIND.REPORT_RECEIVED, nickname: REQUEST_SENDER } }),
  }),
  friendsState('P13-O', 'Block list', { route: createRoute('P13', FRIENDS_SCREEN.BLOCKED) }),
  friendsState('P13-P', 'System notification: nickname and type only', {
    socialView: view({ sheet: { kind: SHEET_KIND.LOCK_SCREEN } }),
  }),
  // The draft P13-Q has no friend request (the notes below P13-friends-v2-6).
  friendsState('P13-Q', 'Notifications are off in the system settings', {
    changes: [
      { path: 'social.notifications.isOffInSystem', value: true },
      { path: 'social.requests', value: [] },
    ],
  }),

  chatState('P14-A', 'Text and hand cards', CHAT_SET.TEXT_AND_CARDS),
  chatState('P14-B', 'Card of a friend and the chat menu', CHAT_SET.FRIEND_CARD, {
    socialView: view({ sheet: { kind: SHEET_KIND.MENU, nickname: MIKA, source: MENU_SOURCE.CHAT } }),
  }),
  chatState('P14-C', 'No network: queued and not sent', CHAT_SET.NO_NETWORK, {
    conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF },
    unsentText: SAMPLE_DATA.social.unsentText,
  }),
  chatState('P14-D', 'Selection of a hand after "+ Hand"', CHAT_SET.TEXT_AND_CARDS, {
    socialView: view({ sheet: { kind: SHEET_KIND.HANDS } }),
  }),
  chatState('P14-E', "Read-only record of a friend's card", CHAT_SET.FRIEND_CARD, {
    route: createRoute('P14', cardRouteParam(CARD_MESSAGE_ID)),
  }),
  // The player deleted hand 19 after the send (M7-03-R14).
  chatState('P14-F', 'Own card of a deleted hand', CHAT_SET.TEXT_AND_CARDS, {
    route: createRoute('P14', cardRouteParam(CARD_MESSAGE_ID)),
    changes: [tournamentChange(deleteRecord(sampleTournament(), 19))],
  }),
  chatState('P14-G', 'Report of a message', CHAT_SET.FRIEND_CARD, {
    socialView: view({
      sheet: { kind: SHEET_KIND.REPORT, nickname: MIKA, messageId: CARD_MESSAGE_ID, reason: REPORT_REASON.SPAM, details: '' },
    }),
  }),
  chatState('P14-H', 'Block of a friend: confirmation', CHAT_SET.FRIEND_CARD, {
    socialView: view({ sheet: { kind: SHEET_KIND.CONFIRM_BLOCK, nickname: MIKA, isFromChat: true } }),
  }),
  chatState('P14-I', 'No tournament in progress', CHAT_SET.AFTER_TOURNAMENT, { situationId: SITUATION_ID.ENDED }),
]);
