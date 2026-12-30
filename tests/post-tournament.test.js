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
  leaveResultCard, leaveTournamentReview, openPostKeyHand, openResultCard, openSavedStageReview, openTournamentReview,
  ratePostTournamentResult, requestPostMessage, requestTournamentSummary,
} from '../js/post-tournament-state.js';
import { missingItemTextsOf } from '../js/record-facts.js';
import { buildResultCardModel } from '../js/result-card-model.js';
import { SAMPLE_REF } from '../js/sample-data/sample-refs.js';
import { settleRecord } from '../js/settlement.js';
import { SITUATION_ID } from '../js/situations.js';
import { keyHandsOf } from '../js/stage-data.js';
import { findListedState } from '../js/state-list.js';
import { buildTournamentFacts } from '../js/tournament-facts.js';
import { buildSavedStageReviewModel, buildTournamentReviewModel } from '../js/tournament-review-model.js';
import { deleteRecord, findRecord, savePastHand } from '../js/tournament.js';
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
  return buildResultCardModel({ tournament: routeTournament(state), isNetworkOn });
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

  test('a key hand opens P08, and a saved stage review opens P18-J', () => {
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

describe('P18 Tournament review: the data of the full tournament (M6-04-R2, R3; drafts P18-A and P18-C)', () => {
  const model = reviewModelOf(listed('P18-A'));

  test('the result, the duration, and the Levels played show at once', () => {
    assert.deepEqual(model.summary.map((item) => [item.value, item.label]), [
      ['Final table', 'Result'],
      ['9 h 20 min', 'Duration · 14:00–23:20'],
      ['L1 to L18', 'Levels played'],
    ]);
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
    assert.deepEqual(model.stats, {
      coverageLabel: 'Record coverage', coverage: '37%', recordedLine: 'Recorded 32 · Not recorded 55',
      completenessLabel: 'Information completeness', completeness: '69%', completenessLine: 'No missing items 22 of 32',
      kindsLine: 'All 87 hands · To complete 10',
    });
    assert.deepEqual(model.unexplained, {
      label: 'Unexplained difference', total: '−38,400', count: '11 intervals', largest: 'Largest: 22:40 to 23:05, −22,000 (−1.4BB)',
    });
    assert.deepEqual(model.milestones.rows, [
      { label: 'Registration closed', value: '16:00 · end of L4' },
      { label: 'ITM', value: '21:10 · L14' },
    ]);
    assert.equal(model.clockSync.side, 'Last sync 23:02');
    assert.deepEqual(model.clockSync.cells.map((cell) => [cell.value, cell.label]), [
      ['412', 'Entries'], ['54', 'Places paid'], ['9', 'Players left'], ['915,556', 'Avg stack · 57BB'],
    ]);
  });

  test('the key hands have the hole cards, the tags, and the net of the draft (M6-02-R6)', () => {
    assert.deepEqual(model.keyHands.rows.map((row) => [row.cards.join(''), row.line, row.tags.join(' '), row.netText]), [
      ['A♦J♦', '#87 · 23:18 · L18 · HJ', 'All-in', 'Net −310,000 (−19.4BB)'],
      ['A♣K♣', '#81 · 22:36 · L17 · CO', 'All-in', 'Net +298,000 (+24.8BB)'],
      ['JJ', '#68 · 21:02 · L14 · SB', 'Key hand', 'Net −38,000 (−6.3BB)'],
      ['AK', '#26 · 16:13 · L5 · SB', 'Key hand', 'Net +1,200 (+3BB)'],
      ['QQ', '#22 · 16:05 · L5 · MP2', 'All-in Draft', 'Net result unknown'],
    ]);
  });

  test('the stage reviews of the tournament show, the newest first (M6-04-R11)', () => {
    assert.deepEqual(model.stageReviews.rows.map((row) => [row.title, row.range]), [
      ['Review 2 · 16:17', '15:30 to 16:17 · L4 to L5'],
      ['Review 1 · 15:30', '14:00 to 15:30 · L1 to L3'],
    ]);
  });

  test('the App makes no AI summary until the tap: "Generate review" is in the bar at the bottom (P3-Q39)', () => {
    assert.equal(model.ai.kind, POST_AI_KIND.NOT_MADE);
    assert.deepEqual([model.ai.title, ...model.ai.lines], ['No AI summary yet', 'Tap Generate review to make it.']);
    assert.deepEqual(model.generateBar, { text: 'Generate review' });
    assert.equal(postResultOf(routeTournament(listed('P18-A')), POST_RESULT_KIND.SUMMARY), null);
  });

  test('P18-C opens at the lower part of the same page', () => {
    assert.deepEqual(listed('P18-C').postView, { scrollTo: 'clockSync' });
    assert.equal(listed('P18-A').postView, null);
  });
});

describe('P18 Tournament review: the AI summary (M6-04-R4 to R10; drafts P18-B, P18-D to P18-I)', () => {
  test('"Generate review" shows the wait, then the summary of the draft P18-B with conditions, limits, and the rating', () => {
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
    assert.equal(result.ai.stages[0].line, 'L1 to L4 · 14:00 to 16:00 · 20,000 (200BB) to 18,400 (61BB)');
    assert.match(result.ai.repeatedProblem.text, /^Calls of large river bets with one pair: #59, #68, and #85\./);
    assert.deepEqual(result.ai.conditions, ['87 hands · 32 recorded · 10 Drafts', '12 chip snapshots · Registration closed 16:00 · ITM 21:10']);
    assert.deepEqual(result.ai.limits, [
      'Hands with no record are not in the analysis.', 'Coverage 37%. 10 hands have missing items.',
    ]);
    assert.equal(result.ai.rating, null);
    assert.equal(result.generateBar, null);
  });

  test('the AI summary has no fixed statement, and no GTO, ICM, Solver, or luck score (M6-04-R6, R8, P3-C2)', () => {
    const text = JSON.stringify(reviewModelOf(listed('P18-B')).ai);
    assert.doesNotMatch(text, /GTO|ICM|Solver|luck|disclaimer|not financial/i);
  });

  test('the listed states of the AI part agree with their drafts', () => {
    assert.equal(reviewModelOf(listed('P18-D')).ai.kind, POST_AI_KIND.PROGRESS);
    const result = reviewModelOf(listed('P18-B')).ai;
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

  test('P18-H: a tournament with only hands that are not recorded shows its data and "No hands to analyze" (M6-04-R9, A8)', () => {
    const state = listed('P18-H');
    assert.deepEqual(currentPageRoute(state), { page: 'P18', param: 'past-2026-11-20-2' });
    const model = reviewModelOf(state);
    assert.deepEqual(model.summary.map((item) => item.value), ['No final table', '2 h 05 min', 'L1 to L5']);
    assert.deepEqual([model.stats.coverage, model.stats.recordedLine, model.stats.completeness, model.stats.completenessLine], [
      '0%', 'Recorded 0 · Not recorded 17', '—', 'No recorded hand',
    ]);
    assert.equal(model.curve, null);
    assert.equal(model.clockSync.side, 'No clock sync');
    assert.deepEqual(model.clockSync.cells.map((cell) => cell.value), ['Unknown', 'Unknown', 'Unknown', 'Unknown']);
    assert.deepEqual(model.keyHands.rows, []);
    assert.deepEqual([model.ai.title, ...model.ai.lines], [
      'No hands to analyze', 'This tournament has only hands that are not recorded.', 'The summary needs a hand with hole cards or actions.',
    ]);
    assert.equal(model.generateBar, null);
    assert.deepEqual(model.stageReviews.rows, []);
    assert.equal(model.stageReviews.emptyText, 'None');
  });

  test('P18-J: a saved stage review is a page with its saved content and rating, and no "Regenerate"', () => {
    const state = listed('P18-J');
    const { tournamentId, reviewId } = readPostTournamentParam(currentPageRoute(state).param);
    const model = buildSavedStageReviewModel({ tournament: findTournament(state.data, tournamentId), reviewId });
    assert.deepEqual(model.readOnlyBar, {
      title: 'Review 1 of 2 · Generated 15:30', line: 'Stage: 14:00 to 15:30 · L1 to L3', tag: 'Read only',
    });
    assert.deepEqual(model.rows.map((row) => row.label), ['Blinds', 'Chips', 'Records']);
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
    const rated = ratePostTournamentResult(listed('P18-B'), POST_RESULT_KIND.SUMMARY, RATING.USEFUL);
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

describe('P19 Result card and message (M6-05, M6-07; drafts P19-A to P19-I)', () => {
  test('P19-A: the card has the values of the draft, and no place, no Buy-in, no prize, and no share control', () => {
    const model = cardModelOf(listed('P19-A'));
    const { card } = model;
    assert.deepEqual([card.name, card.dateLine, card.result.value], ['2026-11-28 MTT NLH', '2026-11-28 · NLH MTT', 'Final table']);
    assert.deepEqual(card.cells.map((cell) => [cell.value, cell.label]), [
      ['412', 'Entries'], ['9 h 20 min', 'Duration'], ['L1 to L18', 'Levels'],
      ['32', 'Hands recorded'], ['87', 'All hands'], ['37%', 'Coverage'],
    ]);
    assert.deepEqual(card.trend, [
      { label: 'Start', value: '20,000 (200BB)' },
      { label: 'Highest · 22:40', value: '612,000 (51BB)' },
      { label: 'Last · 23:05', value: '310,000 (19BB)' },
    ]);
    assert.deepEqual(card.stages, [
      { label: '16:00 · Registration closed', value: '18,400 (61BB) at 15:31' },
      { label: '21:10 · ITM', value: '150,000 (25BB) at 21:05' },
    ]);
    assert.deepEqual(card.keyHands.map((row) => [row.line, row.netText]), [
      ['#87 · L18 · HJ', 'Net −310,000 (−19.4BB)'], ['#81 · L17 · CO', 'Net +298,000 (+24.8BB)'],
      ['#68 · L14 · SB', 'Net −38,000 (−6.3BB)'], ['#26 · L5 · SB', 'Net +1,200 (+3BB)'], ['#22 · L5 · MP2', 'Unknown'],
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
      ['Start', '30,000 (300BB)'], ['Highest · 21:55', '845,000 (56BB)'], ['Last · 22:30', '180,000 (9BB)'],
    ]);
    assert.deepEqual(card.stages, [{ label: '20:15 · ITM', value: '264,000 (33BB) at 20:05' }]);
    assert.deepEqual(card.keyHands.map((row) => [row.cards.join(''), row.line, row.netText]), [
      ['K♠K♥', '#81 · L19 · BTN', 'Net −180,000 (−9BB)'], ['A♦Q♦', '#77 · L18 · CO', 'Net +325,000 (+21.7BB)'], ['99', '#52 · L13 · BB', 'Unknown'],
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
    assert.match(message.text, /^Final table today\. 412 entries, 9 h 20 min of play\./);
    assert.match(message.text, /To improve: #68,/);
    assert.deepEqual(message.basisLines, ['Based on 32 recorded hands and 12 chip snapshots.', 'Hands with no record are not in this message.']);
    assert.doesNotMatch(JSON.stringify(message), /GTO|ICM|Solver|luck/i);
  });

  test('the listed states of the message agree with their drafts', () => {
    assert.equal(cardModelOf(listed('P19-D')).message.kind, POST_AI_KIND.PROGRESS);
    assert.equal(cardModelOf(listed('P19-B')).message.generatedText, 'Generated 23:44');
    assert.deepEqual(cardModelOf(listed('P19-E')).message.lines, ['The message was not complete in 60 seconds.']);
    assert.deepEqual(cardModelOf(listed('P19-F')).message.title, 'Message not made');
    assert.deepEqual(cardModelOf(listed('P19-G')).message.lines, [
      'The message needs a network connection.', 'Your request is saved. The message is made when the network is back.',
    ]);
    const noData = cardModelOf(listed('P19-H'));
    assert.deepEqual([noData.message.title, noData.message.action], ['No data for a message', null]);
    assert.deepEqual(noData.card.trend.map((item) => item.value), ['—', '—', '—']);
    assert.deepEqual([noData.card.stages, noData.card.keyHands, noData.card.curve], [[], [], null]);
    assert.equal(cardModelOf(listed('P19-I')).message.changed.text, 'The message is from the old records. #68 changed.');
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
    const state = listed('P18-B');
    const past = { text: 'no parse', tags: [], afterRecordId: 12, isDraft: false, time: '23:42' };
    const inserted = withTournament(state, savePastHand(state.data.tournament, past));
    const { ai } = reviewModelOf(inserted);
    assert.equal(ai.changed.text, 'The summary below is from the old records. #13 changed.');
    // The saved text names the hands with their numbers of now.
    assert.match(ai.repeatedProblem.text, /: #60, #69, and #86\./);
  });

  test('a delete of a hand is a change, and the saved text names the deleted hand', () => {
    const state = listed('P18-B');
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
    assert.equal(detailContentOf(record, true), DETAIL_CONTENT.WAITING, `P08 of "${record.text}": no parse`);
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
      assert.equal(detailContentOf(record, true), DETAIL_CONTENT.RECORD, `#${recordId}`);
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
