import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  currentPageRoute, goBack, isRouteAvailable, isValidAppState, navigateTo, openListedState, setCondition, startFreeSession,
} from '../js/app-state.js';
import { sendTextMessage } from '../js/chat.js';
import { CAMERA, CONDITION_ID, NETWORK } from '../js/conditions.js';
import {
  acceptRequest, blockPerson, BLOCK_RELATION, friendsBadgeCount, isBlocked, NOTIFICATION_SETTING, REPORT_REASON, scannedPlayer,
  SEARCH_RESULT, searchPlayer, sendFriendRequest, sendReport, setNotification, unblockPerson,
} from '../js/friends.js';
import { buildFriendsModel, friendSummary } from '../js/friends-model.js';
import {
  acceptFriendRequest, completeScan, declineFriendRequest, findPlayer, openAddFriend, openBlockList, openChat, openNotification,
  selectAddTab, sendRequestFromPanel, sendRequestToFoundPlayer, shareInviteLink, startScan, toggleNotification, unblock,
} from '../js/friends-state.js';
import { createRoute } from '../js/navigation.js';
import { QR_SIZE, qrPattern } from '../js/qr-pattern.js';
import { SITUATION_ID } from '../js/situations.js';
import {
  blockAfterReport, closeSocialSheet, confirmBlock, openBlockConfirm, openPersonMenu, openPersonReport, selectReportReason,
  submitReport,
} from '../js/social-state.js';
import { ADD_TAB, FRIENDS_SCREEN, MENU_SOURCE, SHEET_KIND, socialViewOf } from '../js/social-view.js';
import { findListedState, groupStates } from '../js/state-list.js';

const NOW = new Date(2026, 10, 28, 16, 30, 0).getTime();
const P13 = createRoute('P13');

/** A free session on the friend list. */
function onFriendList(situationId = SITUATION_ID.IN_PROGRESS) {
  return navigateTo(startFreeSession(situationId), P13);
}

function offline(state) {
  return setCondition(state, CONDITION_ID.NETWORK, NETWORK.OFF);
}

function modelOf(state) {
  return buildFriendsModel({
    social: state.data.social,
    view: state.socialView,
    screen: currentPageRoute(state).param,
    ownNickname: state.data.account.nickname,
    isNetworkOn: state.conditions.network === NETWORK.ON,
    findMessage: () => null,
  });
}

function friendNames(state) {
  return state.data.social.friends.map((friend) => friend.nickname);
}

describe('P13 friend list (P13-A, M7-01-R6, R9, R13)', () => {
  test('shows the request, the friends with the last message, the time, and the unread count of the draft', () => {
    const model = modelOf(onFriendList());
    assert.equal(model.requests.title, 'Friend requests · 1');
    assert.deepEqual(model.requests.items, [{ nickname: 'RiverKid', canAnswer: true }]);
    assert.deepEqual(
      model.friends.map((friend) => [friend.nickname, friend.text, friend.time, friend.unread, friend.isMuted]),
      [
        ['Mika', 'I like the turn bet. Why no bet on the river?', '16:20', 2, false],
        ['Leo88', 'You: Hand #15 · UTG · L4', '15:50', 0, false],
        ['Ana_R', 'See you at the break', '15:05', 0, true],
        ['TomK', 'Good luck today', 'Nov 27', 0, false],
      ],
    );
    assert.equal(model.blockedCount, 1);
    assert.equal(model.notice, null);
    assert.deepEqual(model.notifications.allMessages, { isOn: true, isEnabled: true });
    assert.deepEqual(model.notifications.silentInTournament, { isOn: true, isEnabled: true });
  });

  test('the entry "Friends" counts the new requests and the unread messages: 1 + 2 = 3', () => {
    const state = onFriendList();
    assert.equal(friendsBadgeCount(state.data.social), 3);
    const read = openChat(state, 'Mika');
    assert.equal(friendsBadgeCount(read.data.social), 1);
    assert.deepEqual(currentPageRoute(read), createRoute('P14', 'Mika'));
    assert.equal(friendsBadgeCount(null), 0);
  });

  test('a player with no account has no friends (situation "New player")', () => {
    const social = startFreeSession(SITUATION_ID.NEW_PLAYER).data.social;
    assert.deepEqual([social.friends, social.requests, social.blocked], [[], [], []]);
  });

  test('"Accept" makes the person a friend at the top; "Decline" removes the request with no message (M7-01-A1, A2)', () => {
    const state = onFriendList();
    const accepted = acceptFriendRequest(state, 'RiverKid');
    assert.deepEqual(friendNames(accepted), ['RiverKid', 'Mika', 'Leo88', 'Ana_R', 'TomK']);
    assert.deepEqual(accepted.data.social.requests, []);
    const declined = declineFriendRequest(state, 'RiverKid');
    assert.deepEqual(declined.data.social.requests, []);
    assert.deepEqual(friendNames(declined), friendNames(state));
    assert.equal(acceptRequest(state.data.social, 'Nobody'), state.data.social);
  });

  test('without a network, the list shows; requests, blocks, and switches do not change (M7-01-R12, M7-08-R14)', () => {
    const state = offline(onFriendList());
    const model = modelOf(state);
    assert.deepEqual(model.notice, {
      title: 'No network',
      line: 'Friend requests, block, report, and notifications need a network.',
    });
    assert.equal(model.friends.length, 4);
    assert.equal(model.requests.items[0].canAnswer, false);
    assert.equal(model.notifications.allMessages.isEnabled, false);
    assert.equal(acceptFriendRequest(state, 'RiverKid'), state);
    assert.equal(declineFriendRequest(state, 'RiverKid'), state);
    assert.equal(toggleNotification(state, NOTIFICATION_SETTING.ALL_MESSAGES), state);
  });

  test('the two switches change at once; the system settings can turn them off (M7-08-R9, R10, R12, R13)', () => {
    const state = toggleNotification(toggleNotification(onFriendList(), NOTIFICATION_SETTING.ALL_MESSAGES), NOTIFICATION_SETTING.SILENT_IN_TOURNAMENT);
    assert.deepEqual(state.data.social.notifications, { allMessages: false, silentInTournament: false, isOffInSystem: false });
    assert.ok(isValidAppState(state));
    const systemOff = { ...state.data.social, notifications: { ...state.data.social.notifications, isOffInSystem: true } };
    assert.equal(setNotification(systemOff, NOTIFICATION_SETTING.ALL_MESSAGES, true), systemOff);
    const listed = openListedState(findListedState('P13-Q'));
    const model = modelOf(listed);
    assert.equal(model.notifications.isOffInSystem, true);
    assert.equal(model.notifications.allMessages.isOn, false);
    assert.equal(model.notifications.allMessages.isEnabled, false);
    assert.equal(model.requests, null);
    assert.equal(friendsBadgeCount(listed.data.social), 2);
  });

  test('a system notification of the lock screen opens the chat of the friend, or the list for a request (M7-02-R8)', () => {
    const listed = openListedState(findListedState('P13-P'));
    assert.equal(socialViewOf(listed.socialView).sheet.kind, SHEET_KIND.LOCK_SCREEN);
    const chat = openNotification(listed, 1);
    assert.deepEqual(currentPageRoute(chat), createRoute('P14', 'Mika'));
    assert.equal(socialViewOf(chat.socialView).sheet, null);
    const request = openNotification(listed, 2);
    assert.deepEqual(currentPageRoute(request), P13);
    assert.equal(socialViewOf(request.socialView).sheet, null);
  });
});

describe('P13 "+ Add friend" (M7-01-R1 to R5, R10)', () => {
  const social = onFriendList().data.social;

  test('the search finds a player only with the full nickname (M7-01-R3, A1, A3)', () => {
    assert.deepEqual(searchPlayer(social, 'Jay', 'Nina_P'), { kind: SEARCH_RESULT.FOUND, nickname: 'Nina_P' });
    assert.deepEqual(searchPlayer(social, 'Jay', '  nina_p '), { kind: SEARCH_RESULT.FOUND, nickname: 'Nina_P' });
    assert.deepEqual(searchPlayer(social, 'Jay', 'Nina'), { kind: SEARCH_RESULT.NONE, nickname: 'Nina' });
    assert.deepEqual(searchPlayer(social, 'Jay', 'Dan77'), { kind: SEARCH_RESULT.NONE, nickname: 'Dan77' });
    assert.equal(searchPlayer(social, 'Jay', '   '), null);
    assert.equal(searchPlayer(social, 'Jay', 'x'.repeat(100)).nickname.length, 40);
  });

  test('the own nickname and a friend give a message, and no request (M7-01-R10, A7)', () => {
    assert.deepEqual(searchPlayer(social, 'Jay', 'jay'), { kind: SEARCH_RESULT.OWN, nickname: 'Jay' });
    assert.deepEqual(searchPlayer(social, 'Jay', 'Leo88'), { kind: SEARCH_RESULT.FRIEND, nickname: 'Leo88' });
    assert.equal(sendFriendRequest(social, 'Leo88'), social);
    assert.equal(sendFriendRequest(social, 'Jay'), social);
  });

  test('"Find", then "Send friend request": the key shows "Request sent" (P13-B, M7-01-A1)', () => {
    const opened = openAddFriend(onFriendList());
    assert.deepEqual(currentPageRoute(opened), createRoute('P13', FRIENDS_SCREEN.ADD));
    const found = findPlayer(opened, 'Nina_P');
    assert.deepEqual(modelOf(found).search.result, { kind: SEARCH_RESULT.FOUND, nickname: 'Nina_P', isSent: false, canSend: true });
    const sent = sendRequestToFoundPlayer(found, NOW);
    assert.deepEqual(sent.data.social.sentRequests, ['Nina_P']);
    assert.deepEqual(modelOf(sent).search.result, { kind: SEARCH_RESULT.FOUND, nickname: 'Nina_P', isSent: true, canSend: false });
    assert.equal(sendRequestToFoundPlayer(sent, NOW).data.social.sentRequests.length, 1);
    assert.equal(findPlayer(opened, ''), opened);
  });

  test('P13-E and P13-F show the texts of the drafts', () => {
    const none = modelOf(findPlayer(openAddFriend(onFriendList()), 'Nina'));
    assert.deepEqual(none.search.result, {
      kind: SEARCH_RESULT.NONE,
      nickname: 'Nina',
      title: 'No player has this nickname',
      line: 'Type the full nickname of your friend.',
    });
    const own = modelOf(findPlayer(openAddFriend(onFriendList()), 'Jay'));
    assert.equal(own.search.result.error, 'This is your nickname. You cannot add yourself.');
    const friend = modelOf(findPlayer(openAddFriend(onFriendList()), 'Leo88'));
    assert.equal(friend.search.result.error, 'Leo88 is your friend already');
  });

  test('without a network, the page tells it and "Send friend request" is not available (P13-L, M7-01-A8)', () => {
    const state = offline(findPlayer(openAddFriend(onFriendList()), 'Nina_P'));
    const model = modelOf(state);
    assert.deepEqual(model.notice, { title: 'No network', line: 'A friend request needs a network.' });
    assert.equal(model.search.result.canSend, false);
    assert.equal(sendRequestToFoundPlayer(state, NOW), state);
    const invite = selectAddTab(state, ADD_TAB.INVITE_LINK, '');
    assert.equal(modelOf(invite).invite.canShare, false);
    assert.equal(shareInviteLink(invite), invite);
  });

  test('the tab "QR code" shows the own code; the scan finds the sample player (P13-G, P13-H, P13-J, M7-01-A4)', () => {
    const qrTab = selectAddTab(openAddFriend(onFriendList()), ADD_TAB.QR_CODE, 'Ni');
    assert.deepEqual(modelOf(qrTab).qrCode, { nickname: 'Jay', isCameraNoticeShown: false });
    assert.equal(socialViewOf(qrTab.socialView).searchText, 'Ni');
    const scanning = startScan(qrTab);
    assert.deepEqual(currentPageRoute(scanning), createRoute('P13', FRIENDS_SCREEN.SCAN));
    assert.equal(modelOf(scanning).scannedNickname, 'Nina_P');
    const scanned = completeScan(scanning);
    assert.deepEqual(currentPageRoute(scanned), createRoute('P13', FRIENDS_SCREEN.ADD));
    assert.deepEqual(socialViewOf(scanned.socialView).sheet, { kind: SHEET_KIND.PLAYER, nickname: scannedPlayer() });
    const sent = sendRequestFromPanel(scanned, NOW);
    assert.deepEqual(sent.data.social.sentRequests, ['Nina_P']);
    assert.deepEqual(modelOf(sent).sheet, { kind: SHEET_KIND.PLAYER, nickname: 'Nina_P', isSent: true, canSend: false });
  });

  test('with no camera permission, the tab shows the notice, and the prototype does not open the scan (P13-I)', () => {
    const qrTab = selectAddTab(openAddFriend(onFriendList()), ADD_TAB.QR_CODE, '');
    const noCamera = startScan(setCondition(qrTab, CONDITION_ID.CAMERA, CAMERA.NONE));
    assert.deepEqual(currentPageRoute(noCamera), createRoute('P13', FRIENDS_SCREEN.ADD));
    assert.equal(modelOf(noCamera).qrCode.isCameraNoticeShown, true);
    assert.equal(socialViewOf(selectAddTab(noCamera, ADD_TAB.QR_CODE, '').socialView).isCameraNoticeShown, false);
  });

  test('"Make invite link and share" shows the example of the system share sheet (P13-K)', () => {
    const shared = shareInviteLink(selectAddTab(openAddFriend(onFriendList()), ADD_TAB.INVITE_LINK, ''));
    const sheet = modelOf(shared).sheet;
    assert.equal(sheet.kind, SHEET_KIND.SHARE);
    assert.equal(sheet.link, 'share.example/f/4Tx8Lm');
    assert.equal(socialViewOf(closeSocialSheet(shared).socialView).sheet, null);
  });
});

describe('P13 block, report, and block list (M7-08-R1 to R8)', () => {
  test('press and hold on a friend opens the menu; "Block" asks first, then the friend goes (P13-C, P13-D, M7-08-A1, A2)', () => {
    const menu = openPersonMenu(onFriendList(), 'Leo88', MENU_SOURCE.FRIEND);
    assert.deepEqual(modelOf(menu).sheet, { kind: SHEET_KIND.MENU, title: 'Leo88', mute: null, canAct: true });
    const confirmation = openBlockConfirm(menu);
    assert.deepEqual(modelOf(confirmation).sheet, {
      kind: SHEET_KIND.CONFIRM_BLOCK,
      title: 'Block Leo88?',
      lines: [
        'Leo88 cannot send you messages, hand cards, or friend requests.',
        'The App does not tell Leo88.',
        'You can unblock in the block list.',
      ],
      key: 'Block',
      canBlock: true,
    });
    const blocked = confirmBlock(confirmation);
    assert.deepEqual(friendNames(blocked), ['Mika', 'Ana_R', 'TomK']);
    assert.ok(isBlocked(blocked.data.social, 'Leo88'));
    assert.equal(socialViewOf(blocked.socialView).sheet, null);
    assert.deepEqual(currentPageRoute(blocked), P13);
  });

  test('"Unblock" gives the relation back: a friend with the chat, or a request (M7-08-R4, A3)', () => {
    const social = onFriendList().data.social;
    const blockedFriend = blockPerson(social, 'Leo88');
    const back = unblockPerson(blockedFriend, 'Leo88');
    assert.deepEqual(back.friends, social.friends);
    const blockedRequest = blockPerson(social, 'RiverKid');
    assert.deepEqual(blockedRequest.requests, []);
    assert.equal(blockedRequest.blocked.at(-1).relation, BLOCK_RELATION.REQUEST);
    assert.deepEqual(unblockPerson(blockedRequest, 'RiverKid').requests, social.requests);
    assert.equal(blockPerson(blockedRequest, 'RiverKid'), blockedRequest);
  });

  test('after "Unblock", a friend goes back to the place that the time of the last message gives (M7-01-R9)', () => {
    const blocked = confirmBlock(openBlockConfirm(openPersonMenu(onFriendList(), 'Leo88', MENU_SOURCE.FRIEND)));
    assert.deepEqual(friendNames(unblock(openBlockList(blocked), 'Leo88')), ['Mika', 'Leo88', 'Ana_R', 'TomK']);
    // A message to TomK after the block puts TomK at the top. Leo88 then comes after Mika, before Ana_R.
    const toTomK = sendTextMessage(blocked.data.social, 'TomK', 'Hi', { time: '16:31', isNetworkOn: true }).social;
    assert.deepEqual(unblockPerson(toTomK, 'Leo88').friends.map((friend) => friend.nickname), ['TomK', 'Mika', 'Leo88', 'Ana_R']);
    // A message to each friend after the block: the chat of Leo88 is the oldest.
    const toAll = ['Ana_R', 'TomK', 'Mika'].reduce(
      (social, nickname) => sendTextMessage(social, nickname, 'Hi', { time: '16:32', isNetworkOn: true }).social,
      blocked.data.social,
    );
    assert.deepEqual(unblockPerson(toAll, 'Leo88').friends.map((friend) => friend.nickname), ['Mika', 'TomK', 'Ana_R', 'Leo88']);
  });

  test('"Unblock" puts a friend at the end when the block list from the browser storage has no valid older chats', () => {
    const social = blockPerson(onFriendList().data.social, 'Mika');
    const withoutOrder = { ...social, blocked: social.blocked.map((entry) => ({ ...entry, olderChats: 'Leo88' })) };
    assert.deepEqual(unblockPerson(withoutOrder, 'Mika').friends.map((friend) => friend.nickname), ['Leo88', 'Ana_R', 'TomK', 'Mika']);
    const withBadEntries = { ...social, blocked: social.blocked.map((entry) => ({ ...entry, olderChats: [null, 7] })) };
    assert.deepEqual(unblockPerson(withBadEntries, 'Mika').friends.at(-1).nickname, 'Mika');
    assert.deepEqual(unblockPerson(social, 'Mika').friends.map((friend) => friend.nickname), ['Mika', 'Leo88', 'Ana_R', 'TomK']);
  });

  test('the block list shows Dan77; "Unblock" makes him a friend again as before (P13-O)', () => {
    const list = openBlockList(onFriendList());
    assert.deepEqual(currentPageRoute(list), createRoute('P13', FRIENDS_SCREEN.BLOCKED));
    assert.deepEqual(modelOf(list).items, [{ nickname: 'Dan77', canUnblock: true }]);
    assert.equal(modelOf(list).countText, 'Blocked · 1');
    const unblocked = unblock(list, 'Dan77');
    assert.deepEqual(unblocked.data.social.blocked, []);
    assert.deepEqual(friendNames(unblocked).at(-1), 'Dan77');
    assert.equal(unblock(offline(list), 'Dan77').data.social.blocked.length, 1);
  });

  test('a report needs a reason; then "Report received" asks about a block (P13-M, P13-N, M7-08-R6, A4)', () => {
    const menu = openPersonMenu(onFriendList(), 'RiverKid', MENU_SOURCE.REQUEST);
    const report = openPersonReport(menu);
    const reportModel = modelOf(report).sheet;
    assert.equal(reportModel.title, 'Report RiverKid');
    assert.equal(reportModel.messageLine, null);
    assert.deepEqual(reportModel.reasons.map((reason) => reason.text), [
      'Spam or advertising', 'Abuse or harassment', 'Cheating or collusion', 'Other',
    ]);
    assert.equal(reportModel.note, 'The App does not tell RiverKid who made this report.');
    assert.equal(reportModel.canSend, false);
    assert.equal(submitReport(report, '', NOW), report);
    const selected = selectReportReason(report, REPORT_REASON.ABUSE, 'He asks for my cards');
    assert.equal(modelOf(selected).sheet.canSend, true);
    assert.equal(modelOf(selected).sheet.details, 'He asks for my cards');
    const received = submitReport(selected, '  He asks for my cards  ', NOW);
    assert.deepEqual(received.data.social.reports.map((item) => [item.nickname, item.reason, item.details, item.messageId]), [
      ['RiverKid', REPORT_REASON.ABUSE, 'He asks for my cards', null],
    ]);
    assert.deepEqual(modelOf(received).sheet, {
      kind: SHEET_KIND.REPORT_RECEIVED,
      title: 'Report received',
      question: 'Do you also want to block RiverKid?',
      blockKey: 'Block RiverKid',
      canBlock: true,
    });
    const blocked = blockAfterReport(received);
    assert.ok(isBlocked(blocked.data.social, 'RiverKid'));
    assert.deepEqual(blocked.data.social.requests, []);
  });

  test('the details of a report are cut at 300 characters; a reason that is not known sends nothing', () => {
    const social = onFriendList().data.social;
    const sent = sendReport(social, { nickname: 'Mika', messageId: 'Mika-1', reason: REPORT_REASON.OTHER, details: 'x'.repeat(400), time: '16:30' });
    assert.equal(sent.reports[0].details.length, 300);
    assert.equal(sendReport(social, { nickname: 'Mika', messageId: null, reason: 'rude', details: '', time: '16:30' }), social);
  });

  test('without a network, "Block" and "Report" of the menu are not available', () => {
    const menu = openPersonMenu(offline(onFriendList()), 'Leo88', MENU_SOURCE.FRIEND);
    assert.equal(modelOf(menu).sheet.canAct, false);
    assert.equal(openBlockConfirm(menu), menu);
    assert.equal(openPersonReport(menu), menu);
  });

  test('the back control closes a panel; a different page closes it too', () => {
    const menu = openPersonMenu(onFriendList(), 'Leo88', MENU_SOURCE.FRIEND);
    assert.equal(socialViewOf(goBack(menu).socialView).sheet, null);
    assert.equal(socialViewOf(navigateTo(menu, createRoute('P02')).socialView).sheet, null);
    assert.equal(openPersonMenu(menu, 'Leo88', 'unknown'), menu);
  });
});

describe('P13 routes, page state, and the tool "State list"', () => {
  test('P13 has the screens list, add, scan, and blocked', () => {
    const state = onFriendList();
    for (const param of [null, 'add', 'scan', 'blocked']) {
      assert.ok(isRouteAvailable(state, createRoute('P13', param)), String(param));
    }
    assert.equal(isRouteAvailable(state, createRoute('P13', 'other')), false);
  });

  test('a page state from the browser storage is not trusted', () => {
    const state = openPersonMenu(onFriendList(), 'Leo88', MENU_SOURCE.FRIEND);
    assert.ok(isValidAppState(state));
    assert.equal(isValidAppState({ ...state, socialView: { addTab: 'camera' } }), false);
    assert.equal(isValidAppState({ ...state, socialView: { ...state.socialView, sheet: { kind: 'menu', nickname: 'Leo88', source: 'x' } } }), false);
    assert.equal(isValidAppState({ ...state, data: { ...state.data, social: { friends: 'Mika' } } }), false);
    assert.equal(isValidAppState({ ...state, data: { ...state.data, social: undefined } }), false);
  });

  test('has the 17 states of the new drafts of P13 (Part 3, section 5.3)', () => {
    const p13 = groupStates().find((group) => group.group === 'P13');
    assert.equal(p13.title, 'P13 Friends');
    assert.deepEqual(p13.states.map((state) => state.stateId), [
      'P13-A', 'P13-C', 'P13-D', 'P13-B', 'P13-E', 'P13-F', 'P13-G', 'P13-H', 'P13-I', 'P13-J', 'P13-K', 'P13-L', 'P13-M',
      'P13-N', 'P13-O', 'P13-P', 'P13-Q',
    ]);
    for (const listed of p13.states) {
      const state = openListedState(listed);
      assert.ok(isRouteAvailable(state, currentPageRoute(state)), listed.stateId);
      assert.ok(isValidAppState(state), listed.stateId);
      assert.ok(modelOf(state), listed.stateId);
    }
  });

  test('P13-I has the condition "Camera access: None"; P13-L has no network', () => {
    assert.equal(openListedState(findListedState('P13-I')).conditions.camera, CAMERA.NONE);
    assert.equal(openListedState(findListedState('P13-L')).conditions.network, NETWORK.OFF);
  });
});

describe('the summary of a friend and the sample QR code', () => {
  test('a friend with no message has an empty summary', () => {
    assert.deepEqual(friendSummary({ messages: [] }), { text: '', time: '' });
  });

  test('the QR pattern has the size of version 1, the three finder squares, and the same cells for the same text', () => {
    const cells = qrPattern('Jay');
    assert.equal(cells.length, QR_SIZE);
    assert.ok(cells.every((row) => row.length === QR_SIZE));
    assert.deepEqual(cells[0].slice(0, 7), [true, true, true, true, true, true, true]);
    assert.deepEqual(cells[1].slice(0, 7), [true, false, false, false, false, false, true]);
    assert.deepEqual(cells[3].slice(0, 8), [true, false, true, true, true, false, true, false]);
    assert.deepEqual(cells[20].slice(0, 7), [true, true, true, true, true, true, true]);
    assert.deepEqual(qrPattern('Jay'), cells);
    assert.notDeepEqual(qrPattern('Nina_P'), cells);
  });
});

describe('the social data from the browser storage', () => {
  test('a blocked friend with a chat that is not valid is not used', () => {
    const state = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), P13);
    const social = state.data.social;
    const blocked = [{ nickname: 'Dan77', relation: BLOCK_RELATION.FRIEND, friend: { nickname: 'Dan77', messages: 'x' }, request: null }];
    assert.equal(isValidAppState({ ...state, data: { ...state.data, social: { ...social, blocked } } }), false);
    assert.ok(isValidAppState(state));
  });
});
