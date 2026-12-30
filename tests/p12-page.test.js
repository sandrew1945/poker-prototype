import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { AI_REQUEST_STATUS, AI_WAIT_MS, RATING } from '../js/ai-request.js';
import {
  currentPageRoute, goBack, isValidAppState, navigateTo, openListedState, registerTap, setCondition, startFreeSession,
  tickAppState,
} from '../js/app-state.js';
import { addSnapshot, reconcile } from '../js/chips.js';
import { AI_RESULT, CONDITION_ID, NETWORK } from '../js/conditions.js';
import { buildHandListModel } from '../js/hand-list-model.js';
import { createRoute } from '../js/navigation.js';
import { activeTournament, SITUATION_ID } from '../js/situations.js';
import { buildStageData, createStage, STAGE_KIND, stageOptions, stageRecords } from '../js/stage-data.js';
import { advanceStageRequest, newDataOf, savedReviewsOf, stageFocus, stageRequestFor, startStageReview } from '../js/stage-review.js';
import { buildSavedReviewModel, buildStageReviewModel, STAGE_AI_KIND, STAGE_SEGMENT } from '../js/stage-review-model.js';
import {
  backToMainFromStage, closeStageSheet, completeFromStage, leaveStageReview, openKeyHand, openSavedReview, rateStage,
  recordChipsFromStage, requestStageReview, selectStage, selectStageSegment,
} from '../js/stage-review-state.js';
import { stageViewOf } from '../js/stage-view.js';
import { findListedState } from '../js/state-list.js';
import { clockTimeText } from '../js/structure.js';
import { withRecordToParse } from '../js/state-list-records.js';
import { countHands, deleteRecord, recordFold, savePastHand, undoLastFold } from '../js/tournament.js';

const NOW = new Date(2026, 10, 28, 17, 6, 0).getTime();

/** A free session on P12 that came from P06. */
function onStageReview(situationId = SITUATION_ID.BREAK) {
  return navigateTo(startFreeSession(situationId), createRoute('P12'));
}

function tapAt(state, nowMs, transition) {
  return transition(registerTap(state, nowMs), nowMs);
}

function modelOf(state) {
  const route = currentPageRoute(state);
  const tournament = state.data.tournament;
  const canOpenMainScreen = activeTournament(state.data) !== null;
  if (route.param !== null) {
    return buildSavedReviewModel({ tournament, reviewId: route.param, canOpenMainScreen });
  }
  const outcome = state.conditions[CONDITION_ID.AI_RESULT];
  const isNetworkOn = state.conditions[CONDITION_ID.NETWORK] === NETWORK.ON;
  return buildStageReviewModel({ tournament, view: stageViewOf(state.stageView), outcome, isNetworkOn, canOpenMainScreen });
}

function rowsOf(model) {
  return Object.fromEntries(model.rows.map((row) => [row.label, row.value]));
}

function pageOf(state) {
  const route = currentPageRoute(state);
  return route.param === null ? route.page : `${route.page}/${route.param}`;
}

function generate(state, nowMs = NOW) {
  return tapAt(state, nowMs, (current, time) => requestStageReview(current, time));
}

function afterWait(state, startMs = NOW) {
  return tickAppState(state, startMs + AI_WAIT_MS);
}

describe('T13: the data of the stage show at once, with no AI (M6-02-R1 to R6, R12; P12-M)', () => {
  const model = modelOf(onStageReview());

  test('the default stage at the break after L6 is since the review of 15:30 (M6-02-R2, A11)', () => {
    assert.deepEqual(model.segments.map((segment) => [segment.text, segment.isSelected]), [
      ['Since last review', true], ['Tournament so far', false], ['Other stage', false],
    ]);
    assert.equal(model.stageLine, '15:30 to now - L4 to L6 - after the review of 15:30');
  });

  test('the data agree with the sample data of the draft P12-M (POKER-63)', () => {
    const listed = modelOf(openListedState(findListedState('P12-M')));
    assert.equal(listed.stageLine, '15:30 to now - L4 to L5 - after the review of 15:30');
    assert.deepEqual(rowsOf(listed), {
      'Balance now': '24,400 (61BB)',
      Blinds: 'L4 150/300/300 to L5 200/400/400',
      'Next level': 'L6 300/600/600 - 24,400 = 41BB',
      Hands: 'Recorded 7 - Not recorded 2 - Coverage 78%',
      Completeness: '71% - To complete 2',
      Unexplained: '+1,600 (+4BB) - 15:31 to 16:08',
      Players: '148 / 412 left - 54 paid - 94 to the money',
      'Avg stack': '31,200 - synced 15:58',
    });
  });

  test('at the break after L6, the data go to L6, and the next Level is L7', () => {
    const { Blinds: blinds, 'Next level': nextLevel } = rowsOf(model);
    assert.deepEqual([blinds, nextLevel], ['L4 150/300/300 to L6 300/600/600', 'L7 400/800/800 - 24,400 = 31BB']);
    assert.deepEqual(model.curve.columns.map((column) => column.label), ['L4', 'L5', 'L6', 'Break']);
    assert.deepEqual(model.curve.points.map((point) => [point.chips, point.bigBlind]), [[18400, 300], [24000, 400]]);
  });

  test('the notable hands: the gold stars, the all-ins, and the largest chip change; the newest first (M6-02-R6, A17)', () => {
    assert.equal(model.keyHands.title, 'Notable hands');
    assert.deepEqual(model.keyHands.rows.map((row) => [row.numberText, row.line, row.marks.map((mark) => mark.text), row.status]), [
      ['#26', 'AKo - SB', ['Key hand'], 'Win +1,200 (+3BB)'],
      ['#22', 'QQ - MP2', ['All-in', 'Draft'], 'Pending'],
      ['#20', 'A? - HJ', ['Key hand', 'Draft'], 'Pending'],
      ['#19', 'A♠K♦ - CO', ['Turning point'], 'Win +6,200 (+15.5BB)'],
    ]);
    assert.deepEqual(model.keyHands.rows[3].marks, [{ text: 'Turning point', color: 'orange' }]);
  });

  test('the AI part waits for the tap of the player: "Not made yet" and "Generate review" (M6-02-R12, P3-C11)', () => {
    assert.deepEqual([model.ai.kind, model.ai.text, model.ai.action.text], [
      STAGE_AI_KIND.NOT_MADE, 'Not made yet. The App makes them when you ask.', 'Generate review',
    ]);
    assert.equal(onStageReview().data.tournament.stageRequest, null);
    assert.deepEqual(model.recordKeys, { recordChipsText: 'Record chips', completeText: 'To complete 2' });
    assert.deepEqual(model.earlierReviews.rows.map((row) => row.text), ['15:30 - L1 to L3']);
    assert.equal(model.backToMain.isAccent, false);
  });

  test('the data agree with P09 and P10 (M6-02-R5, A2): the full tournament and the intervals', () => {
    const tournament = onStageReview().data.tournament;
    const full = buildStageData(tournament, stageFocus(tournament, { kind: STAGE_KIND.TOURNAMENT_SO_FAR, levelId: null }).stage);
    assert.deepEqual(full.counts, countHands(tournament.records));
    assert.ok(buildHandListModel(tournament, null).statistics.shares.startsWith(`Coverage ${full.coverage}% `));
    assert.deepEqual(full.intervals.map((interval) => interval.unexplained), reconcile(tournament).map((interval) => interval.unexplained));
  });
});

describe('T13: "Generate review", the wait, and the result (M6-02-R7, R8, R12, R13; M6-03)', () => {
  const waiting = generate(onStageReview());
  const shown = afterWait(waiting);

  test('the wait keeps the data on the page (P12-N)', () => {
    const model = modelOf(waiting);
    assert.deepEqual([model.ai.kind, model.ai.title, model.ai.lines], [
      STAGE_AI_KIND.PROGRESS,
      'Generating summary and advice…',
      ['The data above do not need the network.', 'You can record hands and chips now.'],
    ]);
    assert.equal(rowsOf(model).Hands, 'Recorded 7 - Not recorded 2 - Coverage 78%');
  });

  test('after the wait, the summary and the advice of the sample show', () => {
    const { ai } = modelOf(shown);
    assert.equal(ai.head, 'Since last review - 15:30 to now - L4 to L6');
    assert.equal(ai.summary.length, 4);
    assert.match(ai.summary[0], /^Chips went from 18,400 \(61BB\) to 24,400 \(41BB\)\./);
    assert.deepEqual(ai.nextLevel, { isUnknown: false, text: 'Next level L7 400/800/800', detail: '24,400 = 31BB' });
    assert.deepEqual(ai.advice.map((item) => item.basis), [
      'Basis: #21 and #23 (folds to a re-raise) - 24,400 = 31BB at L7',
      'Basis: L7 400/800/800 - #19 (open from CO)',
    ]);
    assert.deepEqual(ai.conditions, [
      '9 hands - 7 recorded - 2 Drafts - 2 chip snapshots', `Balance ${rowsOf(modelOf(shown))['Balance now']} - 148 players left (synced 15:58)`,
    ]);
    assert.equal(ai.limits[0], 'Hands with no record are not in the analysis.');
    assert.equal(ai.generatedText, `Generated ${clockTimeText(NOW + AI_WAIT_MS)}`);
    assert.doesNotMatch(JSON.stringify(ai), /GTO|ICM|Solver|VPIP|PFR/);
    assert.equal(modelOf(shown).backToMain.isAccent, true);
    assert.equal(modelOf(shown).recordKeys, null);
  });

  test('during the wait, the player records chips on P10; the result is ready after that (M6-02-A9)', () => {
    const onChips = tapAt(waiting, NOW + 250, (current) => recordChipsFromStage(current));
    assert.equal(pageOf(onChips), 'P10');
    const tournament = addSnapshot(onChips.data.tournament, { chips: 23000, time: '17:07' });
    const saved = tickAppState({ ...onChips, data: { ...onChips.data, tournament } }, NOW + AI_WAIT_MS);
    assert.equal(savedReviewsOf(saved.data.tournament).length, 2);
    assert.equal(pageOf(goBack(saved)), 'P12');
  });

  test('a saved review shows again with the same time when no data are new (M6-02-A10)', () => {
    const again = navigateTo(navigateTo(shown, createRoute('P06')), createRoute('P12'));
    assert.equal(modelOf(again).ai.generatedText, modelOf(shown).ai.generatedText);
    assert.equal(modelOf(again).newDataBar, null);
  });

  test('the rating is one tap; the player can change it (M6-02-R16)', () => {
    const reviewId = modelOf(shown).ai.reviewId;
    const useful = rateStage(shown, reviewId, RATING.USEFUL);
    assert.equal(modelOf(useful).ai.rating, RATING.USEFUL);
    assert.equal(modelOf(rateStage(useful, reviewId, RATING.NOT_USEFUL)).ai.rating, RATING.NOT_USEFUL);
    assert.equal(isValidAppState(JSON.parse(JSON.stringify(useful))), true);
  });
});

describe('the stages of P12 (M6-02-R2, R18; P12-D, P12-E, P12-R)', () => {
  test('"Tournament so far" is one tap; "Other stage" opens the sheet', () => {
    const all = selectStageSegment(onStageReview(), STAGE_SEGMENT.TOURNAMENT_SO_FAR);
    assert.equal(modelOf(all).stageLine, '14:00 to now - L1 to L6');
    const sheet = selectStageSegment(all, STAGE_SEGMENT.OTHER);
    assert.ok(modelOf(sheet).sheet);
    assert.equal(modelOf(closeStageSheet(sheet)).sheet, null);
  });

  test('at the first break, the sheet has the Levels, the registration, and the tournament so far (P12-D, P3-Q32)', () => {
    const { sheet } = modelOf(selectStageSegment(onStageReview(), STAGE_SEGMENT.OTHER));
    assert.deepEqual(sheet.levels.map((level) => level.levelId), ['L1', 'L2', 'L3', 'L4', 'L5', 'L6']);
    assert.deepEqual(sheet.nodes.map((node) => [node.label, node.detail]), [
      ['Before registration closed', '14:00 to 16:00 - L1 to L4'],
      ['After registration closed', '16:00 to now - L5 to L6'],
      ['Tournament so far', '14:00 to now - L1 to L6'],
    ]);
  });

  test('at 21:20 in L14, the sheet has all the options of the draft P12-E', () => {
    const { sheet } = modelOf(openListedState(findListedState('P12-E')));
    assert.equal(sheet.levels.length, 14);
    assert.deepEqual(sheet.nodes.map((node) => [node.label, node.detail, node.isSelected]), [
      ['Since last break', '20:30 to now - L13 to L14', false],
      ['Before registration closed', '14:00 to 16:00 - L1 to L4', false],
      ['After registration closed', '16:00 to now - L5 to L14', false],
      ['Before ITM', '14:00 to 21:10 - L1 to L14', false],
      ['After ITM', '21:10 to now - L14', true],
      ['Tournament so far', '14:00 to now - L1 to L14', false],
    ]);
    const tournament = openListedState(findListedState('P12-E')).data.tournament;
    const focus = stageFocus(tournament, { kind: STAGE_KIND.SINCE_LAST_REVIEW, levelId: null });
    assert.deepEqual([focus.stage.from, focus.reviewTime], ['16:17', '16:17']);
  });

  test('a stage with no hands or with only hands that are not recorded: no AI part and no "Generate review" (P12-R, M6-02-A7)', () => {
    const model = modelOf(openListedState(findListedState('P12-R')));
    assert.deepEqual([model.segments[2].text, model.stageLine], ['L1', '14:00 to 14:30 - L1']);
    const rows = rowsOf(model);
    assert.deepEqual([rows.Blinds, rows.Chips, rows.Hands, rows.Completeness, rows.Unexplained], [
      'L1 50/100/100', '20,000 (200BB) at 14:00, start chips', 'Recorded 0 - Not recorded 3 - Coverage 0%', '— - To complete 0',
      '— - needs two chip snapshots',
    ]);
    assert.equal(model.curve, null);
    assert.deepEqual([model.keyHands.rows.length, model.keyHands.emptyText], [0, 'No notable hands in this stage']);
    assert.deepEqual([model.ai.title, model.ai.lines, model.ai.action], [
      'No hands to analyze', ['This stage has only hands that are not recorded.', 'The App did not make an AI summary and advice.'], null,
    ]);
    const level = tapAt(onStageReview(), NOW, (current) => selectStage(current, { kind: STAGE_KIND.LEVEL, levelId: 'L4' }));
    assert.deepEqual([modelOf(level).stageLine, modelOf(level).ai.lines[0]], ['15:30 to 16:00 - L4', 'This stage has no hands.']);
  });

  test('a node with a time that is not known gives no option (M6-02-R18, A14)', () => {
    const tournament = onStageReview().data.tournament;
    assert.deepEqual(stageOptions(tournament).nodes.map((node) => node.kind), [
      STAGE_KIND.BEFORE_REGISTRATION, STAGE_KIND.AFTER_REGISTRATION, STAGE_KIND.TOURNAMENT_SO_FAR,
    ]);
    assert.equal(selectStage(onStageReview(), { kind: STAGE_KIND.AFTER_ITM }).stageView, null);
  });
});

describe('the states of a request on P12 (M6-02-R14, R19)', () => {
  test('with no network, before the tap: the AI part needs the network, and "Generate review" stays (M6-02-R14, A4)', () => {
    const online = modelOf(onStageReview());
    assert.deepEqual([online.ai.kind, online.ai.network], [STAGE_AI_KIND.NOT_MADE, null]);
    const offline = modelOf(setCondition(onStageReview(), CONDITION_ID.NETWORK, NETWORK.OFF));
    assert.equal(offline.ai.kind, STAGE_AI_KIND.NOT_MADE);
    assert.equal(offline.ai.text, 'Not made yet. The App makes them when you ask.');
    assert.deepEqual(offline.ai.network, { title: 'Needs network', text: 'The data above do not need the network.' });
    assert.deepEqual(offline.ai.action, { control: 'generate', text: 'Generate review' });
    assert.equal(rowsOf(offline).Hands, 'Recorded 7 - Not recorded 2 - Coverage 78%');
  });

  test('with no network, "Generate review" keeps the request; the summary comes when the network is back (P12-G, A4)', () => {
    const offline = setCondition(onStageReview(), CONDITION_ID.NETWORK, NETWORK.OFF);
    const kept = tickAppState(generate(offline), NOW + 60_000);
    assert.equal(modelOf(kept).ai.title, 'Needs network');
    assert.equal(rowsOf(modelOf(kept)).Hands, 'Recorded 7 - Not recorded 2 - Coverage 78%');
    const online = tickAppState(setCondition(kept, CONDITION_ID.NETWORK, NETWORK.ON), NOW + 61_000);
    assert.equal(modelOf(online).ai.kind, STAGE_AI_KIND.PROGRESS);
    assert.equal(modelOf(tickAppState(online, NOW + 61_000 + AI_WAIT_MS)).ai.kind, STAGE_AI_KIND.RESULT);
  });

  test('with no network and no tap, the App makes no summary when the network is back (P3-C11)', () => {
    const offline = setCondition(onStageReview(), CONDITION_ID.NETWORK, NETWORK.OFF);
    const online = tickAppState(setCondition(offline, CONDITION_ID.NETWORK, NETWORK.ON), NOW + 60_000);
    assert.equal(modelOf(online).ai.kind, STAGE_AI_KIND.NOT_MADE);
  });

  test('"Time-out" and "Failure" keep the data and give "Retry"; "Retry" starts a new request (P12-H, P12-I)', () => {
    const timedOut = afterWait(generate(setCondition(onStageReview(), CONDITION_ID.AI_RESULT, AI_RESULT.TIME_OUT)));
    assert.deepEqual(modelOf(timedOut).ai.lines, ['The summary did not complete in 60 seconds.', 'The data stay on the page.']);
    const failed = afterWait(generate(setCondition(onStageReview(), CONDITION_ID.AI_RESULT, AI_RESULT.FAILURE)));
    assert.deepEqual([modelOf(failed).ai.title, modelOf(failed).ai.action.text], ['Review failed', 'Retry']);
    const retried = generate(setCondition(failed, CONDITION_ID.AI_RESULT, AI_RESULT.RESULT), NOW + 10_000);
    assert.equal(retried.data.tournament.stageRequest.request.status, AI_REQUEST_STATUS.IN_PROGRESS);
  });
});

/** Generates the review of the default stage with a network, while a hand still waits for its parse. */
function reviewedWithPendingHand(state) {
  const input = { nowMs: NOW, isNetworkOn: true, outcome: AI_RESULT.RESULT };
  const { tournament } = state.data;
  const { stage } = stageFocus(tournament, { kind: STAGE_KIND.SINCE_LAST_REVIEW, levelId: null });
  const reviewed = advanceStageRequest(startStageReview(tournament, stage, input), { ...input, nowMs: NOW + AI_WAIT_MS });
  return { ...state, data: { ...state.data, tournament: reviewed } };
}

describe('saved reviews, new data, and the earlier reviews (M6-02-R12, R15; P12-P, P12-Q, P12-K)', () => {
  test('a pending hand: "Pending", the last confirmed balance, and the prompt (P12-P, M6-02-A16, M6-03-A2, A7)', () => {
    const listed = openListedState(findListedState('P12-P'));
    const model = modelOf(listed);
    const [balance] = model.rows;
    assert.deepEqual([balance.value, balance.detail], ['Pending', 'Last confirmed, after #25: 23,200 (58BB)']);
    assert.equal(rowsOf(model)['Next level'], 'L6 300/600/600 - 23,200 = 39BB, after #25');
    assert.equal(rowsOf(model).Hands, 'Recorded 7 - Not recorded 1 - Coverage 88%');
    assert.deepEqual([model.chipsPrompt.title, model.chipsPrompt.text, model.chipsPrompt.actionText], [
      'The balance is pending.', 'You can record chips first.', 'Record chips',
    ]);
    assert.equal(model.ai.kind, STAGE_AI_KIND.NOT_MADE);
    const { ai } = modelOf(reviewedWithPendingHand(listed));
    assert.deepEqual([ai.summary[0], ai.nextLevel.detail], ['Chips went from 18,400 (61BB) to 23,200 (58BB) after #25.', '23,200 = 39BB, after #25']);
    assert.deepEqual(ai.conditions, [
      '8 hands - 7 recorded - 2 Drafts - 2 chip snapshots', 'Last confirmed 23,200 (58BB), after #25 - 1 hand pending',
    ]);
    assert.equal(ai.chipsPrompt.title, 'The balance is pending.');
  });

  test('with no chip snapshot, the balance is not known, and the prompt shows (M6-03-R9)', () => {
    const state = onStageReview(SITUATION_ID.IN_PROGRESS);
    const model = modelOf({ ...state, data: { ...state.data, tournament: { ...state.data.tournament, chipSnapshots: [] } } });
    assert.deepEqual([rowsOf(model)['Balance now'], rowsOf(model)['Next level']], ['—', 'L6 300/600/600']);
    assert.equal(model.chipsPrompt.title, 'No chip snapshot');
  });

  test('the settlement of a pending hand is new data (M6-02-R12, A16)', () => {
    const reviewed = reviewedWithPendingHand(openListedState(findListedState('P12-P')));
    assert.equal(modelOf(reviewed).newDataBar, null);
    const records = reviewed.data.tournament.records.map((record) => ({ ...record, isToParse: false }));
    const tournament = { ...reviewed.data.tournament, records };
    const settled = { ...reviewed, data: { ...reviewed.data, tournament } };
    assert.deepEqual(newDataOf(tournament, savedReviewsOf(tournament).at(-1)), { settled: 1, records: 0, snapshots: 0, hasNewData: true });
    assert.equal(modelOf(settled).newDataBar.text, '1 hand settled');
    const waitsAgain = withRecordToParse(tournament, 26);
    assert.equal(newDataOf(waitsAgain, savedReviewsOf(waitsAgain).at(-1)).hasNewData, false);
  });

  test('a saved review with new data shows "New data" and "Regenerate"; its content stays (P12-Q)', () => {
    const listed = openListedState(findListedState('P12-Q'));
    const model = modelOf(listed);
    assert.deepEqual(model.newDataBar, { title: 'New data', text: '1 hand settled - 1 new hand', actionText: 'Regenerate' });
    assert.equal(rowsOf(model)['Balance now'], '24,400 (61BB)');
    assert.equal(model.ai.head, 'Since last review - 15:30 to 16:14 - L4 to L5');
    assert.equal(model.ai.generatedText, 'Generated 16:14');
    assert.equal(model.ai.conditions[1], 'Last confirmed 23,200 (58BB), after #25 - 1 hand pending');
    const regenerated = afterWait(generate(listed));
    assert.equal(savedReviewsOf(regenerated.data.tournament).length, 3);
    assert.equal(modelOf(regenerated).newDataBar, null);
    assert.deepEqual(modelOf(regenerated).earlierReviews.rows.map((row) => row.text), ['16:14 - L4 to L5', '15:30 - L1 to L3']);
  });

  test('a saved review shows the hand numbers of now (M4-10-R19): an insert after #12 moves #19 to #20', () => {
    const listed = openListedState(findListedState('P12-O'));
    assert.match(modelOf(listed).ai.summary[1], /^#19: top pair/);
    const past = { text: '72o f', tags: [], afterRecordId: 12, isDraft: false, time: '16:20' };
    const inserted = { ...listed, data: { ...listed.data, tournament: savePastHand(listed.data.tournament, past) } };
    assert.match(modelOf(inserted).ai.summary[1], /^#20: top pair/);
    assert.equal(modelOf(inserted).ai.advice[0].basis, 'Basis: #22 and #24 (folds to a re-raise) - 24,400 = 41BB');
    assert.equal(modelOf(inserted).newDataBar.text, '1 new hand');
  });

  test('a delete of a hand is not a new hand, and a stage keeps its other hands', () => {
    const { tournament } = openListedState(findListedState('P12-O')).data;
    const deleted = deleteRecord(tournament, 18);
    const focus = stageFocus(deleted, { kind: STAGE_KIND.SINCE_LAST_REVIEW, levelId: null });
    assert.equal(newDataOf(deleted, focus.shownReview).hasNewData, false);
    // The stage starts after the deleted hand #18: it still has the hands #19 to #27.
    assert.deepEqual(stageRecords(deleted, focus.stage).map((record) => record.id), [19, 20, 21, 22, 23, 24, 25, 26, 27]);
  });

  describe('the bounds of the stages after a delete or an undo (review finding F2)', () => {
    const SINCE_LAST_REVIEW = { kind: STAGE_KIND.SINCE_LAST_REVIEW, levelId: null };
    const fold = (tournament, time) => recordFold(tournament, { time });
    const idsOf = (tournament, stage) => stageRecords(tournament, stage).map((record) => record.id);

    /** The sample tournament with a change, and with a review "since the last review" that the player generates after it. */
    function reviewedAfter(change) {
      const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
      const changed = change(tournament);
      const { stage } = stageFocus(changed, SINCE_LAST_REVIEW);
      const input = { nowMs: NOW, isNetworkOn: true, outcome: AI_RESULT.RESULT };
      const started = startStageReview(changed, stage, input);
      return advanceStageRequest(started, { ...input, nowMs: NOW + AI_WAIT_MS });
    }

    /** The stage after the last review, at a later Level. */
    function nextStageOf(tournament) {
      return stageFocus({ ...tournament, level: 'L6' }, SINCE_LAST_REVIEW).stage;
    }

    test('the delete of a past hand at the end of a review keeps the later hands in the next stage', () => {
      const past = { text: '72o f', tags: [], afterRecordId: 27, isDraft: false, isToParse: false, time: '16:20' };
      const reviewed = reviewedAfter((tournament) => savePastHand(tournament, past));
      const later = fold(fold(reviewed, '17:20'), '17:22');
      assert.deepEqual(later.records.slice(-3).map((record) => record.id), [29, 28, 30]);
      assert.deepEqual(idsOf(later, nextStageOf(later)), [28, 30]);
      const deleted = deleteRecord(later, 29);
      assert.deepEqual(idsOf(deleted, nextStageOf(deleted)), [28, 30]);
      assert.equal(idsOf(deleted, savedReviewsOf(deleted).at(-1).stage).at(-1), 27);
    });

    test('the delete of the first hand, which is the last hand of a review, keeps all the later hands', () => {
      const reviewed = reviewedAfter((tournament) => ({
        ...tournament,
        records: [{ ...tournament.records[0], text: '72o f', holeCards: '72o' }],
        stageReviews: [],
        currentRecordId: 2,
        nextRecordId: 3,
      }));
      const deleted = deleteRecord(fold(reviewed, '17:20'), 1);
      assert.deepEqual(idsOf(deleted, nextStageOf(deleted)), [2]);
      assert.deepEqual(idsOf(deleted, savedReviewsOf(deleted).at(-1).stage), []);
    });

    test('after "Undo" of the last hand of a review, the new record of that hand is in the next stage and is new data', () => {
      const reviewed = reviewedAfter((tournament) => fold(tournament, '16:20'));
      const again = fold(undoLastFold(reviewed), '17:20');
      assert.equal(again.records.at(-1).id, 28);
      assert.deepEqual(idsOf(again, nextStageOf(again)), [28]);
      assert.equal(newDataOf(again, savedReviewsOf(again).at(-1)).records, 1);
    });

    test('a request that waits keeps its stage after a delete of the hand at its start', () => {
      const { tournament } = startFreeSession(SITUATION_ID.IN_PROGRESS).data;
      const { stage } = stageFocus(tournament, SINCE_LAST_REVIEW);
      const input = { nowMs: NOW, isNetworkOn: true, outcome: AI_RESULT.RESULT };
      const deleted = deleteRecord(startStageReview(tournament, stage, input), 18);
      const focus = stageFocus(deleted, SINCE_LAST_REVIEW);
      assert.equal(focus.stage.fromRecordId, 17);
      assert.notEqual(stageRequestFor(deleted, focus.stage), null);
    });
  });

  test('"View" opens an earlier review that the player cannot change (P12-K); the back control goes back', () => {
    const opened = tapAt(onStageReview(), NOW, (current) => openSavedReview(current, 'review-1'));
    assert.equal(pageOf(opened), 'P12/review-1');
    const model = modelOf(opened);
    assert.deepEqual(model.readOnlyBar, { title: 'Saved review - 15:30 - L1 to L3', tag: 'Read only' });
    assert.deepEqual(rowsOf(model), {
      Blinds: 'L1 50/100/100 to L3 100/200/200',
      Chips: '20,000 (200BB) to 21,500 (143BB)',
      Hands: 'Recorded 2 - Not recorded 16',
      Coverage: '11%',
      'Balance then': '21,700 (109BB)',
    });
    assert.deepEqual(model.ai.nextLevel, { isUnknown: false, text: 'Next level L4 150/300/300', detail: '21,700 = 72BB' });
    assert.equal(model.ai.rating, RATING.USEFUL);
    assert.equal(pageOf(tapAt(opened, NOW, (current, time) => leaveStageReview(current, time))), 'P12');
  });

  test('the next Level is unknown after the end of the structure, and the stage has no chip snapshot (P12-L)', () => {
    const model = modelOf(openListedState(findListedState('P12-L')));
    assert.deepEqual(model.ai.nextLevel, { isUnknown: true, text: 'Next level: unknown', detail: 'The structure in the App has ended.' });
    assert.deepEqual(model.ai.chipsPrompt, {
      title: 'No chip snapshot in this stage',
      lastText: 'Last: 18:20 - 41,000 (26BB)',
      text: 'You can record chips first.',
      actionText: 'Record chips',
    });
    assert.equal(model.ai.head, 'L10 - 18:45 to 19:15');
    assert.equal(rowsOf(model)['Next level'], 'unknown');
  });
});

describe('the chip curve of a stage: a snapshot after the last Level of the stage (M5-02-R1, R3, R4; review finding F4)', () => {
  /** The curve as [label, x] columns and [chips, BB, x] points. */
  function curveOf(curve) {
    return {
      columns: curve.columns.map((column) => column.label),
      points: curve.points.map((point) => [point.chips, point.bigBlind, Number(point.x.toFixed(4))]),
    };
  }

  /** The Break situation with a snapshot of 28,000 at 17:10, in the break after L6 (17:00 to 17:15). */
  function withBreakSnapshot() {
    const onChips = recordChipsFromStage(onStageReview());
    const tournament = addSnapshot(onChips.data.tournament, { chips: 28000, time: '17:10' });
    return goBack({ ...onChips, data: { ...onChips.data, tournament } });
  }

  const before = curveOf(modelOf(onStageReview()).curve);

  test('a snapshot of the break is a point in the column "Break"; the other points do not move', () => {
    const state = withBreakSnapshot();
    assert.equal(pageOf(state), 'P12');
    assert.equal(state.data.tournament.chipSnapshots.at(-1).levelId, 'L7');
    const after = curveOf(modelOf(state).curve);
    assert.deepEqual(after.columns, ['L4', 'L5', 'L6', 'Break']);
    assert.deepEqual(after.points.slice(0, -1), before.points);
    // 10 of the 15 minutes of the break: x = (3 + 10 / 15) / 4.
    assert.deepEqual(after.points.at(-1), [28000, 800, Number(((3 + 10 / 15) / 4).toFixed(4))]);
  });

  test('a snapshot of the break with a time outside the break stays inside the column "Break"', () => {
    const onChips = recordChipsFromStage(onStageReview());
    const tournament = addSnapshot(onChips.data.tournament, { chips: 28000, time: '23:40' });
    const [, , x] = curveOf(modelOf(goBack({ ...onChips, data: { ...onChips.data, tournament } })).curve).points.at(-1);
    assert.ok(x >= 0.75 && x < 1, `x is ${x}`);
  });

  test('"Tournament so far" puts the snapshot of the break in its column "Break"', () => {
    const state = selectStageSegment(withBreakSnapshot(), STAGE_SEGMENT.TOURNAMENT_SO_FAR);
    const { columns, points } = curveOf(modelOf(state).curve);
    assert.deepEqual(columns, ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'Break']);
    const [, , x] = points.at(-1);
    assert.ok(x >= 6 / 7 && x < 1, `x is ${x}`);
    assert.ok(points.slice(0, -1).every((point) => point[2] < 6 / 7));
  });

  test('a stage with no column "Break" gets the column of the later Level, after the last Level column', () => {
    const tournament = withBreakSnapshot().data.tournament;
    const stage = createStage({ kind: STAGE_KIND.SINCE_LAST_REVIEW, from: '15:30', to: '17:14' });
    const { columns, points } = curveOf(buildStageData(tournament, stage).curve);
    assert.deepEqual(columns, ['L4', 'L5', 'L6', 'L7']);
    assert.deepEqual(points.slice(0, -1), before.points);
    // 17:10 is before the start of L7 (17:15): the point is at the start of the column L7.
    assert.deepEqual(points.at(-1), [28000, 800, 0.75]);
  });
});

describe('the entries of P12', () => {
  test('a notable hand opens P08, "Record chips" P10, "To complete" the segment "To complete" of P09, and "Back to main screen" P06', () => {
    const state = onStageReview();
    assert.equal(pageOf(openKeyHand(state, 22)), 'P08/22');
    assert.equal(pageOf(recordChipsFromStage(state)), 'P10');
    const queue = completeFromStage(state);
    assert.deepEqual([pageOf(queue), queue.handList.segment], ['P09', 'toComplete']);
    assert.equal(pageOf(backToMainFromStage(state, NOW)), 'P06');
  });

  test('P12 opens with the default stage again from P06; the back control from P08 keeps the stage', () => {
    const level = selectStage(onStageReview(), { kind: STAGE_KIND.LEVEL, levelId: 'L4' });
    const back = goBack(openKeyHand(level, 19));
    assert.equal(stageViewOf(back.stageView).selection.levelId, 'L4');
    const reopened = navigateTo(navigateTo(level, createRoute('P06')), createRoute('P12'));
    assert.equal(stageViewOf(reopened.stageView).selection.kind, STAGE_KIND.SINCE_LAST_REVIEW);
  });
});

describe('the states of P12 in the tool "State list"', () => {
  test('each state opens a valid state of its page and shows its draft', () => {
    const ids = [
      'P12-M', 'P12-N', 'P12-O', 'P12-D', 'P12-E', 'P12-P', 'P12-Q', 'P12-R', 'P12-G', 'P12-H', 'P12-I', 'P12-K', 'P12-L',
    ];
    const kinds = ids.map((id) => {
      const state = tickAppState(openListedState(findListedState(id)), NOW);
      assert.equal(isValidAppState(JSON.parse(JSON.stringify(state))), true, id);
      return [id, modelOf(state).ai.kind];
    });
    assert.deepEqual(kinds, [
      ['P12-M', STAGE_AI_KIND.NOT_MADE],
      ['P12-N', STAGE_AI_KIND.PROGRESS],
      ['P12-O', STAGE_AI_KIND.RESULT],
      ['P12-D', STAGE_AI_KIND.NOT_MADE],
      ['P12-E', STAGE_AI_KIND.NOTICE],
      ['P12-P', STAGE_AI_KIND.NOT_MADE],
      ['P12-Q', STAGE_AI_KIND.RESULT],
      ['P12-R', STAGE_AI_KIND.NOTICE],
      ['P12-G', STAGE_AI_KIND.NOTICE],
      ['P12-H', STAGE_AI_KIND.NOTICE],
      ['P12-I', STAGE_AI_KIND.NOTICE],
      ['P12-K', STAGE_AI_KIND.RESULT],
      ['P12-L', STAGE_AI_KIND.RESULT],
    ]);
  });
});
