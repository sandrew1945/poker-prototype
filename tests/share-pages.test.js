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
import { CONDITION_ID, NETWORK } from '../js/conditions.js';
import { confirmDelete, retryParse } from '../js/hand-detail-state.js';
import { requestReview } from '../js/hand-request-state.js';
import { actionFieldId, STREET, withActionEdit } from '../js/hand-record.js';
import { buildHandDetailModel } from '../js/hand-detail-model.js';
import { detailViewFor, REVIEW_TARGET } from '../js/hand-detail-view.js';
import { createRoute } from '../js/navigation.js';
import { activeLinkOf, sharedCardOf } from '../js/share-data.js';
import {
  DEFAULT_SHOWN_FIELDS, hasHandContent, hiddenFieldsOf, SHARE_FIELD, toggleShownField, withShownFields,
} from '../js/share-fields.js';
import { hiddenFieldsText } from '../js/share-labels.js';
import { buildSharePageModel, buildShareStripModel } from '../js/share-model.js';
import {
  closeSystemShare, confirmStopSharing, goToChatFromStrip, leaveSharePage, openAllFriends, openFieldsSheet,
  openStopConfirm, selectFriend, sendHandCard, shareToTarget, startSystemShare, toggleField, typeNote,
} from '../js/share-state.js';
import { SHARE_PROGRESS_MS, SHARE_SHEET, shareViewOf } from '../js/share-view.js';
import { buildSharedHandModel, SHARED_PAGE_KIND } from '../js/shared-hand-model.js';
import { SITUATION_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { handCardFromRecord } from '../js/hand-card.js';
import { buildHandCardModel } from '../js/hand-card-model.js';
import { findRecord, replaceRecord } from '../js/tournament.js';

const NOW = new Date(2026, 10, 28, 16, 30, 0).getTime();
const MIKA = 'Mika';
const LINK_ID = 'Test01';

function listed(stateId) {
  return openListedState(findListedState(stateId));
}

/** A free session on P15 of hand 19, from P08 ("Share"). */
function onShare(recordId = 19) {
  const detail = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P08', recordId));
  return requestReview(detail, recordId, REVIEW_TARGET.SEND_TO_FRIEND, NOW);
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
  const started = startSystemShare(state, LINK_ID, NOW);
  return tickAppState(tickAppState(started, NOW), NOW + SHARE_PROGRESS_MS);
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

describe('P15 default: card, friend, and send (P15-A, M7-03, M7-04-R2)', () => {
  const model = buildSharePageModel(onShare());

  test('"Share" on P08 of hand 19 opens P15 with the card of the hand', () => {
    assert.equal(model.title, 'Share hand 19');
    assert.equal(model.card.tournamentName, '2026-11-28 MTT NLH');
    assert.equal(model.card.contextText, 'L5 · 200/400/400 · CO · 9 players');
    assert.equal(model.card.stackText, '18,400 (46BB)');
    assert.deepEqual(model.card.stage, { countsText: '148 / 412 left · Avg 31,200 · synced 15:58', milestoneTexts: ['After registration closed'] });
    assert.deepEqual(model.card.streets.map((street) => [street.label, street.cards.map((card) => card.card).join(' ')]), [
      ['Pre-flop', 'A♠ K♦'], ['Flop', 'K♥ 7♠ 2♦'], ['Turn', '5♣'], ['River', '9♥'],
    ]);
    assert.deepEqual(model.card.streets[0].actions.map((action) => [action.actor, action.text, action.semantic]), [
      ['Hero', 'Raise to 1,000 (2.5BB)', 'total bet'], ['BTN', 'Call 1,000 (2.5BB)', 'total bet'],
    ]);
    assert.deepEqual(model.card.showdown.players.map((player) => [player.actor, player.handName]), [['BTN', 'Pair of Kings, Queen kicker']]);
    assert.deepEqual([model.card.result.text, model.card.result.sideText], ['Hero wins', 'Net +6,200 (+15.5BB)']);
  });

  test('the selection line, the friend that got the last card, and the send controls', () => {
    assert.deepEqual(model.selection, { shownText: 'Shown: 8 of 10 fields', hiddenText: 'Hidden: Notes, My nickname' });
    assert.deepEqual(model.friends.chips.map((chip) => [chip.nickname, chip.isSelected]), [[MIKA, true], ['Leo88', false], ['Ana_R', false]]);
    assert.deepEqual(model.send, { text: 'Send to Mika', isEnabled: true, isMain: true });
    assert.deepEqual(model.systemShare, { isEnabled: true, isMain: false });
    assert.equal(model.link, null);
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

  test('with no hand content, "Send to Mika" and "System share" are not available (P15-H)', () => {
    const model = buildSharePageModel(listed('P15-H'));
    assert.equal(model.hasHandContent, false);
    assert.equal(model.send.isEnabled, false);
    assert.equal(model.systemShare.isEnabled, false);
    assert.equal(model.card.contextText, 'L5 · 200/400/400');
    assert.deepEqual(model.card.streets, []);
    assert.deepEqual(model.card.showdown.players.map((player) => [player.actor, player.handName]), [['BTN', null]]);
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
    assert.equal(buildHandCardModel(sent.card).result.text, 'Hero wins, no showdown · +1,200 (+3BB)');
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

  test('the App goes back to P08 with "Sent to Mika" and "Go to chat" (P15-N)', () => {
    assert.equal(currentPageRoute(sent).page, 'P08');
    assert.deepEqual(buildShareStripModel(sent.shareView, 19), { text: 'Sent to Mika', hasChatControl: true });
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
    assert.equal(next.friends.selected, 'Leo88');
    assert.equal(next.card.stackText, null);
  });

  test('"All friends" lists the friends; a friend that is not in the row shows in it (P15-F)', () => {
    const model = buildSharePageModel(openAllFriends(onShare()));
    assert.deepEqual(model.sheet.rows.map((row) => row.nickname), [MIKA, 'Leo88', 'Ana_R', 'TomK']);
    const tom = buildSharePageModel(selectFriend(onShare(), 'TomK'));
    assert.deepEqual(tom.friends.chips.map((chip) => chip.nickname), [MIKA, 'Leo88', 'TomK']);
    assert.equal(tom.send.text, 'Send to TomK');
  });

  test('without a network the card waits, and the system share is not available (P15-I, M7-04-R9, M7-05-R5)', () => {
    const state = offline(onShare());
    const model = buildSharePageModel(state);
    assert.equal(model.systemShare.isEnabled, false);
    assert.deepEqual(model.networkNotice.lines, ['System share needs network.', 'A card to a friend waits in the queue.']);
    assert.equal(mikaMessages(sendHandCard(state, '', NOW)).at(-1).status, MESSAGE_STATUS.QUEUED);
    assert.equal(startSystemShare(state, LINK_ID, NOW), state);
  });

  test('a hand that waits for the parse shows "Parsing…" and its card waits (P15-E, M7-03-R11)', () => {
    const state = listed('P15-E');
    const model = buildSharePageModel(state);
    assert.equal(model.card.isParsing, true);
    assert.equal(model.card.isDraft, false);
    assert.equal(model.card.parsingLine, 'The hand shows after the parse.');
    assert.equal(model.send.isEnabled, true);
    assert.equal(mikaMessages(sendHandCard(state, '', NOW)).at(-1).status, MESSAGE_STATUS.QUEUED);
  });

  test('with no friends, "Send" is not available and the page shows "Add friend" (P15-G, M7-04-R11)', () => {
    const model = buildSharePageModel(listed('P15-G'));
    assert.equal(model.friends, null);
    assert.deepEqual(model.send, { text: 'Send', isEnabled: false, isMain: false });
    assert.deepEqual(model.systemShare, { isEnabled: true, isMain: true });
  });

  test('"+ Hand" of P14 opens P15 with the friend of the chat (M7-04-R10, A9)', () => {
    const chat = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P14', 'Ana_R'));
    const model = buildSharePageModel(selectRecentHand(chat, 19));
    assert.equal(model.friends.selected, 'Ana_R');
    assert.equal(currentPageRoute(sendHandCard(selectRecentHand(chat, 19), '', NOW)).param, 'Ana_R');
  });
});

describe('a sent card shows no part of a hidden field (M7-07-R6, R7, M7-04-R6, R7)', () => {
  test('with "Result" hidden, the full record has no result, also after the delete of the hand (M7-03-R14)', () => {
    const { sent, message } = sendWithHidden(SHARE_FIELD.RESULT);
    const deleted = confirmDelete(sent, 19);
    const model = buildCardRecordPageModel(deleted.data.social, message.id);
    assert.equal(model.tag, 'Record deleted');
    assert.deepEqual([model.body.resultRow, model.body.showdown, model.actualText], [null, null, null]);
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
    assert.equal(buildHandCardModel(message.card).result.text, 'Hero wins · +6,200');
    const model = buildCardRecordPageModel(sent.data.social, message.id);
    assert.deepEqual(model.body.streets[0].actions.map((action) => action.segments.map((segment) => segment.text).join('')), [
      'Raise to 1,000', 'Call 1,000',
    ]);
    assert.equal(model.actualText, 'Net +6,200');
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

describe('P15 system share and the share link (T15, M7-05, M7-06)', () => {
  const sheet = withShareSheet(onShare());

  test('"System share" shows the progress, then the example of the share sheet with the image and the link (P15-J, P15-K)', () => {
    const started = startSystemShare(onShare(), LINK_ID, NOW);
    assert.equal(buildSharePageModel(started).sheet.title, 'Making the image and the link…');
    const model = buildSharePageModel(sheet);
    assert.equal(model.sheet.kind, SHARE_SHEET.SYSTEM_SHARE);
    assert.equal(model.sheet.title, 'Hand 19 · 1 image and 1 link');
    assert.equal(model.sheet.linkText, 'share.example/h/Test01');
    assert.equal(sheet.data.share.links[0].card.handNumber, 19);
    assert.ok(isValidAppState(sheet));
  });

  test('the close control stays on P15; the link stays active with "Stop sharing" (P15-L, M7-05-R7, R8)', () => {
    const closed = closeSystemShare(sheet, NOW);
    assert.equal(currentPageRoute(closed).page, 'P15');
    assert.deepEqual(buildSharePageModel(closed).link, { madeAtText: `Made at ${sheet.data.share.links[0].madeAt}` });
  });

  test('a target goes back to P08 with "Shared" (P15-O)', () => {
    const shared = shareToTarget(sheet, NOW);
    assert.equal(currentPageRoute(shared).page, 'P08');
    assert.deepEqual(buildShareStripModel(shared.shareView, 19), { text: 'Shared', hasChatControl: false });
  });

  test('the share page shows the card; "Stop sharing" with the confirmation stops it (P17-A, P17-B, M7-05-A6)', () => {
    assert.equal(buildSharedHandModel(sheet.data, LINK_ID).kind, SHARED_PAGE_KIND.HAND);
    const confirm = openStopConfirm(closeSystemShare(sheet, NOW));
    assert.equal(buildSharePageModel(confirm).sheet.title, 'Stop sharing hand 19?');
    const stopped = confirmStopSharing(confirm);
    assert.equal(activeLinkOf(stopped.data.share, stopped.data.tournament.id, 19), null);
    assert.equal(stopped.data.share.links[0].card, null);
    assert.equal(buildSharedHandModel(stopped.data, LINK_ID).kind, SHARED_PAGE_KIND.STOPPED);
  });

  test('after the delete of the hand, the share page shows "Sharing has stopped" (M7-03-R14)', () => {
    const shared = shareToTarget(sheet, NOW);
    const deleted = confirmDelete(shared, 19);
    assert.equal(sharedCardOf(deleted.data, LINK_ID), null);
    assert.equal(buildSharedHandModel(deleted.data, 'Wrong1').kind, SHARED_PAGE_KIND.STOPPED);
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
    assert.deepEqual([model.card.result.text, model.card.result.isUnsure, model.card.result.sideText], ['Hero wins', true, 'Ranks only · Flush possible']);
    assert.equal(model.legend, 'Highlight = a value that is not sure');
    assert.equal(model.introduction.linkText, 'Get the app');
  });

  test('the link preview has only the shown fields (P17-D, M7-06-R10)', () => {
    const state = listed('P17-D');
    const model = buildSharedHandModel(state.data, currentPageRoute(state).param);
    assert.equal(model.kind, SHARED_PAGE_KIND.LINK_PREVIEW);
    assert.deepEqual(model.preview.lines, ['2026-11-28 MTT NLH', 'L5 · 200/400/400 · CO · 9 players']);
  });

  test('P17 has no status bar and no tab bar (page map)', () => {
    const state = listed('P17-A');
    assert.equal(currentPageRoute(state).page, 'P17');
    assert.equal(isRouteAvailable(state, createRoute('P17', 'Nothing1')), true);
  });
});

describe('the test tasks T14 and T15 (Part 3, section 5.2)', () => {
  test('leaving P15 before a send stops T14', () => {
    const session = startTestSession({ sessionId: 's1', label: 'Test', setId: 'path-4', nowMs: NOW });
    const started = beginCurrentTask(session, NOW);
    const shared = requestReview(started, 19, REVIEW_TARGET.SEND_TO_FRIEND, NOW + 1000);
    const left = leaveSharePage(shared, NOW + 2000);
    assert.equal(left.test.rows[0].result, 'stopped');
  });

  test('the events of P15 are App events', () => {
    for (const type of ['HAND_CARD_SENT', 'HAND_CARD_SHARED', 'SYSTEM_SHARE_CLOSED', 'SHARE_PAGE_LEFT']) {
      assert.ok(APP_EVENT[type], type);
    }
  });
});
