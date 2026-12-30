import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { AI_REQUEST_STATUS, AI_WAIT_MS, RATING } from '../js/ai-request.js';
import { APP_EVENT } from '../js/app-events.js';
import {
  currentPageRoute, goBack, isRouteAvailable, isValidAppState, navigateTo, openListedState, registerTap, setCondition, startFreeSession, tickAppState,
} from '../js/app-state.js';
import { settlementOf } from '../js/chip-balance.js';
import { AI_RESULT, CONDITION_ID, NETWORK } from '../js/conditions.js';
import { DETAIL_CONTENT, detailContentOf } from '../js/hand-detail-model.js';
import { findStandardRecord, standardRecordOf } from '../js/hand-record.js';
import { createRoute } from '../js/navigation.js';
import { pressInputKey, saveAndNext } from '../js/quick-input-state.js';
import { APP_PAGES, PAGE_ID } from '../js/page-map.js';
import { appPageFor } from '../js/pages/index.js';
import { PLACEHOLDER_PAGE } from '../js/pages/placeholder-page.js';
import { postResultOf, POST_RESULT_KIND } from '../js/post-tournament-ai.js';
import { durationText, levelsPlayedText } from '../js/post-tournament-labels.js';
import { POST_AI_KIND } from '../js/post-tournament-model.js';
import { readPostTournamentParam, resultCardRoute, tournamentReviewRoute } from '../js/post-tournament-route.js';
import {
  cancelReplace, editMessageText, generateMessageAgain, leaveResultCard, leaveTournamentReview, openPostKeyHand, openResultCard, openSavedStageReview, openTournamentReview,
  ratePostTournamentResult, reportMessageCopy, requestPostMessage, requestTournamentSummary,
} from '../js/post-tournament-state.js';
import { missingItemTextsOf } from '../js/record-facts.js';
import { buildResultCardModel } from '../js/result-card-model.js';
import { SAMPLE_REF } from '../js/sample-data/sample-refs.js';
import { messageTextOf } from '../js/post-message.js';
import { settleRecord } from '../js/settlement.js';
import { SITUATION_ID } from '../js/situations.js';
import { keyHandsOf } from '../js/stage-data.js';
import { findListedState } from '../js/state-list.js';
import { buildTournamentFacts } from '../js/tournament-facts.js';
import { buildSavedStageReviewModel, buildTournamentReviewModel } from '../js/tournament-review-model.js';
import { deleteRecord, findRecord, savePastHand } from '../js/tournament.js';
import { endWithoutPrize, endWithPrize, openEndPanel } from '../js/tournament-info-state.js';
import { findTournament } from '../js/tournaments.js';

const NOW = new Date(2026, 10, 28, 23, 38, 0).getTime();
const ENDED_ID = 'tournament-2026-11-28';

function tapAt(state, nowMs, transition) {
  return transition(registerTap(state, nowMs), nowMs);
}

/** A free session of the situation "Ended" on a page of the ended tournament. */
function onPage(route) {
  return navigateTo(navigateTo(startFreeSession(SITUATION_ID.ENDED), createRoute('P03', ENDED_ID)), route);
}

function routeTournament(state) {
  return findTournament(state.data, readPostTournamentParam(currentPageRoute(state).param).tournamentId);
}

function reviewModelOf(state) {
  const isNetworkOn = state.conditions[CONDITION_ID.NETWORK] !== NETWORK.OFF;
  return buildTournamentReviewModel({ tournament: routeTournament(state), isNetworkOn });
}

function cardModelOf(state) {
  const isNetworkOn = state.conditions[CONDITION_ID.NETWORK] !== NETWORK.OFF;
  return buildResultCardModel({ tournament: routeTournament(state), isNetworkOn, view: state.postView });
}

function listed(stateId) {
  return openListedState(findListedState(stateId));
}

function afterWait(state, startMs) {
  return tickAppState(state, startMs + AI_WAIT_MS + 1);
}

describe('P18 and P19: entries and routes (M6-04-R1, M6-05-R1, page relations)', () => {
  test('P03 of an ended tournament opens P18 and P19 of that tournament; P18 and P19 open each other', () => {
    const review = onPage(tournamentReviewRoute(ENDED_ID));
    assert.deepEqual(currentPageRoute(review), { page: 'P18', param: ENDED_ID });
    const card = tapAt(review, NOW, openResultCard);
    assert.deepEqual(currentPageRoute(card), { page: 'P19', param: ENDED_ID });
    const back = tapAt(card, NOW, openTournamentReview);
    assert.deepEqual(currentPageRoute(back), { page: 'P18', param: ENDED_ID });
  });

  test('a key hand opens P08, and a saved stage review opens P18-P', () => {
    const review = onPage(tournamentReviewRoute(ENDED_ID));
    assert.deepEqual(currentPageRoute(openPostKeyHand(review, 87)), { page: 'P08', param: '87' });
    const card = onPage(resultCardRoute(ENDED_ID));
    assert.deepEqual(currentPageRoute(openPostKeyHand(card, 81)), { page: 'P08', param: '81' });
    const saved = openSavedStageReview(review, 'review-1');
    assert.deepEqual(currentPageRoute(saved), { page: 'P18', param: `${ENDED_ID}__review-1` });
    assert.equal(openSavedStageReview(review, 'review-9'), review);
  });

  test('a tournament in progress has no P18 and no P19 (M6-04-A3, M6-07-A7)', () => {
    const state = startFreeSession(SITUATION_ID.IN_PROGRESS);
    assert.equal(isRouteAvailable(state, tournamentReviewRoute(ENDED_ID)), false);
    assert.equal(isRouteAvailable(state, resultCardRoute(ENDED_ID)), false);
    assert.equal(isRouteAvailable(state, createRoute('P18')), false);
  });

  test('each App page P01 to P19 has its page: no route shows "This page is not in the prototype yet."', () => {
    for (const page of APP_PAGES) {
      assert.notEqual(appPageFor(page.id), PLACEHOLDER_PAGE, page.id);
    }
  });

  test('each entry of the page relations of P03, P18, and P19 opens its page in the situation "Ended"', () => {
    const state = onPage(createRoute('P03', ENDED_ID));
    const routes = [tournamentReviewRoute(ENDED_ID), resultCardRoute(ENDED_ID), createRoute('P08', 81)];
    for (const route of routes) {
      assert.equal(isRouteAvailable(state, route), true, route.page);
    }
    // P16 is not in the product (card POKER-47): its route does not show.
    assert.equal(isRouteAvailable(state, createRoute('P16', ENDED_ID)), false);
  });
});

describe('P18 Tournament review: the data of the full tournament (M6-04-R2, R3; drafts P18-K and P18-L)', () => {
  const model = reviewModelOf(listed('P18-K'));

  test('the result, the duration, the Levels, and the balance at the end show at once', () => {
    assert.deepEqual(model.summary.map((item) => [item.value, item.label]), [
      ['Final table', 'Result'],
      ['9 h 20 min', '14:00 to 23:20'],
      ['L1 to L18', 'Levels'],
    ]);
    assert.deepEqual(model.endBalance, { label: 'Balance at the end', value: '0 (0BB)' });
  });

  test('the chip curve has 12 snapshots, the milestones, and the BB depth of each snapshot', () => {
    assert.equal(model.curve.points.length, 12);
    assert.deepEqual(model.curve.points.map((point) => point.depthText), [
      '200BB', '143BB', '61BB', '60BB', '33BB', '34BB', '39BB', '45BB', '25BB', '38BB', '51BB', '19BB',
    ]);
    assert.deepEqual(model.curve.points.filter((point) => point.chipsText).map((point) => point.chipsText), ['20,000', '612,000', '310,000']);
    assert.deepEqual(model.curve.markers.map((marker) => marker.text), ['Reg. closed', 'ITM']);
    assert.deepEqual([model.curve.startText, model.curve.endText], ['14:00', '23:20']);
  });

  test('the coverage, the completeness, the unexplained difference, the milestones, and the clock sync have the values of the draft', () => {
    assert.deepEqual(model.recordLines, [
      'Recorded 32 - Not recorded 55', 'Coverage 37% - Completeness 69%', 'All 87 hands - To complete 10',
    ]);
    assert.deepEqual(model.unexplained, {
      label: 'Unexplained difference', total: '-38,400', count: '11 intervals', largest: 'Largest: 22:40 to 23:05, -22,000 (-1.4BB)',
    });
    assert.deepEqual(model.milestones.rows, [
      { label: 'Registration closed', value: '16:00 - end of L4' },
      { label: 'ITM', value: '21:10 - L14' },
    ]);
    assert.equal(model.clockSync.side, 'Last sync 23:02');
    assert.deepEqual(model.clockSync.cells.map((cell) => [cell.value, cell.label]), [
      ['412', 'Entries'], ['54', 'Places paid'], ['9', 'Players left'], ['915,556', 'Avg stack - 57BB'],
    ]);
  });

  test('the notable hands have the cards, the marks, and the status of the draft (M6-02-R6, P3-Q58)', () => {
    assert.equal(model.keyHands.title, 'Notable hands');
    assert.deepEqual(model.keyHands.rows.map((row) => [row.cards.join(''), row.line, row.marks.map((mark) => mark.text).join(' + '), row.status]), [
      ['A♦J♦', '#87 - 23:18 - L18 - HJ', 'All-in', 'Lose -310,000 (-19.4BB)'],
      ['A♣K♣', '#81 - 22:36 - L17 - CO', 'Turning point + All-in', 'Win +298,000 (+24.8BB)'],
      ['JJ', '#68 - 21:02 - L14 - SB', 'Key hand', 'Lose -38,000 (-6.3BB)'],
      ['AK', '#26 - 16:13 - L5 - SB', 'Key hand', 'Win +1,200 (+3BB)'],
      ['A?', '#20 - 16:03 - L5 - HJ', 'Key hand + Draft', 'Pending'],
    ]);
  });

  test('the stage reviews of the tournament show, the newest first (M6-04-R11)', () => {
    assert.deepEqual(model.stageReviews.rows.map((row) => [row.title, row.range]), [
      ['Review 2 - 16:17', '15:30 to 16:17 - L4 to L5'],
      ['Review 1 - 15:30', '14:00 to 15:30 - L1 to L3'],
    ]);
  });

  test('the App makes no AI summary until the tap: "Generate review" is in the bar at the bottom (P3-Q39)', () => {
    assert.equal(model.ai.kind, POST_AI_KIND.NOT_MADE);
    assert.deepEqual([model.ai.title, ...model.ai.lines], ['No AI summary yet', 'Tap Generate review to make it.']);
    assert.deepEqual(model.generateBar, { text: 'Generate review' });
    assert.equal(postResultOf(routeTournament(listed('P18-K')), POST_RESULT_KIND.SUMMARY), null);
  });

  test('P18-L opens at the lower part of the same page', () => {
    assert.equal(listed('P18-L').postView.scrollTo, 'clockSync');
    assert.equal(listed('P18-K').postView, null);
  });
});

describe('P18 Tournament review: the AI summary (M6-04-R4 to R10; drafts P18-M to P18-P, P18-D to P18-I)', () => {
  test('"Generate review" shows the wait, then the summary of the draft P18-M with conditions, limits, and the rating', () => {
    const state = onPage(tournamentReviewRoute(ENDED_ID));
    const waiting = tapAt(state, NOW, requestTournamentSummary);
    const wait = reviewModelOf(waiting);
    assert.equal(wait.ai.kind, POST_AI_KIND.PROGRESS);
    assert.deepEqual([wait.ai.title, ...wait.ai.lines], [
      'Generating review…', 'You can read the data or leave this page.', 'The review is saved when it is complete.',
    ]);
    assert.equal(wait.generateBar, null);
    const result = reviewModelOf(afterWait(waiting, NOW));
    assert.equal(result.ai.kind, POST_AI_KIND.RESULT);
    assert.equal(result.ai.generatedText, 'Generated 23:38');
    assert.deepEqual(result.ai.stages.map((stage) => stage.title), ['Before registration closed', 'After registration closed, before ITM', 'After ITM']);
    assert.equal(result.ai.stages[0].line, 'L1 to L4 - 20,000 (200BB) to 18,400 (61BB)');
    assert.match(result.ai.repeatedProblem.text, /^Calls of large river bets with one pair: #59, #68, and #85\./);
    assert.deepEqual(result.ai.conditions, [
      '87 hands - 32 recorded - 10 Drafts - 12 chip snapshots', 'Milestones 16:00 and 21:10 - Balance at the end 0 (0BB)',
    ]);
    assert.deepEqual(result.ai.limits, [
      'Hands with no record are not in the analysis.', 'Coverage 37%. 10 hands have missing items.',
    ]);
    assert.equal(result.ai.rating, null);
    assert.equal(result.generateBar, null);
  });

  test('the AI summary has no fixed statement, and no GTO, ICM, Solver, or luck score (M6-04-R6, R8, P3-C2)', () => {
    const text = JSON.stringify(reviewModelOf(listed('P18-M')).ai);
    assert.doesNotMatch(text, /GTO|ICM|Solver|luck|disclaimer|not financial/i);
  });

  test('the listed states of the AI part agree with their drafts', () => {
    assert.equal(reviewModelOf(listed('P18-D')).ai.kind, POST_AI_KIND.PROGRESS);
    const result = reviewModelOf(listed('P18-M')).ai;
    assert.deepEqual([result.kind, result.generatedText, result.changed], [POST_AI_KIND.RESULT, 'Generated 23:41', null]);
    const timedOut = reviewModelOf(listed('P18-E')).ai;
    assert.deepEqual([timedOut.title, timedOut.lines, timedOut.action.text], ['Timed out', ['The review was not complete in 60 seconds.'], 'Retry']);
    const failed = reviewModelOf(listed('P18-F')).ai;
    assert.deepEqual([failed.title, failed.lines, failed.action.text], ['Review not made', ['The review failed. Your data did not change.'], 'Retry']);
    const network = reviewModelOf(listed('P18-G')).ai;
    assert.deepEqual([network.title, network.lines, network.action], [
      'Needs network', ['The AI summary needs a network connection.', 'Your request is saved. The review starts when the network is back.'], null,
    ]);
    const changed = reviewModelOf(listed('P18-I')).ai;
    assert.deepEqual(changed.changed, {
      title: 'Record changed', text: 'The summary below is from the old records. #68 changed.', actionText: 'Regenerate',
    });
    assert.equal(changed.generatedText, 'Generated 23:41');
  });

  test('P18-N: after "Skip", the result is "Unknown", and the AI summary does not name it (M6-04-A11)', () => {
    const state = listed('P18-N');
    assert.deepEqual(reviewModelOf(state).summary[0], { value: 'Unknown', label: 'Result' });
    const { ai } = reviewModelOf(afterWait(tapAt(state, NOW, requestTournamentSummary), NOW));
    assert.equal(ai.kind, POST_AI_KIND.RESULT);
    assert.doesNotMatch(JSON.stringify(ai), /final table|winner/i);
  });

  test('P18-O: a tournament with only hands that are not recorded shows its data and "No hands to analyze" (M6-04-R9, A8)', () => {
    const state = listed('P18-O');
    assert.deepEqual(currentPageRoute(state), { page: 'P18', param: 'past-2026-11-20-2' });
    const model = reviewModelOf(state);
    assert.deepEqual(model.summary.map((item) => item.value), ['No final table', '2 h 05 min', 'L1 to L5']);
    assert.deepEqual(model.recordLines, ['Recorded 0 - Not recorded 17', 'Coverage 0% - Completeness —', 'All 17 hands - To complete 0']);
    assert.deepEqual([model.endBalance.value, model.keyHands.emptyText], ['—', 'No notable hands']);
    assert.equal(model.curve, null);
    assert.equal(model.clockSync.side, 'No clock sync');
    assert.deepEqual(model.clockSync.cells.map((cell) => cell.value), ['Unknown', 'Unknown', 'Unknown', 'Unknown']);
    assert.deepEqual(model.keyHands.rows, []);
    assert.deepEqual([model.ai.title, ...model.ai.lines], [
      'No hands to analyze', 'This tournament has only hands that are not recorded.', 'The summary needs a hand with cards or actions.',
    ]);
    assert.equal(model.generateBar, null);
    assert.deepEqual(model.stageReviews.rows, []);
    assert.equal(model.stageReviews.emptyText, 'None');
  });

  test('P18-P: a saved stage review is a page with its saved content and rating, and no "Regenerate"', () => {
    const state = listed('P18-P');
    const { tournamentId, reviewId } = readPostTournamentParam(currentPageRoute(state).param);
    const model = buildSavedStageReviewModel({ tournament: findTournament(state.data, tournamentId), reviewId });
    assert.deepEqual(model.readOnlyBar, {
      title: 'Review 1 of 2 - Generated 15:30', line: 'Stage: 14:00 to 15:30 - L1 to L3', tag: 'Read only',
    });
    assert.deepEqual(model.rows.map((row) => [row.label, row.value]), [
      ['Blinds', 'L1 50/100/100 to L3 100/200/200'], ['Chips', '20,000 (200BB) to 21,500 (143BB)'],
      ['Hands', 'Recorded 2 - Not recorded 16'], ['Coverage', '11%'], ['Balance then', '21,700 (109BB)'],
    ]);
    assert.deepEqual([model.ai.nextLevel.text, model.ai.nextLevel.detail], ['Next level L4 150/300/300', '21,700 = 72BB']);
    assert.deepEqual(model.ai.conditions, ['18 hands - 2 recorded - 0 Drafts - 2 chip snapshots', 'Balance 21,700 (109BB)']);
    assert.equal(model.ai.ratingText, 'Your rating: Useful');
    assert.equal(model.ai.adviceTitle, 'Advice for the next stage');
    assert.deepEqual(currentPageRoute(leaveTournamentReview(state, NOW)), { page: 'P18', param: ENDED_ID });
    assert.deepEqual(currentPageRoute(goBack(leaveTournamentReview(state, NOW))).page, 'P03');
  });

  test('with no network the request waits, and the summary comes when the network is on again (M6-04-R10)', () => {
    const off = setCondition(onPage(tournamentReviewRoute(ENDED_ID)), CONDITION_ID.NETWORK, NETWORK.OFF);
    const before = reviewModelOf(off);
    assert.deepEqual(before.ai.network, { title: 'Needs network', text: 'The AI summary needs a network connection.' });
    assert.deepEqual(before.generateBar, { text: 'Generate review' });
    const waiting = afterWait(tapAt(off, NOW, requestTournamentSummary), NOW);
    assert.equal(reviewModelOf(waiting).ai.title, 'Needs network');
    const on = setCondition(waiting, CONDITION_ID.NETWORK, NETWORK.ON);
    const later = NOW + 10 * AI_WAIT_MS;
    const ready = afterWait(tickAppState(on, later), later);
    assert.equal(reviewModelOf(ready).ai.kind, POST_AI_KIND.RESULT);
  });

  test('each value of the condition "AI result" shows its state, and "Retry" makes a new request', () => {
    const base = onPage(tournamentReviewRoute(ENDED_ID));
    const titleFor = (outcome) => {
      const state = setCondition(base, CONDITION_ID.AI_RESULT, outcome);
      return reviewModelOf(afterWait(tapAt(state, NOW, requestTournamentSummary), NOW)).ai;
    };
    assert.equal(titleFor(AI_RESULT.RESULT).kind, POST_AI_KIND.RESULT);
    assert.equal(titleFor(AI_RESULT.FAILURE).title, 'Review not made');
    assert.equal(titleFor(AI_RESULT.TIME_OUT).title, 'Timed out');
    assert.equal(titleFor(AI_RESULT.NOT_ENOUGH_DATA).title, 'No hands to analyze');
    const failed = afterWait(tapAt(setCondition(base, CONDITION_ID.AI_RESULT, AI_RESULT.FAILURE), NOW, requestTournamentSummary), NOW);
    const retried = tapAt(setCondition(failed, CONDITION_ID.AI_RESULT, AI_RESULT.RESULT), NOW + AI_WAIT_MS * 2, requestTournamentSummary);
    assert.equal(postResultOf(routeTournament(retried), POST_RESULT_KIND.SUMMARY).request.status, AI_REQUEST_STATUS.IN_PROGRESS);
  });

  test('the wait continues on a different page, and the saved summary shows at once with its time (M6-04-R4, A9)', () => {
    const waiting = tapAt(onPage(tournamentReviewRoute(ENDED_ID)), NOW, requestTournamentSummary);
    const away = afterWait(goBack(waiting), NOW);
    const again = navigateTo(away, tournamentReviewRoute(ENDED_ID));
    const model = reviewModelOf(again);
    assert.equal(model.ai.kind, POST_AI_KIND.RESULT);
    assert.equal(model.ai.generatedText, 'Generated 23:38');
  });

  test('the rating is one tap, the player can change it, and it stays after a reload', () => {
    const rated = ratePostTournamentResult(listed('P18-M'), POST_RESULT_KIND.SUMMARY, RATING.USEFUL);
    assert.equal(reviewModelOf(rated).ai.rating, RATING.USEFUL);
    const changed = ratePostTournamentResult(rated, POST_RESULT_KIND.SUMMARY, RATING.NOT_USEFUL);
    const reloaded = JSON.parse(JSON.stringify(changed));
    assert.equal(isValidAppState(reloaded), true);
    assert.equal(reviewModelOf(reloaded).ai.rating, RATING.NOT_USEFUL);
  });

  test('"Regenerate" after a change makes a new summary from the new records', () => {
    const state = listed('P18-I');
    const regenerated = afterWait(tapAt(state, NOW, requestTournamentSummary), NOW);
    const model = reviewModelOf(regenerated);
    assert.equal(model.ai.changed, null);
    assert.equal(model.ai.generatedText, 'Generated 23:38');
  });
});

describe('P19 Result card and message (M6-05, M6-07; drafts P19-J to P19-R, P19-C to P19-H)', () => {
  test('P19-J: the card has the values of the draft, and no place, no Buy-in, no prize, and no share control', () => {
    const model = cardModelOf(listed('P19-J'));
    const { card } = model;
    assert.deepEqual([card.name, card.dateLine, card.result.value], ['2026-11-28 MTT NLH', '2026-11-28 - NLH MTT', 'Final table']);
    assert.deepEqual(card.cells.map((cell) => [cell.value, cell.label]), [
      ['412', 'Entries'], ['9 h 20 min', 'Duration'], ['L1 to L18', 'Levels'],
      ['32', 'Recorded'], ['87', 'All hands'], ['37%', 'Coverage'],
    ]);
    assert.deepEqual(card.trend, [
      { label: 'Start', value: '20,000 (200BB)' },
      { label: 'Highest - 22:40', value: '612,000 (51BB)' },
      { label: 'End - 23:20', value: '0 (0BB)' },
    ]);
    assert.deepEqual(card.stages, [
      { label: '16:00 - Registration closed', value: '18,400 (61BB)' },
      { label: '21:10 - ITM', value: '150,000 (25BB)' },
    ]);
    assert.deepEqual(card.keyHands.map((row) => [row.line, row.status, row.marks]), [
      ['#87 - L18 - HJ', 'Lose -310,000 (-19.4BB)', []], ['#81 - L17 - CO', 'Win +298,000 (+24.8BB)', []],
      ['#68 - L14 - SB', 'Lose -38,000 (-6.3BB)', []], ['#26 - L5 - SB', 'Win +1,200 (+3BB)', []], ['#20 - L5 - HJ', 'Pending', []],
    ]);
    const text = JSON.stringify(model);
    assert.doesNotMatch(text, /USD|Buy-in|Prize|Place|Share|share/);
    assert.equal(model.message.kind, POST_AI_KIND.NOT_MADE);
    assert.deepEqual([model.message.lines, model.message.action.text], [['A short message about this tournament, from your records.'], 'Generate message']);
    assert.equal(model.reviewKeyText, 'Tournament review');
  });

  test('P19-C: unknown entries, no registration close, and the ITM of "Main Event Day 1" (M6-05-A3, A4)', () => {
    const state = listed('P19-C');
    const { card } = cardModelOf(state);
    assert.deepEqual(card.cells.map((cell) => cell.value), ['Unknown', '10 h 40 min', 'L1 to L19', '21', '90', '23%']);
    assert.deepEqual(card.trend.map((item) => [item.label, item.value]), [
      ['Start', '30,000 (300BB)'], ['Highest - 21:55', '845,000 (56BB)'], ['End - 22:40', 'Last confirmed 0 (0BB), after #84'],
    ]);
    assert.deepEqual(card.stages, [{ label: '20:15 - ITM', value: '259,000 (26BB)' }]);
    assert.deepEqual(card.keyHands.map((row) => [row.cards.join(''), row.line, row.status]), [
      ['K♠K♥', '#81 - L19 - BTN', 'Lose -180,000 (-9BB)'], ['A♦Q♦', '#77 - L18 - CO', 'Win +325,000 (+21.7BB)'], ['99', '#52 - L13 - BB', 'Pending'],
    ]);
    assert.deepEqual(currentPageRoute(openPostKeyHand(state, 81)), { page: 'P08', param: '81' });
  });

  test('"Generate message" shows the wait, then the message of the draft P19-K with its conditions and the rating', () => {
    const waiting = tapAt(onPage(resultCardRoute(ENDED_ID)), NOW, requestPostMessage);
    const wait = cardModelOf(waiting).message;
    assert.deepEqual([wait.kind, wait.title, ...wait.lines], [
      POST_AI_KIND.PROGRESS, 'Generating message…', 'You can read the card or leave this page.', 'The message is saved when it is complete.',
    ]);
    const message = cardModelOf(afterWait(waiting, NOW)).message;
    assert.equal(message.kind, POST_AI_KIND.RESULT);
    assert.equal(message.title, 'Message (draft)');
    assert.match(message.text, /^Final table today\. 412 entries, 9 h 20 min of play\./);
    assert.match(message.text, /To improve: #68,/);
    assert.deepEqual([message.editNote, message.generateAgain, message.copy], [
      'You can edit the text. The App does not send it.', { text: 'Generate again', isEnabled: true },
      { text: 'Copy', isEnabled: true, resultText: '' },
    ]);
    assert.deepEqual(message.basisLines, [
      'Based on 32 recorded hands, 12 chip snapshots, and the balance at the end, 0 (0BB).', 'Hands with no record are not in this message.',
    ]);
    assert.doesNotMatch(JSON.stringify(message), /USD|Buy-in|prize/i);
    assert.doesNotMatch(JSON.stringify(message), /GTO|ICM|Solver|luck/i);
  });

  test('the listed states of the message agree with their drafts', () => {
    assert.equal(cardModelOf(listed('P19-D')).message.kind, POST_AI_KIND.PROGRESS);
    assert.equal(cardModelOf(listed('P19-K')).message.generatedText, 'Generated 23:44');
    assert.deepEqual(cardModelOf(listed('P19-E')).message.lines, ['The message was not complete in 60 seconds.']);
    const failed = cardModelOf(listed('P19-L')).message;
    assert.deepEqual([failed.title, failed.lines, failed.action.text], [
      'Message not made', ['The App could not make the message.', 'The result card did not change.'], 'Retry',
    ]);
    assert.deepEqual(cardModelOf(listed('P19-G')).message.lines, [
      'The message needs a network connection.', 'Your request is saved. The message is made when the network is back.',
    ]);
    const noData = cardModelOf(listed('P19-H'));
    assert.deepEqual([noData.message.title, noData.message.action], ['No data for a message', null]);
    assert.deepEqual(noData.card.trend.map((item) => item.value), ['—', '—', '—']);
    assert.deepEqual([noData.card.stages, noData.card.keyHands, noData.card.curve], [[], [], null]);
    const { changed, generateAgain } = cardModelOf(listed('P19-R')).message;
    assert.deepEqual([changed.title, changed.text, changed.actionText, generateAgain.isEnabled], [
      'Record changed', 'The message is from the old records. #68 changed.', null, true,
    ]);
  });

  describe('the text of the message: change, copy, and generate again (M6-07-R11 to R13)', () => {
    const messageOf = (state) => cardModelOf(state).message;
    const edited = editMessageText(listed('P19-K'), `${messageOf(listed('P19-K')).text} Thanks to all.`, NOW);

    test('each change is saved, also with no network; the card and the records do not change (A8)', () => {
      const start = setCondition(listed('P19-K'), CONDITION_ID.NETWORK, NETWORK.OFF);
      const state = editMessageText(start, 'My text #81.', NOW);
      assert.equal(messageOf(navigateTo(leaveResultCard(state, NOW), resultCardRoute(ENDED_ID))).text, 'My text #81.');
      assert.deepEqual(cardModelOf(state).card, cardModelOf(start).card);
      assert.equal(messageOf(state).changed, null);
      assert.equal(isValidAppState(JSON.parse(JSON.stringify(state))), true);
      assert.equal(editMessageText(listed('P19-J'), 'No message', NOW).data.tournament.postMessage ?? null, null);
    });

    test('a past hand moves the hand numbers of a message of the App, but not of a text of the player (O12)', () => {
      const withPastHand = (state) => {
        const past = { text: '72o f', tags: [], afterRecordId: 12, isDraft: false, time: '23:50' };
        return { ...state, data: { ...state.data, tournament: savePastHand(state.data.tournament, past) } };
      };
      assert.match(messageOf(withPastHand(listed('P19-K'))).text, /#82: an all-in/);
      assert.match(messageOf(withPastHand(edited)).text, /#81: an all-in/);
    });

    test('"Copy" is not available for an empty text; "Copied" goes after a change (R12)', () => {
      const copied = reportMessageCopy(edited, true);
      assert.equal(messageOf(copied).copy.resultText, 'Copied');
      assert.equal(messageOf(reportMessageCopy(edited, false)).copy.resultText, 'Not copied. Select the text to copy it.');
      const empty = editMessageText(copied, ' ', NOW);
      assert.deepEqual([messageOf(empty).copy.isEnabled, messageOf(empty).copy.resultText], [false, '']);
      assert.equal(leaveResultCard(copied, NOW).postView.copyResult, null);
      assert.equal(messageOf(listed('P19-N')).copy.resultText, 'Copied');
    });

    test('"Generate again" with no change of the player starts at once (A10)', () => {
      const waiting = tapAt(listed('P19-K'), NOW, generateMessageAgain);
      assert.equal(cardModelOf(waiting).replaceDialog, null);
      const message = messageOf(waiting);
      assert.deepEqual([message.status.title, message.isReadOnly, message.generateAgain.isEnabled], ['Generating message…', true, false]);
      assert.equal(message.text, messageOf(listed('P19-K')).text);
      assert.equal(messageOf(afterWait(waiting, NOW)).generatedText, 'Generated 23:38');
      assert.equal(editMessageText(waiting, 'x', NOW), waiting);
    });

    test('after a change of the player, "Generate again" asks one time; "Cancel" keeps the text (P19-O, A10)', () => {
      const asked = tapAt(edited, NOW, generateMessageAgain);
      assert.deepEqual(cardModelOf(asked).replaceDialog, {
        title: 'Replace your text?', lines: ['You changed this message.', 'The new message replaces your text.'],
        replaceText: 'Replace', cancelText: 'Cancel',
      });
      assert.equal(isValidAppState(JSON.parse(JSON.stringify(asked))), true);
      const cancelled = cancelReplace(asked);
      assert.equal(cardModelOf(cancelled).replaceDialog, null);
      assert.match(messageOf(cancelled).text, /Thanks to all\.$/);
      assert.equal(cardModelOf(listed('P19-O')).replaceDialog.title, 'Replace your text?');
    });

    test('"Replace" keeps the text until the new message is complete; a failure shows its cause and "Retry" (P19-Q, A10)', () => {
      const asked = tapAt(setCondition(edited, CONDITION_ID.AI_RESULT, AI_RESULT.FAILURE), NOW, generateMessageAgain);
      const failed = afterWait(tapAt(asked, NOW, requestPostMessage), NOW);
      const message = messageOf(failed);
      assert.match(message.text, /Thanks to all\.$/);
      assert.deepEqual([message.status.title, message.status.lines, message.status.action.text], [
        'New message not made', ['Your text did not change.'], 'Retry',
      ]);
      const later = NOW + AI_WAIT_MS * 3;
      const retried = tapAt(setCondition(failed, CONDITION_ID.AI_RESULT, AI_RESULT.RESULT), later, requestPostMessage);
      const ready = messageOf(afterWait(retried, later));
      assert.doesNotMatch(ready.text, /Thanks to all/);
      assert.deepEqual([ready.status, ready.isReadOnly], [null, false]);
      assert.equal(messageOf(listed('P19-Q')).status.title, 'New message not made');
    });

    test('the limit of the wait and no network also keep the text of the player (R9)', () => {
      const requested = (condition, value) => afterWait(tapAt(setCondition(edited, condition, value), NOW, requestPostMessage), NOW);
      const timedOut = messageOf(requested(CONDITION_ID.AI_RESULT, AI_RESULT.TIME_OUT));
      assert.deepEqual([timedOut.status.title, timedOut.status.lines], [
        'Timed out', ['The message was not complete in 60 seconds.', 'Your text did not change.'],
      ]);
      const offline = messageOf(requested(CONDITION_ID.NETWORK, NETWORK.OFF));
      assert.equal(offline.status.title, 'Needs network');
      assert.match(offline.text, /Thanks to all\.$/);
    });
  });

  describe('the message names only the known results (M6-07-R14, A11)', () => {
    test('after "Skip", the card shows "Unknown", and the message has no result (P19-P)', () => {
      const state = listed('P19-P');
      assert.equal(cardModelOf(state).card.result.value, 'Unknown');
      const { text } = cardModelOf(afterWait(tapAt(state, NOW, requestPostMessage), NOW)).message;
      assert.match(text, /^412 entries/);
      assert.doesNotMatch(text, /final table|won today/i);
    });

    test('the message of each other tournament uses its own facts, and has a maximum of 5 sentences', () => {
      const start = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P03', ENDED_ID));
      const ended = endWithPrize(openEndPanel(start), '2400', NOW);
      assert.deepEqual(currentPageRoute(ended), { page: 'P19', param: ENDED_ID });
      const { message } = cardModelOf(afterWait(tapAt(ended, NOW, requestPostMessage), NOW));
      assert.match(message.text, /^No final table today\. 412 entries, \d+ h \d\d min of play\. The stack went from 20,000 \(200BB\)/);
      assert.match(message.text, /#19 won 15\.5BB\./);
      assert.doesNotMatch(message.text, /2,?400|USD|prize/i);
      assert.ok(message.text.split(/\. |\.$/).filter(Boolean).length <= 5, message.text);
      const skipped = endWithoutPrize(openEndPanel(start), NOW);
      assert.doesNotMatch(messageTextOf(routeTournament(skipped)), /final table|won today/i);
    });
  });

  test('the card shows a new result at the next opening (M6-05-R6, A7)', () => {
    const state = onPage(resultCardRoute(ENDED_ID));
    const tournament = routeTournament(state);
    const changed = { ...state, data: { ...state.data, tournament: { ...tournament, result: 'Winner' } } };
    assert.equal(cardModelOf(changed).card.result.value, 'Winner');
  });

  test('the back control while the message waits stops T17; a key hand and "Tournament review" do not', () => {
    const waiting = tapAt(onPage(resultCardRoute(ENDED_ID)), NOW, requestPostMessage);
    assert.deepEqual(currentPageRoute(leaveResultCard(waiting, NOW)).page, 'P03');
    const review = tapAt(onPage(tournamentReviewRoute(ENDED_ID)), NOW, requestTournamentSummary);
    assert.deepEqual(currentPageRoute(leaveTournamentReview(review, NOW)).page, 'P03');
    assert.equal(APP_EVENT.RESULT_CARD_LEFT, 'resultCardLeft');
  });
});

describe('the facts of a past sample tournament with no records', () => {
  test('the values that the prototype does not have are "Unknown" or "—", and the App makes no AI result', () => {
    const state = startFreeSession(SITUATION_ID.ENDED);
    const past = state.data.pastTournaments[0];
    const facts = buildTournamentFacts(past);
    assert.deepEqual([durationText(facts.durationMinutes), levelsPlayedText(facts.levels), facts.coverage], ['Unknown', 'Unknown', null]);
    const opened = navigateTo(state, tournamentReviewRoute(past.id));
    const model = reviewModelOf(opened);
    assert.deepEqual([model.ai.title, model.ai.lines[0]], ['No hands to analyze', 'This tournament has no records.']);
    const card = cardModelOf(navigateTo(state, resultCardRoute(past.id)));
    assert.equal(card.message.title, 'No data for a message');
  });

  test('a tournament that the player ended in the free mode has no sample summary: the AI part says so', () => {
    const state = startFreeSession(SITUATION_ID.IN_PROGRESS);
    const tournament = { ...state.data.tournament, status: 'ended', endTime: '16:30', result: 'No final table' };
    const ended = navigateTo({ ...state, data: { ...state.data, tournament } }, tournamentReviewRoute(ENDED_ID));
    const model = reviewModelOf(afterWait(tapAt(ended, NOW, requestTournamentSummary), NOW));
    assert.equal(model.ai.noSampleText, 'The prototype has no sample review for this tournament.');
    assert.deepEqual(model.ai.limits, ['Hands with no record are not in the analysis.']);
    assert.equal(PAGE_ID.TOURNAMENT_REVIEW, 'P18');
  });
});

describe('the hand numbers and the changes of an AI result (M4-10-R19, M6-04-R10)', () => {
  function withTournament(state, tournament) {
    return { ...state, data: { ...state.data, tournament } };
  }

  test('an insert shows the new record as a change, but not the hands whose number moved', () => {
    const state = listed('P18-M');
    const past = { text: 'no parse', tags: [], afterRecordId: 12, isDraft: false, time: '23:42' };
    const inserted = withTournament(state, savePastHand(state.data.tournament, past));
    const { ai } = reviewModelOf(inserted);
    assert.equal(ai.changed.text, 'The summary below is from the old records. #13 changed.');
    // The saved text names the hands with their numbers of now.
    assert.match(ai.repeatedProblem.text, /: #60, #69, and #86\./);
  });

  test('a delete of a hand is a change, and the saved text names the deleted hand', () => {
    const state = listed('P18-M');
    const { ai } = reviewModelOf(withTournament(state, deleteRecord(state.data.tournament, 68)));
    assert.equal(ai.changed.text, 'The summary below is from the old records.');
    assert.match(ai.repeatedProblem.text, /: #59, a deleted hand, and #84\./);
  });
});

describe('the sample values of the key hands apply only to their sample records (review 1 of POKER-36, finding F1)', () => {
  const KEY_HAND_TEXTS = ['A♦J♦ ai', 'A♣K♣ ai', 'JJ', 'K♠K♥ ai', 'A♦Q♦ ai'];

  /** Free mode, situation "In progress": type the keys, then "Save + next". The new record is hand 28. */
  function typedRecord(keyIds) {
    const free = startFreeSession(SITUATION_ID.IN_PROGRESS);
    const typed = keyIds.reduce((current, keyId) => pressInputKey(current, keyId, null, NOW), free);
    const saved = tickAppState(saveAndNext(typed, NOW), NOW);
    return { tournament: saved.data.tournament, record: findRecord(saved.data.tournament, 28) };
  }

  function assertNoSampleValues(record) {
    assert.equal(standardRecordOf(record), null, record.text);
    assert.equal(detailContentOf(record), DETAIL_CONTENT.WAITING, `P08 of "${record.text}": no parse`);
    assert.deepEqual(settleRecord(record).missing, ['parse'], `"${record.text}": pending, so not in the ledger of P10`);
    assert.equal(missingItemTextsOf(record), null, `"${record.text}": the missing items are not known on P09`);
  }

  test('a typed "JJ" in a different tournament waits for the parse: no net and no key hand', () => {
    const { tournament, record } = typedRecord(['J', 'J']);
    assert.deepEqual([record.text, record.isToParse, 'sampleRef' in record], ['JJ', true, false]);
    assertNoSampleValues(record);
    assert.equal(keyHandsOf(tournament, tournament.records).some((hand) => hand.record.id === 28), false);
  });

  test('each text of a key hand, typed by the player, gets no standard record', () => {
    const { record } = typedRecord(['J', 'J']);
    for (const text of KEY_HAND_TEXTS) {
      assert.equal(findStandardRecord(text), null, text);
      assertNoSampleValues({ ...record, text });
    }
  });

  test('the hands of "2026-11-28 MTT NLH" that Part 3 names have the nets of the drafts P18-K to P18-M', () => {
    const { tournament } = startFreeSession(SITUATION_ID.ENDED).data;
    const expected = [
      [87, -310000, ['A♦', 'J♦']], [85, -48000, ['Q', '9']], [81, 298000, ['A♣', 'K♣']], [68, -38000, ['J', 'J']], [59, -21000, ['A', 'J']],
    ];
    for (const [recordId, net, heroCards] of expected) {
      const record = findRecord(tournament, recordId);
      assert.equal(record.sampleRef, SAMPLE_REF[`ENDED_HAND_${recordId}`]);
      assert.deepEqual(standardRecordOf(record).heroCards, heroCards, `#${recordId}`);
      assert.equal(settlementOf(tournament, recordId).net, net, `#${recordId}`);
      assert.equal(detailContentOf(record), DETAIL_CONTENT.RECORD, `#${recordId}`);
    }
    assert.equal('sampleRef' in findRecord(tournament, 86), false, 'a different record has no sample reference');
  });

  test('the key hands of "Main Event Day 1" (P19-C) keep their nets; #52 has no sample values', () => {
    const tournament = routeTournament(listed('P19-C'));
    assert.deepEqual([81, 77, 52].map((recordId) => settlementOf(tournament, recordId).net), [-180000, 325000, null]);
  });

  test('a key hand with a changed text gets the parse of its new text, not the values of the draft', () => {
    const record = findRecord(startFreeSession(SITUATION_ID.ENDED).data.tournament, 68);
    assertNoSampleValues({ ...record, text: 'JJ r BB c' });
    assert.equal(standardRecordOf({ ...record, sampleRef: SAMPLE_REF.ENDED_HAND_87 }), null, 'a reference needs its own text');
  });
});
