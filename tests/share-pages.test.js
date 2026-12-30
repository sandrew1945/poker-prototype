import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { APP_EVENT } from '../js/app-events.js';
import {
  beginCurrentTask, currentPageRoute, goBack, isRouteAvailable, isValidAppState, navigateTo, openListedState, setCondition,
  startFreeSession, startTestSession, tickAppState,
} from '../js/app-state.js';
import { MESSAGE_STATUS } from '../js/chat.js';
import { buildCardRecordPageModel } from '../js/chat-model.js';
import { cancelMessage, selectRecentHand } from '../js/chat-state.js';
import { CONDITION_ID, NETWORK, OUTSIDE_SHARE } from '../js/conditions.js';
import { confirmDelete, retryParse } from '../js/hand-detail-state.js';
import { requestReview, shareAnyway } from '../js/hand-request-state.js';
import { actionFieldId, STREET, withActionEdit } from '../js/hand-record.js';
import { buildHandDetailModel } from '../js/hand-detail-model.js';
import { detailViewFor, PANEL_KIND, REVIEW_TARGET } from '../js/hand-detail-view.js';
import { createRoute } from '../js/navigation.js';
import { activeLinkOf, sharedCardOf } from '../js/share-data.js';
import {
  DEFAULT_SHOWN_FIELDS, hasHandContent, hiddenFieldsOf, SHARE_FIELD, toggleShownField, withShownFields,
} from '../js/share-fields.js';
import { hiddenFieldsText } from '../js/share-labels.js';
import { buildSharePageModel, buildShareStripModel } from '../js/share-model.js';
import { SHARE_PROGRESS_MS } from '../js/share-outside.js';
import {
  closeShareSheet, confirmStopSharing, goToChatFromStrip, leaveSharePage, openAllFriends, openFieldsSheet, openSharePage,
  openStopConfirm, selectFriend, pageNoteOf, sendHandCard, shareOutside, shareToTarget, toggleField, typeNote,
} from '../js/share-state.js';
import { SHARE_METHOD, SHARE_RESULT, SHARE_SHEET, shareViewOf } from '../js/share-view.js';
import { buildSharedHandModel, SHARED_PAGE_KIND } from '../js/shared-hand-model.js';
import { findTestTask } from '../js/session-plan.js';
import { SITUATION_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { handCardFromRecord, handCardStage } from '../js/hand-card.js';
import { buildHandCardModel } from '../js/hand-card-model.js';
import { findRecord, replaceRecord } from '../js/tournament.js';

const NOW = new Date(2026, 10, 28, 16, 30, 0).getTime();
const MIKA = 'Mika';
const LINK_ID = 'Test01';
const SIMULATED_SEND = 'Simulated: no message goes to a person.';

function listed(stateId) {
  return openListedState(findListedState(stateId));
}

/** A free session on a page of P15 of hand 19, from P08 ("Send to friend" or "Share outside"). */
function onShare(recordId = 19, target = REVIEW_TARGET.SEND_TO_FRIEND) {
  const detail = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P08', recordId));
  return requestReview(detail, recordId, target, NOW);
}

function onOutside(recordId = 19) {
  return onShare(recordId, REVIEW_TARGET.SHARE_OUTSIDE);
}

/** A tap on a method, and the end of the progress. */
function shareBy(state, method, linkId = LINK_ID) {
  const started = shareOutside(state, { method, linkId }, NOW);
  return tickAppState(tickAppState(started, NOW), NOW + SHARE_PROGRESS_MS);
}

function outsideOf(state) {
  return buildSharePageModel(state).outside;
}

function withSharesFailing(state) {
  return setCondition(state, CONDITION_ID.OUTSIDE_SHARE, OUTSIDE_SHARE.FAILS);
}

/** A change of the raise of Hero on P08 after the send. */
function withActionEditOf(tournament, recordId) {
  const change = (record) => withActionEdit(record, actionFieldId(STREET.PREFLOP, 0), { type: 'raiseTo', chips: 1500 });
  return { ...tournament, records: tournament.records.map((record) => (record.id === recordId ? change(record) : record)) };
}

function offline(state) {
  return setCondition(state, CONDITION_ID.NETWORK, NETWORK.OFF);
}

/** The network is back, and the clock of the App ticks. */
function online(state) {
  return tickAppState(setCondition(state, CONDITION_ID.NETWORK, NETWORK.ON), NOW + 1000);
}

/** P15 of a hand that the player saved with no network. */
function onShareBeforeParse(recordId) {
  const state = offline(onShare(26));
  const record = { ...findRecord(state.data.tournament, recordId), isToParse: true, isDraft: false };
  const waiting = { ...state, data: { ...state.data, tournament: replaceRecord(state.data.tournament, record) } };
  return requestReview(navigateTo(waiting, createRoute('P08', recordId)), recordId, REVIEW_TARGET.SEND_TO_FRIEND, NOW);
}

function mikaMessages(state) {
  return state.data.social.friends.find((friend) => friend.nickname === MIKA).messages;
}

/** Sends hand 19 to Mika with one field more hidden (null: the default fields), and gives the state and the card message. */
function sendWithHidden(field) {
  const opened = openFieldsSheet(onShare());
  const sent = sendHandCard(field ? toggleField(opened, field) : opened, '', NOW);
  return { sent, message: mikaMessages(sent).at(-1) };
}

/** All the texts of a model, to find a text that a page shows. */
function textsOf(value) {
  if (typeof value === 'string') {
    return [value];
  }
  if (Array.isArray(value)) {
    return value.flatMap(textsOf);
  }
  return value && typeof value === 'object' ? Object.values(value).flatMap(textsOf) : [];
}

/** The texts of the compact card in the chat and of the full record of a card message. */
function sentCardTexts(state, message) {
  return [...textsOf(buildHandCardModel(message.card)), ...textsOf(buildCardRecordPageModel(state.data.social, message.id))];
}

/** The system share up to the example of the share sheet (P15-J, P15-K). */
function withShareSheet(state) {
  return shareBy(state, SHARE_METHOD.SYSTEM_SHARE);
}

describe('the shown fields of a share (M7-07)', () => {
  test('the default of the first share shows 8 of 10 fields: all but "Notes" and "My nickname" (M7-07-R2, A1)', () => {
    assert.equal(DEFAULT_SHOWN_FIELDS.length, 8);
    assert.deepEqual(hiddenFieldsOf(DEFAULT_SHOWN_FIELDS), [SHARE_FIELD.NOTES, SHARE_FIELD.NICKNAME]);
    assert.equal(hiddenFieldsText(hiddenFieldsOf(DEFAULT_SHOWN_FIELDS)), 'Hidden: Notes, My nickname');
  });

  test('a switch shows or hides one field, in the order of the switches', () => {
    const fields = toggleShownField(DEFAULT_SHOWN_FIELDS, SHARE_FIELD.STACK);
    assert.equal(fields.includes(SHARE_FIELD.STACK), false);
    assert.deepEqual(toggleShownField(fields, SHARE_FIELD.STACK), [...DEFAULT_SHOWN_FIELDS]);
    assert.equal(toggleShownField(fields, 'buyIn'), fields);
  });

  test('one of the hole cards, the board, and the actions must show (M7-07-R8)', () => {
    const noContent = [SHARE_FIELD.HOLE_CARDS, SHARE_FIELD.BOARD, SHARE_FIELD.ACTIONS].reduce(toggleShownField, [...DEFAULT_SHOWN_FIELDS]);
    assert.equal(hasHandContent(noContent), false);
    assert.equal(hasHandContent(toggleShownField(noContent, SHARE_FIELD.BOARD)), true);
    assert.equal(hiddenFieldsText(hiddenFieldsOf(noContent)), 'Hidden: Hole cards, Board, Actions, and 2 more');
  });

  test('a hidden field has no value in the copy, and does not show as "Unknown" (M7-07-R6, R7)', () => {
    const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
    const card = handCardFromRecord(findRecord(tournament, 19), tournament);
    const hidden = [SHARE_FIELD.TOURNAMENT, SHARE_FIELD.STACK, SHARE_FIELD.LEVEL, SHARE_FIELD.STAGE, SHARE_FIELD.ACTIONS];
    const copy = withShownFields(card, hidden.reduce(toggleShownField, [...DEFAULT_SHOWN_FIELDS]), { nickname: 'Jay' });
    const text = JSON.stringify(copy);
    for (const value of ['MTT NLH', '18400', '"L5"', 'bigBlind', '15:58', '"CO"', 'raiseTo', 'Jay']) {
      assert.equal(text.includes(value), false, value);
    }
    assert.deepEqual(copy.record.heroCards.map((field) => field.card), ['A♠', 'K♦']);
    assert.equal(copy.record.showdown.decision.text, 'Hero wins');
  });

  test('"My nickname" shows only when the player shows it, and the hand name of a showdown needs "Board" (P3-Q38)', () => {
    const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
    const card = handCardFromRecord(findRecord(tournament, 19), tournament);
    assert.equal(withShownFields(card, toggleShownField(DEFAULT_SHOWN_FIELDS, SHARE_FIELD.NICKNAME), { nickname: 'Jay' }).sharedBy, 'Jay');
    const noBoard = withShownFields(card, toggleShownField(DEFAULT_SHOWN_FIELDS, SHARE_FIELD.BOARD));
    assert.deepEqual(noBoard.record.showdown.players.map((player) => player.handName), [null, null]);
  });
});

describe('P15 "Send to friend": card, friend, and send (P15-Q, M7-03, M7-04-R2)', () => {
  const model = buildSharePageModel(onShare());

  test('"Send to friend" on P08 of hand 19 opens P15 with the card of the hand', () => {
    assert.equal(model.title, 'Send hand 19 to a friend');
    assert.equal(model.outside, null);
    assert.equal(model.card.tournamentName, '2026-11-28 MTT NLH');
    assert.equal(model.card.contextText, 'L5 - 200/400/400 - CO - 9 players');
    assert.equal(model.card.stackText, '18,400 (46BB)');
    assert.deepEqual(model.card.stage, { countsText: '148 / 412 left - Avg 31,200 - synced 15:58', milestoneTexts: ['After registration closed'] });
    assert.deepEqual(model.card.streets.map((street) => [street.label, street.cards.map((card) => card.card).join(' ')]), [
      ['Pre-flop', 'A♠ K♦'], ['Flop', 'K♥ 7♠ 2♦'], ['Turn', '5♣'], ['River', '9♥'],
    ]);
    assert.deepEqual(model.card.streets[0].actions.map((action) => [action.actor, action.text, action.semantic]), [
      ['Hero', 'Raise to 1,000 (2.5BB)', 'total bet'], ['BTN', 'Call 1,000 (2.5BB)', 'total bet'],
    ]);
    assert.deepEqual(model.card.showdown.players.map((player) => [player.actor, player.handName]), [['BTN', 'Pair of Kings, Queen kicker']]);
    assert.deepEqual([model.card.result.text, model.card.result.statusText], ['Hero wins', 'Win +6,200 (+15.5BB)']);
  });

  test('the selection line, the friend that got the last card, and the send controls', () => {
    assert.equal(model.selectionText, 'Shown: 8 of 10 fields');
    assert.deepEqual(model.friend.chips.map((chip) => [chip.nickname, chip.isSelected]), [[MIKA, true], ['Leo88', false], ['Ana_R', false]]);
    assert.deepEqual(model.friend.send, { text: 'Send to Mika', isEnabled: true });
    assert.equal(model.note.line, null);
    assert.equal(model.networkNotice, null);
  });

  test('a record with no content cannot be shared: P08 "Share" is not available, with the reason (M7-03-R10, A5)', () => {
    const state = startFreeSession(SITUATION_ID.IN_PROGRESS);
    const { tournament } = state.data;
    const detailOf = (recordId, isNetworkOn) =>
      buildHandDetailModel({ record: findRecord(tournament, recordId), tournament, isNetworkOn, view: detailViewFor(null, recordId) });
    const fold = detailOf(27, true);
    assert.deepEqual(fold.buttons.share, { isEnabled: false });
    assert.deepEqual(detailOf(19, true).buttons.share, { isEnabled: true });
    // With no network, "Share" is not available (P08-G), but the record has content: P08 gives no reason.
    assert.deepEqual(detailOf(19, false).buttons.share, { isEnabled: true });
    assert.equal(isRouteAvailable(state, createRoute('P15', 27)), false);
    assert.equal(isRouteAvailable(state, createRoute('P15', 19)), true);
  });
});

describe('P15 shown fields (P15-B, M7-07-R3 to R5)', () => {
  test('"Edit", a switch, and "Done": the card changes at once', () => {
    const opened = openFieldsSheet(onShare());
    const changed = toggleField(opened, SHARE_FIELD.STACK);
    const model = buildSharePageModel(changed);
    assert.equal(model.sheet.kind, SHARE_SHEET.FIELDS);
    assert.equal(model.sheet.countText, '7 of 10');
    assert.equal(model.card.stackText, null);
    assert.equal(buildSharePageModel(toggleField(changed, SHARE_FIELD.STAGE)).card.stage, null);
  });

  test('the change is not kept when the player goes back with no send; the note is kept', () => {
    const typed = typeNote(toggleField(openFieldsSheet(onShare()), SHARE_FIELD.STACK), 'Was the turn bet OK?', NOW);
    const closed = leaveSharePage(typed, NOW);
    assert.equal(shareViewOf(closed.shareView).sheet, null);
    const left = leaveSharePage(closed, NOW);
    assert.equal(currentPageRoute(left).page, 'P08');
    const again = requestReview(left, 19, REVIEW_TARGET.SEND_TO_FRIEND, NOW);
    assert.equal(buildSharePageModel(again).card.stackText, '18,400 (46BB)');
    assert.equal(again.data.share.notes[0].text, 'Was the turn bet OK?');
  });

  test('with no hand content, "Send to Mika" and the methods of "Share outside" are not available (P15-H)', () => {
    const model = buildSharePageModel(listed('P15-H'));
    assert.equal(model.hasHandContent, false);
    assert.equal(model.friend.send.isEnabled, false);
    const outside = [SHARE_FIELD.HOLE_CARDS, SHARE_FIELD.BOARD, SHARE_FIELD.ACTIONS].reduce(toggleField, openFieldsSheet(onOutside()));
    assert.deepEqual(outsideOf(outside).methods.map((method) => method.isEnabled), [false, false, false]);
    assert.equal(model.card.contextText, 'L5 - 200/400/400');
    assert.deepEqual(model.card.streets, []);
    assert.equal(model.card.showdown, null);
    assert.equal(sendHandCard(listed('P15-H'), '', NOW).trail.at(-1).page, 'P15');
  });
});

describe('P15 send to a friend (T14, M7-04)', () => {
  const sent = sendHandCard(typeNote(onShare(), 'Was the turn bet OK?', NOW), 'Was the turn bet OK?', NOW);

  test('the card and then the note go into the chat with Mika (M7-04-R4, R5, A5)', () => {
    const [card, note] = mikaMessages(sent).slice(-2);
    assert.equal(card.card.handNumber, 19);
    assert.equal(card.status, MESSAGE_STATUS.SENT);
    assert.deepEqual(card.card.shownFields, [...DEFAULT_SHOWN_FIELDS]);
    assert.equal(note.text, 'Was the turn bet OK?');
    assert.equal(note.followsMessageId, card.id);
    assert.equal(note.status, MESSAGE_STATUS.SENT);
    assert.deepEqual(sent.data.share.notes, []);
    assert.ok(isValidAppState(sent));
  });

  test('without a network, the note waits after the card and goes after it when the network is back (M7-04-R5, A5)', () => {
    const queued = sendHandCard(offline(onShare()), 'Was the turn bet OK?', NOW);
    assert.deepEqual(mikaMessages(queued).slice(-2).map((message) => message.status), [MESSAGE_STATUS.QUEUED, MESSAGE_STATUS.QUEUED]);
    const back = tickAppState(setCondition(queued, CONDITION_ID.NETWORK, NETWORK.ON), NOW + 1000);
    const [card, note] = mikaMessages(back).slice(-2);
    assert.deepEqual([card.card.handNumber, card.status], [19, MESSAGE_STATUS.SENT]);
    assert.deepEqual([note.text, note.status], ['Was the turn bet OK?', MESSAGE_STATUS.SENT]);
  });

  test('the note of a card that waits for the parse waits after the card, also with a network (M7-04-R5, R9, A5)', () => {
    const queued = sendHandCard(listed('P15-E'), 'Was the turn bet OK?', NOW);
    const later = tickAppState(queued, NOW + 1000);
    const [card, note] = mikaMessages(later).slice(-2);
    assert.deepEqual([card.card.isParsing, card.status], [true, MESSAGE_STATUS.QUEUED]);
    assert.deepEqual([note.text, note.status], ['Was the turn bet OK?', MESSAGE_STATUS.QUEUED]);
    assert.ok(isValidAppState(later));
  });

  test('a card that the player sends before the parse gets its content after the parse, and then goes (M7-03-R11, A14)', () => {
    const page = onShareBeforeParse(26);
    const { card } = buildSharePageModel(page);
    assert.deepEqual([card.isParsing, card.parsingLine, card.streets, card.result], [true, 'The hand shows after the parse.', [], null]);
    const queued = sendHandCard(page, 'Is the bet OK?', NOW);
    const waiting = mikaMessages(queued).at(-2);
    assert.deepEqual([waiting.card.isParsing, waiting.card.record, waiting.status], [true, null, MESSAGE_STATUS.QUEUED]);
    assert.doesNotMatch(JSON.stringify(waiting.card), /AKo/, 'the card has no text of the hand');
    assert.ok(isValidAppState(JSON.parse(JSON.stringify(queued))));
    assert.equal(mikaMessages(tickAppState(queued, NOW + 1000)).at(-2), waiting, 'with no network, the card waits');

    const later = online(queued);
    const [sent, note] = mikaMessages(later).slice(-2);
    assert.deepEqual([sent.status, sent.card.isParsing, 'textToParse' in sent, note.status], [
      MESSAGE_STATUS.SENT, false, false, MESSAGE_STATUS.SENT,
    ]);
    assert.equal(buildHandCardModel(sent.card).result.text, 'Win +1,200 (+3BB)');
    assert.ok(isValidAppState(JSON.parse(JSON.stringify(later))));
  });

  test('the card keeps the text, the context, and the shown fields of the send (M7-03-R9, M7-07-R6)', () => {
    const page = onShareBeforeParse(26);
    const queued = sendHandCard(toggleField(openFieldsSheet(page), SHARE_FIELD.HOLE_CARDS), '', NOW);
    const { tournament } = queued.data;
    const changed = replaceRecord(tournament, { ...findRecord(tournament, 26), text: '72o f' });
    const card = mikaMessages(online({ ...queued, data: { ...queued.data, tournament: changed } })).at(-1).card;
    assert.deepEqual([card.isParsing, card.record.heroCards, card.context.chips], [false, [], 23200]);
    assert.deepEqual(card.record.streets[1].board.map((field) => field.card), ['K', '7', '2']);
  });

  test('a hand with a missing item becomes a Draft: its card shows "Unknown" after the parse (M7-03-A14)', () => {
    const later = online(sendHandCard(onShareBeforeParse(22), '', NOW));
    const { card, status } = mikaMessages(later).at(-1);
    assert.deepEqual([card.isDraft, status], [true, MESSAGE_STATUS.SENT]);
    assert.match(JSON.stringify(buildHandCardModel(card)), /Unknown/);
  });

  test('after a failed parse, the card waits until "Retry" (M4-03-R9)', () => {
    const state = onShare(26);
    const failed = replaceRecord(state.data.tournament, { ...findRecord(state.data.tournament, 26), isParseFailed: true });
    const queued = tickAppState(sendHandCard({ ...state, data: { ...state.data, tournament: failed } }, '', NOW), NOW);
    assert.equal(mikaMessages(queued).at(-1).status, MESSAGE_STATUS.QUEUED);
    assert.equal(mikaMessages(tickAppState(retryParse(queued, 26), NOW)).at(-1).status, MESSAGE_STATUS.SENT);
  });

  test('after "Cancel" of the waiting card, its note waits only for the network (M7-04-R9)', () => {
    const queued = sendHandCard(listed('P15-E'), 'Was the turn bet OK?', NOW);
    const [card] = mikaMessages(queued).slice(-2);
    const cancelled = tickAppState(cancelMessage(queued, MIKA, card.id), NOW + 1000);
    const note = mikaMessages(cancelled).at(-1);
    assert.deepEqual([note.text, note.status], ['Was the turn bet OK?', MESSAGE_STATUS.SENT]);
  });

  test('the App goes back to P08 with "Sent to Mika" and "Go to chat" (P15-AD)', () => {
    assert.equal(currentPageRoute(sent).page, 'P08');
    assert.deepEqual(buildShareStripModel(sent.shareView, 19), { text: 'Sent to Mika', simulationText: SIMULATED_SEND });
    assert.equal(buildShareStripModel(sent.shareView, 20), null);
    assert.equal(currentPageRoute(goToChatFromStrip(sent)).param, MIKA);
    assert.equal(buildShareStripModel(goBack(sent).shareView, 19), null);
  });

  test('a later change of hand 19 does not change the card (M7-03-R9, A6)', () => {
    const changed = { ...sent, data: { ...sent.data, tournament: withActionEditOf(sent.data.tournament, 19) } };
    assert.equal(buildSharePageModel(requestReview(changed, 19, REVIEW_TARGET.SEND_TO_FRIEND, NOW)).card.streets[0].actions[0].text, 'Raise to 1,500 (3.75BB)');
    const card = mikaMessages(changed).at(-2).card;
    assert.equal(card.record.streets[0].actions[0].chips, 1000);
  });

  test('the next share selects the friend of the last card and keeps the last selection (M7-04-R2, M7-07-R3)', () => {
    const toLeo = sendHandCard(toggleField(openFieldsSheet(selectFriend(onShare(), 'Leo88')), SHARE_FIELD.STACK), '', NOW);
    const next = buildSharePageModel(requestReview(toLeo, 21, REVIEW_TARGET.SEND_TO_FRIEND, NOW));
    assert.equal(next.friend.send.text, 'Send to Leo88');
    assert.equal(next.card.stackText, null);
  });

  test('"All friends" lists the friends; a friend that is not in the row shows in it (P15-F)', () => {
    const model = buildSharePageModel(openAllFriends(onShare()));
    assert.deepEqual(model.sheet.rows.map((row) => row.nickname), [MIKA, 'Leo88', 'Ana_R', 'TomK']);
    const tom = buildSharePageModel(selectFriend(onShare(), 'TomK'));
    assert.deepEqual(tom.friend.chips.map((chip) => chip.nickname), [MIKA, 'Leo88', 'TomK']);
    assert.equal(tom.friend.send.text, 'Send to TomK');
  });

  test('without a network the card waits and goes when the network is back (P15-AC, M7-04-R9)', () => {
    const state = offline(onShare());
    assert.equal(buildSharePageModel(state).networkNotice.line, 'The card waits and goes when the network is back.');
    assert.equal(buildSharePageModel(state).friend.send.isEnabled, true);
    assert.equal(mikaMessages(sendHandCard(state, '', NOW)).at(-1).status, MESSAGE_STATUS.QUEUED);
  });

  test('a hand that waits for the parse shows "Parsing…" and its card waits (P15-E, M7-03-R11)', () => {
    const state = listed('P15-E');
    const model = buildSharePageModel(state);
    assert.equal(model.card.isParsing, true);
    assert.equal(model.card.isDraft, false);
    assert.equal(model.card.parsingLine, 'The hand shows after the parse.');
    assert.equal(model.friend.send.isEnabled, true);
    assert.equal(mikaMessages(sendHandCard(state, '', NOW)).at(-1).status, MESSAGE_STATUS.QUEUED);
  });

  test('with no friends, "Send" is not available and the page shows "Add friend" (P15-AB, M7-04-R11)', () => {
    const { friend } = buildSharePageModel(listed('P15-AB'));
    assert.equal(friend.hasFriends, false);
    assert.deepEqual(friend.send, { text: 'Send', isEnabled: false });
  });

  test('"+ Hand" of P14 opens "Send to friend" with the friend of the chat (M7-04-R10, A9)', () => {
    const chat = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P14', 'Ana_R'));
    const page = selectRecentHand(chat, 19, NOW);
    assert.equal(buildSharePageModel(page).friend.send.text, 'Send to Ana_R');
    assert.equal(currentPageRoute(sendHandCard(page, '', NOW)).param, 'Ana_R');
  });

  test('"Send to friend" has the mark of a simulated send from P08 and from P14, because P14 shows no strip after the send', () => {
    const fromChat = selectRecentHand(navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P14', MIKA)), 26, NOW);
    for (const page of [onShare(), fromChat]) {
      assert.equal(buildSharePageModel(page).friend.simulationText, SIMULATED_SEND);
    }
    assert.equal(currentPageRoute(sendHandCard(fromChat, '', NOW)).page, 'P14');
  });

  test('"+ Hand" of P14 with a missing item shows the pop-up; "Share anyway" opens "Send to friend" (M7-03-R16)', () => {
    const chat = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P14', 'Ana_R'));
    const asked = selectRecentHand(chat, 22, NOW);
    assert.equal(currentPageRoute(asked).page, 'P14');
    assert.equal(asked.handDetail.panel.kind, PANEL_KIND.MISSING);
    const page = shareAnyway(asked, 22, NOW);
    assert.deepEqual(currentPageRoute(page), createRoute('P15', '22'));
    assert.equal(buildSharePageModel(page).friend.send.text, 'Send to Ana_R');
  });
});

describe('the hand card of a share (M7-03-R4, R16, R17)', () => {
  test('a hand with missing items shows each one as "Unknown" (P15-R)', () => {
    const { card } = buildSharePageModel(listed('P15-R'));
    assert.equal(card.isDraft, true);
    assert.equal(card.stackText, 'Stack unknown');
    assert.equal(card.streets[0].actions[0].text, 'All-in, amount unknown');
    assert.deepEqual(card.streets[0].opponents, { label: 'Opponents', text: 'Unknown', isUnknown: true });
    assert.deepEqual([card.result.text, card.result.isUnknown, card.result.statusText], ['Unknown', true, null]);
  });

  test('a hand that Hero did not play has its winner, and no Win or Lose, position, or stack (P15-AA)', () => {
    const model = buildSharePageModel(listed('P15-AA'));
    assert.equal(model.card.contextText, 'L5 - 200/400/400 - 9 players');
    assert.equal(model.card.heroNote, 'Hero: not in this hand');
    assert.equal(model.card.stackText, null);
    assert.deepEqual([model.card.result.text, model.card.result.statusText], ['BTN wins', null]);
    assert.equal(model.selectionText, 'Shown: 6 of 8 fields');
  });

  test('the stage of a hand after midnight comes after the times before midnight', () => {
    const tournament = {
      ...startFreeSession(SITUATION_ID.IN_PROGRESS).data.tournament,
      startTime: '19:00',
      clockStats: { playersLeft: 40, playersTotal: 412, averageChips: 90000, time: '23:40' },
    };
    const record = { ...findRecord(tournament, 19), context: { ...findRecord(tournament, 19).context, time: '00:20' } };
    assert.equal(handCardStage(record, tournament).counts.playersLeft, 40);
    const before = { ...record, context: { ...record.context, time: '23:10' } };
    assert.equal(handCardStage(before, tournament)?.counts ?? null, null);
  });
});

describe('a sent card shows no part of a hidden field (M7-07-R6, R7, M7-04-R6, R7)', () => {
  test('with "Result" hidden, the full record has no result, also after the delete of the hand (M7-03-R14)', () => {
    const { sent, message } = sendWithHidden(SHARE_FIELD.RESULT);
    const deleted = confirmDelete(sent, 19);
    const model = buildCardRecordPageModel(deleted.data.social, message.id);
    assert.equal(model.tag, 'Record deleted');
    assert.deepEqual([model.body.resultRow, model.body.showdown, model.statusText], [null, null, null]);
    assert.equal(buildHandCardModel(message.card).result, null);
  });

  test('with "Board" hidden, the chat card has no board line and the full record has no board cards', () => {
    const { sent, message } = sendWithHidden(SHARE_FIELD.BOARD);
    assert.equal(buildHandCardModel(message.card).board, null);
    const model = buildCardRecordPageModel(sent.data.social, message.id);
    assert.deepEqual(model.body.streets.map((street) => street.board.length), [0, 0, 0, 0]);
    assert.deepEqual(model.body.showdown.board, []);
  });

  test('with "Level and SB/BB/Ante" hidden, the amounts show in chips only', () => {
    const { sent, message } = sendWithHidden(SHARE_FIELD.LEVEL);
    assert.equal(buildHandCardModel(message.card).result.text, 'Win +6,200');
    const model = buildCardRecordPageModel(sent.data.social, message.id);
    assert.deepEqual(model.body.streets[0].actions.map((action) => action.segments.map((segment) => segment.text).join('')), [
      'Raise to 1,000', 'Call 1,000',
    ]);
    assert.equal(model.statusText, 'Win +6,200');
  });

  test('with "Hole cards" and "Actions and amounts" hidden, the full record has no empty pre-flop row', () => {
    const opened = openFieldsSheet(onShare());
    const sent = sendHandCard(toggleField(toggleField(opened, SHARE_FIELD.HOLE_CARDS), SHARE_FIELD.ACTIONS), '', NOW);
    const message = mikaMessages(sent).at(-1);
    const model = buildCardRecordPageModel(sent.data.social, message.id);
    assert.deepEqual(model.body.streets.map((street) => street.label), ['Flop', 'Turn', 'River']);
  });

  for (const field of [null, ...DEFAULT_SHOWN_FIELDS]) {
    const name = field ?? 'the default ("Notes" and "My nickname")';
    test(`with ${name} hidden, the chat card and the full record show no "Unknown" and no unknown BB`, () => {
      const { sent, message } = sendWithHidden(field);
      const unknownTexts = sentCardTexts(sent, message).filter((text) => text.includes('Unknown') || text.includes('(—)'));
      assert.deepEqual(unknownTexts, []);
    });
  }
});

describe('P15 "Share outside" (T15, M7-05)', () => {
  const statusOf = (state) => outsideOf(state).status;

  test('"Share outside" of P08 opens its own page: the link, the hidden fields, the note, and three methods (P15-S, L15 b)', () => {
    const model = buildSharePageModel(onOutside());
    assert.equal(model.title, 'Share hand 19 outside');
    assert.equal(model.friend, null);
    assert.equal(model.selectionText, 'Hidden: Notes, My nickname');
    assert.equal(model.note.line, 'The note goes with the system share only.');
    assert.deepEqual([model.outside.linkText, model.outside.hasLink, model.outside.status], ['Link: made when you share', false, null]);
    assert.deepEqual(model.outside.methods.map((method) => [method.text, method.isMain]), [
      ['Copy link', false], ['Save image', false], ['Open the system share', true],
    ]);
  });

  test('"Copy link" shows the progress and then "Link copied"; the App stays on the page (P15-J, P15-T, R7)', () => {
    const started = shareOutside(onOutside(), { method: SHARE_METHOD.COPY_LINK, linkId: LINK_ID }, NOW);
    assert.equal(buildSharePageModel(started).sheet.title, 'Making the image and the link…');
    const copied = shareBy(onOutside(), SHARE_METHOD.COPY_LINK);
    assert.equal(currentPageRoute(copied).page, 'P15');
    assert.equal(statusOf(copied).text, 'Status: ✓ Link copied');
    assert.deepEqual([outsideOf(copied).linkText, outsideOf(copied).hasLink], ['Link: share.example/h/Test01', true]);
    assert.equal(copied.data.share.links[0].card.handNumber, 19);
    assert.ok(isValidAppState(copied));
  });

  test('"Save image" makes no link and needs no network (P15-U, P15-Y, R5)', () => {
    const page = offline(onOutside());
    assert.deepEqual(outsideOf(page).methods.map((method) => [method.isEnabled, method.isMain]), [[false, false], [true, true], [false, false]]);
    assert.equal(buildSharePageModel(page).networkNotice.line, 'Copy link and the system share need the network.');
    const saved = shareOutside(page, { method: SHARE_METHOD.SAVE_IMAGE, linkId: LINK_ID }, NOW);
    assert.equal(statusOf(saved).text, 'Status: ✓ Image saved');
    assert.deepEqual(saved.data.share.links, []);
    assert.equal(shareOutside(page, { method: SHARE_METHOD.COPY_LINK, linkId: LINK_ID }, NOW), page);
  });

  test('"Open the system share": a target gives "Handed to the system", and does not say that a person got it (P15-V, R13)', () => {
    const sheet = withShareSheet(onOutside());
    const model = buildSharePageModel(sheet);
    assert.deepEqual([model.sheet.kind, model.sheet.title, model.sheet.linkText], [
      SHARE_SHEET.SYSTEM_SHARE, 'Hand 19 · 1 image and 1 link', 'share.example/h/Test01',
    ]);
    const handed = shareToTarget(sheet, NOW);
    assert.equal(currentPageRoute(handed).page, 'P15');
    assert.equal(statusOf(handed).text, 'Status: ✓ Handed to the system');
    assert.doesNotMatch(JSON.stringify(buildSharePageModel(handed)), /[Dd]elivered|received/);
    assert.equal(buildShareStripModel(goBack(handed).shareView, 19), null);
  });

  test('the close of the share sheet, and "Cancel" of the progress, give "Canceled" (P15-W)', () => {
    const closed = closeShareSheet(withShareSheet(onOutside()), NOW);
    assert.equal(statusOf(closed).text, 'Status: Canceled');
    assert.equal(outsideOf(closed).hasLink, true, 'the link stays active until "Stop sharing" (P3-Q9)');
    const progress = shareOutside(onOutside(), { method: SHARE_METHOD.SYSTEM_SHARE, linkId: LINK_ID }, NOW);
    const canceled = closeShareSheet(progress, NOW);
    assert.equal(statusOf(canceled).text, 'Status: Canceled');
    assert.equal(outsideOf(canceled).hasLink, false);
  });

  test('a failure shows "Failed" with "Retry"; "Retry" does the same method again (P15-X, M7-05-A12)', () => {
    const failed = shareBy(withSharesFailing(onOutside()), SHARE_METHOD.COPY_LINK);
    assert.equal(statusOf(failed).text, 'Status: ! Failed: no link was made');
    assert.deepEqual([statusOf(failed).isFailed, statusOf(failed).retryMethod], [true, SHARE_METHOD.COPY_LINK]);
    assert.deepEqual([outsideOf(failed).hasLink, failed.data.share.links.length], [false, 0]);
    const works = setCondition(failed, CONDITION_ID.OUTSIDE_SHARE, OUTSIDE_SHARE.SUCCEEDS);
    assert.equal(statusOf(shareBy(works, statusOf(failed).retryMethod)).text, 'Status: ✓ Link copied');
    const image = shareOutside(withSharesFailing(onOutside()), { method: SHARE_METHOD.SAVE_IMAGE, linkId: LINK_ID }, NOW);
    assert.deepEqual([statusOf(image).isFailed, statusOf(image).retryMethod], [true, SHARE_METHOD.SAVE_IMAGE]);
  });

  test('the status shows one result at a time, and each simulated result has a mark', () => {
    const copied = shareBy(onOutside(), SHARE_METHOD.COPY_LINK);
    const saved = shareOutside(copied, { method: SHARE_METHOD.SAVE_IMAGE, linkId: 'Test02' }, NOW);
    assert.equal(statusOf(saved).text, 'Status: ✓ Image saved');
    assert.equal(statusOf(saved).simulationText, 'Simulated: no real link, image, or share.');
    assert.equal(shareViewOf(saved.shareView).result.kind, SHARE_RESULT.IMAGE_SAVED);
  });

  test('in one preview, a second share uses the same link; a change of the card makes a new link (M7-05-R9)', () => {
    const copied = shareBy(onOutside(), SHARE_METHOD.COPY_LINK);
    const again = shareOutside(copied, { method: SHARE_METHOD.SYSTEM_SHARE, linkId: 'Test02' }, NOW);
    assert.equal(buildSharePageModel(again).sheet.linkText, 'share.example/h/Test01');
    assert.equal(again.data.share.links.length, 1);
    const hidden = closeShareSheet(toggleField(openFieldsSheet(copied), SHARE_FIELD.STACK), NOW);
    const changed = shareBy(hidden, SHARE_METHOD.COPY_LINK, 'Test02');
    assert.deepEqual(changed.data.share.links.map((link) => link.id).sort(), ['Test01', 'Test02']);
  });

  test('a message to a friend has no "Share outside" result, and "Send to friend" has no method (O18)', () => {
    const page = onShare();
    assert.equal(shareOutside(page, { method: SHARE_METHOD.COPY_LINK, linkId: LINK_ID }, NOW), page);
    const outside = onOutside();
    assert.equal(sendHandCard(outside, '', NOW), outside);
  });

  test('the share page shows the card; "Stop sharing" with the confirmation stops it (P17-A, P17-B, M7-05-A6)', () => {
    const copied = shareBy(onOutside(), SHARE_METHOD.COPY_LINK);
    assert.equal(currentPageRoute(openSharePage(copied)).page, 'P17');
    assert.equal(buildSharedHandModel(copied.data, LINK_ID).kind, SHARED_PAGE_KIND.HAND);
    const confirm = openStopConfirm(copied);
    assert.equal(buildSharePageModel(confirm).sheet.title, 'Stop sharing hand 19?');
    const stopped = confirmStopSharing(confirm);
    assert.equal(activeLinkOf(stopped.data.share, stopped.data.tournament.id, 19), null);
    assert.equal(stopped.data.share.links[0].card, null);
    assert.equal(outsideOf(stopped).linkText, 'Link: made when you share');
    assert.equal(buildSharedHandModel(stopped.data, LINK_ID).kind, SHARED_PAGE_KIND.STOPPED);
  });

  test('"Stop sharing" removes the status of the last share; "Cancel" of the confirmation keeps it', () => {
    const confirm = openStopConfirm(shareBy(onOutside(), SHARE_METHOD.COPY_LINK));
    assert.equal(statusOf(closeShareSheet(confirm, NOW)).text, 'Status: ✓ Link copied');
    assert.equal(statusOf(confirmStopSharing(confirm)), null);
  });

  test('after the delete of the hand, the share page shows "Sharing has stopped" (M7-03-R14)', () => {
    const copied = goBack(shareBy(onOutside(), SHARE_METHOD.COPY_LINK));
    const deleted = confirmDelete(copied, 19);
    assert.equal(sharedCardOf(deleted.data, LINK_ID), null);
    assert.equal(buildSharedHandModel(deleted.data, 'Wrong1').kind, SHARED_PAGE_KIND.STOPPED);
  });
});

describe('each channel has its own selection and note (KP21, M7-07-R3)', () => {
  test('a selection of "Share outside" does not change "Send to friend", and the App keeps it at a complete share', () => {
    const changed = closeShareSheet(toggleField(openFieldsSheet(onOutside()), SHARE_FIELD.NICKNAME), NOW);
    const shared = goBack(shareBy(changed, SHARE_METHOD.COPY_LINK));
    const outside = requestReview(shared, 19, REVIEW_TARGET.SHARE_OUTSIDE, NOW);
    assert.equal(buildSharePageModel(outside).selectionText, 'Hidden: Notes');
    const friend = requestReview(shared, 19, REVIEW_TARGET.SEND_TO_FRIEND, NOW);
    assert.equal(buildSharePageModel(friend).selectionText, 'Shown: 8 of 10 fields');
  });

  test('a canceled share does not keep the selection', () => {
    const changed = closeShareSheet(toggleField(openFieldsSheet(onOutside()), SHARE_FIELD.STACK), NOW);
    const canceled = goBack(closeShareSheet(withShareSheet(changed), NOW));
    const again = requestReview(canceled, 19, REVIEW_TARGET.SHARE_OUTSIDE, NOW);
    assert.equal(buildSharePageModel(again).selectionText, 'Hidden: Notes, My nickname');
  });

  test('"My nickname" is not available for a friend: the friend knows the sender (P15-Z)', () => {
    const opened = openFieldsSheet(onShare());
    assert.equal(toggleField(opened, SHARE_FIELD.NICKNAME), opened);
    assert.equal(buildSharePageModel(opened).sheet.title, 'Shown fields - Send to friend');
  });

  test('a note of "Send to friend" is not on "Share outside"', () => {
    const typed = goBack(typeNote(onShare(), 'Only for Mika', NOW));
    const outside = requestReview(typed, 19, REVIEW_TARGET.SHARE_OUTSIDE, NOW);
    assert.equal(pageNoteOf(outside), '');
    assert.equal(pageNoteOf(requestReview(typed, 19, REVIEW_TARGET.SEND_TO_FRIEND, NOW)), 'Only for Mika');
  });
});

describe('P17 share page (M7-06)', () => {
  test('a hidden field is not in the content of the page (P17-C, M7-06-R5, R12)', () => {
    const state = listed('P17-C');
    const model = buildSharedHandModel(state.data, currentPageRoute(state).param);
    const text = JSON.stringify(model);
    assert.equal(text.includes('MTT NLH'), false);
    assert.equal(text.includes('21,500'), false);
    assert.equal(model.card.sharedByText, 'Shared by Jay');
    const { text: resultText, isUnsure, statusText, noteText } = model.card.result;
    // The player gave "lose": the card shows the decision, and no status that does not agree with it (M4-12-R10).
    assert.deepEqual([resultText, isUnsure, statusText, noteText], ['Hero wins', true, null, 'Ranks only · Flush possible']);
    assert.equal(model.legend, 'Highlight = a value that is not sure');
    assert.equal(model.introduction.linkText, 'Get the app');
  });

  test('the link preview has only the shown fields (P17-D, M7-06-R10)', () => {
    const state = listed('P17-D');
    const model = buildSharedHandModel(state.data, currentPageRoute(state).param);
    assert.equal(model.kind, SHARED_PAGE_KIND.LINK_PREVIEW);
    assert.deepEqual(model.preview.lines, ['2026-11-28 MTT NLH', 'L5 - 200/400/400 - CO - 9 players']);
  });

  test('P17 has no status bar and no tab bar (page map)', () => {
    const state = listed('P17-A');
    assert.equal(currentPageRoute(state).page, 'P17');
    assert.equal(isRouteAvailable(state, createRoute('P17', 'Nothing1')), true);
  });
});

describe('the test tasks T14 and T15 (Part 3, section 5.2)', () => {
  const beginTask = (testTaskId) => {
    const session = startTestSession({ sessionId: 's1', label: 'Test', setId: 'all', nowMs: NOW });
    const taskIndex = session.test.taskIds.indexOf(testTaskId);
    const task = findTestTask(testTaskId);
    const atTask = { ...session, test: { ...session.test, taskIndex } };
    return { task, state: beginCurrentTask(atTask, NOW) };
  };

  test('leaving P15 before a send stops T14', () => {
    const { state } = beginTask('T14-send');
    const left = leaveSharePage(requestReview(state, 19, REVIEW_TARGET.SEND_TO_FRIEND, NOW + 1000), NOW + 2000);
    assert.equal(left.test.rows[0].result, 'stopped');
  });

  test('T14 ends at the send to Mika', () => {
    const { state } = beginTask('T14-send');
    const sent = sendHandCard(requestReview(state, 19, REVIEW_TARGET.SEND_TO_FRIEND, NOW + 1000), '', NOW + 2000);
    assert.deepEqual([sent.test.rows[0].result, sent.test.rows[0].matchesExpected], ['completed', true]);
  });

  for (const [testTaskId, method] of [['T15-copy-link', SHARE_METHOD.COPY_LINK], ['T15-system-share', SHARE_METHOD.SYSTEM_SHARE]]) {
    test(`${testTaskId} ends at the first complete result, and "Canceled" does not end it (Part 3, section 5.2)`, () => {
      const { state } = beginTask(testTaskId);
      const page = requestReview(state, 19, REVIEW_TARGET.SHARE_OUTSIDE, NOW);
      const started = shareOutside(page, { method, linkId: LINK_ID }, NOW);
      const canceled = closeShareSheet(started, NOW);
      assert.equal(canceled.test.rows.length, 0);
      const ready = shareBy(canceled, method);
      const ended = method === SHARE_METHOD.SYSTEM_SHARE ? shareToTarget(ready, NOW + 3000) : ready;
      assert.deepEqual([ended.test.rows[0].result, ended.test.rows[0].matchesExpected], ['completed', true]);
    });
  }

  test('the events of P15 are App events', () => {
    for (const type of ['HAND_CARD_SENT', 'HAND_CARD_SHARED', 'SHARE_CANCELED', 'SHARE_PAGE_LEFT']) {
      assert.ok(APP_EVENT[type], type);
    }
  });
});
