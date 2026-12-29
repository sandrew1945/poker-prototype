import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  currentPageRoute, goBack, isRouteAvailable, isValidAppState, navigateTo, openListedState, setCondition, startFreeSession,
  tickAppState,
} from '../js/app-state.js';
import { findMessage, MAX_MESSAGE_LENGTH, MESSAGE_STATUS, messageTextOf } from '../js/chat.js';
import { buildCardRecordPageModel, buildChatModel } from '../js/chat-model.js';
import {
  cancelMessage, openCardRecord, openRecentHands, selectRecentHand, sendMessage, sendMessageAgain, typeMessage,
} from '../js/chat-state.js';
import { CONDITION_ID, NETWORK } from '../js/conditions.js';
import { openChat } from '../js/friends-state.js';
import { handCardFromRecord, isValidHandCard, recentShareableRecords } from '../js/hand-card.js';
import { buildHandCardModel } from '../js/hand-card-model.js';
import { withActionEdit } from '../js/hand-record.js';
import { createRoute } from '../js/navigation.js';
import { SITUATION_ID } from '../js/situations.js';
import { confirmBlock, openBlockConfirm, openPersonMenu, openReport, selectReportReason, submitReport, toggleMute } from '../js/social-state.js';
import { MENU_SOURCE, SHEET_KIND, socialViewOf } from '../js/social-view.js';
import { findListedState, groupStates } from '../js/state-list.js';
import { deleteRecord, findRecord, savePastHand } from '../js/tournament.js';

const NOW = new Date(2026, 10, 28, 16, 30, 0).getTime();
const MIKA = 'Mika';

/** A free session in the chat with Mika, from the friend list. */
function inChat(situationId = SITUATION_ID.IN_PROGRESS) {
  return openChat(navigateTo(startFreeSession(situationId), createRoute('P13')), MIKA);
}

function listed(stateId) {
  return openListedState(findListedState(stateId));
}

function offline(state) {
  return setCondition(state, CONDITION_ID.NETWORK, NETWORK.OFF);
}

function chatModelOf(state, nickname = MIKA) {
  return buildChatModel({
    social: state.data.social,
    nickname,
    view: state.socialView,
    isNetworkOn: state.conditions.network === NETWORK.ON,
    tournament: state.data.tournament,
  });
}

function mikaMessages(state) {
  return state.data.social.friends.find((friend) => friend.nickname === MIKA).messages;
}

/** In the chat of the free mode, the message ID of the card of Mika and of the own card of hand 19. */
const FRIEND_CARD_ID = 'Mika-2';
const OWN_CARD_ID = 'Mika-4';

function ownCardOf(state) {
  return findMessage(state.data.social, OWN_CARD_ID).message.card;
}

describe('P14 messages and hand cards (P14-A, M7-02-R3, R4, M7-04-R6)', () => {
  const model = chatModelOf(listed('P14-A'));

  test('shows the messages in the order of the time, with the time and "Sent" of the own messages', () => {
    assert.deepEqual(
      model.messages.map((message) => [message.isOwn, message.text ?? 'card', message.timeLine]),
      [
        [false, 'How did you play that AK?', '16:18'],
        [true, 'card', '16:19 · Sent'],
        [true, 'Should I bet the river?', '16:20 · Sent'],
        [false, 'A small bet for value is OK.', '16:21'],
        [true, 'card', null],
      ],
    );
    assert.equal(model.notice, null);
  });

  test('the card of hand 19 has the tournament name, the cards, the context, the stack, the board, and the result', () => {
    const card = model.messages[1].card;
    assert.equal(card.tournamentName, '2026-11-28 MTT NLH');
    assert.deepEqual(card.heroCards.map((field) => field.card), ['A♠', 'K♦']);
    assert.equal(card.contextText, 'CO · L5 · 200/400/400');
    assert.equal(card.stackText, '18,400 (46BB)');
    assert.deepEqual(card.board.cards.map((field) => field.card), ['K♥', '7♠', '2♦', '5♣', '9♥']);
    assert.deepEqual(card.result, { text: 'Hero wins · +6,200 (+15.5BB)', isUnsure: false });
    assert.equal(model.messages[1].canOpenRecord, true);
  });

  test('the card of hand 20 waits for the parse: it has only the context and "Parsing…" (M7-04-R9, M7-03-R11)', () => {
    const message = model.messages[4];
    assert.equal(message.isQueuedCard, true);
    assert.equal(message.canOpenRecord, false);
    assert.deepEqual(
      [message.card.isParsing, message.card.contextText, message.card.stackText, message.card.heroCards, message.card.result],
      [true, 'HJ · L5 · 200/400/400', '24,600 (62BB)', [], null],
    );
  });

  test('the card of a friend: the cards with no suit, "Board: Unknown", and "Hero lost" (P14-B, M7-03-R4)', () => {
    const card = chatModelOf(listed('P14-B')).messages[1].card;
    assert.equal(card.tournamentName, 'City Open Day 1');
    assert.deepEqual(card.heroCards.map((field) => field.card), ['Q', 'Q']);
    assert.equal(card.contextText, 'MP · L5 · 200/400/400');
    assert.deepEqual(card.board, { cards: [], isUnknown: true });
    assert.equal(card.result.text, 'Hero lost · −14,000 (−35BB)');
  });

  test('a hidden field "Tournament name and date" does not show (P14-C, M7-04-R6, M7-07-R7)', () => {
    const card = chatModelOf(listed('P14-C')).messages[0].card;
    assert.equal(card.tournamentName, null);
    assert.equal(card.contextText, 'CO · L5 · 200/400/400');
  });

  test('a time shows once for a group of the same sender at the same time (P14-B)', () => {
    const lines = chatModelOf(listed('P14-B')).messages.map((message) => message.timeLine);
    assert.deepEqual(lines, [null, '16:24']);
  });

  test('a record with no content cannot be a card; the full sample card is valid data', () => {
    const tournament = inChat().data.tournament;
    assert.throws(() => handCardFromRecord(findRecord(tournament, 27), tournament), RangeError);
    assert.ok(isValidHandCard(handCardFromRecord(findRecord(tournament, 19), tournament)));
    assert.equal(isValidHandCard({ ...handCardFromRecord(findRecord(tournament, 19), tournament), record: null }), false);
  });
});

describe('P14 send, queue, and the text that the player did not send (M7-02-R1, R4, R5, R10)', () => {
  test('"Send" puts the text in the chat with "Sent", and the chat goes to the top of the friend list (M7-02-A1)', () => {
    const sent = sendMessage(inChat(), MIKA, '  Should I bet the river?  ', NOW);
    const message = mikaMessages(sent).at(-1);
    assert.deepEqual([message.text, message.status, message.id], ['Should I bet the river?', MESSAGE_STATUS.SENT, 'Mika-7']);
    assert.equal(chatModelOf(sent).messages.at(-1).timeLine, '16:30 · Sent');
    const toLeo = sendMessage(openChat(sent, 'Leo88'), 'Leo88', 'Hi', NOW);
    assert.equal(toLeo.data.social.friends[0].nickname, 'Leo88');
  });

  test('an empty text sends nothing; a long text is cut at the limit', () => {
    const state = inChat();
    assert.equal(sendMessage(state, MIKA, '   ', NOW), state);
    assert.equal(messageTextOf('x'.repeat(MAX_MESSAGE_LENGTH + 10)).length, MAX_MESSAGE_LENGTH);
    assert.equal(messageTextOf(null), null);
  });

  test('without a network the message waits; when the network is back, it goes with no tap (M7-02-A3)', () => {
    const queued = sendMessage(offline(inChat()), MIKA, 'Are you on a break?', NOW);
    assert.equal(mikaMessages(queued).at(-1).status, MESSAGE_STATUS.QUEUED);
    assert.equal(chatModelOf(queued).notice, 'No network. Messages go when the network is back.');
    assert.equal(mikaMessages(tickAppState(queued, NOW + 1000)).at(-1).status, MESSAGE_STATUS.QUEUED);
    const back = tickAppState(setCondition(queued, CONDITION_ID.NETWORK, NETWORK.ON), NOW + 1000);
    assert.equal(mikaMessages(back).at(-1).status, MESSAGE_STATUS.SENT);
  });

  test('a card that waits for the parse stays queued when the network is back (M7-04-R9)', () => {
    const state = tickAppState(listed('P14-A'), NOW);
    assert.equal(mikaMessages(state).at(-1).status, MESSAGE_STATUS.QUEUED);
  });

  test('"Send again" and "Cancel" (P14-C, M7-02-R4, R5)', () => {
    const state = listed('P14-C');
    const notSent = mikaMessages(state)[2];
    const queued = mikaMessages(state)[3];
    assert.deepEqual([notSent.status, queued.status], [MESSAGE_STATUS.NOT_SENT, MESSAGE_STATUS.QUEUED]);
    assert.equal(mikaMessages(sendMessageAgain(state, MIKA, notSent.id))[2].status, MESSAGE_STATUS.QUEUED);
    const online = setCondition(state, CONDITION_ID.NETWORK, NETWORK.ON);
    assert.equal(mikaMessages(sendMessageAgain(online, MIKA, notSent.id))[2].status, MESSAGE_STATUS.SENT);
    const canceled = cancelMessage(state, MIKA, queued.id);
    assert.equal(findMessage(canceled.data.social, queued.id), null);
    assert.equal(cancelMessage(state, MIKA, notSent.id), state);
  });

  test('the typed text stays in the chat when the player leaves it; "Send" empties it (M7-02-R10, A7)', () => {
    const typed = typeMessage(inChat(), MIKA, 'I think the river ch', NOW);
    const left = goBack(typed);
    assert.deepEqual(currentPageRoute(left), createRoute('P13'));
    const again = openChat(left, MIKA);
    assert.equal(again.data.social.friends[0].unsentText, 'I think the river ch');
    const sent = sendMessage(again, MIKA, 'I think the river check is fine.', NOW);
    assert.equal(sent.data.social.friends[0].unsentText, '');
    assert.equal(listed('P14-C').data.social.friends[0].unsentText, 'I think the river ch');
  });

  test('the data of a chat stay valid for the browser storage after a send', () => {
    assert.ok(isValidAppState(sendMessage(inChat(), MIKA, 'Hello', NOW)));
  });
});

describe('P14 hand cards: full record, deleted record, and "+ Hand" (M7-03-R9, R14, M7-04-R7, R8, R10)', () => {
  test('a sent card does not change when the player changes the record on P08 (M7-03-R9, M7-03-A6)', () => {
    const state = inChat();
    const before = buildHandCardModel(ownCardOf(state));
    assert.equal(before.tournamentName, '2026-11-28 MTT NLH');
    const tournament = state.data.tournament;
    const changedRecord = withActionEdit(findRecord(tournament, 19), 'preflop-0', { type: 'raiseTo', chips: 1200 });
    const records = tournament.records.map((record) => (record.handNumber === 19 ? changedRecord : record));
    const changed = { ...state, data: { ...state.data, tournament: { ...tournament, records } } };
    assert.deepEqual(buildHandCardModel(ownCardOf(changed)), before);
    assert.notDeepEqual(handCardFromRecord(changedRecord, tournament).record, ownCardOf(state).record);
  });

  test('"View full record" of an own card opens the own P08 (M7-04-R8)', () => {
    const state = inChat();
    const opened = openCardRecord(state, OWN_CARD_ID);
    assert.deepEqual(currentPageRoute(opened), createRoute('P08', 19));
    assert.deepEqual(currentPageRoute(goBack(opened)), createRoute('P14', MIKA));
  });

  test('"View full record" of a card of a friend opens the record that the player cannot change (P14-E, M7-04-R7)', () => {
    const state = listed('P14-B');
    const opened = openCardRecord(state, 'Mika-2');
    assert.deepEqual(currentPageRoute(opened), createRoute('P14', 'card-Mika-2'));
    const model = buildCardRecordPageModel(opened.data.social, 'Mika-2');
    assert.deepEqual(
      [model.title, model.tag, model.sentAtText, model.tournamentName, model.contextText, model.stageLines, model.actualText, model.hasLegend],
      [
        'Hand of Mika', 'Read-only', 'The card as Mika sent it at 16:24', 'City Open Day 1',
        'L5 · 200/400/400 · MP · 9 players · 14,000 (35BB)', ['Stage: 212 / 530 left · Avg 25,000 · synced 15:40'],
        'Net −14,000 (−35BB)', true,
      ],
    );
    assert.deepEqual(model.body.streets.map((street) => [street.label, street.isKnown, street.actions.length]), [
      ['Pre-flop', true, 2], ['Flop', false, 0], ['Turn', false, 0], ['River', false, 0],
    ]);
    assert.ok(model.body.streets.flatMap((street) => street.actions).every((action) => action.isControl === false));
    assert.deepEqual(model.body.resultRow, { text: 'Hero lost', isUnknown: false });
  });

  test('the chat of the friend list has the card of Mika: it opens P14-E with no tool (P14-B, P14-E, M7-04-A4)', () => {
    const state = inChat();
    const friendCard = chatModelOf(state).messages[1];
    assert.deepEqual([friendCard.id, friendCard.isOwn, friendCard.canOpenRecord, friendCard.timeLine], [FRIEND_CARD_ID, false, true, '16:10']);
    assert.equal(friendCard.card.tournamentName, 'City Open Day 1');
    const opened = openCardRecord(state, FRIEND_CARD_ID);
    assert.deepEqual(currentPageRoute(opened), createRoute('P14', 'card-Mika-2'));
    const model = buildCardRecordPageModel(opened.data.social, FRIEND_CARD_ID);
    assert.deepEqual([model.title, model.tag, model.sentAtText], ['Hand of Mika', 'Read-only', 'The card as Mika sent it at 16:10']);
    assert.deepEqual(currentPageRoute(goBack(opened)), createRoute('P14', MIKA));
  });

  test('the chat of the friend list shows its messages in the order of the time (M7-02-R3)', () => {
    assert.deepEqual(
      chatModelOf(inChat()).messages.map((message) => [message.isOwn, message.text ?? 'card', message.timeLine]),
      [
        [false, 'I lost a big one. Look:', null],
        [false, 'card', '16:10'],
        [false, 'How did you play that AK?', '16:18'],
        [true, 'card', '16:19 · Sent'],
        [true, 'Should I bet the river?', '16:20 · Sent'],
        [false, 'I like the turn bet. Why no bet on the river?', '16:20'],
      ],
    );
  });

  test('a card of a deleted record shows the card as the player sent it, with "Record deleted" (P14-F, M7-03-R14)', () => {
    const state = listed('P14-F');
    assert.equal(findRecord(state.data.tournament, 19), null);
    assert.deepEqual(currentPageRoute(state), createRoute('P14', 'card-Mika-2'));
    const model = buildCardRecordPageModel(state.data.social, 'Mika-2');
    assert.deepEqual([model.title, model.tag, model.sentAtText, model.contextText, model.hasLegend], [
      'Hand 19', 'Record deleted', 'The card as you sent it at 16:19', 'L5 · 200/400/400 · CO · 9 players · 18,400 (46BB)', false,
    ]);
    assert.deepEqual(model.stageLines, ['Stage: 148 / 412 left · Avg 31,200 · synced 15:58', 'After registration closed']);
    assert.equal(model.body.showdown.decision.text, 'Hero wins');
    assert.equal(model.actualText, 'Net +6,200 (+15.5BB)');
    assert.deepEqual(currentPageRoute(openCardRecord(inChatWithout19(), 'Mika-2')), createRoute('P14', 'card-Mika-2'));
  });

  test('"+ Hand" lists the records that the player can share, the newest first (P14-D, M7-03-R10)', () => {
    const state = openRecentHands(inChat());
    const sheet = chatModelOf(state).sheet;
    assert.equal(sheet.title, 'Send a hand to Mika');
    assert.deepEqual(sheet.rows.slice(0, 6).map((row) => [row.text, row.marks]), [
      ['#26 · 16:13 · L5 · SB', ['Key hand']],
      ['#24 · 16:09 · L5 · UTG', []],
      ['#23 · 16:07 · L5 · MP', []],
      ['#22 · 16:05 · L5 · MP', ['Draft']],
      ['#21 · 16:04 · L5 · LJ', ['Question']],
      ['#20 · 16:03 · L5 · HJ', ['Key hand', 'Draft']],
    ]);
    assert.equal(sheet.note, 'Hands that are not recorded are not in this list.');
    assert.ok(recentShareableRecords(state.data.tournament).every((record) => record.text));
    assert.deepEqual(recentShareableRecords(null), []);
  });

  test('a sent card keeps the number of the send, and it still opens its hand after an insert (M4-10-A17)', () => {
    const state = listed('P14-A');
    const past = { text: '72o f', tags: [], afterRecordId: 12, isDraft: false, time: '16:22' };
    const tournament = savePastHand(state.data.tournament, past);
    const inserted = { ...state, data: { ...state.data, tournament } };
    const card = inserted.data.social.friends[0].messages[1].card;
    assert.deepEqual([card.handNumber, card.source.recordId], [19, 19]);
    assert.equal(findRecord(tournament, 19).handNumber, 20);
    assert.deepEqual(currentPageRoute(openCardRecord(inserted, 'Mika-2')), createRoute('P08', 19));
  });

  test('a hand of "Recent hands" opens the route of P15; the chat stays before it in the trail (M7-04-A9)', () => {
    const opened = selectRecentHand(openRecentHands(inChat()), 26);
    assert.deepEqual(currentPageRoute(opened), createRoute('P15', 26));
    assert.deepEqual(opened.trail.at(-2), createRoute('P14', MIKA));
    assert.equal(socialViewOf(opened.socialView).sheet, null);
    const state = inChat();
    assert.equal(selectRecentHand(state, 999), state);
  });
});

/** The chat of P14-A with the record #19 deleted. */
function inChatWithout19() {
  const state = listed('P14-A');
  return { ...state, data: { ...state.data, tournament: deleteRecord(state.data.tournament, 19) } };
}

describe('P14 menu, block, and report of a message (M7-08-R1 to R9)', () => {
  test('the menu has "Mute messages", "Block", and "Report"; the switch saves at once (P14-B, M7-08-R9)', () => {
    const menu = openPersonMenu(inChat(), MIKA, MENU_SOURCE.CHAT);
    assert.deepEqual(chatModelOf(menu).sheet, { kind: SHEET_KIND.MENU, title: MIKA, mute: { isOn: false, isEnabled: true }, canAct: true });
    const muted = toggleMute(menu);
    assert.equal(muted.data.social.friends[0].isMuted, true);
    assert.equal(chatModelOf(muted).sheet.mute.isOn, true);
    assert.equal(toggleMute(offline(menu)).data.social.friends[0].isMuted, false);
  });

  test('"Block" in the chat asks first; then the friend list shows, with no friend Mika (P14-H, M7-08-A1)', () => {
    const confirmation = openBlockConfirm(openPersonMenu(inChat(), MIKA, MENU_SOURCE.CHAT));
    assert.deepEqual(chatModelOf(confirmation).sheet.lines, [
      'Mika cannot send you messages, hand cards, or friend requests.',
      'The App does not tell Mika.',
    ]);
    const blocked = confirmBlock(confirmation);
    assert.deepEqual(currentPageRoute(blocked), createRoute('P13'));
    assert.equal(blocked.data.social.friends.some((friend) => friend.nickname === MIKA), false);
    assert.equal(isRouteAvailable(blocked, createRoute('P14', MIKA)), false);
  });

  test('press and hold on a message of the friend reports this message (P14-G, P3-Q37)', () => {
    const report = openReport(listed('P14-B'), MIKA, 'Mika-2');
    const sheet = chatModelOf(report).sheet;
    assert.equal(sheet.title, 'Report this message');
    assert.equal(sheet.messageLine, 'Mika · 16:24 · Hand card');
    const textLine = chatModelOf(openReport(listed('P14-B'), MIKA, 'Mika-1')).sheet.messageLine;
    assert.equal(textLine, 'Mika · 16:24 · Message');
    const sent = submitReport(selectReportReason(report, 'spam', ''), '', NOW);
    assert.equal(sent.data.social.reports[0].messageId, 'Mika-2');
    assert.equal(chatModelOf(sent).sheet.kind, SHEET_KIND.REPORT_RECEIVED);
  });
});

describe('P14 routes and the tool "State list"', () => {
  test('a chat route needs a friend; a card route needs a card message', () => {
    const state = inChat();
    assert.ok(isRouteAvailable(state, createRoute('P14', MIKA)));
    assert.ok(isRouteAvailable(state, createRoute('P14', 'card-Mika-2')));
    assert.ok(isRouteAvailable(state, createRoute('P14', 'card-Mika-4')));
    assert.equal(isRouteAvailable(state, createRoute('P14', 'Nobody')), false);
    assert.equal(isRouteAvailable(state, createRoute('P14', 'card-Mika-1')), false);
    assert.equal(isRouteAvailable(state, createRoute('P14')), false);
    assert.equal(buildCardRecordPageModel(state.data.social, 'Mika-1'), null);
    assert.equal(chatModelOf(state, 'Nobody'), null);
  });

  test('opening the chat reads its messages (M7-02-R7)', () => {
    assert.equal(inChat().data.social.friends[0].unread, 0);
  });

  test('P14-I has no tournament in progress: the page shows no status bar (M7-02-R9)', () => {
    const state = listed('P14-I');
    assert.equal(state.data.tournament.status, 'ended');
    assert.equal(chatModelOf(state).messages.length, 4);
  });

  test('has the 9 states of the new drafts of P14 (Part 3, section 5.3)', () => {
    const p14 = groupStates().find((group) => group.group === 'P14');
    assert.equal(p14.title, 'P14 Chat');
    assert.deepEqual(p14.states.map((state) => state.stateId), [
      'P14-A', 'P14-B', 'P14-C', 'P14-D', 'P14-E', 'P14-F', 'P14-G', 'P14-H', 'P14-I',
    ]);
    for (const listedState of p14.states) {
      const state = openListedState(listedState);
      assert.ok(isRouteAvailable(state, currentPageRoute(state)), listedState.stateId);
      assert.ok(isValidAppState(state), listedState.stateId);
    }
  });

  test('P14-C has no network; P14-D shows "Recent hands"', () => {
    assert.equal(listed('P14-C').conditions.network, NETWORK.OFF);
    assert.equal(socialViewOf(listed('P14-D').socialView).sheet.kind, SHEET_KIND.HANDS);
  });
});
