import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  beginCurrentTask, currentPageRoute, isValidAppState, navigateTo, openListedState, openLiveMain, readCondition, setCondition, startFreeSession,
  startTestSession, tickAppState,
} from '../js/app-state.js';
import { CONDITION_ID, NETWORK } from '../js/conditions.js';
import { buildHandDetailModel } from '../js/hand-detail-model.js';
import {
  closePanel, openContextPanel, openDeleteDialog, openField, openResultPanel, openTagPanel, saveActionPanel, setPanelActionType,
} from '../js/hand-detail-state.js';
import { detailViewFor, PANEL_KIND, REVIEW_TARGET } from '../js/hand-detail-view.js';
import { isHandEnded } from '../js/hand-ended.js';
import {
  addOpponent, addResult, cancelRequest, leaveHandDetail, requestReview, shareAnyway, toggleMissingItem,
} from '../js/hand-request-state.js';
import { createRoute } from '../js/navigation.js';
import { P08_PAGE } from '../js/pages/p08-hand-detail.js';
import { saveAndNext, syncInputText } from '../js/quick-input-state.js';
import { TASK_RESULT } from '../js/results.js';
import { buildSharePageModel } from '../js/share-model.js';
import { findListedState } from '../js/state-list.js';
import { tournamentWithCurrentDraft, tournamentWithHand29 } from '../js/state-list-records.js';
import { findRecord } from '../js/tournament.js';

const NOW = new Date(2026, 10, 28, 16, 17, 0).getTime();
const { AI_REVIEW, SEND_TO_FRIEND, SHARE_OUTSIDE } = REVIEW_TARGET;
const ROOT = fileURLToPath(new URL('..', import.meta.url));

function onDetail(recordId, tournament = null) {
  const session = startFreeSession('in-progress');
  const state = tournament ? { ...session, data: { ...session.data, tournament } } : session;
  return navigateTo(state, createRoute('P08', recordId));
}

function pageOf(state) {
  const route = currentPageRoute(state);
  return route.param === null ? route.page : `${route.page}/${route.param}`;
}

function modelOf(state, recordId) {
  const { tournament } = state.data;
  return buildHandDetailModel({
    record: findRecord(tournament, recordId),
    tournament,
    isNetworkOn: readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON,
    view: detailViewFor(state.handDetail, recordId),
  });
}

function availableOf(state, recordId) {
  const { buttons } = modelOf(state, recordId);
  return [buttons.aiReview.isEnabled, buttons.share.isEnabled];
}

describe('the pop-up "Missing information" (L6, M6-01-R23, M7-03-R16)', () => {
  test('a hand with no missing item opens P11 and P15 at once', () => {
    assert.equal(pageOf(requestReview(onDetail(26), 26, AI_REVIEW, NOW)), 'P11/26');
    assert.equal(pageOf(requestReview(onDetail(26), 26, SEND_TO_FRIEND, NOW)), 'P15/26');
    assert.equal(pageOf(requestReview(onDetail(26), 26, SHARE_OUTSIDE, NOW)), 'P15/26-outside');
  });

  test('the AI review: only the missing items, "Cancel", and "Add now"', () => {
    const { panel } = modelOf(requestReview(onDetail(22), 22, AI_REVIEW, NOW), 22);
    assert.equal(panel.title, 'Missing information - hand 22 (QQ ai)');
    assert.deepEqual(panel.rows.map((row) => row.text), ['Opponents still in the hand', 'Result: win / lose / split']);
    assert.equal(panel.note, 'AI review needs these items.');
    assert.deepEqual(panel.buttons.map((button) => button.text), ['Cancel', 'Add now']);
    const oneItem = modelOf(requestReview(onDetail(20), 20, AI_REVIEW, NOW), 20).panel;
    assert.deepEqual([oneItem.title, oneItem.rows.length], ['Missing information - hand 20 (A? r BB c / K72)', 1]);
  });

  test('the two shares: "Add now" and "Share anyway"; the card shows the missing items as "Unknown"', () => {
    for (const target of [SEND_TO_FRIEND, SHARE_OUTSIDE]) {
      const asked = requestReview(onDetail(22), 22, target, NOW);
      const { panel } = modelOf(asked, 22);
      assert.equal(panel.note, 'The card shows these items as "Unknown".');
      assert.deepEqual(panel.buttons.map((button) => button.text), ['Add now', 'Share anyway']);
      const shared = shareAnyway(asked, 22, NOW);
      assert.equal(pageOf(shared), target === SHARE_OUTSIDE ? 'P15/22-outside' : 'P15/22');
      assert.match(JSON.stringify(buildSharePageModel(shared).card), /Unknown/);
      assert.equal(findRecord(shared.data.tournament, 22).isDraft, true, 'the hand does not change');
    }
  });

  test('the AI review has no "Share anyway"', () => {
    const asked = requestReview(onDetail(22), 22, AI_REVIEW, NOW);
    assert.equal(shareAnyway(asked, 22, NOW), asked);
  });

  test('each item saves at once; after the last item, the App continues with the request of the player', () => {
    const asked = requestReview(onDetail(22), 22, SHARE_OUTSIDE, NOW);
    const opened = toggleMissingItem(asked, 22, 'opponents');
    assert.deepEqual(modelOf(opened, 22).panel.rows[0].choices.map((choice) => choice.text), ['UTG', 'MP1', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    const withOpponent = addOpponent(opened, 22, 'BB', NOW);
    assert.deepEqual(modelOf(withOpponent, 22).panel.rows.map((row) => row.value), ['BB', null]);
    assert.deepEqual(cancelRequest(withOpponent, 22, NOW).data, withOpponent.data, 'the item stays after a cancel');
    const two = addOpponent(toggleMissingItem(withOpponent, 22, 'opponents'), 22, 'BTN', NOW);
    assert.equal(modelOf(two, 22).panel.rows[0].value, 'BB, BTN');
    const complete = addResult(two, 22, 'won', NOW);
    assert.equal(pageOf(complete), 'P15/22-outside');
    assert.equal(complete.handDetail, null);
    // The hand has no missing item, but the App does not know the amount of the all-in (M4-10-R1, P2-Q53).
    const after = modelOf(navigateTo(complete, createRoute('P08', 22)), 22);
    assert.deepEqual([after.header.title, after.header.states.at(-1).value, after.badges], ['PENDING', 'Pending: amount', []]);
    assert.deepEqual([after.missing.isMissing, after.missing.rows.map((row) => `${row.text}: ${row.value}`)], [false, ['Still in the hand: BB, BTN']]);
    assert.equal(isValidAppState(JSON.parse(JSON.stringify(complete))), true);
  });

  test('an unknown value or the position of Hero changes nothing', () => {
    const state = onDetail(22);
    assert.equal(addOpponent(state, 22, 'MP2', NOW), state);
    assert.equal(addOpponent(state, 22, 'XX', NOW), state);
    assert.equal(addResult(state, 22, 'maybe', NOW), state);
    assert.equal(toggleMissingItem(state, 22, 'cards'), state);
  });

  test('a save opens no pop-up, and a hand that waits for the parse has none (P3-Q50)', () => {
    const start = startFreeSession('in-progress');
    const typed = syncInputText(navigateTo(start, createRoute('P06')), 'QQ ai', 5, NOW);
    const saved = tickAppState(saveAndNext(typed, NOW), NOW);
    assert.deepEqual([pageOf(saved), saved.handDetail], ['P06', null]);
    const waiting = openListedState(findListedState('P08-AA'));
    assert.equal(pageOf(requestReview(waiting, 26, SEND_TO_FRIEND, NOW)), 'P15/26');
    assert.equal(pageOf(requestReview(waiting, 26, AI_REVIEW, NOW)), 'P11/26');
  });
});

describe('the back control of P08, also that of the phone (M7-03-R16)', () => {
  test('it closes the pop-up and stays on P08; a second tap goes back to P09', () => {
    const fromList = navigateTo(navigateTo(startFreeSession('in-progress'), createRoute('P09')), createRoute('P08', 22));
    for (const target of [AI_REVIEW, SEND_TO_FRIEND, SHARE_OUTSIDE]) {
      const closed = P08_PAGE.back(requestReview(fromList, 22, target, NOW), NOW);
      assert.deepEqual([pageOf(closed), closed.handDetail.panel], ['P08/22', null], target);
      assert.equal(pageOf(P08_PAGE.back(closed, NOW)), 'P09', target);
    }
  });

  test('it also closes the other panels and the dialog "Delete", and changes no data', () => {
    const state = onDetail(26);
    const opened = [openResultPanel, openContextPanel, openTagPanel, openDeleteDialog].map((open) => open(state, 26));
    for (const current of [...opened, openField(state, 26, 'preflop-0')]) {
      const closed = leaveHandDetail(current, 26, NOW);
      assert.deepEqual([pageOf(closed), closed.handDetail.panel], ['P08/26', null], current.handDetail.panel.kind);
      assert.equal(closed.data, state.data);
    }
  });

  test('for the AI review in the test mode, it stops the task as "Cancel" does (Part 3, section 5.2)', () => {
    const session = startTestSession({ sessionId: 's1', label: 'test', setId: 'all', nowMs: NOW });
    const taskIndex = session.test.taskIds.indexOf('T12-missing');
    const started = beginCurrentTask({ ...session, test: { ...session.test, taskIndex } }, NOW);
    const left = leaveHandDetail(requestReview(started, 28, AI_REVIEW, NOW + 250), 28, NOW + 500);
    assert.deepEqual([left.test.rows.at(-1).testTaskId, left.test.rows.at(-1).result], ['T12-missing', TASK_RESULT.STOPPED]);
  });
});

describe('the hands that have no request (M6-01-R20, R24, R25, M7-03-R10)', () => {
  test('the current Draft: the three controls are not available until the player ends the hand (M6-01-A18)', () => {
    const draft = tournamentWithCurrentDraft('AKo r2.5bb');
    const state = onDetail(28, draft);
    assert.equal(isHandEnded(findRecord(draft, 28), draft), false);
    assert.deepEqual([availableOf(state, 28), modelOf(state, 28).notice.text], [[false, false], 'Save this hand first']);
    for (const target of [AI_REVIEW, SEND_TO_FRIEND, SHARE_OUTSIDE]) {
      assert.equal(requestReview(state, 28, target, NOW), state);
    }
    const saved = tickAppState(saveAndNext(openLiveMain(state), NOW), NOW);
    assert.deepEqual([availableOf(saved, 28), modelOf(saved, 28).notice], [[true, true], null]);
  });

  test('a current Draft with a result, a fold, or a showdown in its record is over (M6-01-R20, POKER-59 G4)', () => {
    const fold = tournamentWithCurrentDraft('72o f');
    assert.equal(isHandEnded(findRecord(fold, 28), fold), true);
    const state = onDetail(28, tournamentWithCurrentDraft('AKo r2.5bb BB c'));
    const withResult = addResult(state, 28, 'lost', NOW);
    assert.deepEqual([availableOf(withResult, 28), modelOf(withResult, 28).badges], [[true, true], ['Draft']], 'it stays the current Draft');
    const folded = saveActionPanel(setPanelActionType(openField(state, 28, 'preflop-0'), 28, 'fold', ''), 28, '');
    assert.deepEqual(availableOf(folded, 28), [true, true]);
  });

  test('a hand that Hero did not play: only the AI review is not available (M6-01-A19)', () => {
    const state = onDetail(29, tournamentWithHand29());
    const model = modelOf(state, 29);
    assert.deepEqual([availableOf(state, 29), model.notice.text], [[false, true], 'AI review needs a hand that you played.']);
    assert.deepEqual(model.header.states.map((item) => item.value), ['Saved', 'Done', 'Not in', 'Settled']);
    assert.deepEqual([model.header.title, model.header.changeText, model.streets[0].hero, model.chipsBlock], ['FOLD', '0 (0BB)', null, null]);
    assert.equal(requestReview(state, 29, AI_REVIEW, NOW), state);
    assert.equal(pageOf(requestReview(state, 29, SHARE_OUTSIDE, NOW)), 'P15/29-outside');
  });

  test('a hand that is not recorded: no share; the AI review opens "Not enough data"', () => {
    const state = onDetail(25);
    assert.deepEqual(availableOf(state, 25), [true, false]);
    assert.equal(requestReview(state, 25, SEND_TO_FRIEND, NOW), state);
    assert.equal(pageOf(requestReview(state, 25, AI_REVIEW, NOW)), 'P11/25');
  });

  test('no network: the shares open P15 (P08-AA)', () => {
    const offline = setCondition(onDetail(26), CONDITION_ID.NETWORK, NETWORK.OFF);
    assert.equal(pageOf(requestReview(offline, 26, SHARE_OUTSIDE, NOW)), 'P15/26-outside');
    assert.equal(closePanel(offline, 26).handDetail.panel, null);
  });
});

describe('the question of the earlier design', () => {
  function filesOf(folder) {
    return readdirSync(folder).flatMap((name) => {
      const path = join(folder, name);
      return statSync(path).isDirectory() ? filesOf(path) : [path];
    });
  }

  test('"Is this hand over?" is not in the prototype and not in the one HTML file (O11)', () => {
    const files = [...filesOf(join(ROOT, 'js')), join(ROOT, 'index.html'), join(ROOT, 'package', 'poker-prototype.html')];
    assert.deepEqual(files.filter((file) => /is this hand over/i.test(readFileSync(file, 'utf8'))), []);
  });

  test('P08-U and P08-V are the pop-up of the two kinds of requests', () => {
    assert.deepEqual(['P08-U', 'P08-V', 'P11-L', 'P15-P'].map((id) => openListedState(findListedState(id)).handDetail.panel), [
      { kind: PANEL_KIND.MISSING, target: AI_REVIEW },
      { kind: PANEL_KIND.MISSING, target: SEND_TO_FRIEND },
      { kind: PANEL_KIND.MISSING, target: AI_REVIEW },
      { kind: PANEL_KIND.MISSING, target: SEND_TO_FRIEND },
    ]);
  });
});
