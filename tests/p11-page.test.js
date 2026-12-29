import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { AI_REQUEST_STATUS, AI_WAIT_MS, RATING } from '../js/ai-request.js';
import {
  beginCurrentTask, currentPageRoute, isValidAppState, navigateTo, openListedState, openNewDraft, recoverAfterReload,
  registerTap, saveDraft, setCondition, startFreeSession, startTestSession, tickAppState,
} from '../js/app-state.js';
import { AI_RESULT, CONDITION_ID, NETWORK } from '../js/conditions.js';
import { buildHandDetailModel } from '../js/hand-detail-model.js';
import {
  closePanel, confirmHandOver, openField, requestReview, saveActionPanel,
} from '../js/hand-detail-state.js';
import { detailViewFor, REVIEW_TARGET } from '../js/hand-detail-view.js';
import { handReviewOf, recordSignature, REVIEW_KEY_STATE, reviewKeyState } from '../js/hand-review.js';
import { buildHandReviewModel, REVIEW_STATUS_KIND } from '../js/hand-review-model.js';
import {
  backToHand, backToMainFromReview, completeFromReview, leaveHandReview, rateReviewOfHand, requestNewHandReview,
} from '../js/hand-review-state.js';
import { createRoute } from '../js/navigation.js';
import { TASK_RESULT } from '../js/results.js';
import { activeTournament, SITUATION_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { clockTimeText } from '../js/structure.js';
import { findRecord } from '../js/tournament.js';

const NOW = new Date(2026, 10, 28, 16, 20, 0).getTime();

/** A free session on P08 of a hand, from P09. */
function onHandDetail(recordId, situationId = SITUATION_ID.IN_PROGRESS) {
  const session = startFreeSession(situationId);
  return navigateTo(navigateTo(session, createRoute('P09')), createRoute('P08', recordId));
}

function tapAt(state, nowMs, transition) {
  return transition(registerTap(state, nowMs), nowMs);
}

function openReview(state, recordId, nowMs = NOW) {
  return tapAt(state, nowMs, (current, time) => requestReview(current, recordId, REVIEW_TARGET.AI_REVIEW, time));
}

function afterWait(state, startMs = NOW) {
  return tickAppState(state, startMs + AI_WAIT_MS);
}

function modelOf(state, recordId) {
  const tournament = state.data.tournament;
  return buildHandReviewModel({
    record: findRecord(tournament, recordId),
    tournament,
    entry: handReviewOf(tournament, recordId),
    canOpenMainScreen: activeTournament(state.data) !== null,
  });
}

function pageOf(state) {
  const route = currentPageRoute(state);
  return route.param === null ? route.page : `${route.page}/${route.param}`;
}

function aiKeyOf(state, recordId) {
  const tournament = state.data.tournament;
  const record = findRecord(tournament, recordId);
  return buildHandDetailModel({ record, tournament, isNetworkOn: true, view: detailViewFor(state.handDetail, recordId) }).buttons.aiReview;
}

describe('T12: "AI review" on P08 opens P11 and starts the review (M6-01-R1, R9, R10)', () => {
  test('hand 19 is over: one tap opens P11 with the wait and the data that the review will use (P11-A)', () => {
    const opened = openReview(onHandDetail(19), 19);
    assert.equal(pageOf(opened), 'P11/19');
    const model = modelOf(opened, 19);
    assert.equal(model.title, 'AI review · Hand 19');
    assert.deepEqual([model.status.kind, model.status.title], [REVIEW_STATUS_KIND.PROGRESS, 'Generating review…']);
    assert.equal(model.usedData.title, 'The review will use');
    assert.equal(model.usedData.note, 'Not used: your other hands and long-term data.');
    assert.equal(model.result, null);
    assert.deepEqual(model.summary.cards, ['A♠', 'K♦']);
    assert.equal(model.summary.title, 'Hand 19 · 16:01');
    assert.equal(model.summary.context, 'L5 · 200/400/400 · CO · 18,400 (46BB)');
    assert.deepEqual(model.summary.board, ['K♥', '7♠', '2♦', '5♣', '9♥']);
    assert.equal(model.summary.net, 'Net +6,200 (+15.5BB)');
    assert.equal(model.backToMain.isAccent, true);
  });

  test('after the wait, P11 shows the review of the draft P11-B: conditions, limits, and the time, with no fixed statement', () => {
    const shown = afterWait(openReview(onHandDetail(19), 19));
    const { result, status } = modelOf(shown, 19);
    assert.equal(status, null);
    assert.equal(result.conclusion, 'A sound hand. The river check is the one spot to think about again.');
    assert.deepEqual(result.items.map((item) => item.label), ['River · Check', 'Pre-flop · Raise to 1,000', 'Flop · Bet 1,200']);
    assert.deepEqual(result.conditions, [
      'L5 · 200/400/400 · CO · 9 players · Hero 18,400 (46BB)',
      'From the record: BTN called 3 times and showed K♣Q♣.',
    ]);
    assert.deepEqual(result.limits, ['The stack and the playing style of BTN are not in the record.', 'The review uses this hand only.']);
    assert.equal(result.generatedText, `Generated ${clockTimeText(NOW + AI_WAIT_MS)}`);
    assert.equal(result.rating, null);
    const allText = JSON.stringify(result);
    assert.doesNotMatch(allText, /GTO|ICM|Solver/);
  });

  test('the key "AI review" of P08 shows the state of the review: in progress, then ready (P11-J, P11-K)', () => {
    const opened = openReview(onHandDetail(19), 19);
    assert.equal(reviewKeyState(opened.data.tournament, 19), REVIEW_KEY_STATE.IN_PROGRESS);
    const back = backToHand(opened, 19, NOW);
    assert.equal(pageOf(back), 'P08/19');
    assert.equal(aiKeyOf(back, 19).text, 'AI review · in progress');
    const ready = afterWait(back);
    assert.equal(aiKeyOf(ready, 19).text, 'AI review · ready');
    assert.equal(aiKeyOf(onHandDetail(19), 19).text, 'AI review');
  });

  test('a saved review shows again at once, with the same time and no new request (M6-01-R9, A8)', () => {
    const shown = afterWait(openReview(onHandDetail(19), 19));
    const again = openReview(backToHand(shown, 19, NOW), 19, NOW + 60_000);
    assert.equal(pageOf(again), 'P11/19');
    assert.deepEqual(handReviewOf(again.data.tournament, 19), handReviewOf(shown.data.tournament, 19));
    assert.equal(modelOf(again, 19).result.generatedText, modelOf(shown, 19).result.generatedText);
  });

  test('during the wait, the player records a hand on P07; the review is ready after that (M6-01-A6)', () => {
    const opened = openReview(onHandDetail(19), 19);
    const onMain = tapAt(opened, NOW + 250, (current) => backToMainFromReview(current, 19, NOW + 250));
    assert.equal(pageOf(onMain), 'P06');
    const input = tapAt(onMain, NOW + 500, (current, time) => openNewDraft(current, time));
    const typed = { ...input, draft: { ...input.draft, text: 'AKo r2.5bb BB c', caret: 15 } };
    const saved = tickAppState(tapAt(typed, NOW + 1000, saveDraft), NOW + 1000);
    assert.equal(saved.data.tournament.records.at(-1).handNumber, 28);
    assert.equal(reviewKeyState(saved.data.tournament, 19), REVIEW_KEY_STATE.IN_PROGRESS);
    const later = tickAppState(saved, NOW + AI_WAIT_MS + 1000);
    assert.equal(reviewKeyState(later.data.tournament, 19), REVIEW_KEY_STATE.READY);
  });

  test('a hand that is not over asks one time first (P11-C); "Hand is over" opens P11 and starts the review', () => {
    const listed = openListedState(findListedState('P11-C'));
    assert.equal(pageOf(listed), 'P08/28');
    const asked = openReview(onHandDetailFrom(listed), 28);
    assert.equal(pageOf(asked), 'P08/28');
    const confirmed = tapAt(asked, NOW + 250, (current, time) => confirmHandOver(current, 28, time));
    assert.equal(pageOf(confirmed), 'P11/28');
    assert.equal(handReviewOf(confirmed.data.tournament, 28).request.status, AI_REQUEST_STATUS.IN_PROGRESS);
    const cancelled = tapAt(asked, NOW + 250, (current) => closePanel(current, 28));
    assert.equal(handReviewOf(cancelled.data.tournament, 28), null);
  });
});

/** The state of a listed state of P08 with its panel closed. */
function onHandDetailFrom(state) {
  return { ...state, handDetail: null };
}

describe('the results of P11 for other hands (M6-01-R3, R4, R7, R8)', () => {
  test('hand 26 has the review of the draft P11-N', () => {
    const model = modelOf(afterWait(openReview(onHandDetail(26), 26)), 26);
    assert.equal(model.result.conclusion, 'A sound hand. You won it with one bet on the flop.');
    assert.equal(model.summary.net, 'Net +1,200 (+3BB)');
    assert.equal(model.result.conditions[0], 'L5 · 200/400/400 · SB · 9 players · Hero 23,200 (58BB)');
  });

  test('the earlier Draft 26 has the review of the draft P11-I: the limits name the Draft and the unknown suits', () => {
    const shown = openListedState(findListedState('P11-I'));
    const model = modelOf(shown, 26);
    assert.deepEqual(model.summary.cards, ['A', 'K']);
    assert.equal(model.summary.cardKind, 'o');
    assert.equal(model.summary.isDraft, true);
    assert.equal(model.summary.line, 'Board and result: unknown');
    assert.equal(model.result.conclusion, 'No clear problem in the part that you recorded.');
    assert.ok(model.result.limits.includes('This hand is a Draft.'));
  });

  test('a hand with no sample review has the line of the prototype and the conditions of its record', () => {
    const shown = afterWait(openReview(onHandDetail(24), 24));
    const { result } = modelOf(shown, 24);
    assert.equal(result.conclusion, null);
    assert.equal(result.prototypeLine, 'The prototype has no sample review for this hand.');
    assert.deepEqual(result.conditions, ['L5 · 200/400/400 · UTG · 9 players · Hero 24,000 (60BB)']);
    assert.deepEqual(result.limits, ['The review uses this hand only.']);
  });

  test('a hand that is not recorded has no hole cards and no actions: "Not enough data" with "Complete" (P11-E, M6-01-A5)', () => {
    const opened = openReview(onHandDetail(27), 27);
    const model = modelOf(opened, 27);
    assert.equal(handReviewOf(opened.data.tournament, 27).request.status, AI_REQUEST_STATUS.NOT_ENOUGH_DATA);
    assert.deepEqual([model.status.title, model.status.action.text], ['Not enough data', 'Complete']);
    assert.deepEqual(model.summary.cards, ['?', '?']);
    assert.equal(model.summary.line, 'Fold - not recorded');
    assert.equal(model.backToMain.isAccent, false);
    assert.equal(pageOf(completeFromReview(opened, 27)), 'P07');
  });
});

describe('the states of a request on P11 (M6-01-R12, R13, R22)', () => {
  test('the network goes off during the wait: "Needs network"; the review comes when the network is back (P11-D, A7)', () => {
    const opened = openReview(onHandDetail(19), 19);
    const offline = tickAppState(setCondition(opened, CONDITION_ID.NETWORK, NETWORK.OFF), NOW + 1000);
    assert.equal(modelOf(offline, 19).status.title, 'Needs network');
    const stillOffline = tickAppState(offline, NOW + 60_000);
    assert.equal(handReviewOf(stillOffline.data.tournament, 19).request.status, AI_REQUEST_STATUS.WAITING_NETWORK);
    const online = tickAppState(setCondition(stillOffline, CONDITION_ID.NETWORK, NETWORK.ON), NOW + 61_000);
    const done = tickAppState(online, NOW + 61_000 + AI_WAIT_MS);
    assert.equal(modelOf(done, 19).result.conclusion, 'A sound hand. The river check is the one spot to think about again.');
  });

  test('no network: a tap on "AI review" opens P11 with "Needs network"; the review comes with no tap (P11-D, M6-01-A7)', () => {
    const offline = setCondition(onHandDetail(19), CONDITION_ID.NETWORK, NETWORK.OFF);
    const opened = openReview(offline, 19);
    assert.equal(pageOf(opened), 'P11/19');
    assert.deepEqual([modelOf(opened, 19).status.title, modelOf(opened, 19).status.lines], [
      'Needs network', ['The App keeps this request. It makes the review when the network is back. No action is necessary.'],
    ]);
    const stillOffline = tickAppState(opened, NOW + 60_000);
    assert.equal(handReviewOf(stillOffline.data.tournament, 19).request.status, AI_REQUEST_STATUS.WAITING_NETWORK);
    const back = backToHand(stillOffline, 19, NOW + 60_000);
    assert.equal(aiKeyOf(back, 19).text, 'AI review · in progress');
    const online = tickAppState(setCondition(back, CONDITION_ID.NETWORK, NETWORK.ON), NOW + 61_000);
    const done = tickAppState(online, NOW + 61_000 + AI_WAIT_MS);
    assert.equal(reviewKeyState(done.data.tournament, 19), REVIEW_KEY_STATE.READY);
    assert.equal(modelOf(done, 19).result.conclusion, 'A sound hand. The river check is the one spot to think about again.');
  });

  test('"Time-out" gives "Timed out" with "Retry"; the key of P08 has no review again (P11-F, M6-01-R22)', () => {
    const condition = setCondition(onHandDetail(19), CONDITION_ID.AI_RESULT, AI_RESULT.TIME_OUT);
    const timedOut = afterWait(openReview(condition, 19));
    const model = modelOf(timedOut, 19);
    assert.deepEqual([model.status.title, model.status.lines, model.status.action.text], [
      'Timed out', ['The review did not complete in 60 seconds.'], 'Retry',
    ]);
    assert.equal(reviewKeyState(timedOut.data.tournament, 19), REVIEW_KEY_STATE.NONE);
  });

  test('"Failure" gives "Review failed" with no internal error text; "Retry" starts a new request (P11-G, M6-01-R13)', () => {
    const condition = setCondition(onHandDetail(19), CONDITION_ID.AI_RESULT, AI_RESULT.FAILURE);
    const failed = afterWait(openReview(condition, 19));
    assert.deepEqual(modelOf(failed, 19).status.lines, ['The App could not make the review.']);
    const retried = tapAt(setCondition(failed, CONDITION_ID.AI_RESULT, AI_RESULT.RESULT), NOW + 10_000, (current, time) =>
      requestNewHandReview(current, 19, time));
    assert.equal(handReviewOf(retried.data.tournament, 19).request.status, AI_REQUEST_STATUS.IN_PROGRESS);
    assert.ok(modelOf(afterWait(retried, NOW + 10_000), 19).result);
  });

  test('"Not sufficient data" gives "Not enough data" at once (P11-E)', () => {
    const condition = setCondition(onHandDetail(19), CONDITION_ID.AI_RESULT, AI_RESULT.NOT_ENOUGH_DATA);
    assert.equal(modelOf(openReview(condition, 19), 19).status.title, 'Not enough data');
  });
});

describe('a change of the record and the rating (M6-01-R14, R15)', () => {
  test('after a change of hand 19 on P08, P11 shows "Record changed" with "Review again" (P11-H, A9)', () => {
    const shown = afterWait(openReview(onHandDetail(19), 19));
    const onDetail = backToHand(shown, 19, NOW + AI_WAIT_MS);
    const panel = tapAt(onDetail, NOW + 5000, (current) => openField(current, 19, 'turn-0'));
    const edited = tapAt(panel, NOW + 5250, (current) => saveActionPanel(current, 19, '3500'));
    assert.notEqual(recordSignature(findRecord(edited.data.tournament, 19)), handReviewOf(edited.data.tournament, 19).review.recordSignature);
    const again = openReview(edited, 19, NOW + 6000);
    const model = modelOf(again, 19);
    assert.deepEqual(model.changedBar, { title: 'Record changed', text: 'This review is for the earlier record.', actionText: 'Review again' });
    assert.equal(model.backToMain.isAccent, false);
    const reviewed = afterWait(tapAt(again, NOW + 7000, (current, time) => requestNewHandReview(current, 19, time)), NOW + 7000);
    assert.equal(modelOf(reviewed, 19).changedBar, null);
  });

  test('one tap rates the review; a tap on the other value changes it; the rating stays after a reload', () => {
    const shown = afterWait(openReview(onHandDetail(19), 19));
    const useful = rateReviewOfHand(shown, 19, RATING.USEFUL);
    assert.equal(modelOf(useful, 19).result.rating, RATING.USEFUL);
    const changed = rateReviewOfHand(useful, 19, RATING.NOT_USEFUL);
    assert.equal(modelOf(changed, 19).result.rating, RATING.NOT_USEFUL);
    const kept = JSON.parse(JSON.stringify(changed));
    assert.equal(isValidAppState(kept), true);
    assert.equal(modelOf(recoverAfterReload(kept), 19).result.rating, RATING.NOT_USEFUL);
  });
});

describe('T12 in the test mode', () => {
  test('a player who leaves P11 before the review shows stops the task (Part 3, section 5.2)', () => {
    const session = startTestSession({ sessionId: 's1', label: 'test', setId: 'all', nowMs: NOW });
    const index = session.test.taskIds.indexOf('T12-hand-over');
    const started = beginCurrentTask({ ...session, test: { ...session.test, taskIndex: index } }, NOW);
    const opened = openReview(started, 19, NOW + 250);
    const left = tapAt(opened, NOW + 500, (current, time) => leaveHandReview(current, time));
    assert.equal(left.test.rows.at(-1).testTaskId, 'T12-hand-over');
    assert.equal(left.test.rows.at(-1).result, TASK_RESULT.STOPPED);
  });
});

describe('the states of P11 in the tool "State list"', () => {
  test('each state opens a valid state of its page', () => {
    const ids = ['P11-C', 'P11-A', 'P11-B', 'P11-D', 'P11-E', 'P11-F', 'P11-G', 'P11-H', 'P11-I', 'P11-J', 'P11-K'];
    const pages = ids.map((id) => {
      const state = tickAppState(openListedState(findListedState(id)), NOW);
      assert.equal(isValidAppState(JSON.parse(JSON.stringify(state))), true, id);
      return pageOf(state);
    });
    assert.deepEqual(pages, ['P08/28', 'P11/19', 'P11/19', 'P11/19', 'P11/27', 'P11/19', 'P11/19', 'P11/19', 'P11/26', 'P08/19', 'P08/19']);
  });

  test('each state shows the content of its draft', () => {
    const open = (id) => tickAppState(openListedState(findListedState(id)), NOW);
    assert.equal(modelOf(open('P11-A'), 19).status.title, 'Generating review…');
    assert.equal(modelOf(open('P11-B'), 19).result.generatedText, 'Generated 16:20');
    assert.equal(modelOf(open('P11-B'), 19).changedBar, null);
    assert.equal(modelOf(open('P11-D'), 19).status.title, 'Needs network');
    assert.equal(modelOf(open('P11-E'), 27).status.title, 'Not enough data');
    assert.equal(modelOf(open('P11-F'), 19).status.title, 'Timed out');
    assert.equal(modelOf(open('P11-G'), 19).status.title, 'Review failed');
    assert.equal(modelOf(open('P11-H'), 19).changedBar.title, 'Record changed');
    assert.deepEqual([modelOf(open('P11-I'), 26).result.rating, modelOf(open('P11-I'), 26).result.generatedText], [RATING.USEFUL, 'Generated 16:21']);
    assert.equal(aiKeyOf(open('P11-J'), 19).text, 'AI review · in progress');
    assert.equal(aiKeyOf(open('P11-K'), 19).text, 'AI review · ready');
    assert.equal(open('P11-C').data.tournament.heroPosition, 'HJ');
  });
});
