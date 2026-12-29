import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  currentPageRoute, goBack, isRouteAvailable, isValidAppState, leaveDraft, navigateTo, openLastRecord,
  openListedState, pressDraftKey, readCondition, saveDraft, setCondition, startFreeSession, tickAppState,
} from '../js/app-state.js';
import { CONDITION_ID, NETWORK } from '../js/conditions.js';
import { DETAIL_TEXT, netText } from '../js/hand-detail-labels.js';
import { buildHandDetailModel, cardPanelTitle, DETAIL_CONTENT } from '../js/hand-detail-model.js';
import {
  closePanel, confirmDelete, confirmHandOver, enterDifferentValue, openContextPanel, openDeleteDialog, openField,
  openMissingItem, openNetInput, openPlayerResult, requestReview, retryParse, saveActionPanel, saveCardPanel,
  saveContextPanel, saveNet, selectOutcome, selectReading, setContextPosition, setPanelActionType, setPanelAmountUnit,
  setPanelCardPart, stopCompleting, toggleRecordKeyHand,
} from '../js/hand-detail-state.js';
import { detailViewFor, OPEN_ITEM, PANEL_KIND, REVIEW_TARGET } from '../js/hand-detail-view.js';
import { createRoute } from '../js/navigation.js';
import { findListedState } from '../js/state-list.js';
import { balanceOf } from '../js/chip-balance.js';
import { currentHandNumber } from '../js/hand-numbers.js';
import { parsedRecord } from '../js/record-facts.js';
import { countHands, findRecord, RECORD_KIND, recordFold, replaceRecord } from '../js/tournament.js';
import { NET_INPUT_MODE } from '../js/ui/detail-view.js';

const NOW = 1_700_000_000_000;

function openState(stateId) {
  return openListedState(findListedState(stateId));
}

function recordIdOf(state) {
  return Number(currentPageRoute(state).param);
}

function recordOf(state, recordId = recordIdOf(state)) {
  return findRecord(state.data.tournament, recordId);
}

function modelOf(state, recordId = recordIdOf(state)) {
  return buildHandDetailModel({
    record: recordOf(state, recordId),
    tournament: state.data.tournament,
    isNetworkOn: readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON,
    view: detailViewFor(state.handDetail, recordId),
  });
}

function text(segments) {
  return segments.map((segment) => segment.text).join('');
}

function unsureTexts(segments) {
  return segments.filter((segment) => segment.isUnsure).map((segment) => segment.text);
}

function streetOf(model, street) {
  return model.streets.find((candidate) => candidate.street === street);
}

function actionTexts(street) {
  return street.actions.map((value) => `${value.actor} ${text(value.segments)}${value.semantic ? ` | ${value.semantic}` : ''}`);
}

function cards(list) {
  return list.map((field) => field.card).join(' ');
}

const TEXTS_OF_PAGE = [
  'AI 推断', 'Confirm', 'Verified', 'Unverified', 'Completeness', 'Partial', 'Level to confirm',
];

describe('P08: the 17 states of the drafts in the tool "State list"', () => {
  test('each state opens P08 with a state that the browser can keep', () => {
    for (const stateId of 'ABCDEFGHIJKLMNOPQ'.split('').map((letter) => `P08-${letter}`)) {
      const state = openState(stateId);
      assert.equal(currentPageRoute(state).page, 'P08', stateId);
      assert.ok(isValidAppState(JSON.parse(JSON.stringify(state))), stateId);
      assert.ok(isRouteAvailable(state, currentPageRoute(state)), stateId);
      const model = modelOf(state);
      const allText = JSON.stringify(model);
      for (const forbidden of TEXTS_OF_PAGE) {
        assert.ok(!allText.includes(forbidden), `${stateId}: ${forbidden}`);
      }
    }
  });

  test('P08-A: hand 19, the standard record by street, the showdown, and the two results', () => {
    const model = modelOf(openState('P08-A'));
    assert.equal(model.title, 'Hand 19');
    assert.equal(text(model.context.parts), '16:01 · L5 · 200/400/400 · CO · 18,400 (46BB)');
    assert.equal(model.text, 'A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣');
    const preflop = streetOf(model, 'preflop');
    assert.equal(preflop.hero.label, 'Hero (CO)');
    assert.equal(cards(preflop.hero.cards), 'A♠ K♦');
    assert.deepEqual(actionTexts(preflop), ['Hero Raise to 1,000 (2.5BB) | total bet', 'BTN Call 1,000 (2.5BB) | total bet']);
    const flop = streetOf(model, 'flop');
    assert.equal(cards(flop.board), 'K♥ 7♠ 2♦');
    assert.equal(text(flop.pot), 'Pot 3,000 (7.5BB)');
    assert.deepEqual(actionTexts(flop), ['Hero Bet 1,200 (3BB) | total bet', 'BTN Call 1,200 (3BB) | total bet']);
    assert.equal(text(streetOf(model, 'turn').pot), 'Pot 5,400 (13.5BB)');
    assert.deepEqual(actionTexts(streetOf(model, 'turn')), ['Hero Bet 3,000 (7.5BB) | total bet', 'BTN Call 3,000 (7.5BB) | total bet']);
    assert.equal(text(streetOf(model, 'river').pot), 'Pot 11,400 (28.5BB)');
    assert.deepEqual(actionTexts(streetOf(model, 'river')), ['Hero Check', 'BTN Check']);
    assert.equal(cards(model.showdown.board), 'K♥ 7♠ 2♦ 5♣ 9♥');
    assert.deepEqual(
      model.showdown.players.map((player) => [player.actor, cards(player.cards), player.handName, player.markText]),
      [
        ['Hero', 'A♠ K♦', 'Pair of Kings, Ace kicker', 'Winner'],
        ['BTN', 'K♣ Q♣', 'Pair of Kings, Queen kicker', null],
      ],
    );
    assert.equal(model.showdown.decision.text, 'Hero wins');
    assert.equal(text(model.actualRow.segments), 'Net +6,200 (+15.5BB)');
    assert.deepEqual(model.marks, []);
    assert.equal(model.buttons.first.text, 'Edit text');
    assert.equal(model.buttons.aiReview.isAccent, true);
  });

  test('P08-B and P08-C: the Draft #26 with unknown streets, the missing items, and the values of "+ Result"', () => {
    const draft = modelOf(openState('P08-B'));
    assert.deepEqual(draft.marks, ['Draft']);
    assert.equal(draft.streets[0].hero.label, 'Hero (SB)');
    assert.equal(cards(draft.streets[0].hero.cards), 'A K');
    assert.equal(draft.streets[0].hero.kind, 'o');
    for (const street of ['flop', 'turn', 'river']) {
      assert.equal(streetOf(draft, street).isKnown, false, street);
    }
    assert.equal(cards(streetOf(draft, 'flop').board), '? ? ?');
    assert.deepEqual(draft.resultRow, { text: 'Unknown', isUnknown: true });
    assert.deepEqual(draft.missing.items.map((item) => item.text), ['+ Result']);
    assert.equal(draft.missing.canStopCompleting, true);
    assert.deepEqual([draft.buttons.first.text, draft.buttons.first.isAccent], ['Complete', true]);
    const selection = modelOf(openState('P08-C'));
    assert.equal(selection.missing.choices.title, 'Result of Hero');
    assert.deepEqual(selection.missing.choices.options.map((option) => option.text), ['Won', 'Lost', 'Split pot']);
  });

  test('P08-D and P08-E: the field with two readings and its pot are highlighted; the readings', () => {
    const model = modelOf(openState('P08-D'));
    assert.equal(model.hasLegend, true);
    const preflop = streetOf(model, 'preflop');
    assert.deepEqual(unsureTexts(preflop.pot), ['Pot 4,600 (11.5BB)']);
    assert.deepEqual(actionTexts(preflop), [
      'Hero Raise to 1,000 (2.5BB) | total bet',
      'BB Raise to 3,000 (7.5BB) | total bet',
      'Hero Fold',
    ]);
    assert.deepEqual(unsureTexts(preflop.actions[1].segments), ['Raise to 3,000 (7.5BB)']);
    assert.equal(model.resultRow.text, 'Hero folds before the flop');
    assert.equal(text(model.actualRow.segments), 'Net −1,000 (−2.5BB)');
    const readings = modelOf(openState('P08-E')).panel;
    assert.equal(readings.title, 'BB · raise 3k');
    assert.deepEqual(
      readings.options.map((option) => [option.mainText, option.detailText, option.isSelected]),
      [
        ['Raise to 3,000 (7.5BB)', 'Total bet 3,000 · the reading that shows now', true],
        ['Raise by 3,000 (7.5BB)', 'Added amount · total bet 4,000 (10BB)', false],
      ],
    );
  });

  test('P08-F: the edit panel of the bet of Hero on the flop', () => {
    const panel = modelOf(openState('P08-F')).panel;
    assert.equal(panel.title, 'Flop · Hero');
    assert.deepEqual(panel.types.map((type) => type.text), ['Fold', 'Check', 'Call', 'Bet', 'Raise to', 'Raise by', 'All-in']);
    assert.equal(panel.types.find((type) => type.isSelected).text, 'Bet');
    assert.equal(panel.amountText, '1,250');
    assert.deepEqual(panel.units.map((unit) => [unit.text, unit.isSelected]), [['Chips', true], ['BB', false]]);
    assert.equal(panel.conversionText, '= 3.13BB (BB 400) · total bet');
  });

  test('P08-G and P08-H: the hand #20 waits for the parse; no network, or a failed parse with "Retry"', () => {
    const offline = modelOf(openState('P08-G'));
    assert.equal(offline.content, DETAIL_CONTENT.WAITING);
    assert.deepEqual(offline.marks, ['Draft', 'To parse']);
    assert.deepEqual([offline.parseBox.title, offline.parseBox.text], ['No network', 'The App parses this hand when the network is back.']);
    assert.equal(offline.showsParsePlaceholder, true);
    assert.deepEqual([offline.buttons.aiReview.isEnabled, offline.buttons.share.isEnabled], [false, false]);
    assert.equal(offline.buttons.first.text, 'Complete');
    const failed = modelOf(openState('P08-H'));
    assert.deepEqual([failed.parseBox.title, failed.parseBox.text, failed.parseBox.hasRetry], ['Parse failed', 'The App tries again later.', true]);
    assert.deepEqual([failed.buttons.aiReview.isEnabled, failed.buttons.share.isEnabled], [false, true]);
  });

  test('no network: "AI review" of a parsed hand stays available, and "Share" is gray (Part 3, M6-01-R12, M6-01-A7)', () => {
    const offline = setCondition(openLastRecordDetail(19), CONDITION_ID.NETWORK, NETWORK.OFF);
    const model = modelOf(offline, 19);
    assert.equal(model.content, DETAIL_CONTENT.RECORD);
    assert.deepEqual([model.buttons.aiReview.isEnabled, model.buttons.share.isEnabled], [true, false]);
    const oneTap = modelOf(setCondition(openLastRecordDetail(27), CONDITION_ID.NETWORK, NETWORK.OFF), 27);
    assert.equal(oneTap.buttons.aiReview.isEnabled, true);
  });

  test('no network: a hand with the mark "To parse" keeps "AI review" gray (P08-G); with a network it is available', () => {
    const offline = modelOf(openState('P08-G'), 20);
    assert.deepEqual([offline.content, offline.buttons.aiReview.isEnabled], [DETAIL_CONTENT.WAITING, false]);
    assert.equal(modelOf(openLastRecordDetail(20), 20).buttons.aiReview.isEnabled, true);
  });

  test('a text with no standard record shows the line of the prototype when the phone has a network', () => {
    const state = openLastRecordDetail(27);
    const typed = ['K', 'K'].reduce((current, keyId) => pressDraftKey(current, keyId, null, NOW), openMissingItem(state, 27, 'opponents'));
    const model = modelOf(tickAppState(saveDraft(typed, NOW), NOW));
    assert.deepEqual(model.marks, ['To parse']);
    assert.deepEqual([model.parseBox.title, model.parseBox.text], [null, 'The prototype has no parse for this text.']);
  });

  test('P08-I: the past hand #13 after #12 with "Added later", a highlighted Level, and highlighted BB numbers', () => {
    const state = openState('P08-I');
    const model = modelOf(state);
    assert.equal(model.title, 'Hand 13');
    assert.equal(model.context.addedText, 'Added 16:17 · after hand 12');
    assert.equal(text(model.context.parts), 'L3 · 100/200/200 · Position unknown · 21,400 (107BB)');
    assert.deepEqual(unsureTexts(model.context.parts), ['L3 · 100/200/200']);
    assert.deepEqual(model.marks, ['Added later', 'Draft']);
    assert.equal(model.hasLegend, true);
    assert.equal(model.streets[0].hero.label, 'Hero');
    assert.deepEqual(actionTexts(model.streets[0]), ['Hero Raise to 1,000 (5BB) | total bet', 'BTN Call 1,000 (5BB) | total bet']);
    assert.deepEqual(unsureTexts(model.streets[0].actions[0].segments), ['(5BB)']);
    assert.deepEqual(state.data.tournament.records.slice(11, 14).map((record) => [record.id, record.handNumber]), [[12, 12], [29, 13], [13, 14]]);
    assert.equal(currentHandNumber(state.data.tournament), 29);
  });

  test('P08-J to P08-N: the showdowns show the river first', () => {
    for (const stateId of ['P08-J', 'P08-K', 'P08-L', 'P08-M', 'P08-N']) {
      assert.equal(openState(stateId).handDetail.scrollTo, 'river', stateId);
    }
  });

  test('P08-J: three players, the ranks, and a side pot that the player settles', () => {
    const model = modelOf(openState('P08-J'));
    assert.equal(text(model.context.parts), '15:46 · L4 · 150/300/300 · UTG · 18,400 (61BB)');
    const river = streetOf(model, 'river');
    assert.equal(text(river.pot), 'Pot 7,500 (25BB)');
    assert.deepEqual(actionTexts(river), [
      'BB All-in 2,700 (9BB) | total bet',
      'Hero Bet 9,000 (30BB) | total bet',
      'BTN Call 9,000 (30BB) | total bet',
    ]);
    assert.deepEqual(model.showdown.players.map((player) => `${player.actor} ${player.markText}`), ['BTN 1st', 'Hero 2nd', 'BB 3rd']);
    assert.equal(model.showdown.decision.text, 'BTN wins');
    assert.deepEqual([model.actualRow.isInput, model.actualRow.needsCheck], [true, 'Side pot: the App does not settle this hand.']);
  });

  test('P08-K: a royal flush on the board is a tie; P08-L: ranks only', () => {
    const tie = modelOf(openState('P08-K'));
    assert.equal(text(tie.context.parts), '15:02 · L3 · 100/200/200 · BTN · 21,500 (108BB)');
    assert.equal(cards(tie.showdown.board), 'A♠ K♠ Q♠ J♠ T♠');
    assert.deepEqual(tie.showdown.players.map((player) => player.markText), ['Tie', 'Tie']);
    // The App divides a split pot (M4-12-R17): 3,400 / 2 − 1,550.
    assert.equal(text(tie.actualRow.segments), 'Net +150 (+0.75BB)');
    const ranks = modelOf(openState('P08-L'));
    assert.equal(cards(ranks.showdown.board), 'A 5 7 J 2');
    assert.deepEqual([ranks.showdown.players[0].kind, ranks.showdown.decision.note], ['o', 'Ranks only']);
    assert.equal(ranks.showdown.decision.isUnsure, false);
    // The pot is 4,650, and Hero paid 750 + 675 + 600. The draft P08-L shows +2,550.
    assert.equal(text(ranks.actualRow.segments), 'Net +2,625 (+8.75BB)');
    assert.equal(ranks.actualRow.note, 'Ranks only');
  });

  test('P08-M: a flush is possible, and the result of the player differs from the system decision', () => {
    const model = modelOf(openState('P08-M'));
    assert.equal(model.showdown.decision.isUnsure, true);
    assert.equal(model.showdown.decision.note, 'Ranks only · Flush possible');
    assert.deepEqual([model.showdown.players[1].actor, model.showdown.players[1].kind], ['BTN', 's']);
    assert.deepEqual(model.playerResultRow, {
      text: 'Hero lost',
      differs: true,
      hint: 'Add the suits of the BTN cards, or change the result.',
      choices: null,
    });
    assert.equal(model.hasLegend, true);
    // The net follows the result of the player (M4-12-R10).
    assert.equal(text(model.actualRow.segments), 'Net −4,400 (−22BB)');
  });

  test('P08-N: one hole card of Hero is not known; the decision is unknown', () => {
    const model = modelOf(openState('P08-N'));
    assert.equal(cards(model.showdown.players[0].cards), 'A ?');
    assert.equal(model.showdown.players[0].handName, '—');
    assert.equal(model.showdown.decision.text, 'Unknown');
    assert.equal(model.showdown.hint, 'Add the second card of Hero to get a decision.');
    assert.deepEqual(model.missing.items.map((item) => item.text), ['+ Result']);
    assert.equal(model.buttons.first.text, 'Complete');
  });

  test('P08-O, P08-P, and P08-Q: the context panel, the delete, and the question', () => {
    const context = modelOf(openState('P08-O')).panel;
    assert.equal(context.title, 'Hand 19: context');
    assert.deepEqual(context.fields.map((field) => [field.label, field.text]), [['Level', 'L5'], ['SB', '200'], ['BB', '400'], ['Ante', '400']]);
    assert.deepEqual(context.positions.map((position) => position.name), ['UTG', 'MP1', 'MP2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    assert.equal(context.positions.find((position) => position.isSelected).name, 'CO');
    assert.equal(context.note, 'This change applies to hand 19 only.');
    const remove = modelOf(openState('P08-P')).panel;
    assert.equal(remove.title, 'Delete hand 26?');
    assert.deepEqual(remove.lines, ['You cannot get this record back.', 'The share links of this hand stop.', 'Hand cards in chats stay.']);
    const question = openState('P08-Q');
    assert.deepEqual([modelOf(question).panel.title, modelOf(question).panel.text], [
      'Is this hand over?', 'AI review and share use only a hand that is over.',
    ]);
    assert.equal(question.data.tournament.records.at(-1).id, 26);
  });
});

/** Opens P08 from the last records of P06, or with the route for an older record. */
function openLastRecordDetail(recordId) {
  const state = startFreeSession('in-progress');
  return navigateTo(state, createRoute('P08', recordId));
}

describe('P08: a usual fold, with a text that has no "f" (M4-04-R2, R17; review finding F1)', () => {
  test('it shows the fold of Hero, "Hero folded", and the net, with no missing item and no "Complete"', () => {
    const state = openState('P08-A');
    const folded = recordFold(state.data.tournament, { time: '16:17', text: 'AKo r2.5bb BB c' });
    const tournament = replaceRecord(folded, parsedRecord(findRecord(folded, 28)));
    const model = modelOf({ ...state, data: { ...state.data, tournament } }, 28);
    assert.equal(model.content, DETAIL_CONTENT.RECORD);
    assert.equal(actionTexts(streetOf(model, 'preflop')).at(-1), 'Hero Fold');
    assert.equal(streetOf(model, 'flop'), undefined);
    assert.deepEqual(model.resultRow, { text: 'Hero folded', isUnknown: false });
    assert.equal(text(model.actualRow.segments), 'Net −1,000 (−2.5BB)');
    assert.deepEqual(model.missing.items, []);
    assert.equal(model.buttons.first.text, DETAIL_TEXT.EDIT_TEXT);
  });
});

describe('P08: the controls (each saves at once)', () => {
  test('a record of the last records that is not a Draft opens P08 (M4-04-R12)', () => {
    const state = openLastRecord(startFreeSession('in-progress'), 27, NOW);
    assert.deepEqual(currentPageRoute(state), createRoute('P08', 27));
    const model = modelOf(state);
    assert.equal(model.content, DETAIL_CONTENT.NOT_RECORDED);
    assert.equal(model.resultRow.text, 'Fold - not recorded');
    assert.deepEqual(actionTexts(model.streets[0]), ['Hero Fold']);
    assert.equal(model.buttons.first.text, 'Complete');
  });

  test('P08 is not available for a record that does not exist', () => {
    const state = startFreeSession('in-progress');
    assert.equal(isRouteAvailable(state, createRoute('P08', 99)), false);
    assert.equal(isRouteAvailable(state, createRoute('P08', 'x')), false);
    assert.equal(isRouteAvailable(startFreeSession('new-player'), createRoute('P08', 1)), false);
  });

  test('a reading that the player selects removes the highlight (P08-E, M4-03-A9, M4-11-A11)', () => {
    const state = selectReading(openState('P08-E'), 21, 1);
    const model = modelOf(state);
    assert.equal(model.panel, null);
    assert.deepEqual(actionTexts(model.streets[0])[1], 'BB Raise by 3,000 (7.5BB) · total 4,000 (10BB) | added');
    assert.equal(text(model.streets[0].pot), 'Pot 5,600 (14BB)');
    assert.equal(model.hasLegend, false);
    const current = modelOf(selectReading(openState('P08-E'), 21, 0));
    assert.deepEqual(unsureTexts(current.streets[0].actions[1].segments), []);
  });

  test('"Enter a different value" opens the edit panel of the same field', () => {
    const state = enterDifferentValue(openState('P08-E'), 21);
    assert.equal(state.handDetail.panel.kind, PANEL_KIND.ACTION);
    assert.equal(modelOf(state).panel.title, 'Pre-flop · BB');
  });

  test('a tap on an action opens the edit panel; a tap on a field that is not sure opens the readings', () => {
    assert.equal(openField(openState('P08-A'), 19, 'flop-0').handDetail.panel.kind, PANEL_KIND.ACTION);
    assert.equal(openField(openState('P08-D'), 21, 'preflop-1').handDetail.panel.kind, PANEL_KIND.READINGS);
    assert.equal(openField(openState('P08-A'), 19, 'board-3').handDetail.panel.kind, PANEL_KIND.CARD);
    assert.equal(openField(openState('P08-A'), 19, 'nothing').handDetail, null);
  });

  test('"Done" saves the action in chips or in BB, and an empty amount is "Unknown" (P08-F)', () => {
    const saved = saveActionPanel(openState('P08-F'), 19, '1,250');
    assert.deepEqual(recordOf(saved).edits.actions['flop-0'], { type: 'bet', chips: 1250 });
    assert.equal(actionTexts(streetOf(modelOf(saved), 'flop'))[0], 'Hero Bet 1,250 (3.13BB) | total bet');
    const inBigBlinds = setPanelAmountUnit(setPanelActionType(openState('P08-F'), 19, 'raiseTo', '3'), 19, 'bigBlinds', '3');
    assert.equal(modelOf(inBigBlinds).panel.conversionText, '= 1,200 chips (BB 400) · total bet');
    assert.deepEqual(recordOf(saveActionPanel(inBigBlinds, 19, '3')).edits.actions['flop-0'], { type: 'raiseTo', chips: 1200 });
    const unknown = saveActionPanel(setPanelActionType(openState('P08-F'), 19, 'allIn', ''), 19, '');
    assert.equal(actionTexts(streetOf(modelOf(unknown), 'flop'))[0], 'Hero All-in Unknown | total bet');
    const check = saveActionPanel(setPanelActionType(openState('P08-F'), 19, 'check', '1,250'), 19, '1,250');
    assert.deepEqual(recordOf(check).edits.actions['flop-0'], { type: 'check' });
  });

  test('a new amount of the raise changes the call and the net on the page: hand 26 (M5-05-A4)', () => {
    const opened = openField(navigateTo(startFreeSession('in-progress', NOW), createRoute('P08', 26)), 26, 'preflop-0');
    const saved = saveActionPanel(opened, 26, '1000');
    assert.deepEqual(actionTexts(streetOf(modelOf(saved), 'preflop')), ['Hero Raise to 1,000 (2.5BB) | total bet', 'BB Call 1,000 (2.5BB) | total bet']);
    assert.equal(text(modelOf(saved).actualRow.segments), 'Net +1,400 (+3.5BB)');
    assert.equal(balanceOf(saved.data.tournament).chips, 24600);
  });

  test('"Done" with no change of a calculated call saves nothing: the call continues to follow the raise', () => {
    const start = navigateTo(startFreeSession('in-progress', NOW), createRoute('P08', 26));
    const closed = saveActionPanel(openField(start, 26, 'preflop-1'), 26, '800');
    assert.deepEqual([closed.handDetail.panel, recordOf(closed).edits], [null, undefined]);
    const given = saveActionPanel(openField(start, 26, 'preflop-1'), 26, '700');
    assert.deepEqual(recordOf(given).edits.actions['preflop-1'], { type: 'call', chips: 700 });
    const calculatedAgain = saveActionPanel(openField(given, 26, 'preflop-1'), 26, '');
    assert.equal(actionTexts(streetOf(modelOf(calculatedAgain), 'preflop'))[1], 'BB Call 800 (2BB) | total bet');
  });

  test('a change of a fold sets or removes the mark "Draft" (M4-09-R10, M4-10-R1, R8)', () => {
    const start = navigateTo(startFreeSession('in-progress', NOW), createRoute('P08', 26));
    const called = saveActionPanel(setPanelActionType(openField(start, 26, 'flop-1'), 26, 'call', ''), 26, '');
    assert.deepEqual([recordOf(called).isDraft, modelOf(called).resultRow.isUnknown], [true, true]);
    const folded = saveActionPanel(setPanelActionType(openField(called, 26, 'flop-1'), 26, 'fold', ''), 26, '');
    assert.deepEqual([recordOf(folded).isDraft, text(modelOf(folded).actualRow.segments)], [false, 'Net +1,200 (+3BB)']);
    const stopped = saveActionPanel(setPanelActionType(openField(stopCompleting(called, 26), 26, 'flop-1'), 26, 'raiseTo', '3000'), 26, '3000');
    assert.equal(recordOf(stopped).isDraft, false);
  });

  test('a wrong amount keeps the panel open with a message and the typed text', () => {
    const state = saveActionPanel(openState('P08-F'), 19, '12x');
    assert.equal(state.handDetail.panel.hasError, true);
    assert.equal(state.handDetail.panel.amountText, '12x');
    assert.equal(modelOf(state).panel.errorText, DETAIL_TEXT.AMOUNT_ERROR);
    assert.equal(recordOf(state).edits, undefined);
  });

  test('the card panel adds a suit; a card needs a rank (P2-Q34, M4-12-R13)', () => {
    let state = openField(openState('P08-M'), 10, 'player-BTN-0');
    assert.equal(modelOf(state).panel.title, 'BTN · card 1');
    state = saveCardPanel(setPanelCardPart(state, 10, { suit: '♠' }), 10);
    state = saveCardPanel(setPanelCardPart(openField(state, 10, 'player-BTN-1'), 10, { suit: '♠' }), 10);
    const btn = modelOf(state).showdown.players[1];
    assert.deepEqual([cards(btn.cards), btn.kind], ['J♠ T♠', null]);
    const unknown = openField(openState('P08-N'), 7, 'hero-1');
    assert.equal(modelOf(unknown).panel.title, 'Hero · card 2');
    assert.equal(modelOf(unknown).panel.canSave, false);
    assert.equal(saveCardPanel(unknown, 7), unknown);
  });

  test('the titles of the card panel', () => {
    assert.equal(cardPanelTitle('hero-0'), 'Hero · card 1');
    assert.equal(cardPanelTitle('board-1'), 'Flop · card 2');
    assert.equal(cardPanelTitle('board-3'), 'Turn · card 1');
    assert.equal(cardPanelTitle('board-4'), 'River · card 1');
    assert.equal(cardPanelTitle('player-BTN-1'), 'BTN · card 2');
  });

  test('"+ Result" saves the value at once; a Draft with no more missing items is no longer a Draft (P08-C, M4-10-A4)', () => {
    const lost = selectOutcome(openState('P08-C'), 26, 'lost');
    const model = modelOf(lost);
    assert.equal(model.resultRow.text, 'Hero lost');
    assert.deepEqual(model.missing.items, []);
    assert.equal(recordOf(lost).isDraft, false);
    assert.equal(model.buttons.first.text, 'Edit text');
    assert.equal(countHands(lost.data.tournament.records).toComplete, 2);
    // Hero paid 1,000 in the SB: the balance has −1,000 and not the hand of the sample data (+1,200).
    assert.equal(text(model.actualRow.segments), 'Net −1,000 (−2.5BB)');
    assert.equal(balanceOf(lost.data.tournament).chips, 22200);
  });

  test('a second tap on "+ Result" hides the values', () => {
    const state = openMissingItem(openState('P08-C'), 26, 'result');
    assert.equal(state.handDetail.openItem, null);
  });

  test('"+ Opponents still in the hand" and "Complete" open P07 with the text; "Save" goes back to P08 (M4-10-R6, A5)', () => {
    const opened = openMissingItem(openState('P08-B'), 26, 'opponents');
    assert.equal(currentPageRoute(opened).page, 'P07');
    assert.equal(opened.draft.text, 'AKo r2.5bb BB c');
    assert.equal(opened.draft.caret, 'AKo r2.5bb BB c'.length);
    const typed = ['/', 'K', '7', '2', 'x', 'BB', 'b', '1', '2', '0', '0', 'f'].reduce(
      (current, keyId) => pressDraftKey(current, keyId, null, NOW),
      opened,
    );
    const saved = saveDraft(typed, NOW);
    assert.deepEqual(currentPageRoute(saved), createRoute('P08', 26));
    const record = recordOf(saved, 26);
    assert.equal(record.text, 'AKo r2.5bb BB c / K72 x BB b1200 f');
    assert.equal(record.isDraft, false);
    const model = modelOf(saved, 26);
    assert.equal(model.content, DETAIL_CONTENT.RECORD);
    assert.deepEqual(model.missing.items, []);
    assert.equal(model.resultRow.text, 'Hero folds on the flop');
    assert.equal(saved.data.tournament.heroPosition, 'CO', 'the Button does not move (M4-10-R7)');
  });

  test('"Complete" of a hand that is not recorded: P07 opens empty; the saved text makes the fold a hand (M4-10-R14)', () => {
    const detail = openLastRecord(startFreeSession('in-progress'), 27, NOW);
    const opened = openMissingItem(detail, 27, 'opponents');
    assert.equal(opened.draft.text, '');
    const typed = ['7', '2', 'o', 'f'].reduce((current, keyId) => pressDraftKey(current, keyId, null, NOW), opened);
    const saved = saveDraft(typed, NOW);
    const record = recordOf(saved, 27);
    assert.deepEqual([record.kind, record.text, record.context.time], [RECORD_KIND.HAND, '72o f', '16:15']);
    assert.deepEqual(countHands(saved.data.tournament.records), { all: 27, recorded: 10, notRecorded: 17, complete: 8, toComplete: 2 });
    assert.equal(modelOf(saved, 27).resultRow.text, 'Hero folds before the flop');
    const inBigBlind = openLastRecord(startFreeSession('in-progress'), 25, NOW);
    const left = leaveDraft(pressDraftKey(openMissingItem(inBigBlind, 25, 'opponents'), 'A', null, NOW), NOW);
    assert.deepEqual([recordOf(left, 25).kind, recordOf(left, 25).isDraft], [RECORD_KIND.HAND, true]);
    assert.deepEqual(countHands(left.data.tournament.records), { all: 27, recorded: 10, notRecorded: 17, complete: 7, toComplete: 3 });
  });

  test('after the end of the tournament, P07 does not open', () => {
    const ended = navigateTo(startFreeSession('ended'), createRoute('P08', 81));
    assert.equal(openMissingItem(ended, 81, 'opponents'), ended);
  });

  test('"Edit" of the context saves the values for this hand only (P08-O, M4-08-R7, A8)', () => {
    const texts = { levelText: 'l6', smallBlindText: '300', bigBlindText: '600', anteText: '600' };
    const state = saveContextPanel(setContextPosition(openState('P08-O'), 19, 'HJ', texts), 19, texts);
    const record = recordOf(state);
    assert.deepEqual([record.context.level, record.context.blinds, record.context.heroPosition], [
      'L6', { smallBlind: 300, bigBlind: 600, ante: 600 }, 'HJ',
    ]);
    assert.equal(recordOf(state, 21).context.heroPosition, 'LJ');
    assert.equal(state.data.tournament.heroPosition, 'CO');
    assert.equal(state.handDetail.panel, null);
  });

  test('a wrong value of the context keeps the panel open with the typed values', () => {
    const texts = { levelText: 'Level 5', smallBlindText: '200', bigBlindText: '0', anteText: '400' };
    const state = saveContextPanel(openState('P08-O'), 19, texts);
    assert.equal(state.handDetail.panel.hasError, true);
    assert.equal(state.handDetail.panel.levelText, 'Level 5');
    assert.equal(recordOf(state).context.level, 'L5');
  });

  test('the highlighted Level of a past hand opens P08-O; after "Save" it is a fact', () => {
    const opened = openContextPanel(openState('P08-I'), 29);
    assert.equal(modelOf(opened).panel.positions.some((position) => position.isSelected), false);
    const texts = { levelText: 'L3', smallBlindText: '100', bigBlindText: '200', anteText: '200' };
    const model = modelOf(saveContextPanel(opened, 29, texts));
    assert.equal(model.context.isUnsure, false);
    assert.equal(model.hasLegend, false);
  });

  test('the net result: "Edit" shows the box; "Save" saves a whole number (M4-12-R7, R8)', () => {
    const opened = openNetInput(openState('P08-A'), 19);
    assert.equal(opened.handDetail.openItem, OPEN_ITEM.NET);
    assert.equal(modelOf(opened).actualRow.isInput, true);
    const wrong = saveNet(opened, 19, 'six');
    assert.deepEqual([wrong.handDetail.hasNetError, wrong.handDetail.netText], [true, 'six']);
    const saved = saveNet(wrong, 19, '+6,000');
    assert.equal(text(modelOf(saved).actualRow.segments), 'Net +6,000 (+15BB)');
    const settled = saveNet(openState('P08-J'), 15, '-9750');
    assert.equal(modelOf(settled).actualRow.needsCheck, null);
    assert.equal(text(modelOf(settled).actualRow.segments), 'Net −9,750 (−32.5BB)');
  });

  test('the box of the net result uses a keyboard with a minus sign (Safari on iOS)', () => {
    // The number pads of Safari on iOS have no minus sign, so a loss cannot be typed with them.
    const keyboardsWithNoMinusSign = ['numeric', 'decimal', 'tel', 'none'];
    assert.equal(NET_INPUT_MODE, 'text');
    assert.equal(keyboardsWithNoMinusSign.includes(NET_INPUT_MODE), false);
  });

  test('"Edit" of "Your result" shows the values; a result that agrees has no mark', () => {
    const opened = openPlayerResult(openState('P08-M'), 10);
    assert.deepEqual(modelOf(opened).playerResultRow.choices.options.map((option) => option.text), ['Won', 'Lost', 'Split pot']);
    const won = modelOf(selectOutcome(opened, 10, 'won'));
    assert.deepEqual(won.playerResultRow, { text: 'Hero won', differs: false, hint: null, choices: null });
  });

  test('"Key hand", "Stop completing", and "Retry"', () => {
    // The gold star does not change the orange star of hand 19.
    const starred = toggleRecordKeyHand(openState('P08-A'), 19);
    assert.deepEqual(recordOf(starred).tags, ['keyHand', 'turningPoint']);
    assert.deepEqual([modelOf(openState('P08-A')).isKeyHand, modelOf(starred).isKeyHand], [false, true]);
    assert.deepEqual(recordOf(toggleRecordKeyHand(starred, 19)).tags, ['turningPoint']);
    const stopped = stopCompleting(openState('P08-B'), 26);
    assert.equal(recordOf(stopped).isDraft, false);
    assert.equal(recordOf(stopped).text, 'AKo r2.5bb BB c');
    assert.equal(countHands(stopped.data.tournament.records).toComplete, 2);
    assert.deepEqual(modelOf(stopped).missing.items.length, 1, 'the content does not change (M4-10-R10)');
    assert.equal(modelOf(stopped).missing.canStopCompleting, false);
    const retried = retryParse(openState('P08-H'), 20);
    assert.equal(modelOf(retried).content, DETAIL_CONTENT.RECORD);
  });

  test('"Delete" needs the confirmation; then P09 shows, and the later numbers move down (M4-10-R17, R18)', () => {
    const dialog = openDeleteDialog(openState('P08-B'), 26);
    assert.equal(dialog.handDetail.panel.kind, PANEL_KIND.DELETE);
    const cancelled = closePanel(dialog, 26);
    assert.ok(recordOf(cancelled, 26));
    const deleted = confirmDelete(dialog, 26);
    assert.equal(currentPageRoute(deleted).page, 'P09');
    assert.equal(findRecord(deleted.data.tournament, 26), null);
    assert.deepEqual(countHands(deleted.data.tournament.records), { all: 26, recorded: 8, notRecorded: 18, complete: 6, toComplete: 2 });
    assert.equal(findRecord(deleted.data.tournament, 27).handNumber, 26);
    assert.equal(currentHandNumber(deleted.data.tournament), 27);
    assert.equal(deleted.data.tournament.heroPosition, 'CO');
    const back = goBack(deleted);
    assert.equal(currentPageRoute(back).page, 'P06');
    assert.equal(isRouteAvailable(back, createRoute('P08', 26)), false);
  });

  test('"AI review" and "Share" open P11 and P15 at once for a hand that is over', () => {
    const state = startFreeSession('in-progress');
    const detail = navigateTo(state, createRoute('P08', 19));
    assert.deepEqual(currentPageRoute(requestReview(detail, 19, REVIEW_TARGET.AI_REVIEW)), createRoute('P11', 19));
    assert.deepEqual(currentPageRoute(requestReview(detail, 19, REVIEW_TARGET.SHARE)), createRoute('P15', 19));
  });

  test('the question "Is this hand over?" shows one time for a hand that is not over (P08-Q, M6-01-R21)', () => {
    const question = openState('P08-Q');
    const cancelled = closePanel(question, 26);
    assert.equal(currentPageRoute(cancelled).page, 'P08');
    const asked = requestReview(cancelled, 26, REVIEW_TARGET.SHARE);
    assert.deepEqual(asked.handDetail.panel, { kind: PANEL_KIND.HAND_OVER, target: 'P15' });
    const confirmed = confirmHandOver(asked, 26);
    assert.deepEqual(currentPageRoute(confirmed), createRoute('P15', 26));
    assert.equal(recordOf(confirmed, 26).isHandOverConfirmed, true);
    const again = requestReview(goBack(confirmed), 26, REVIEW_TARGET.AI_REVIEW);
    assert.deepEqual(currentPageRoute(again), createRoute('P11', 26));
  });

  test('a state from the browser with a panel that is not valid is not used', () => {
    const state = JSON.parse(JSON.stringify(openState('P08-F')));
    assert.equal(isValidAppState(state), true);
    assert.equal(isValidAppState({ ...state, handDetail: { ...state.handDetail, panel: { kind: 'action', fieldId: 'flop-0' } } }), false);
    assert.equal(isValidAppState({ ...state, handDetail: { recordId: 'x' } }), false);
    assert.equal(isValidAppState({ ...state, version: 3 }), false);
  });

  test('leaving P08 closes its panel', () => {
    const state = navigateTo(openState('P08-E'), createRoute('P11', 21));
    assert.equal(state.handDetail, null);
  });
});

describe('P08: the texts of a net result and a pot', () => {
  test('a sign, the chips, and the BB; an unknown value is "Unknown", not 0 (M4-11-R5)', () => {
    assert.equal(netText(6200, 400), 'Net +6,200 (+15.5BB)');
    assert.equal(netText(-1000, 400), 'Net −1,000 (−2.5BB)');
    assert.equal(netText(0, 400), 'Net 0 (0BB)');
    assert.equal(netText(null, 400), 'Net Unknown');
    assert.equal(netText(500, null), 'Net +500 (—)');
  });
});
