import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { checkNickname, NICKNAME_CHECK } from '../js/account.js';
import { buildAccountModel } from '../js/account-model.js';
import { closeNicknameEdit, openNicknameEdit, saveNickname, selectAccountSegment, signIn, signUp } from '../js/account-state.js';
import { APP_EVENT } from '../js/app-events.js';
import {
  currentPageRoute, goBack, isRouteAvailable, isValidAppState, navigateTo, openListedState, registerTap, setCondition,
  startFreeSession, tickAppState,
} from '../js/app-state.js';
import { buildChipNoticeModel } from '../js/chips-model.js';
import { endTournamentFromQuestion, reBuy } from '../js/chips-state.js';
import { CONDITION_ID, NETWORK, SIGN_IN } from '../js/conditions.js';
import { createRoute } from '../js/navigation.js';
import {
  ACCOUNT_ERROR, ACCOUNT_SEGMENT, createInfoPanel, isValidPartOneViews, PANEL_KIND, PERIOD_OPTION,
} from '../js/part1-views.js';
import { leaveResultCard } from '../js/post-tournament-state.js';
import { currentInputOf } from '../js/quick-input.js';
import { continueHand, leaveQuickInput, pressInputKey, tapFold } from '../js/quick-input-state.js';
import { activeTournament, SITUATION_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import {
  closeDeleteDialog, closePanel, confirmDelete, deleteBuyInOfPanel, endWithoutPrize, endWithPrize, leaveNewTournament,
  openAddBuyIn, openAgain, openBuyIn, openDeleteDialog, openEdit, openEndPanel, openMoneyPanel, openPrizePanel,
  routeTournament, saveBuyIn, saveEdit, savePrize, saveReBuyAmount, selectAnteType, selectCurrency, selectPanelResult, startTournament, toggleCurrencyList,
} from '../js/tournament-info-state.js';
import { buildTournamentInfoModel, defaultNewForm, editFormOf } from '../js/tournament-info-model.js';
import {
  applyPeriod, cancelSecondTournament, endAndStartNew, openPeriodSheet, openTournament, selectPeriodOption, tapNewTournament,
} from '../js/tournament-list-state.js';
import { buildTournamentListModel } from '../js/tournament-list-model.js';
import { allTournaments, endedTournaments, findTournament, TOURNAMENT_RESULT } from '../js/tournaments.js';

const NOW = Date.UTC(2026, 11, 2, 6, 0);
const SAMPLE_ID = 'tournament-2026-11-28';
const SAMPLE_ROUTE = createRoute('P03', SAMPLE_ID);

function pageOf(state) {
  return currentPageRoute(state).page;
}

function routeOf(state) {
  const route = currentPageRoute(state);
  return route.param === null ? route.page : `${route.page}/${route.param}`;
}

function infoModel(state) {
  return buildTournamentInfoModel({
    data: state.data,
    tournament: routeTournament(state),
    isNew: currentPageRoute(state).param === 'new',
    view: state.tournamentInfoView,
    today: '2026-12-02',
  });
}

function onSample(situationId) {
  return navigateTo(startFreeSession(situationId), SAMPLE_ROUTE);
}

/** Types one key of the poker keyboard at the end of the text. */
function pressKey(state, keyId) {
  const caret = currentInputOf(state.data.tournament).text.length;
  return pressInputKey(state, keyId, { start: caret, end: caret }, NOW);
}

const EMPTY_FORM = Object.freeze({ name: '', date: '', currency: 'USD', buyIn: '', startChips: '' });

describe('P01: sign-up and sign-in (M10-01, M10-02)', () => {
  test('the nickname rule of the drafts, and the nicknames of the sample friends are taken (M10-03-R2, R3)', () => {
    assert.equal(checkNickname('Jay2'), NICKNAME_CHECK.VALID);
    assert.equal(checkNickname('J'), NICKNAME_CHECK.NOT_VALID);
    assert.equal(checkNickname('Jay MTT'), NICKNAME_CHECK.NOT_VALID);
    assert.equal(checkNickname('A'.repeat(17)), NICKNAME_CHECK.NOT_VALID);
    assert.equal(checkNickname('leo88'), NICKNAME_CHECK.TAKEN);
    assert.equal(checkNickname('Jay', { ownNickname: 'Jay' }), NICKNAME_CHECK.VALID);
  });

  test('a new player sees the sign-up; after the sign-up, P02 shows with no tournament (P01-A, P02-B, M10-01-R3)', () => {
    const start = startFreeSession(SITUATION_ID.NEW_PLAYER);
    assert.equal(pageOf(start), 'P01');
    assert.equal(buildAccountModel({ account: null, view: null, isNetworkOn: true }).kind, 'signUp');
    const signedUp = signUp(start, ' Jay2 ');
    assert.deepEqual(signedUp.data.account, { nickname: 'Jay2' });
    assert.deepEqual(signedUp.trail, [createRoute('P02')]);
    assert.equal(buildTournamentListModel({ data: signedUp.data, view: null }).empty.title, 'No tournaments');
  });

  test('A4 of M10-01 and A3 of M10-03: a wrong or a taken nickname makes no account and shows the message', () => {
    const start = startFreeSession(SITUATION_ID.NEW_PLAYER);
    const empty = signUp(start, '');
    assert.equal(empty.data.account, null);
    assert.equal(empty.accountView.error, ACCOUNT_ERROR.NOT_VALID);
    const taken = signUp(start, 'Mika');
    assert.equal(taken.accountView.error, ACCOUNT_ERROR.TAKEN);
    assert.equal(buildAccountModel({ account: null, view: taken.accountView, isNetworkOn: true }).nickname.errorText,
      'This nickname is taken. Use a different one.');
  });

  test('P01-F: without a network, "Sign up" is not available and makes no account (M10-01-R4)', () => {
    const offline = setCondition(startFreeSession(SITUATION_ID.NEW_PLAYER), CONDITION_ID.NETWORK, NETWORK.OFF);
    const model = buildAccountModel({ account: null, view: null, isNetworkOn: false });
    assert.equal(model.mainButton.isDisabled, true);
    assert.equal(model.offline.line, 'Sign-up and sign-in need a network.');
    assert.equal(signUp(offline, 'Jay2'), offline);
  });

  test('P01-C: with the condition "Sign-in: Fails", the sign-in shows "Sign-in failed"; else P02 shows', () => {
    const start = selectAccountSegment(startFreeSession(SITUATION_ID.NEW_PLAYER), ACCOUNT_SEGMENT.SIGN_IN, '');
    const failed = signIn(setCondition(start, CONDITION_ID.SIGN_IN, SIGN_IN.FAILS));
    assert.equal(failed.accountView.error, ACCOUNT_ERROR.SIGN_IN_FAILED);
    assert.equal(buildAccountModel({ account: null, view: failed.accountView, isNetworkOn: true }).notice.title, 'Sign-in failed');
    const signedIn = signIn(start);
    assert.deepEqual(signedIn.data.account, { nickname: 'Jay' });
    assert.equal(pageOf(signedIn), 'P02');
  });
});

describe('P01: the profile and the edit of the nickname (M10-03)', () => {
  const profile = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P01'));

  test('P01-B shows the nickname; "Edit" opens the box with the nickname now (P01-D)', () => {
    assert.equal(buildAccountModel({ account: profile.data.account, view: null, isNetworkOn: true }).nickname, 'Jay');
    const editing = openNicknameEdit(profile);
    assert.equal(editing.accountView.editText, 'Jay');
    assert.equal(buildAccountModel({ account: profile.data.account, view: editing.accountView, isNetworkOn: true }).kind, 'edit');
  });

  test('A1: the new nickname "JayMTT" is saved; "Cancel" changes nothing', () => {
    const editing = openNicknameEdit(profile);
    assert.equal(saveNickname(editing, 'JayMTT').data.account.nickname, 'JayMTT');
    assert.equal(saveNickname(editing, 'JayMTT').accountView, null);
    assert.equal(closeNicknameEdit(editing).data.account.nickname, 'Jay');
  });

  test('P01-E: a taken nickname is not saved, and "Save" waits for a different text', () => {
    const rejected = saveNickname(openNicknameEdit(profile), 'Leo88');
    assert.equal(rejected.data.account.nickname, 'Jay');
    assert.deepEqual([rejected.accountView.editError, rejected.accountView.rejectedText], [ACCOUNT_ERROR.TAKEN, 'Leo88']);
  });

  test('A5: without a network, the nickname does not change', () => {
    const offline = setCondition(openNicknameEdit(profile), CONDITION_ID.NETWORK, NETWORK.OFF);
    const saved = saveNickname(offline, 'JayMTT');
    assert.equal(saved.data.account.nickname, 'Jay');
    assert.equal(saved.accountView.editError, ACCOUNT_ERROR.NO_NETWORK);
  });
});

describe('P02: the tournament list (M1-01-R6 to R8, M1-04)', () => {
  test('P02-A: the card "In progress", the summary, and the ended tournaments with the amounts and the currency', () => {
    const model = buildTournamentListModel({ data: startFreeSession(SITUATION_ID.IN_PROGRESS).data, view: null });
    assert.deepEqual([model.inProgress.name, model.inProgress.detail, model.inProgress.hands],
      ['2026-11-28 MTT NLH', 'NLH MTT · L5 · 200/400/400', '27 hands']);
    assert.deepEqual(model.summary.counts.map((cell) => cell.value), ['13', '3', '23%', '8%', '0%']);
    assert.deepEqual(model.summary.currencies.map((group) => group.header), ['USD · 12 tournaments', 'EUR · 1 tournament']);
    assert.deepEqual(model.summary.currencies[0].cells.map((cell) => cell.value), ['USD 7,300', 'USD 8,650', 'USD +1,350', '+18.5%']);
    assert.equal(model.summary.notCountedText, '1 tournament not counted');
    assert.deepEqual(model.ended.rows[0], {
      id: 'past-2026-11-24-1', name: '2026-11-24 MTT NLH', detail: 'Buy-in USD 500 · Prize not recorded', net: 'Unknown',
    });
    assert.equal(model.ended.rows.length, 14);
    assert.equal(model.newTournament.isMain, false);
  });

  test('the period changes only the summary (P02-C, P02-D, M1-04-R10)', () => {
    const start = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P02'));
    const sheet = selectPeriodOption(openPeriodSheet(start), PERIOD_OPTION.RANGE, { fromText: '', toText: '' });
    assert.equal(sheet.tournamentListView.sheet.option, PERIOD_OPTION.RANGE);
    const wrong = applyPeriod(sheet, { fromText: '2026-11-30', toText: '2026-11-01' });
    assert.equal(wrong.tournamentListView.sheet.hasError, true);
    const applied = applyPeriod(sheet, { fromText: '2026-11-01', toText: '2026-11-30' });
    const model = buildTournamentListModel({ data: applied.data, view: applied.tournamentListView });
    assert.equal(model.summary.periodText, '2026-11-01 – 2026-11-30');
    assert.deepEqual(model.summary.counts.map((cell) => cell.value), ['5', '2', '40%', '20%', '0%']);
    assert.equal(model.ended.rows.length, 14);
    const all = applyPeriod(selectPeriodOption(openPeriodSheet(applied), PERIOD_OPTION.ALL, { fromText: '', toText: '' }), {});
    assert.equal(all.tournamentListView.period, null);
  });

  test('the period stays when the player opens a different page and comes back', () => {
    const start = navigateTo(startFreeSession(SITUATION_ID.ENDED), createRoute('P02'));
    const applied = applyPeriod(selectPeriodOption(openPeriodSheet(start), PERIOD_OPTION.RANGE, {}), { fromText: '2026-11-01', toText: '2026-11-30' });
    const back = goBack(openTournament(applied, SAMPLE_ID));
    assert.deepEqual(back.tournamentListView.period, { from: '2026-11-01', to: '2026-11-30' });
  });

  test('P02-F: with a tournament in progress, "+ New tournament" asks first; "Cancel" changes nothing (A5)', () => {
    const start = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P02'));
    const asked = tapNewTournament(start);
    assert.equal(pageOf(asked), 'P02');
    const model = buildTournamentListModel({ data: asked.data, view: asked.tournamentListView });
    assert.equal(model.dialog.question, 'End “2026-11-28 MTT NLH”?');
    const cancelled = cancelSecondTournament(asked);
    assert.equal(cancelled.tournamentListView.isSecondDialogOpen, false);
    assert.equal(activeTournament(cancelled.data).id, SAMPLE_ID);
  });

  test('"End it and start a new one": the end panel, then the new tournament (P1-Q31)', () => {
    const start = { ...startFreeSession(SITUATION_ID.IN_PROGRESS), trail: [createRoute('P02')] };
    const panel = endAndStartNew(tapNewTournament(start));
    assert.equal(routeOf(panel), `P03/${SAMPLE_ID}`);
    assert.equal(panel.tournamentInfoView.panel.kind, PANEL_KIND.END);
    const withResult = selectPanelResult(panel, TOURNAMENT_RESULT.FINAL_TABLE, '2400');
    const ended = endWithPrize(withResult, '2400', NOW);
    assert.equal(routeOf(ended), 'P03/new');
    assert.deepEqual(ended.trail.slice(-2).map((route) => route.page), ['P02', 'P03']);
    assert.equal(ended.trail.some((route) => route.param === SAMPLE_ID), false);
    const sample = findTournament(ended.data, SAMPLE_ID);
    assert.deepEqual([sample.status, sample.prize, sample.result], ['ended', 2400, TOURNAMENT_RESULT.FINAL_TABLE]);
  });

  test('a row of "Ended" and the card "In progress" open P03 of the tournament', () => {
    const start = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P02'));
    assert.equal(routeOf(openTournament(start, 'past-2026-11-16-3')), 'P03/past-2026-11-16-3');
    assert.equal(routeOf(openTournament(start, SAMPLE_ID)), `P03/${SAMPLE_ID}`);
    assert.equal(openTournament(start, 'unknown'), start);
  });
});

describe('P03-A: the new tournament (T01)', () => {
  const list = navigateTo(startFreeSession(SITUATION_ID.ENDED), createRoute('P02'));
  const form = tapNewTournament(list);

  test('"+ New tournament" opens P03-A with the default values (M1-01-R2, M1-02-R7)', () => {
    assert.equal(routeOf(form), 'P03/new');
    assert.equal(isRouteAvailable(form, createRoute('P03', 'new')), true);
    assert.deepEqual(defaultNewForm(form.data, '2026-12-02'),
      { name: '2026-12-02 MTT NLH', date: '2026-12-02', currency: 'USD', buyIn: '', startChips: '', anteType: 'bbAnte' });
    const model = infoModel(form);
    assert.equal(model.kind, 'new');
    assert.equal(model.fields.game.text, 'NLH MTT');
  });

  test('"Start tournament" makes the tournament in progress and shows P06; P06 goes back to P03 (M1-01-R3)', () => {
    const started = startTournament(form, { ...EMPTY_FORM, name: '2026-12-02 MTT NLH', date: '2026-12-02' }, NOW);
    assert.equal(pageOf(started), 'P06');
    const tournament = activeTournament(started.data);
    assert.deepEqual(started.trail, [createRoute('P02'), createRoute('P03', tournament.id), createRoute('P06')]);
    assert.deepEqual([tournament.name, tournament.status, tournament.buyIns], ['2026-12-02 MTT NLH', 'inProgress', []]);
    assert.equal(allTournaments(started.data).length, 16);
  });

  test('a value that is not valid shows its message and makes no tournament', () => {
    const wrong = startTournament(form, { ...EMPTY_FORM, buyIn: '-500' }, NOW);
    assert.equal(routeOf(wrong), 'P03/new');
    assert.deepEqual(wrong.tournamentInfoView.formErrors, ['buyIn']);
    assert.equal(infoModel(wrong).fields.buyIn.errorText, 'Type an amount of 0 or more. The App did not save it.');
    assert.equal(infoModel(wrong).fields.buyIn.text, '-500');
  });

  test('the currency list opens and selects a currency; the typed texts stay', () => {
    const opened = toggleCurrencyList(form, { ...EMPTY_FORM, buyIn: '50' });
    assert.equal(opened.tournamentInfoView.isCurrencyListOpen, true);
    const selected = selectCurrency(opened, 'EUR', { ...EMPTY_FORM, buyIn: '500' });
    assert.deepEqual([selected.tournamentInfoView.form.currency, selected.tournamentInfoView.form.buyIn], ['EUR', '500']);
    assert.equal(selected.tournamentInfoView.isCurrencyListOpen, false);
  });

  test('the back control makes no tournament and reports the event that stops T01', () => {
    const left = leaveNewTournament(form, NOW);
    assert.equal(pageOf(left), 'P02');
    assert.equal(allTournaments(left.data).length, 15);
  });

  test('with a tournament in progress, "Start tournament" makes no second tournament (M1-01-R6)', () => {
    const inProgress = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P03', 'new'));
    assert.equal(startTournament(inProgress, EMPTY_FORM, NOW), inProgress);
  });
});

describe('P03: a tournament in progress and an ended tournament', () => {
  const rowTexts = (rows) => rows.map((row) => `${row.label}: ${row.value}`);

  test('P03-K: the current hand, the section "Review", the history, the basic record, and the controls (M1-01-R17 to R21)', () => {
    const model = infoModel(onSample(SITUATION_ID.IN_PROGRESS));
    assert.deepEqual(model.currentHand, { title: 'Hand 28', isDraft: false, text: '', continueText: 'Continue' });
    assert.deepEqual(model.review.rows, [
      { label: 'Stage review', value: 'L4 to now', control: 'stage-review' },
      { label: 'Tournament review', value: 'after the end', control: null, isUnavailable: true },
      { label: 'Result card', value: 'after the end', control: null, isUnavailable: true },
    ]);
    assert.deepEqual(model.historyRow, { label: 'History', value: '27 hands', control: 'history' });
    assert.deepEqual(rowTexts(model.basicRows), [
      'Date - Game: 2026-11-28 - NLH MTT', 'Status: In progress', 'Start time: 14:00', 'Entries: 412',
      'Starting chips: 20,000 (200BB)', 'Ante type: BB Ante', 'Buy-ins: USD 1,000',
    ]);
    assert.equal(model.financial, null);
    assert.deepEqual([model.actions.main.label, model.actions.link.label], ['End tournament', 'Delete tournament']);
  });

  test('P03-J: after the exit from the quick input page, the row shows the Draft; "Continue" opens it again (M1-01-A16, A17)', () => {
    const typed = ['A', 'K', 'o', 'space', 'r', '2', '.', '5', 'bb'];
    const page = startFreeSession(SITUATION_ID.IN_PROGRESS);
    const state = openListedState(findListedState('P03-J'));
    assert.deepEqual(infoModel(state).currentHand, { title: 'Hand 28', isDraft: true, text: 'AKo r2.5bb', continueText: 'Continue' });
    assert.equal(infoModel(state).historyRow.value, '28 hands');
    const continued = continueHand(state, NOW);
    assert.deepEqual([pageOf(continued), currentInputOf(continued.data.tournament).text], ['P06', 'AKo r2.5bb']);
    const left = leaveQuickInput(typed.reduce(pressKey, page), NOW);
    assert.deepEqual([routeOf(left), infoModel(left).currentHand.isDraft], [`P03/${SAMPLE_ID}`, true]);
  });

  test('P03-O: the entries to P18 and P19, the result, and the financial summary of an ended tournament (M1-01-R16, R18)', () => {
    const model = infoModel(onSample(SITUATION_ID.ENDED));
    assert.equal(model.currentHand, null);
    assert.deepEqual(model.review.rows.map((row) => [row.label, row.control]), [['Tournament review', 'review'], ['Result card', 'result-card']]);
    assert.equal(model.historyRow.value, '87 hands');
    assert.deepEqual(rowTexts(model.basicRows).slice(-3), ['Buy-ins: USD 1,000', 'Result: Final table', 'Prize: USD 2,400']);
    assert.deepEqual(model.financial.cells.map((cell) => cell.value), ['USD 1,000', 'USD 2,400', 'USD +1,400']);
    assert.deepEqual([model.actions.main.label, model.actions.link.label], ['Open again', 'Delete tournament']);
  });

  test('the history of a tournament that the App pages do not use has no control', () => {
    const past = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P03', 'past-2026-11-16-3'));
    assert.equal(infoModel(past).historyRow.control, null);
  });

  test('P03-L: the row "Buy-ins" opens the Buy-ins, the prize, and the financial summary; their panels go back to it', () => {
    const money = openMoneyPanel(onSample(SITUATION_ID.IN_PROGRESS));
    const { panel } = infoModel(money);
    assert.equal(panel.title, 'Buy-ins and prize');
    assert.deepEqual(rowTexts(panel.buyIns.rows), ['Buy-in 1 - 14:02: USD 500', 'Buy-in 2 - 14:05: USD 500']);
    assert.deepEqual([panel.prizeRow.value, panel.financial.cells.map((cell) => cell.value)], ['Not recorded', ['USD 1,000', 'Not recorded', 'Unknown']]);
    const isMoneyShown = (state) => state.tournamentInfoView.panel?.kind === PANEL_KIND.MONEY;
    assert.equal(isMoneyShown(saveBuyIn(openBuyIn(money, 1, '500'), '300', NOW)), true);
    assert.equal(isMoneyShown(deleteBuyInOfPanel(openBuyIn(money, 1, '500'))), true);
    assert.equal(isMoneyShown(closePanel(openAddBuyIn(money))), true);
    assert.equal(isMoneyShown(savePrize(openPrizePanel(money, ''), '100')), true);
    assert.equal(closePanel(money).tournamentInfoView.panel, null);
    assert.equal(savePrize(openPrizePanel(onSample(SITUATION_ID.ENDED), ''), '100').tournamentInfoView.panel, null);
  });

  test('P03-D: change and delete of a Buy-in; "+ Add a Buy-in" has no delete key', () => {
    const start = onSample(SITUATION_ID.IN_PROGRESS);
    const opened = openBuyIn(start, 1, '500');
    const panel = infoModel(opened).panel;
    assert.deepEqual([panel.title, panel.label, panel.note, panel.deleteText], ['Buy-in 2', 'Amount (USD)', 'Recorded at 14:05', 'Delete this Buy-in']);
    assert.equal(saveBuyIn(opened, 'abc', NOW).tournamentInfoView.panel.hasError, true);
    const changed = saveBuyIn(opened, '300', NOW);
    assert.deepEqual(routeTournament(changed).buyIns.map((buyIn) => buyIn.amount), [500, 300]);
    assert.deepEqual(routeTournament(deleteBuyInOfPanel(opened)).buyIns.map((buyIn) => buyIn.amount), [500]);
    const adding = openAddBuyIn(start);
    assert.deepEqual([infoModel(adding).panel.title, infoModel(adding).panel.deleteText], ['Buy-in 3', null]);
    assert.equal(routeTournament(saveBuyIn(adding, '500', NOW)).buyIns.length, 3);
  });

  test('P03-M: "End tournament" ends the tournament with the prize and the result, and P19 opens (M1-01-R21, A19)', () => {
    const panel = openEndPanel(onSample(SITUATION_ID.IN_PROGRESS));
    const model = infoModel(panel).panel;
    assert.deepEqual(model.results.map((result) => [result.value, result.isSelected]),
      [['No final table', true], ['Final table', false], ['Winner', false]]);
    assert.deepEqual([model.note, model.endNote], ['Type 0 if you got no prize.', 'The clock and the quick input stop.']);
    const ended = endWithPrize(selectPanelResult(panel, TOURNAMENT_RESULT.WINNER, '5000'), '5000', NOW);
    const tournament = findTournament(ended.data, SAMPLE_ID);
    assert.deepEqual([tournament.prize, tournament.result, tournament.status], [5000, 'Winner', 'ended']);
    assert.equal(routeOf(ended), `P19/${SAMPLE_ID}`);
    const usual = findTournament(endWithPrize(panel, '', NOW).data, SAMPLE_ID);
    assert.deepEqual([usual.prize, usual.result], [null, TOURNAMENT_RESULT.NO_FINAL_TABLE]);
    assert.equal(endWithPrize(panel, '-1', NOW).tournamentInfoView.panel.hasError, true);
  });

  test('"Skip" records no prize and no result, and P19 opens; its back control shows P03 of the ended tournament (A19)', () => {
    const skipped = endWithoutPrize(openEndPanel(onSample(SITUATION_ID.IN_PROGRESS)), NOW);
    assert.equal(routeOf(skipped), `P19/${SAMPLE_ID}`);
    const back = leaveResultCard(skipped, NOW);
    assert.equal(routeOf(back), `P03/${SAMPLE_ID}`);
    assert.deepEqual(rowTexts(infoModel(back).basicRows).slice(-2), ['Result: Not recorded', 'Prize: Not recorded']);
    assert.deepEqual(infoModel(openPrizePanel(back, '')).panel.results.map((result) => result.isSelected), [false, false, false]);
    assert.equal(findTournament(savePrize(openPrizePanel(back, ''), '100').data, SAMPLE_ID).result, null);
    assert.equal(isValidAppState(JSON.parse(JSON.stringify(openPrizePanel(back, '')))), true);
  });

  test('after the end, no page and no back control shows the quick input of the tournament (M1-01-R23)', () => {
    const typed = pressKey(startFreeSession(SITUATION_ID.IN_PROGRESS), 'K');
    const ended = endWithoutPrize(endTournamentFromQuestion(typed), NOW);
    const tournament = findTournament(ended.data, SAMPLE_ID);
    assert.deepEqual([tournament.records.length, tournament.records.at(-1).text, tournament.records.at(-1).isDraft], [28, 'K', true]);
    assert.deepEqual(ended.trail.map((route) => route.page), ['P02', 'P03', 'P19']);
    assert.equal(isRouteAvailable(ended, createRoute('P06')), false);
    assert.equal(continueHand(ended, NOW), ended);
    assert.equal(buildTournamentListModel({ data: ended.data, view: null }).inProgress, null);
    assert.deepEqual([ended.data.tournament.endTime !== null, activeTournament(ended.data)], [true, null]);
  });

  test('the close control of the end panel changes nothing (A20)', () => {
    const start = onSample(SITUATION_ID.IN_PROGRESS);
    const closed = closePanel(openEndPanel(start));
    assert.deepEqual([closed.data, closed.trail, closed.tournamentInfoView.panel], [start.data, start.trail, null]);
  });

  test('the prize and the result change later with the same fields (M1-03-R3)', () => {
    const start = onSample(SITUATION_ID.ENDED);
    const opened = openPrizePanel(start, '2,400');
    assert.equal(infoModel(opened).panel.title, 'Prize and result');
    const saved = savePrize(selectPanelResult(opened, TOURNAMENT_RESULT.WINNER, '0'), '0');
    assert.deepEqual([routeTournament(saved).prize, routeTournament(saved).result], [0, 'Winner']);
    const cleared = savePrize(opened, '');
    assert.equal(routeTournament(cleared).prize, null);
    const during = openPrizePanel(onSample(SITUATION_ID.IN_PROGRESS), '');
    assert.deepEqual([infoModel(during).panel.title, infoModel(during).panel.results], ['Prize', []]);
  });

  test('P03-N: the type of the Ante applies to the hands that start after the change (M1-01-R20, A18)', () => {
    const start = onSample(SITUATION_ID.IN_PROGRESS);
    const editing = openEdit(start, editFormOf(routeTournament(start)));
    const { anteType } = infoModel(editing);
    assert.deepEqual(anteType.options.map((option) => [option.label, option.isSelected]), [['BB Ante', true], ['Each player', false]]);
    assert.equal(anteType.notes.at(-1), 'A change applies to the hands that start after it.');
    const selected = selectAnteType(editing, 'eachPlayer', { ...editFormOf(routeTournament(start)), name: 'Main day' });
    assert.deepEqual([selected.tournamentInfoView.form.name, routeTournament(selected).anteType], ['Main day', 'bbAnte']);
    assert.equal(selectAnteType(editing, 'other', EMPTY_FORM), editing);
    const saved = saveEdit(selected, selected.tournamentInfoView.form);
    assert.equal(rowTexts(infoModel(saved).basicRows).includes('Ante type: Each player'), true);
    const next = tapFold(continueHand(saved, NOW), NOW).data.tournament.records;
    assert.deepEqual([next.at(-2).context.anteType, next.at(-1).context.anteType], ['bbAnte', 'eachPlayer']);
  });

  test('P03-N: the edit changes the name, the date, the starting chips, and the currency', () => {
    const start = onSample(SITUATION_ID.ENDED);
    const form = { ...editFormOf(routeTournament(start)), name: 'Main day', currency: 'EUR', startChips: '30,000' };
    const saved = saveEdit(start, form);
    const tournament = routeTournament(saved);
    assert.deepEqual([tournament.name, tournament.currency, tournament.startChips], ['Main day', 'EUR', 30000]);
    assert.equal(saved.tournamentInfoView.isEditing, false);
    assert.deepEqual(saveEdit(start, { ...form, date: '2026-02-30' }).tournamentInfoView.formErrors, ['date']);
  });

  test('"Open again": the tournament is in progress, unless a different tournament is in progress (M1-01-R5, R6)', () => {
    const reopened = openAgain(onSample(SITUATION_ID.ENDED));
    assert.equal(activeTournament(reopened.data).id, SAMPLE_ID);
    // The sample has records but no table: the on-site pages must open (card POKER-71).
    assert.equal(reopened.data.tournament.table.isSet, false);
    assert.equal(reopened.data.tournament.records.length, 87);
    assert.ok(isValidAppState(tickAppState(navigateTo(reopened, createRoute('P06')), Date.now())));
    const busy = navigateTo(startFreeSession(SITUATION_ID.IN_PROGRESS), createRoute('P03', 'past-2026-11-16-3'));
    assert.equal(openAgain(busy), busy);
    const sample = navigateTo(startFreeSession(SITUATION_ID.ENDED), createRoute('P03', 'past-2026-11-16-3'));
    const sampleReopened = openAgain(sample);
    assert.equal(activeTournament(sampleReopened.data).id, 'past-2026-11-16-3');
    assert.equal(findTournament(sampleReopened.data, SAMPLE_ID).status, 'ended');
    assert.equal(isRouteAvailable(sampleReopened, createRoute('P06')), true);
  });

  test('P03-G: the confirmation names the hands; "Delete" removes the tournament and shows P02 (A11, A12)', () => {
    const asked = openDeleteDialog(onSample(SITUATION_ID.ENDED));
    assert.deepEqual(infoModel(asked).deleteDialog.strongLines, ['This deletes the tournament and its 87 hands.', 'You cannot restore them.']);
    assert.equal(findTournament(closeDeleteDialog(asked).data, SAMPLE_ID).id, SAMPLE_ID);
    const deleted = confirmDelete(asked);
    assert.equal(findTournament(deleted.data, SAMPLE_ID), null);
    assert.deepEqual(deleted.trail, [createRoute('P02')]);
    assert.equal(buildTournamentListModel({ data: deleted.data, view: null }).summary.counts[0].value, '13');
  });

  test('a deleted tournament is not available, and the delete of a tournament in progress also works', () => {
    const deleted = confirmDelete(openDeleteDialog(onSample(SITUATION_ID.IN_PROGRESS)));
    assert.equal(activeTournament(deleted.data), null);
    assert.equal(isRouteAvailable(deleted, SAMPLE_ROUTE), false);
    assert.equal(isRouteAvailable(deleted, createRoute('P06')), false);
  });
});

describe('the question "You are out of chips" (P03-E, P03-I, P10-G)', () => {
  test('P03-E: after a bust, the question shows with no result strip and closes to undo the bust', () => {
    const state = openListedState(findListedState('P03-E'));
    const model = buildChipNoticeModel(state.data.tournament, state.chipNotice);
    assert.equal(model.lines, null);
    assert.deepEqual([model.dialog.title, model.dialog.reBuyDetail, model.dialog.keepText],
      ['You are out of chips', 'Adds a Buy-in of USD 500', 'Close this window to undo the bust.']);
  });

  test('"Re-buy" adds a Buy-in of the last amount (M1-02-R6, A6)', () => {
    const state = openListedState(findListedState('P03-E'));
    const rebought = reBuy(registerTap(state, NOW), NOW);
    assert.equal(rebought.data.tournament.buyIns.length, 3);
    assert.equal(rebought.chipNotice.isDialogOpen, false);
  });

  test('P03-I: with no Buy-in, "Re-buy" asks for the amount; "Save" adds it, a wrong amount shows the message', () => {
    const state = openListedState(findListedState('P03-E'));
    const noBuyIn = { ...state, data: { ...state.data, tournament: { ...state.data.tournament, buyIns: [] } } };
    const asking = reBuy(noBuyIn, NOW);
    assert.equal(asking.chipNotice.isAmountOpen, true);
    assert.deepEqual(buildChipNoticeModel(asking.data.tournament, asking.chipNotice).dialog.label, 'Amount (USD)');
    assert.equal(saveReBuyAmount(asking, 'x', NOW).chipNotice.hasAmountError, true);
    const saved = saveReBuyAmount(asking, '300', NOW);
    assert.deepEqual(saved.data.tournament.buyIns.map((buyIn) => buyIn.amount), [300]);
    assert.equal(saved.chipNotice, null);
  });

  test('"End tournament" opens P03 of the tournament in progress with the end panel (M1-01-R12)', () => {
    const state = openListedState(findListedState('P10-G'));
    const opened = endTournamentFromQuestion(state);
    assert.equal(routeOf(opened), `P03/${SAMPLE_ID}`);
    assert.equal(opened.tournamentInfoView.panel.kind, PANEL_KIND.END);
    assert.equal(opened.chipNotice, null);
  });
});

describe('the states of P01, P02, and P03 in the tool "State list"', () => {
  test('the states of the drafts open their pages with states that the browser can keep', () => {
    const ids = ['P01-A', 'P01-C', 'P01-F', 'P01-B', 'P01-D', 'P01-E', 'P02-A', 'P02-B', 'P02-C', 'P02-D', 'P02-E', 'P02-F',
      'P03-A', 'P03-J', 'P03-K', 'P03-L', 'P03-M', 'P03-N', 'P03-O', 'P03-H', 'P03-D', 'P03-E', 'P03-I', 'P03-G'];
    for (const stateId of ids) {
      const state = openListedState(findListedState(stateId));
      assert.equal(isValidAppState(JSON.parse(JSON.stringify(state))), true, stateId);
    }
  });

  test('P02-D and P02-E show the summary of their period with no tournament in progress', () => {
    for (const [stateId, counted] of [['P02-D', '5'], ['P02-E', '0']]) {
      const state = openListedState(findListedState(stateId));
      const model = buildTournamentListModel({ data: state.data, view: state.tournamentListView });
      assert.equal(model.inProgress, null, stateId);
      assert.equal(model.summary.counts[0].value, counted, stateId);
      assert.equal(model.newTournament.isMain, true, stateId);
    }
  });

  test('the page states from the browser storage are examined', () => {
    const valid = { accountView: null, tournamentListView: null, tournamentInfoView: null };
    assert.equal(isValidPartOneViews(valid), true);
    assert.equal(isValidPartOneViews({ ...valid, accountView: { segment: 'other' } }), false);
    assert.equal(isValidPartOneViews({ ...valid, tournamentListView: { period: 'x', sheet: null, isSecondDialogOpen: false } }), false);
    const panel = createInfoPanel(PANEL_KIND.END, { result: 'Maybe' });
    const info = openEndPanel(onSample(SITUATION_ID.IN_PROGRESS)).tournamentInfoView;
    assert.equal(isValidPartOneViews({ ...valid, tournamentInfoView: info }), true);
    assert.equal(isValidPartOneViews({ ...valid, tournamentInfoView: { ...info, panel } }), false);
    assert.equal(isValidPartOneViews({ ...valid, tournamentInfoView: { ...info, panel: { ...panel, result: null } } }), false);
    assert.equal(isValidPartOneViews({ ...valid, tournamentInfoView: { ...info, form: EMPTY_FORM } }), false);
  });
});

describe('the events of T01', () => {
  test('"Start tournament" reports the event with the Buy-in and the starting chips', () => {
    const list = navigateTo(startFreeSession(SITUATION_ID.ENDED), createRoute('P02'));
    assert.equal(APP_EVENT.TOURNAMENT_STARTED, 'tournamentStarted');
    const started = startTournament(tapNewTournament(list), { ...EMPTY_FORM, buyIn: '500', startChips: '20000' }, NOW);
    const tournament = activeTournament(started.data);
    assert.deepEqual(tournament.buyIns.map((buyIn) => buyIn.amount), [500]);
    assert.equal(tournament.chipSnapshots[0].isStartingChips, true);
    assert.equal(endedTournaments(started.data).length, 15);
  });
});
