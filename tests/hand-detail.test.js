import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  currentPageRoute, goBack, isRouteAvailable, isValidAppState, navigateTo, openListedState, readCondition, setCondition,
  startFreeSession, tickAppState,
} from '../js/app-state.js';
import { leaveQuickInput, openRecordInput, pressInputKey, saveOtherHand } from '../js/quick-input-state.js';
import { CONDITION_ID, NETWORK } from '../js/conditions.js';
import { DETAIL_TEXT, netText } from '../js/hand-detail-labels.js';
import { buildHandDetailModel, DETAIL_CONTENT } from '../js/hand-detail-model.js';
import { cardPanelTitle } from '../js/hand-detail-panels.js';
import {
  closePanel, confirmDelete, enterDifferentValue, openContextPanel, openDeleteDialog, openField, openResultPanel,
  openTagPanel, retryParse, saveActionPanel, saveCardPanel, saveContextPanel, saveNet, saveResultPanel, selectReading,
  setContextPosition, setContextScope, setPanelActionType, setPanelAmountUnit, setPanelCardPart, setPanelOutcome,
  stopCompleting, toggleRecordTag,
} from '../js/hand-detail-state.js';
import { detailViewFor, PANEL_KIND } from '../js/hand-detail-view.js';
import { addResult, toggleMissingItem } from '../js/hand-request-state.js';
import { DRAFT_26_CHANGES } from '../js/state-list-records.js';
import { createRoute } from '../js/navigation.js';
import { findListedState } from '../js/state-list.js';
import { balanceOf, startChipsOf } from '../js/chip-balance.js';
import { currentHandNumber } from '../js/hand-numbers.js';
import { parsedRecord } from '../js/record-facts.js';
import { countHands, findRecord, RECORD_KIND, recordFold, replaceRecord } from '../js/tournament.js';
import { NET_INPUT_MODE } from '../js/ui/detail-view.js';

const NOW = 1_700_000_000_000;

function openState(stateId) {
  return openListedState(findListedState(stateId));
}

/** The earlier hand #26 "AKo r2.5bb BB c": a Draft whose result is missing. */
function openDraft26() {
  return openListedState({ ...findListedState('P08-R'), changes: DRAFT_26_CHANGES });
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

/** The header, for example ["WIN", "+1,200 (+3BB)", "Saved", "Done", "In to end", "Settled"]. */
function headerOf(model) {
  return [model.header.title, model.header.changeText, ...model.header.states.map((state) => state.value)];
}

/** The block "Chips", for example ["Pot won +2,000", "Net +1,200 (+3BB)"]. */
function chipsOf(model) {
  const { rows, net } = model.chipsBlock;
  return [...rows.map((row) => `${row.label} ${row.text}`), `Net ${net.text}`];
}

function missingOf(model) {
  return model.missing.rows.map((row) => `${row.text}: ${row.value ?? '+ Add'}`);
}

/** "Edit" of the result, a tap on a result, and "Save". The player types nothing. */
function saveNewResult(state, recordId, outcome) {
  const opened = openResultPanel(state, recordId);
  const selected = setPanelOutcome(opened, recordId, outcome, opened.handDetail.panel.netText);
  return saveResultPanel(selected, recordId, selected.handDetail.panel.netText);
}

const CONTEXT_TEXTS = {
  levelText: 'L5', smallBlindText: '200', bigBlindText: '400', anteText: '400', playersText: '9', startChipsText: '23,200',
};

const TEXTS_OF_PAGE = [
  'Is this hand over?', 'AI 推断', 'Confirm', 'Verified', 'Unverified', 'Completeness', 'Partial', 'Level to confirm',
];

describe('P08: the 24 states of the drafts in the tool "State list"', () => {
  test('each state opens P08 with a state that the browser can keep', () => {
    const letters = [...'ADEFHIJKLMNPRSTUVWXYZ', 'AA', 'AB', 'AC'];
    assert.equal(letters.length, 24);
    for (const stateId of letters.map((letter) => `P08-${letter}`)) {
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
    assert.equal(text(model.context.parts), '16:01 - L5 - 200/400/400 - CO - 9 players');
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
    assert.deepEqual(headerOf(model), ['WIN', '+6,200 (+15.5BB)', 'Saved', 'Done', 'In to end', 'Settled']);
    // 200 + 400 + 400 of the blinds and the Ante, and 5,200 of each of the two players.
    assert.deepEqual(chipsOf(model), ['Pot won +11,400', 'Bet not called 0', 'Total paid in -5,200', 'Net +6,200 (+15.5BB)']);
    assert.deepEqual([model.startChipsText, model.badges], ['18,400 (46BB)', []]);
    assert.equal(model.buttons.first.text, 'Edit text');
    assert.equal(model.buttons.aiReview.isAccent, true);
  });

  test('P08-R: hand 26 of the layout L5 (M4-12-A17, M4-11-A15)', () => {
    const model = modelOf(openState('P08-R'));
    assert.equal(text(model.context.parts), '16:13 - L5 - 200/400/400 - SB - 9 players');
    assert.equal(model.startChipsText, '23,200 (58BB)');
    assert.deepEqual(headerOf(model), ['WIN', '+1,200 (+3BB)', 'Saved', 'Done', 'In to end', 'Settled']);
    assert.deepEqual(chipsOf(model), ['Pot won +2,000', 'Bet not called +1,000', 'Total paid in -1,800', 'Net +1,200 (+3BB)']);
    assert.equal(model.resultRow.text, 'Hero wins, no showdown');
    assert.deepEqual([model.tags.text, model.tags.colors], ['Key hand', ['gold']]);
    assert.deepEqual([model.buttons.first.text, model.buttons.aiReview.isAccent, model.buttons.share.isEnabled], ['Edit text', true, true]);
    assert.deepEqual([model.notice, model.missing.rows], [null, []]);
  });

  test('P08-S: the Draft #22 with the two missing items; the start chips and the all-in are not known', () => {
    const model = modelOf(openState('P08-S'));
    assert.deepEqual([model.badges, model.tags.text, model.startChipsText], [['Draft'], 'Tags', '—']);
    assert.deepEqual(headerOf(model), ['PENDING', null, 'Draft', 'Done', 'In to end', 'Pending: result']);
    assert.equal(model.streets[0].hero.label, 'Hero (MP2)');
    assert.deepEqual(actionTexts(model.streets[0]), ['Hero All-in | amount unknown']);
    assert.deepEqual(model.resultRow, { text: 'Unknown', isUnknown: true });
    assert.deepEqual(missingOf(model), ['Opponents still in the hand: + Add', 'Result: win / lose / split: + Add']);
    assert.equal(model.missing.canStopCompleting, true);
    assert.equal(model.chipsBlock, null);
    assert.deepEqual([model.buttons.first.text, model.buttons.first.isAccent], ['Complete', true]);
  });

  test('P08-T: hand 25 is not recorded, and Hero paid the blind and the Ante (M4-11-A15)', () => {
    const model = modelOf(openState('P08-T'));
    assert.deepEqual(headerOf(model), ['LOSE', '-800 (-2BB)', 'Not recorded', '—', 'Folded', 'Settled']);
    assert.deepEqual(chipsOf(model), ['Pot won 0', 'Bet not called 0', 'Total paid in -800', 'Net -800 (-2BB)']);
    assert.deepEqual([model.text, model.resultRow.text], ['—', 'Hero folded']);
    assert.deepEqual(model.notice, { text: 'No record to share', isStrong: false });
    assert.deepEqual([model.buttons.first.text, model.buttons.aiReview.isEnabled, model.buttons.share.isEnabled], ['Complete', true, false]);
  });

  test('P08-AB: hand 23, Hero folded after a raise: no winner (M4-12-A18)', () => {
    const model = modelOf(openState('P08-AB'));
    assert.deepEqual(headerOf(model), ['LOSE', '-1,200 (-3BB)', 'Saved', 'Done', 'Folded', 'Settled']);
    assert.deepEqual([model.resultRow.text, model.showdown, model.missing.rows], ['Hero folded', null, []]);
    assert.deepEqual(chipsOf(model), ['Pot won 0', 'Bet not called 0', 'Total paid in -1,200', 'Net -1,200 (-3BB)']);
  });

  test('P08-AC: the App is not sure who V is; the player selects the opponent (M4-03-R18, A14)', () => {
    const state = openState('P08-AC');
    const model = modelOf(state);
    assert.deepEqual(headerOf(model), ['PENDING', null, 'Draft', 'Done', 'Unknown', 'Pending: result']);
    const fold = streetOf(model, 'flop').actions[1];
    assert.deepEqual([fold.actor, fold.isActorUnsure, model.hasLegend], ['BTN', true, true]);
    assert.deepEqual(missingOf(model), ['Result: win / lose / split: + Add']);
    const opened = openField(state, 28, 'flop-1');
    const { panel } = modelOf(opened);
    assert.deepEqual([panel.title, panel.options.map((option) => option.mainText), panel.hasDifferentValue], ['Flop · V f', ['BTN', 'BB'], false]);
    const selected = selectReading(opened, 28, 1);
    const after = modelOf(selected);
    assert.deepEqual([streetOf(after, 'flop').actions[1].actor, streetOf(after, 'flop').actions[1].isActorUnsure, after.hasLegend], ['BB', false, false]);
    assert.equal(after.header.states[2].value, 'In to end');
    // The player can then change the kind of the action. The opponent stays.
    const called = saveActionPanel(setPanelActionType(openField(selected, 28, 'flop-1'), 28, 'call', ''), 28, '');
    assert.equal(actionTexts(streetOf(modelOf(called), 'flop'))[1], 'BB Call 1,200 (3BB) | total bet');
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
    assert.equal(model.header.changeText, '-1,000 (-2.5BB)');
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

  test('P08-AA: hand 26 waits for the parse with no network; the three requests stay available (Part 3, M6-01-R12)', () => {
    const model = modelOf(openState('P08-AA'));
    assert.equal(model.content, DETAIL_CONTENT.WAITING);
    assert.deepEqual(headerOf(model), ['PENDING', null, 'Saved', 'Pending', 'Unknown', 'Pending: parse']);
    assert.deepEqual(model.parseBox.lines, ['No network. The parse starts when the network is back.', 'You can write the next hand now.']);
    assert.deepEqual(chipsOf(model), ['Small blind paid -200', 'Net Pending']);
    assert.equal(model.showsParsePlaceholder, true);
    assert.deepEqual([model.buttons.first.text, model.buttons.aiReview.isEnabled, model.buttons.share.isEnabled], ['Edit text', true, true]);
    assert.deepEqual([model.buttons.first.isAccent, model.buttons.aiReview.isAccent], [false, false]);
  });

  test('P08-H: a failed parse with "Retry"; "AI review" is not available', () => {
    const failed = modelOf(openState('P08-H'));
    assert.deepEqual([failed.parseBox.title, failed.parseBox.lines, failed.parseBox.hasRetry], ['Parse failed', ['The App tries again later.'], true]);
    assert.equal(headerOf(failed)[3], 'Failed');
    assert.deepEqual([failed.buttons.aiReview.isEnabled, failed.buttons.share.isEnabled], [false, true]);
  });

  test('no network: the requests of a parsed hand stay available (P08-AA, Part 3, M6-01-A7)', () => {
    const offline = setCondition(openDetail(19), CONDITION_ID.NETWORK, NETWORK.OFF);
    const model = modelOf(offline, 19);
    assert.equal(model.content, DETAIL_CONTENT.RECORD);
    assert.deepEqual([model.buttons.aiReview.isEnabled, model.buttons.share.isEnabled], [true, true]);
  });

  test('a text with no standard record shows the line of the prototype when the phone has a network', () => {
    const state = openDetail(27);
    const typed = ['K', 'K'].reduce((current, keyId) => pressInputKey(current, keyId, null, NOW), openRecordInput(state, 27));
    const model = modelOf(tickAppState(saveOtherHand(typed, NOW), NOW));
    assert.equal(headerOf(model)[3], 'Pending');
    assert.deepEqual(model.parseBox.lines, ['The prototype has no parse for this text.']);
  });

  test('P08-I: the past hand #13 after #12 with "Added later", a highlighted Level, and highlighted BB numbers', () => {
    const state = openState('P08-I');
    const model = modelOf(state);
    assert.equal(model.title, 'Hand 13');
    assert.equal(model.context.addedText, 'Added 16:17 - after hand 12');
    assert.equal(text(model.context.parts), 'L3 - 100/200/200 - Position unknown - 9 players');
    assert.deepEqual(unsureTexts(model.context.parts), ['L3 - 100/200/200']);
    assert.deepEqual([model.badges, model.startChipsText], [['Draft', 'Added later'], '21,400 (107BB)']);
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
    assert.equal(text(model.context.parts), '15:46 - L4 - 150/300/300 - UTG - 9 players');
    const river = streetOf(model, 'river');
    assert.equal(text(river.pot), 'Pot 7,500 (25BB)');
    assert.deepEqual(actionTexts(river), [
      'BB All-in 2,700 (9BB) | total bet',
      'Hero Bet 9,000 (30BB) | total bet',
      'BTN Call 9,000 (30BB) | total bet',
    ]);
    assert.deepEqual(model.showdown.players.map((player) => `${player.actor} ${player.markText}`), ['BTN 1st', 'Hero 2nd', 'BB 3rd']);
    assert.equal(model.showdown.decision.text, 'BTN wins');
    assert.equal(headerOf(model).at(-1), 'Pending: your check');
    assert.equal(model.chipsBlock.needsCheck, 'Side pot: the App does not settle this hand.');
  });

  test('P08-K: a royal flush on the board is a tie; P08-L: ranks only', () => {
    const tie = modelOf(openState('P08-K'));
    assert.equal(text(tie.context.parts), '15:02 - L3 - 100/200/200 - BTN - 9 players');
    assert.equal(cards(tie.showdown.board), 'A♠ K♠ Q♠ J♠ T♠');
    assert.deepEqual(tie.showdown.players.map((player) => player.markText), ['Tie', 'Tie']);
    // The App divides a split pot (M4-12-R17): 3,400 / 2 − 1,550.
    assert.deepEqual([tie.header.title, tie.header.changeText], ['WIN', '+150 (+0.8BB)']);
    const ranks = modelOf(openState('P08-L'));
    assert.equal(cards(ranks.showdown.board), 'A 5 7 J 2');
    assert.deepEqual([ranks.showdown.players[0].kind, ranks.showdown.decision.note], ['o', 'Ranks only']);
    assert.equal(ranks.showdown.decision.isUnsure, false);
    // The pot is 4,650, and Hero paid 750 + 675 + 600. The draft P08-L shows +2,550.
    assert.equal(ranks.chipsBlock.net.text, '+2,625 (+8.8BB)');
    assert.equal(ranks.chipsBlock.note, 'Ranks only');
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
    });
    assert.equal(model.hasLegend, true);
    // The net follows the result of the player (M4-12-R10).
    assert.deepEqual([model.header.title, model.header.changeText], ['LOSE', '-4,400 (-22BB)']);
  });

  test('P08-N: one hole card of Hero is not known; the decision is unknown', () => {
    const model = modelOf(openState('P08-N'));
    assert.equal(cards(model.showdown.players[0].cards), 'A ?');
    assert.equal(model.showdown.players[0].handName, '—');
    assert.equal(model.showdown.decision.text, 'Unknown');
    assert.equal(model.showdown.hint, 'Add the second card of Hero to get a decision.');
    assert.deepEqual(missingOf(model), ['Result: win / lose / split: + Add']);
    assert.equal(model.buttons.first.text, 'Complete');
  });

  test('P08-X: the context panel of hand 26 with the start chips and their source (L7, M4-08-A13)', () => {
    const { panel } = modelOf(openState('P08-X'));
    assert.equal(panel.title, 'Hand 26: context');
    assert.deepEqual(panel.fields.map((field) => [field.label, field.text]), [
      ['Level', 'L5'], ['SB', '200'], ['BB', '400'], ['Ante', '400'], ['Players', '9'],
    ]);
    assert.deepEqual(panel.positions.map((position) => position.name), ['UTG', 'MP1', 'MP2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    assert.equal(panel.positions.find((position) => position.isSelected).name, 'SB');
    assert.deepEqual(panel.startChips, { text: '23,200', bigBlindsText: '58BB', sourceText: 'From: balance after hand 25' });
    assert.deepEqual(panel.scopes.map((scope) => [scope.text, scope.isSelected]), [
      ['This hand only', true], ['This hand and the start chips of later hands', false],
    ]);
    const opened = openContextPanel(openState('P08-R'), 26);
    assert.deepEqual(opened.handDetail.panel, openState('P08-X').handDetail.panel, 'the control "Edit context" gives the same panel');
  });

  test('P08-Y: the start chips are empty while hand 26 is pending, and the App does not use the balance of now (M4-08-R11)', () => {
    const state = openState('P08-Y');
    const { panel } = modelOf(state);
    assert.deepEqual(panel.startChips, { text: '', bigBlindsText: '', sourceText: 'Hand 26 is pending.' });
    assert.equal(modelOf(state).startChipsText, '—');
    assert.deepEqual(openContextPanel(closePanel(state, 27), 27).handDetail.panel, state.handDetail.panel);
    assert.equal(balanceOf(state.data.tournament).chips, 23200);
  });

  test('P08-Z: the result panel of hand 26 (M4-12-A21)', () => {
    const { panel } = modelOf(openState('P08-Z'));
    assert.equal(panel.title, 'Hand 26: result');
    assert.deepEqual(panel.options.map((option) => [option.text, option.isSelected]), [['Win', true], ['Lose', false], ['Split pot', false]]);
    assert.deepEqual([panel.netText, panel.conversionText, panel.calculatedText], ['+1,000', '+2.5BB (BB 400)', 'Calculated: +1,200 (+3BB)']);
  });

  test('P08-P: the confirmation of a delete', () => {
    const remove = modelOf(openState('P08-P')).panel;
    assert.equal(remove.title, 'Delete hand 26?');
    assert.deepEqual(remove.lines, ['You cannot get this record back.', 'The share links of this hand stop.', 'Hand cards in chats stay.']);
  });
});

/** Opens P08 of a hand of the situation "In progress". */
function openDetail(recordId) {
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
    assert.deepEqual(headerOf(model), ['LOSE', '-1,000 (-2.5BB)', 'Saved', 'Done', 'Folded', 'Settled']);
    assert.deepEqual(model.missing.rows, []);
    assert.equal(model.buttons.first.text, DETAIL_TEXT.EDIT_TEXT);
  });
});

describe('P08: the controls (each saves at once)', () => {
  test('a hand that is not recorded shows its fold and "Complete" (M4-10-R14)', () => {
    const state = openDetail(27);
    const model = modelOf(state);
    assert.equal(model.content, DETAIL_CONTENT.NOT_RECORDED);
    assert.equal(model.resultRow.text, 'Hero folded');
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
    const unknownBet = saveActionPanel(openState('P08-F'), 19, '');
    assert.equal(actionTexts(streetOf(modelOf(unknownBet), 'flop'))[0], 'Hero Bet Unknown | total bet');
    // The start chips of hand 19 give the all-in: 18,400 minus 1,000 before the flop (M4-07-R6).
    const unknown = saveActionPanel(setPanelActionType(openState('P08-F'), 19, 'allIn', ''), 19, '');
    assert.equal(actionTexts(streetOf(modelOf(unknown), 'flop'))[0], 'Hero All-in 17,400 (43.5BB) | total bet');
    const check = saveActionPanel(setPanelActionType(openState('P08-F'), 19, 'check', '1,250'), 19, '1,250');
    assert.deepEqual(recordOf(check).edits.actions['flop-0'], { type: 'check' });
  });

  test('a new amount of the raise changes the call and the net on the page: hand 26 (M5-05-A4)', () => {
    const opened = openField(navigateTo(startFreeSession('in-progress', NOW), createRoute('P08', 26)), 26, 'preflop-0');
    const saved = saveActionPanel(opened, 26, '1000');
    assert.deepEqual(actionTexts(streetOf(modelOf(saved), 'preflop')), ['Hero Raise to 1,000 (2.5BB) | total bet', 'BB Call 1,000 (2.5BB) | total bet']);
    assert.equal(modelOf(saved).header.changeText, '+1,400 (+3.5BB)');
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
    assert.deepEqual([recordOf(folded).isDraft, modelOf(folded).header.changeText], [false, '+1,200 (+3BB)']);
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

  test('"+ Add" of the result saves the value at once; a Draft with no missing item is no longer a Draft (M4-10-A4)', () => {
    const opened = toggleMissingItem(openDraft26(), 26, 'result');
    assert.deepEqual(modelOf(opened).missing.rows[0].choices.map((choice) => choice.text), ['Win', 'Lose', 'Split pot']);
    const lost = addResult(opened, 26, 'lost', NOW);
    const model = modelOf(lost);
    assert.equal(model.resultRow.text, 'Hero lost');
    assert.deepEqual(model.missing.rows, []);
    assert.equal(recordOf(lost).isDraft, false);
    assert.equal(model.buttons.first.text, 'Edit text');
    assert.equal(countHands(lost.data.tournament.records).toComplete, 2);
    // Hero paid 1,000 in the SB: the balance has −1,000 and not the hand of the sample data (+1,200).
    assert.equal(model.header.changeText, '-1,000 (-2.5BB)');
    assert.equal(balanceOf(lost.data.tournament).chips, 22200);
    assert.equal(toggleMissingItem(opened, 26, 'result').handDetail.openItem, null, 'a second tap hides the values');
  });

  test('"Complete" opens P06 with the text; "Save" goes back to P08 (M4-10-R6, A5)', () => {
    const opened = openRecordInput(openDraft26(), 26);
    assert.deepEqual(currentPageRoute(opened), createRoute('P06', 26));
    assert.equal(opened.otherInput.text, 'AKo r2.5bb BB c');
    assert.equal(opened.otherInput.caret, 'AKo r2.5bb BB c'.length);
    const typed = ['/', 'K', '7', '2', 'x', 'BB', 'b', '1', '2', '0', '0', 'f'].reduce(
      (current, keyId) => pressInputKey(current, keyId, null, NOW),
      opened,
    );
    const saved = tickAppState(saveOtherHand(typed, NOW), NOW);
    assert.deepEqual(currentPageRoute(saved), createRoute('P08', 26));
    const record = recordOf(saved, 26);
    assert.equal(record.text, 'AKo r2.5bb BB c / K72 x BB b1200 f');
    assert.equal(record.isDraft, false);
    const model = modelOf(saved, 26);
    assert.equal(model.content, DETAIL_CONTENT.RECORD);
    assert.deepEqual(model.missing.rows, []);
    assert.equal(model.resultRow.text, 'Hero folds on the flop');
    assert.equal(saved.data.tournament.heroPosition, 'CO', 'the Button does not move (M4-10-R7)');
  });

  test('"Complete" of a hand that is not recorded: P06 opens empty; the saved text makes the fold a hand (M4-10-R14)', () => {
    const opened = openRecordInput(openDetail(27), 27);
    assert.equal(opened.otherInput.text, '');
    const typed = ['7', '2', 'o', 'f'].reduce((current, keyId) => pressInputKey(current, keyId, null, NOW), opened);
    const saved = tickAppState(saveOtherHand(typed, NOW), NOW);
    const record = recordOf(saved, 27);
    assert.deepEqual([record.kind, record.text, record.context.time], [RECORD_KIND.HAND, '72o f', '16:15']);
    assert.deepEqual(countHands(saved.data.tournament.records), { all: 27, recorded: 10, notRecorded: 17, complete: 8, toComplete: 2 });
    assert.equal(modelOf(saved, 27).resultRow.text, 'Hero folds before the flop');
    const left = leaveQuickInput(pressInputKey(openRecordInput(openDetail(25), 25), 'A', null, NOW), NOW);
    assert.deepEqual([recordOf(left, 25).kind, recordOf(left, 25).isDraft], [RECORD_KIND.HAND, true]);
    assert.deepEqual(countHands(left.data.tournament.records), { all: 27, recorded: 10, notRecorded: 17, complete: 7, toComplete: 3 });
  });

  test('after the end of the tournament, P06 does not open', () => {
    const ended = navigateTo(startFreeSession('ended'), createRoute('P08', 81));
    assert.equal(openRecordInput(ended, 81), ended);
  });

  test('"Edit context" saves the values for this hand only (M4-08-R7, A8)', () => {
    const texts = { ...CONTEXT_TEXTS, levelText: 'l6', smallBlindText: '300', bigBlindText: '600', anteText: '600' };
    const state = saveContextPanel(setContextPosition(openState('P08-X'), 26, 'HJ', texts), 26, texts);
    const record = recordOf(state);
    assert.deepEqual([record.context.level, record.context.blinds, record.context.heroPosition, record.context.playerCount], [
      'L6', { smallBlind: 300, bigBlind: 600, ante: 600 }, 'HJ', 9,
    ]);
    assert.equal(record.startChips, null, 'the App continues to calculate a value that did not change');
    assert.equal(recordOf(state, 27).context.level, 'L5');
    assert.equal(state.data.tournament.heroPosition, 'CO');
    assert.equal(state.handDetail.panel, null);
  });

  test('a new number of players changes the positions; a position that is not at the table goes away', () => {
    const state = setContextPosition(openState('P08-X'), 26, 'CO', { ...CONTEXT_TEXTS, playersText: '6' });
    assert.deepEqual(modelOf(state).panel.positions.map((position) => position.name), ['LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    const small = setContextScope(state, 26, true, { ...CONTEXT_TEXTS, playersText: '3' });
    assert.equal(small.handDetail.panel.position, null);
    const saved = saveContextPanel(state, 26, { ...CONTEXT_TEXTS, playersText: '6' });
    assert.deepEqual([recordOf(saved).context.playerCount, recordOf(saved).context.heroPosition], [6, 'CO']);
    assert.equal(recordOf(saved, 27).context.playerCount, 9);
  });

  test('a wrong value of the context keeps the panel open with the typed values', () => {
    for (const wrong of [{ levelText: 'Level 5' }, { bigBlindText: '0' }, { playersText: '11' }, { startChipsText: '23k' }]) {
      const state = saveContextPanel(openState('P08-X'), 26, { ...CONTEXT_TEXTS, ...wrong });
      assert.equal(state.handDetail.panel.hasError, true, JSON.stringify(wrong));
      assert.equal(state.handDetail.panel[Object.keys(wrong)[0]], Object.values(wrong)[0]);
      assert.deepEqual([recordOf(state).context.level, recordOf(state).startChips], ['L5', undefined]);
    }
  });

  test('"This hand only" and "This hand and the start chips of later hands" (L7, M4-08-R12, A14)', () => {
    const texts = { ...CONTEXT_TEXTS, startChipsText: '23,500' };
    const thisHand = saveContextPanel(openState('P08-X'), 26, texts);
    const chipsAfter = (state) => [startChipsOf(state.data.tournament, 26), startChipsOf(state.data.tournament, 27), balanceOf(state.data.tournament).chips];
    assert.deepEqual(chipsAfter(thisHand), [23500, 24400, 24400]);
    assert.equal(modelOf(thisHand).startChipsText, '23,500 (59BB)');
    const again = openContextPanel(thisHand, 26);
    assert.equal(modelOf(again).panel.startChips.sourceText, 'You typed this value.');
    const later = saveContextPanel(setContextScope(again, 26, true, texts), 26, texts);
    assert.deepEqual(chipsAfter(later), [23500, 24700, 24700]);
    assert.equal(openContextPanel(later, 26).handDetail.panel.appliesToLater, true, 'the panel shows the option of the player again');
    assert.deepEqual(recordOf(later, 27).context, recordOf(thisHand, 27).context, 'only the start chips of the later hands change');
  });

  test('the player can leave the start chips empty: P08 shows "—" (M4-08-A13)', () => {
    const saved = saveContextPanel(setContextScope(openState('P08-X'), 26, true, CONTEXT_TEXTS), 26, { ...CONTEXT_TEXTS, startChipsText: ' ' });
    assert.deepEqual(recordOf(saved).startChips, { chips: null, appliesToLater: false }, 'an empty value applies to this hand only');
    assert.equal(modelOf(saved).startChipsText, '—');
    assert.equal(startChipsOf(saved.data.tournament, 27), 24400);
    const again = modelOf(openContextPanel(saved, 26)).panel.startChips;
    assert.deepEqual([again.text, again.sourceText], ['', 'You left this value empty.']);
  });

  test('the highlighted Level of a past hand opens "Edit context"; after "Save" it is a fact', () => {
    const opened = openContextPanel(openState('P08-I'), 29);
    assert.equal(modelOf(opened).panel.positions.some((position) => position.isSelected), false);
    const texts = { ...CONTEXT_TEXTS, levelText: 'L3', smallBlindText: '100', bigBlindText: '200', anteText: '200', startChipsText: '21,400' };
    const model = modelOf(saveContextPanel(opened, 29, texts));
    assert.equal(model.context.isUnsure, false);
    assert.equal(model.hasLegend, false);
  });

  test('"Edit" of the result: a typed net replaces the calculated net and changes the balance (M4-12-R7, A21)', () => {
    const opened = openResultPanel(openState('P08-R'), 26);
    assert.deepEqual([opened.handDetail.panel.outcome, opened.handDetail.panel.netText], ['won', '+1,200']);
    const wrong = saveResultPanel(opened, 26, 'six');
    assert.deepEqual([wrong.handDetail.panel.hasError, wrong.handDetail.panel.netText], [true, 'six']);
    const saved = saveResultPanel(wrong, 26, '1000');
    assert.deepEqual([modelOf(saved).header.title, modelOf(saved).header.changeText], ['WIN', '+1,000 (+2.5BB)']);
    assert.equal(modelOf(saved).chipsBlock.note, 'Calculated: +1,200 (+3BB)');
    assert.equal(balanceOf(saved.data.tournament).chips, 24200, 'the balance decreases by 200');
    const calculated = saveResultPanel(openResultPanel(saved, 26), 26, '');
    assert.deepEqual([recordOf(calculated).edits.net, modelOf(calculated).header.changeText], [null, '+1,200 (+3BB)']);
    const same = saveResultPanel(openResultPanel(saved, 26), 26, '1,200');
    assert.equal(recordOf(same).edits.net, null, 'the calculated net is not a net of the player');
  });

  test('the player can change a win that the App gave: the App calculates the net of the new result (M4-12-R7, R10, R15)', () => {
    const lose = setPanelOutcome(openResultPanel(openState('P08-R'), 26), 26, 'lost', '+1,200');
    const { panel } = modelOf(lose);
    assert.deepEqual([panel.netText, panel.conversionText, panel.calculatedText], ['-800', '-2BB (BB 400)', 'Calculated: -800 (-2BB)']);
    const calculated = saveResultPanel(lose, 26, '-800');
    assert.deepEqual([modelOf(calculated).header.title, modelOf(calculated).header.changeText], ['LOSE', '-800 (-2BB)']);
    assert.deepEqual([recordOf(calculated).edits.net, balanceOf(calculated.data.tournament).chips], [null, 22400]);
    const saved = saveResultPanel(lose, 26, '1,000');
    assert.deepEqual([modelOf(saved).header.title, modelOf(saved).header.changeText, modelOf(saved).resultRow.text], ['LOSE', '-1,000 (-2.5BB)', 'Hero lost']);
    // A split pot can have the two signs, and its status stays "Win" (M4-12-R17).
    const split = saveResultPanel(setPanelOutcome(lose, 26, 'split', ''), 26, '-100');
    assert.deepEqual([modelOf(split).header.title, modelOf(split).header.changeText], ['WIN', '-100 (-0.3BB)']);
  });

  test('a new result with no typed net gives the calculation of the App for each result (M4-12-R7, R10, R17)', () => {
    const cases = [
      ['P08-R', 26, 'split', 'WIN', '+200 (+0.5BB)'],
      ['P08-A', 19, 'split', 'WIN', '+500 (+1.3BB)'],
      ['P08-A', 19, 'lost', 'LOSE', '-5,200 (-13BB)'],
      ['P08-M', 10, 'won', 'WIN', '+4,900 (+24.5BB)'],
      ['P08-AB', 23, 'split', 'WIN', '+300 (+0.8BB)'],
      ['P08-AB', 23, 'won', 'WIN', '+1,800 (+4.5BB)'],
    ];
    for (const [stateId, recordId, outcome, title, changeText] of cases) {
      const saved = saveNewResult(openState(stateId), recordId, outcome);
      const { header, chipsBlock } = modelOf(saved);
      assert.deepEqual([header.title, header.changeText, chipsBlock.note], [title, changeText, null], `hand ${recordId}: ${outcome}`);
      assert.equal(recordOf(saved).edits.net, null, `hand ${recordId}: no net of the player`);
    }
  });

  test('a net that the player typed stays: "Win" and "Lose" give its sign (P08-Z)', () => {
    const opened = openResultPanel(openState('P08-R'), 26);
    const typed = setPanelOutcome(opened, 26, 'lost', '1200');
    assert.equal(typed.handDetail.panel.netText, '-1,200', 'also with the number that the App calculated before');
    const back = setPanelOutcome(setPanelOutcome(typed, 26, 'won', '-1,200'), 26, 'lost', '+1,200');
    assert.equal(back.handDetail.panel.netText, '-1,200');
    const kept = saveResultPanel(back, 26, '-1,200');
    assert.equal(recordOf(kept).edits.net, -1200);
    const again = setPanelOutcome(openResultPanel(kept, 26), 26, 'won', '-1,200');
    assert.equal(again.handDetail.panel.netText, '+1,200', 'a net of an earlier "Save" is also a net of the player');
    const emptied = setPanelOutcome(openResultPanel(kept, 26), 26, 'split', '');
    assert.equal(emptied.handDetail.panel.netText, '+200', 'an empty box gives the calculation back to the App');
    const wrong = setPanelOutcome(saveResultPanel(opened, 26, 'six'), 26, 'lost', 'six');
    assert.equal(wrong.handDetail.panel.netText, 'six');
  });

  test('if the App cannot calculate the net of the new result, the box is empty and the hand is pending (M4-12-R8, R10)', () => {
    const fold = openState('P08-T');
    const won = setPanelOutcome(openResultPanel(fold, 25), 25, 'won', '-800');
    assert.deepEqual([modelOf(won).panel.netText, modelOf(won).panel.calculatedText], ['', null]);
    const saved = saveResultPanel(won, 25, '');
    assert.deepEqual([modelOf(saved).header.title, modelOf(saved).header.states.at(-1).value], ['PENDING', 'Pending: amount']);
    const typed = saveResultPanel(openResultPanel(saved, 25), 25, '1600');
    assert.deepEqual([modelOf(typed).header.title, modelOf(typed).header.changeText], ['WIN', '+1,600 (+4BB)']);
    assert.equal(modelOf(saveNewResult(saved, 25, 'lost')).header.changeText, '-800 (-2BB)');
    // Hand 81 of the ended tournament has a net and no amounts.
    const ended = navigateTo(startFreeSession('ended'), createRoute('P08', 81));
    assert.equal(setPanelOutcome(openResultPanel(ended, 81), 81, 'lost', '+298,000').handDetail.panel.netText, '');
    assert.equal(modelOf(saveNewResult(ended, 81, 'lost')).header.title, 'PENDING');
    assert.equal(modelOf(saveNewResult(ended, 81, 'won')).header.changeText, modelOf(ended).header.changeText);
  });

  test('before the parse, the panel does not show the result and the net of the hand (P08-AA)', () => {
    const opened = openResultPanel(openState('P08-AA'), 26);
    assert.deepEqual([opened.handDetail.panel.outcome, opened.handDetail.panel.netText], [null, '']);
    assert.equal(setPanelOutcome(opened, 26, 'won', '').handDetail.panel.netText, '');
  });

  test('the net of a pending hand also gives its missing result', () => {
    const saved = saveResultPanel(openResultPanel(openDraft26(), 26), 26, '-1000');
    assert.deepEqual([recordOf(saved).edits.result, recordOf(saved).isDraft, modelOf(saved).header.title], ['lost', false, 'LOSE']);
    const settled = saveNet(openState('P08-J'), 15, '-9750');
    assert.equal(modelOf(settled).chipsBlock.needsCheck, null);
    assert.equal(modelOf(settled).header.changeText, '-9,750 (-32.5BB)');
    const wrong = saveNet(openState('P08-J'), 15, 'six');
    assert.deepEqual([wrong.handDetail.hasNetError, wrong.handDetail.netText], [true, 'six']);
  });

  test('the box of the net result uses a keyboard with a minus sign (Safari on iOS)', () => {
    // The number pads of Safari on iOS have no minus sign, so a loss cannot be typed with them.
    const keyboardsWithNoMinusSign = ['numeric', 'decimal', 'tel', 'none'];
    assert.equal(NET_INPUT_MODE, 'text');
    assert.equal(keyboardsWithNoMinusSign.includes(NET_INPUT_MODE), false);
  });

  test('a result of the player that agrees with the system decision has no mark (M4-12-R10)', () => {
    const opened = openResultPanel(openState('P08-M'), 10);
    assert.equal(opened.handDetail.panel.outcome, 'lost');
    const won = modelOf(saveResultPanel(setPanelOutcome(opened, 10, 'won', ''), 10, ''));
    assert.deepEqual(won.playerResultRow, { text: 'Hero won', differs: false, hint: null });
  });

  test('the tag panel: the four stars save at once (M4-10-R3); two tags show their number (P2-Q58)', () => {
    const opened = openTagPanel(openState('P08-A'), 19);
    const { panel } = modelOf(opened);
    assert.equal(panel.title, 'Tags - hand 19');
    assert.deepEqual(panel.rows.map((row) => [row.label, row.isSelected]), [
      ['Key hand', false], ['Turning point', true], ['Question', false], ['Review later', false],
    ]);
    const starred = toggleRecordTag(opened, 19, 'keyHand');
    assert.deepEqual(recordOf(starred).tags, ['keyHand', 'turningPoint']);
    assert.deepEqual([modelOf(starred).tags.text, modelOf(starred).tags.colors], ['Tags 2', ['gold', 'orange']]);
    assert.equal(starred.handDetail.panel.kind, PANEL_KIND.TAGS, 'the panel stays open');
    assert.deepEqual(recordOf(toggleRecordTag(starred, 19, 'turningPoint')).tags, ['keyHand']);
  });

  test('"Stop completing" and "Retry"', () => {
    const stopped = stopCompleting(openDraft26(), 26);
    assert.equal(recordOf(stopped).isDraft, false);
    assert.equal(recordOf(stopped).text, 'AKo r2.5bb BB c');
    assert.equal(countHands(stopped.data.tournament.records).toComplete, 2);
    assert.deepEqual(modelOf(stopped).missing.rows.length, 1, 'the content does not change (M4-10-R10)');
    assert.equal(modelOf(stopped).missing.canStopCompleting, false);
    assert.equal(modelOf(stopped).buttons.first.text, 'Edit text', 'only a Draft and a hand that is not recorded have "Complete"');
    const retried = retryParse(openState('P08-H'), 20);
    assert.equal(modelOf(retried).content, DETAIL_CONTENT.RECORD);
  });

  test('"Delete" needs the confirmation; then P09 shows, and the later numbers move down (M4-10-R17, R18)', () => {
    const dialog = openDeleteDialog(openDraft26(), 26);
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

  test('a state from the browser with a panel that is not valid is not used', () => {
    const state = JSON.parse(JSON.stringify(openState('P08-F')));
    assert.equal(isValidAppState(state), true);
    assert.equal(isValidAppState({ ...state, handDetail: { ...state.handDetail, panel: { kind: 'action', fieldId: 'flop-0' } } }), false);
    assert.equal(isValidAppState({ ...state, handDetail: { recordId: 'x' } }), false);
    const result = { kind: 'result', outcome: 'won', netText: '+1,000', hasError: false };
    assert.equal(isValidAppState({ ...state, handDetail: { ...state.handDetail, panel: result } }), false);
    assert.equal(isValidAppState({ ...state, handDetail: { ...state.handDetail, panel: { ...result, isNetTyped: true } } }), true);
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
