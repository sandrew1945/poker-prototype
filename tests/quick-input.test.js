import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import {
  createInitialAppState, currentPageRoute, goBack, navigateTo, openHandList, openListedState, openLiveMain,
  recoverAfterReload, setCondition, startFreeSession, tickAppState,
} from '../js/app-state.js';
import { balanceOf } from '../js/chip-balance.js';
import { buildChipNoticeModel } from '../js/chips-model.js';
import { endTournamentFromQuestion, pressChipsKey, reBuyFromStrip, saveSnapshot } from '../js/chips-state.js';
import { CONDITION_ID, NETWORK, STORAGE } from '../js/conditions.js';
import { confirmDelete, openDeleteDialog, stopCompleting, toggleRecordTag } from '../js/hand-detail-state.js';
import { createRoute } from '../js/navigation.js';
import { P06_PAGE } from '../js/pages/p06-live-main.js';
import { currentDraftOf, currentInputOf, lastHandOf } from '../js/quick-input.js';
import { buildQuickInputModel } from '../js/quick-input-model.js';
import {
  closeCardKeys, closeZeroBalance, continueHand, endTournamentFromStrip, leaveQuickInput, openCardKeys, openPastHandInput,
  openRecordInput, pressCardKey, pressInputKey, saveAndNext, saveOtherHand, selectPastHandAnchor, syncInputText, tapFold,
  toggleInputTag, togglePastHandPicker, toggleSystemKeyboard, toggleTagPanel, undoFold,
} from '../js/quick-input-state.js';
import { missingItemTextsOf } from '../js/record-facts.js';
import { activeTournament, SITUATION_ID, TOURNAMENT_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { calibrateFromBar, finishSetup, tapSetupSeat } from '../js/table-page-state.js';
import { endWithoutPrize } from '../js/tournament-info-state.js';
import { buildTournamentInfoModel } from '../js/tournament-info-model.js';
import { countHands, findRecord, isNotRecorded, RECORD_KIND } from '../js/tournament.js';
import { collectModules } from '../tools/single-file-build.js';

const NOW = new Date(2026, 10, 28, 16, 17, 0).getTime();
const MINUTE = 60 * 1000;
const TOOL_PAGES = ['P04', 'P05', 'P10', 'P09'];

function start(situationId = SITUATION_ID.IN_PROGRESS) {
  return startFreeSession(situationId);
}

function press(state, keyIds, nowMs = NOW) {
  return keyIds.reduce((current, keyId) => pressInputKey(current, keyId, null, nowMs), state);
}

function tournamentOf(state) {
  return state.data.tournament;
}

function pageOf(state) {
  const { page, param } = currentPageRoute(state);
  return param === null ? page : `${page}/${param}`;
}

function modelOf(state) {
  return buildQuickInputModel(tournamentOf(state), pageOf(state) === 'P06' ? null : state.otherInput);
}

/** What the player sees of the current hand: the title, the text, the tags, and the position. */
function shownHand(state) {
  const { hand, text } = modelOf(state);
  return [hand.title, text, currentInputOf(tournamentOf(state)).tags, tournamentOf(state).heroPosition];
}

function withStorageFull(state) {
  return setCondition(state, CONDITION_ID.STORAGE, STORAGE.FULL);
}

function withStorageAvailable(state) {
  return setCondition(state, CONDITION_ID.STORAGE, STORAGE.AVAILABLE);
}

function listed(stateId) {
  return openListedState(findListedState(stateId));
}

function stripOf(state, nowMs = NOW) {
  return P06_PAGE.strip(state, nowMs);
}

const AKO = ['A', 'K', 'o'];
const AKO_RAISE = [...AKO, 'r', '2', '.', '5', 'bb'];

describe('the first key of a hand (M4-01-A1, M4-08-R2)', () => {
  test('"Continue" opens the page, and the first key writes text', () => {
    const onList = { ...start(), trail: [createRoute('P02')] };
    const opened = continueHand(onList, NOW);
    assert.equal(pageOf(opened), 'P06');
    assert.deepEqual(shownHand(press(opened, ['A'])), ['HAND 28', 'A', [], 'CO']);
  });

  test('the context is that of the first key: a new Level does not change the hand (M4-08-A11)', () => {
    const typed = press(start(), ['A']);
    const level = { level: 'L6', blinds: { smallBlind: 300, bigBlind: 600, ante: 600 } };
    const later = { ...typed, data: { ...typed.data, tournament: { ...tournamentOf(typed), ...level } } };
    const completed = press(later, ['K', 'o', 'r', '2', '.', '5', 'bb'], NOW + MINUTE);
    const model = modelOf(completed);
    assert.equal(model.hand.context, 'L5 - 200/400/400 - CO - 9 players - 24,400 (61BB)');
    assert.equal(model.conversion, 'r2.5bb = 2.5BB = 1,000 chips (BB 400)');
    const next = saveAndNext(completed, NOW + MINUTE);
    assert.equal(findRecord(tournamentOf(next), 28).context.level, 'L5');
    assert.equal(modelOf(next).hand.context, 'HJ - 9 players - 24,400 (41BB)');
  });

  test('after the delete of the full text, the next key takes the context again; a tag is not a start', () => {
    const tagged = toggleInputTag(start(), 'question');
    assert.equal(currentInputOf(tournamentOf(tagged)).context, null);
    const deleted = press(tagged, ['A', 'delete']);
    assert.equal(currentInputOf(tournamentOf(deleted)).context, null);
    const again = press(deleted, ['K'], NOW + 5 * MINUTE);
    assert.equal(currentInputOf(tournamentOf(again)).context.time, '16:22');
    assert.deepEqual(currentInputOf(tournamentOf(again)).tags, ['question']);
  });

  test('a calibration changes the position of the current hand, also after its first key (M3-04-R5)', () => {
    const calibrated = calibrateFromBar(press(listed('P06-S'), ['A']), 'BTN', NOW);
    assert.equal(modelOf(calibrated).hand.context, 'BTN - 9 players - 24,400 (61BB)');
    assert.equal(findRecord(tournamentOf(saveAndNext(calibrated, NOW)), 28).context.heroPosition, 'BTN');
  });

  test('the set-up of the table gives the position to a hand that started with no position', () => {
    const typed = navigateTo(press(start(SITUATION_ID.BEFORE_START), ['A']), createRoute('P05'));
    const done = finishSetup(tapSetupSeat(tapSetupSeat(typed, 5), 3), NOW);
    assert.equal(pageOf(done), 'P06');
    const { heroPosition } = tournamentOf(done);
    assert.notEqual(heroPosition, null);
    assert.equal(currentInputOf(tournamentOf(done)).context.heroPosition, heroPosition);
  });
});

describe('"Save + next" (M4-09-R4, R7)', () => {
  test('A1, A12: the hand is saved with its tags, and the page shows the next hand with an empty input', () => {
    const typed = toggleInputTag(toggleInputTag(press(start(), AKO_RAISE), 'question'), 'keyHand');
    const saved = saveAndNext(typed, NOW);
    assert.equal(pageOf(saved), 'P06');
    assert.deepEqual(shownHand(saved), ['HAND 29', '', [], 'HJ']);
    const record = findRecord(tournamentOf(saved), 28);
    assert.deepEqual([record.text, record.tags, record.context.heroPosition], ['AKo r2.5bb', ['keyHand', 'question'], 'CO']);
    assert.deepEqual([modelOf(saved).usesSystemKeyboard, modelOf(saved).keyboard.heroKey], [false, 'HJ']);
  });

  test('A5: with no input, "Save + next" is not available and "Fold" is; the hint of "Fold" follows the input', () => {
    const keysOf = (state) => modelOf(state).actionKeys.map((key) => [key.label, key.hint, key.isEnabled]);
    assert.deepEqual(keysOf(start()), [['Fold', 'not recorded', true], ['Save + next', '', false]]);
    assert.deepEqual(keysOf(press(start(), ['A'])), [['Fold', 'save as a fold', true], ['Save + next', '', true]]);
    // The tags and white space are not an input (P2-Q43).
    assert.deepEqual(keysOf(toggleInputTag(press(start(), ['space']), 'keyHand'))[1], ['Save + next', '', false]);
    const untouched = start();
    assert.equal(saveAndNext(untouched, NOW), untouched);
  });

  test('after the system keyboard, the next hand has the poker keyboard (M4-09-R4)', () => {
    const typed = syncInputText(toggleSystemKeyboard(start()), 'V is tight', 10, NOW);
    assert.deepEqual([modelOf(typed).usesSystemKeyboard, modelOf(typed).conversion], [true, null]);
    assert.equal(modelOf(saveAndNext(typed, NOW)).usesSystemKeyboard, false);
  });
});

describe('"Fold" (M4-04)', () => {
  test('A1, A2: with no input, one tap records the hand as "not recorded" and shows the next hand', () => {
    const folded = tapFold(start(), NOW);
    assert.deepEqual(shownHand(folded), ['HAND 29', '', [], 'HJ']);
    assert.equal(isNotRecorded(findRecord(tournamentOf(folded), 28)), true);
    const { lastHand } = modelOf(folded);
    assert.deepEqual([lastHand.title, lastHand.canUndo, lastHand.canAddCards, lastHand.history], ['#28 Fold - not recorded', true, true, 'History 28']);
  });

  test('P2-Q43: a fold with no input keeps the tags', () => {
    const folded = tapFold(toggleInputTag(start(), 'reviewLater'), NOW);
    const record = findRecord(tournamentOf(folded), 28);
    assert.deepEqual([isNotRecorded(record), record.tags], [true, ['reviewLater']]);
    assert.deepEqual(currentInputOf(tournamentOf(folded)).tags, []);
  });

  test('A15: in the BB with no network, the strip shows "Lose -2BB - not recorded"', () => {
    const offline = setCondition(start(), CONDITION_ID.NETWORK, NETWORK.OFF);
    const folded = tickAppState(tapFold(calibrateFromBar(offline, 'BB', NOW), NOW), NOW);
    assert.equal(modelOf(folded).lastHand.title, '#28 Lose -2BB - not recorded');
    assert.equal(balanceOf(tournamentOf(folded)).chips, 23600);
  });

  test('A16: with an input, the hand is a usual fold: it keeps the text and is not in the queue', () => {
    const folded = tapFold(press(start(), ['7', '2', 'o']), NOW);
    const record = findRecord(tournamentOf(folded), 28);
    assert.deepEqual([record.kind, record.text, record.isDraft, record.isToParse], [RECORD_KIND.FOLD, '72o', false, true]);
    assert.deepEqual([modelOf(folded).lastHand.isPending, modelOf(folded).lastHand.detail], [true, 'Saved']);
    const parsed = modelOf(tickAppState(folded, NOW)).lastHand;
    assert.deepEqual([parsed.title, parsed.detail, parsed.checkRecordId], ['#28 Fold', '72o', 28]);
  });

  test('A19: the key "f" writes only "f"; the hand does not end', () => {
    const typed = press(start(), ['7', '2', 'o', 'f']);
    assert.deepEqual(shownHand(typed), ['HAND 28', '72o f', [], 'CO']);
    assert.equal(tournamentOf(typed).records.length, 27);
  });
});

describe('"Undo" cancels only the last "Fold" (M4-04-R7, P2-Q42)', () => {
  test('A5: the record goes, and the number and the position go back', () => {
    const undone = undoFold(tapFold(start(), NOW));
    assert.deepEqual(shownHand(undone), ['HAND 28', '', [], 'CO']);
    assert.equal(tournamentOf(undone).records.length, 27);
  });

  test('A16: a fold with a text gives the text and the tags back to the input', () => {
    const typed = toggleInputTag(press(start(), ['7', '2', 'o']), 'question');
    const undone = undoFold(tapFold(typed, NOW));
    assert.deepEqual(shownHand(undone), ['HAND 28', '72o', ['question'], 'CO']);
    assert.equal(findRecord(tournamentOf(saveAndNext(undone, NOW)), 28).context.time, '16:17');
  });

  test('the text of the next hand stays and belongs to the hand after the undo', () => {
    const typed = press(tapFold(start(), NOW), ['K', 'Q', 's'], NOW + MINUTE);
    assert.equal(modelOf(typed).lastHand.canUndo, true);
    const undone = undoFold(typed);
    assert.deepEqual(shownHand(undone), ['HAND 28', 'KQs', [], 'CO']);
    assert.equal(modelOf(undone).hand.context, 'CO - 9 players - 24,400 (61BB)');
    assert.equal(findRecord(tournamentOf(saveAndNext(undone, NOW)), 28).context.heroPosition, 'CO');
  });

  test('while the next hand has a text, a fold with a text has no "Undo"', () => {
    const typed = press(tapFold(press(start(), ['7', '2', 'o']), NOW), ['K']);
    assert.equal(modelOf(typed).lastHand.canUndo, false);
    assert.equal(undoFold(typed), typed);
    assert.equal(modelOf(press(typed, ['delete'])).lastHand.canUndo, true);
  });

  test('"Save + next" has no "Undo", and a second "Undo" does nothing', () => {
    const saved = saveAndNext(press(tapFold(start(), NOW), AKO), NOW);
    assert.equal(modelOf(saved).lastHand.canUndo, false);
    assert.equal(undoFold(saved), saved);
    const undone = undoFold(tapFold(start(), NOW));
    assert.equal(undoFold(undone), undone);
  });
});

describe('a tool page does not end the hand (M4-09-R12, A11, O4)', () => {
  test('P04, P05, P10, and P09 keep the number, the text, and the tags; there is no new record', () => {
    const typed = toggleInputTag(toggleInputTag(press(start(), AKO_RAISE), 'keyHand'), 'question');
    const before = shownHand(typed);
    const after = TOOL_PAGES.reduce((state, page) => {
      const back = goBack(navigateTo(state, createRoute(page)));
      assert.equal(pageOf(back), 'P06', page);
      assert.deepEqual(shownHand(back), before, page);
      return back;
    }, typed);
    assert.equal(tournamentOf(after).records.length, 27);
    const { context } = currentInputOf(tournamentOf(after));
    assert.deepEqual([context.time, context.heroPosition], ['16:17', 'CO']);
  });

  test('a reload keeps the number, the text, and the tags; the App makes no Draft (A7, P2-Q39)', () => {
    const typed = toggleInputTag(press(start(), AKO), 'keyHand');
    const reloaded = recoverAfterReload(JSON.parse(JSON.stringify(typed)));
    assert.deepEqual(shownHand(reloaded), shownHand(typed));
    assert.equal(tournamentOf(reloaded).records.length, 27);
    assert.deepEqual(recoverAfterReload(createInitialAppState()), createInitialAppState());
  });

  test('the prototype home and the way back keep the input', () => {
    const typed = press(start(), AKO);
    assert.deepEqual(shownHand(goBack(navigateTo(typed, createRoute('home')))), shownHand(typed));
  });
});

describe('the exit to P03 (M4-09-R8, R14)', () => {
  function currentHandRow(state) {
    const model = buildTournamentInfoModel({
      data: state.data, tournament: tournamentOf(state), isNew: false, view: state.tournamentInfoView, today: '2026-11-28',
    });
    return model.currentHand;
  }

  test('A6: a text makes one Draft, the position moves, and P03 shows the Draft with "Continue"', () => {
    const left = leaveQuickInput(toggleInputTag(press(start(), AKO_RAISE), 'question'), NOW);
    assert.equal(pageOf(left), `P03/${TOURNAMENT_ID}`);
    const tournament = tournamentOf(left);
    assert.equal(tournament.records.length, 28);
    const draft = findRecord(tournament, 28);
    assert.deepEqual([draft.text, draft.isDraft, draft.tags, tournament.heroPosition], ['AKo r2.5bb', true, ['question'], 'HJ']);
    assert.equal(countHands(tournament.records).toComplete, 3);
    assert.deepEqual(currentHandRow(left), { title: 'Hand 28', isDraft: true, text: 'AKo r2.5bb', continueText: 'Continue' });
  });

  test('A14: an empty input makes no record; the number, the position, and the tags stay', () => {
    const left = leaveQuickInput(toggleInputTag(start(), 'question'), NOW);
    assert.equal(tournamentOf(left).records.length, 27);
    assert.deepEqual(currentHandRow(left), { title: 'Hand 28', isDraft: false, text: '', continueText: 'Continue' });
    assert.deepEqual(shownHand(continueHand(left, NOW)), ['HAND 28', '', ['question'], 'CO']);
  });

  test('a second exit and a second visit make no second Draft', () => {
    const left = leaveQuickInput(press(start(), AKO), NOW);
    const again = leaveQuickInput(press(continueHand(left, NOW), ['r']), NOW);
    assert.equal(tournamentOf(again).records.length, 28);
    assert.equal(findRecord(tournamentOf(again), 28).text, 'AKo r');
    assert.equal(tournamentOf(again).heroPosition, 'HJ');
  });

  test('the end of the tournament keeps a text as a Draft (M1-01-R23)', () => {
    const panel = endTournamentFromStrip(press(start(), AKO), NOW);
    assert.deepEqual([pageOf(panel), panel.tournamentInfoView.panel.kind], [`P03/${TOURNAMENT_ID}`, 'end']);
    const ended = endWithoutPrize(panel, NOW);
    assert.equal(activeTournament(ended.data), null);
    assert.deepEqual([tournamentOf(ended).records.length, tournamentOf(ended).records.at(-1).isDraft], [28, true]);
  });
});

describe('the current Draft (M4-09-R15)', () => {
  function withCurrentDraft() {
    return leaveQuickInput(toggleInputTag(press(start(), AKO_RAISE), 'question'), NOW);
  }

  test('A9, A15: "Continue" opens its number, text, and tags; "Save + next" does not move the position again', () => {
    const continued = continueHand(withCurrentDraft(), NOW);
    const model = modelOf(continued);
    assert.deepEqual([model.hand.title, model.hand.mark, model.text], ['HAND 28', 'Draft', 'AKo r2.5bb']);
    assert.equal(currentInputOf(tournamentOf(continued)).caret, 'AKo r2.5bb'.length);
    assert.deepEqual(model.actionKeys.map((key) => key.label), ['Fold', 'Save + next']);
    assert.equal(model.hand.context, 'CO - 9 players - 24,400 (61BB)');
    const saved = saveAndNext(press(continued, ['BB', 'c', '/', 'K', '7', '2', 'x', 'BB', 'b', '1', '2', '0', '0', 'f']), NOW);
    assert.deepEqual(shownHand(saved), ['HAND 29', '', [], 'HJ']);
    const record = findRecord(tournamentOf(tickAppState(saved, NOW)), 28);
    assert.deepEqual([record.text, record.isDraft, record.tags], ['AKo r2.5bb BB c / K72 x BB b1200 f', false, ['question']]);
    assert.equal(countHands(tournamentOf(saved).records).toComplete, 2);
  });

  test('the strip shows the hand before the Draft, and the history counts the Draft', () => {
    const { lastHand } = modelOf(continueHand(withCurrentDraft(), NOW));
    assert.deepEqual([lastHand.title, lastHand.canUndo, lastHand.history], ['#27 Fold - not recorded', false, 'History 28']);
  });

  test('"Fold" ends the Draft with no second move, and "Undo" gives the Draft back (M4-04-R7)', () => {
    const continued = continueHand(withCurrentDraft(), NOW);
    const folded = tapFold(press(continued, ['f']), NOW);
    assert.deepEqual(shownHand(folded), ['HAND 29', '', [], 'HJ']);
    assert.deepEqual([findRecord(tournamentOf(folded), 28).kind, tournamentOf(folded).records.length], [RECORD_KIND.FOLD, 28]);
    const undone = undoFold(folded);
    assert.deepEqual(shownHand(undone), ['HAND 28', 'AKo r2.5bb f', ['question'], 'HJ']);
    assert.equal(currentDraftOf(tournamentOf(undone)).id, 28);
  });

  test('a visit to P08 and a change there keep the Draft and the page the same', () => {
    const typed = press(continueHand(withCurrentDraft(), NOW), ['BB', 'c']);
    const onDetail = navigateTo(openHandList(typed, null), createRoute('P08', 28));
    assert.equal(findRecord(tournamentOf(onDetail), 28).text, 'AKo r2.5bb BB c');
    const starred = toggleRecordTag(onDetail, 28, 'keyHand');
    const completing = openRecordInput(starred, 28);
    assert.equal(pageOf(completing), 'P06');
    assert.deepEqual(shownHand(completing), ['HAND 28', 'AKo r2.5bb BB c', ['keyHand', 'question'], 'HJ']);
  });

  test('if the Draft ends or goes away on P08, the page shows the next hand', () => {
    const onDetail = navigateTo(continueHand(withCurrentDraft(), NOW), createRoute('P08', 28));
    const stopped = stopCompleting(onDetail, 28);
    assert.deepEqual(shownHand(goBack(stopped)), ['HAND 29', '', [], 'HJ']);
    const deleted = confirmDelete(openDeleteDialog(onDetail, 28), 28);
    assert.equal(tournamentOf(deleted).records.length, 27);
    assert.equal(modelOf(continueHand(deleted, NOW)).hand.title, 'HAND 28');
  });

  test('an empty box does not remove the text of the Draft', () => {
    const emptied = syncInputText(continueHand(withCurrentDraft(), NOW), '', 0, NOW);
    assert.equal(modelOf(emptied).text, '');
    const left = leaveQuickInput(emptied, NOW);
    assert.equal(findRecord(tournamentOf(left), 28).text, 'AKo r2.5bb');
    assert.equal(modelOf(continueHand(left, NOW)).text, 'AKo r2.5bb');
  });
});

describe('the page opens with the poker keyboard and the caret at the end (M4-01-R2, M4-09-R15)', () => {
  const EXAMPLE_TEXT = 'AKo r2';
  const CARET_AFTER_AK = { start: 2, end: 2 };

  /** [the system keyboard shows, the text, the caret] */
  function openedInput(state) {
    const input = currentInputOf(tournamentOf(state));
    return [modelOf(state).usesSystemKeyboard, input.text, input.caret];
  }

  function exit(state) {
    return leaveQuickInput(state, NOW);
  }

  /** The player exits, goes to P02, and taps "Continue". */
  function continueFromList(state) {
    return continueHand(navigateTo(state, createRoute('P02')), NOW);
  }

  /** The current Draft with "s" after "AK": the caret is in the middle of the text. */
  function draftWithCaretInMiddle() {
    const draft = continueHand(exit(press(start(), ['A', 'K', 'o', 'r', '2'])), NOW);
    return pressInputKey(draft, 's', CARET_AFTER_AK, NOW);
  }

  test('after "ABC" with an empty box, "Continue" shows the poker keyboard, and the first key writes text', () => {
    const left = exit(toggleSystemKeyboard(toggleInputTag(start(), 'question')));
    const opened = continueFromList(left);
    assert.deepEqual(openedInput(opened), [false, '', 0]);
    assert.deepEqual(shownHand(press(opened, ['A'])), ['HAND 28', 'A', ['question'], 'CO']);
  });

  test('after "ABC" in the current Draft, each entry shows the poker keyboard', () => {
    const draft = toggleSystemKeyboard(continueHand(exit(press(start(), AKO)), NOW));
    assert.equal(modelOf(draft).usesSystemKeyboard, true);
    const left = exit(draft);
    const entries = {
      'Continue on P03': continueHand(left, NOW),
      'Continue on P02': continueFromList(left),
      'Continue after a reload': continueHand(recoverAfterReload(JSON.parse(JSON.stringify(left))), NOW),
      'the forward control of the browser': navigateTo(left, createRoute('P06')),
      'Back to quick input on P12': openLiveMain(navigateTo(draft, createRoute('P12'))),
      'Complete on P08': openRecordInput(navigateTo(draft, createRoute('P08', 28)), 28),
    };
    for (const [entry, state] of Object.entries(entries)) {
      assert.equal(pageOf(state), 'P06', entry);
      assert.deepEqual(openedInput(state), [false, 'AKo', 3], entry);
    }
  });

  test('"Continue" and "Complete" put the caret at the end of the Draft after a key in the middle', () => {
    const changed = draftWithCaretInMiddle();
    assert.deepEqual(openedInput(changed), [false, 'AKso r2', 3]);
    const entries = [continueFromList(exit(changed)), openRecordInput(navigateTo(changed, createRoute('P08', 28)), 28)];
    for (const opened of entries) {
      assert.deepEqual(openedInput(opened), [false, 'AKso r2', 7]);
      assert.equal(modelOf(press(opened, ['BB'])).text, 'AKso r2 BB ');
    }
  });

  test('"Complete" shows the text of the Draft again after the player emptied the box (M4-10-A5)', () => {
    const draft = continueHand(exit(press(start(), ['A', 'K', 'o', 'r', '2'])), NOW);
    const onDetail = navigateTo(syncInputText(draft, '', 0, NOW), createRoute('P08', 28));
    assert.deepEqual(openedInput(openRecordInput(onDetail, 28)), [false, EXAMPLE_TEXT, EXAMPLE_TEXT.length]);
  });

  test('a reload on the page shows the poker keyboard; the number, the text, and the tags stay', () => {
    const typed = toggleInputTag(syncInputText(toggleSystemKeyboard(start()), 'V is tight ', 3, NOW), 'question');
    const reloaded = recoverAfterReload(JSON.parse(JSON.stringify(typed)));
    assert.deepEqual(openedInput(reloaded), [false, 'V is tight ', 11]);
    assert.deepEqual(shownHand(reloaded), shownHand(typed));
    const other = toggleSystemKeyboard(press(openRecordInput(start(), 22), ['BB']));
    const { otherInput } = recoverAfterReload(JSON.parse(JSON.stringify(other)));
    assert.deepEqual([otherInput.usesSystemKeyboard, otherInput.text], [false, 'QQ ai BB ']);
  });

  test('the back control of a tool page keeps the keyboard and the caret of the player', () => {
    const typed = toggleSystemKeyboard(draftWithCaretInMiddle());
    for (const page of TOOL_PAGES) {
      assert.deepEqual(openedInput(goBack(navigateTo(typed, createRoute(page)))), [true, 'AKso r2', 3], page);
    }
  });
});

describe('a save that fails (M4-09-R13, A13, M8-01-R7)', () => {
  test('"Save + next": the number, the text, and the tags stay; a retry makes one record and one settlement', () => {
    const typed = toggleInputTag(press(start(), ['7', '2', 'o', 'f']), 'keyHand');
    const failed = saveAndNext(withStorageFull(typed), NOW);
    assert.deepEqual(shownHand(failed), shownHand(typed));
    assert.equal(tournamentOf(failed).records.length, 27);
    assert.deepEqual([stripOf(failed).text, stripOf(failed).lines], [
      'Not saved: the phone storage is full', ['Your text is still here. Make space on the phone.'],
    ]);
    const failedAgain = saveAndNext(failed, NOW + 1000);
    const retried = tickAppState(saveAndNext(withStorageAvailable(failedAgain), NOW + 2000), NOW + 2000);
    assert.equal(tournamentOf(retried).records.length, 28);
    assert.equal(balanceOf(tournamentOf(retried)).chips, 24400);
    assert.equal(stripOf(retried), null);
  });

  test('"Fold" and the exit to P03 fail in the same way', () => {
    const typed = withStorageFull(press(start(), AKO));
    for (const transition of [tapFold, leaveQuickInput, endTournamentFromStrip]) {
      const failed = transition(typed, NOW);
      assert.equal(pageOf(failed), 'P06');
      assert.deepEqual(shownHand(failed), ['HAND 28', 'AKo', [], 'CO']);
      assert.equal(tournamentOf(failed).records.length, 27);
      assert.equal(stripOf(failed).id, 'saveFailed');
    }
    const emptyFold = tapFold(withStorageFull(start()), NOW);
    assert.deepEqual([tournamentOf(emptyFold).records.length, stripOf(emptyFold).lines], [27, ['Make space on the phone.']]);
    assert.equal(tournamentOf(tapFold(withStorageAvailable(emptyFold), NOW)).records.length, 28);
  });

  test('the notice goes at the next key and at a different page; an exit with an empty input does not fail', () => {
    const failed = saveAndNext(withStorageFull(press(start(), AKO)), NOW);
    assert.equal(stripOf(press(failed, ['r'])), null);
    assert.equal(stripOf(goBack(navigateTo(failed, createRoute('P10')))), null);
    assert.equal(pageOf(leaveQuickInput(withStorageFull(start()), NOW)), `P03/${TOURNAMENT_ID}`);
  });
});

describe('the tag panel (M4-09-R17, R18, A16)', () => {
  test('the four stars have a text; the panel keeps the input and saves nothing', () => {
    const opened = toggleTagPanel(press(start(), AKO));
    const { tagPanel } = modelOf(opened);
    assert.equal(tagPanel.title, 'Tags - hand 28');
    assert.deepEqual(tagPanel.rows.map((row) => [row.color, row.label, row.isSelected]), [
      ['gold', 'Key hand', false], ['orange', 'Turning point', false], ['blue', 'Question', false], ['purple', 'Review later', false],
    ]);
    const selected = ['keyHand', 'question', 'keyHand'].reduce(toggleInputTag, opened);
    const closed = toggleTagPanel(selected);
    assert.equal(modelOf(closed).tagPanel, null);
    assert.deepEqual(modelOf(closed).hand.tags, { text: 'Tags 1', colors: ['blue'] });
    assert.deepEqual([modelOf(closed).text, tournamentOf(closed).records.length], ['AKo', 27]);
  });

  test('a different page closes the panel', () => {
    const back = goBack(navigateTo(toggleTagPanel(start()), createRoute('P04')));
    assert.equal(modelOf(back).tagPanel, null);
  });
});

describe('"+ Add cards" does not change the current input (M4-04-R13, A9, A18)', () => {
  test('the card keys take the place of the strip and save at once; the position does not move', () => {
    const typed = press(start(), AKO_RAISE);
    const opened = openCardKeys(typed);
    assert.deepEqual([modelOf(opened).lastHand, modelOf(opened).cardKeys.title], [null, '#27 cards:']);
    const pressed = ['7', '2', 'o'].reduce((state, keyId) => pressCardKey(state, keyId, NOW), opened);
    assert.deepEqual(modelOf(pressed).cardKeys, { title: '#27 cards: 72o', selectedKeys: ['7', '2', 'o'] });
    const done = closeCardKeys(pressed);
    assert.deepEqual(shownHand(done), shownHand(typed));
    const { lastHand } = modelOf(done);
    assert.deepEqual([lastHand.title, lastHand.detail, lastHand.canAddCards], ['#27 Fold', '72o f', false]);
  });

  test('a key of the poker keyboard, a tag, a new record, and a different page close the card keys', () => {
    const opened = openCardKeys(start());
    const transitions = [
      (state) => press(state, ['A']), toggleTagPanel, toggleSystemKeyboard, (state) => tapFold(state, NOW), undoFold,
      (state) => navigateTo(state, createRoute('P10')), goBack,
    ];
    for (const transition of transitions) {
      const next = transition(opened);
      assert.equal(tournamentOf(next).cardKeysRecordId, null);
      assert.equal(pressCardKey(next, '7', NOW), next);
    }
  });

  test('the end of the current Draft closes the card keys, and the strip shows the saved hand', () => {
    const draft = continueHand(leaveQuickInput(press(start(), AKO), NOW), NOW);
    const opened = openCardKeys(draft);
    assert.equal(modelOf(opened).cardKeys.title, '#27 cards:');
    for (const transition of [saveAndNext, tapFold]) {
      const model = modelOf(transition(opened, NOW));
      assert.equal(model.hand.title, 'HAND 29', transition.name);
      assert.equal(model.cardKeys, null, transition.name);
      assert.match(model.lastHand.title, /^#28 /, transition.name);
    }
  });

  test('a save that fails also closes the card keys: the tap is on a different control', () => {
    const opened = openCardKeys(withStorageFull(press(start(), AKO)));
    for (const transition of [saveAndNext, tapFold, leaveQuickInput]) {
      const failed = transition(opened, NOW);
      assert.deepEqual([modelOf(failed).cardKeys, stripOf(failed).id], [null, 'saveFailed'], transition.name);
      assert.deepEqual(shownHand(failed), shownHand(opened), transition.name);
    }
  });

  test('a hand with a text has no "+ Add cards" (it waits for the parse, or it has hole cards)', () => {
    const saved = saveAndNext(press(start(), ['r', '3', 'k']), NOW);
    assert.equal(modelOf(saved).lastHand.canAddCards, false);
    assert.equal(openCardKeys(saved), saved);
  });
});

describe('a hand of the history and a missed hand (M4-10-R20, A19, M4-09-R16)', () => {
  test('A19: the completion of an old hand has only "Save"; the input of the current hand stays', () => {
    const typed = toggleInputTag(press(start(), ['K', 'Q', 's']), 'question');
    const onDetail = navigateTo(openHandList(typed, null), createRoute('P08', 22));
    const completing = openRecordInput(onDetail, 22);
    assert.equal(pageOf(completing), 'P06/22');
    const model = modelOf(completing);
    assert.deepEqual([model.hand.title, model.hand.mark, model.hand.context], ['HAND 22', 'Draft', '16:05 - L5 - 200/400/400 - MP2 - 9 players']);
    assert.deepEqual([model.lastHand, model.actionKeys.map((key) => key.label), model.keyboard.heroKey], [null, ['Save'], 'MP2']);
    const saved = tickAppState(saveOtherHand(press(completing, ['BB', 'f']), NOW), NOW);
    assert.equal(pageOf(saved), 'P08/22');
    assert.deepEqual([findRecord(tournamentOf(saved), 22).text, findRecord(tournamentOf(saved), 22).isDraft], ['QQ ai BB f', false]);
    assert.deepEqual(shownHand(goBack(goBack(saved))), ['HAND 28', 'KQs', ['question'], 'CO']);
  });

  test('P06-X: the completed hand has no missing item, P08 shows, and the balance of now does not change', () => {
    const saved = tickAppState(saveOtherHand(listed('P06-X'), NOW), NOW);
    assert.equal(pageOf(saved), 'P08/22');
    const record = findRecord(tournamentOf(saved), 22);
    assert.deepEqual([record.text, record.isDraft, missingItemTextsOf(record)], ['QQ ai BB f', false, []]);
    assert.equal(balanceOf(tournamentOf(saved)).chips, 24400);
  });

  test('a hand that the player leaves before "Save" keeps the typed text', () => {
    const left = leaveQuickInput(press(openRecordInput(start(), 22), ['BB', 'c']), NOW);
    assert.deepEqual([findRecord(tournamentOf(left), 22).text, findRecord(tournamentOf(left), 22).isDraft], ['QQ ai BB c', true]);
    assert.equal(left.otherInput, null);
  });

  test('a missed hand gets the number after the selected record; "Save" shows P09, and the Button does not move', () => {
    const typed = press(start(), ['K', 'Q', 's']);
    const opened = openPastHandInput(openHandList(typed, null), NOW);
    assert.equal(pageOf(opened), 'P06/past-hand');
    assert.equal(modelOf(opened).hand.title, 'New hand 28');
    const picking = togglePastHandPicker(opened);
    assert.equal(modelOf(picking).picker[0].recordId, 27);
    const placed = selectPastHandAnchor(picking, 12);
    const { hand, picker, keyboard } = modelOf(placed);
    assert.deepEqual([hand.title, hand.mark, hand.context, hand.unsureText, picker, keyboard.heroKey], [
      'New hand 13', 'Added later', 'Past hand, after #12 -', 'L3 - 100/200/200', null, null,
    ]);
    const saved = saveOtherHand(press(placed, ['Q', 'Q', 'r', '1', 'k', 'BTN', 'c']), NOW);
    assert.deepEqual(saved.trail.map((route) => route.page), ['P02', 'P03', 'P06', 'P09']);
    const record = findRecord(tournamentOf(saved), 29);
    assert.deepEqual([record.handNumber, record.isPastHand, record.context.level, saved.handList.focusRecordId], [13, true, 'L3', 29]);
    assert.deepEqual(shownHand(goBack(saved)), ['HAND 29', 'KQs', [], 'CO']);
  });

  test('M4-10-R15: with no text, a missed hand makes no record; with a text, it is a Draft', () => {
    const opened = openPastHandInput(start(), NOW);
    assert.equal(tournamentOf(leaveQuickInput(opened, NOW)).records.length, 27);
    const left = tournamentOf(leaveQuickInput(press(opened, ['Q', 'Q']), NOW));
    const record = findRecord(left, 29);
    assert.deepEqual([record.isDraft, record.isPastHand, currentDraftOf(left)], [true, true, null]);
    const before = start(SITUATION_ID.BEFORE_START);
    assert.equal(openPastHandInput(before, NOW), before);
  });

  test('"End tournament" after a snapshot of 0 keeps the text of the different hand and of the current hand', () => {
    /** A snapshot of 0 on P10, then "End tournament" of its question (P10-G). */
    const endFrom = (state) =>
      endTournamentFromQuestion(saveSnapshot(pressChipsKey(navigateTo(state, createRoute('P10')), '0', NOW), NOW));
    const typed = press(start(), ['K', 'Q', 's']);
    const completing = endFrom(press(openRecordInput(typed, 22), ['win']));
    assert.deepEqual([pageOf(completing), completing.otherInput], [`P03/${TOURNAMENT_ID}`, null]);
    const { records } = tournamentOf(endWithoutPrize(completing, NOW));
    const textOf = (recordId) => records.find((record) => record.id === recordId).text;
    assert.deepEqual([textOf(22), textOf(28), records.length], ['QQ ai win', 'KQs', 28]);

    const inserting = tournamentOf(endFrom(press(openPastHandInput(typed, NOW), ['Q', 'Q'])));
    const marksOf = ({ handNumber, text, isDraft, isPastHand = false }) => [handNumber, text, isDraft, isPastHand];
    assert.deepEqual(inserting.records.slice(-2).map(marksOf), [[28, 'QQ', true, true], [29, 'KQs', true, false]]);
    assert.equal(tournamentOf(endFrom(openPastHandInput(typed, NOW))).records.length, 28);
  });

  test('"Save" of a different hand fails with a full storage, and the text stays', () => {
    const failed = saveOtherHand(withStorageFull(press(openRecordInput(start(), 22), ['BB', 'f'])), NOW);
    assert.deepEqual([pageOf(failed), failed.otherInput.text, stripOf(failed).id], ['P06/22', 'QQ ai BB f', 'saveFailed']);
    assert.equal(findRecord(tournamentOf(failed), 22).text, 'QQ ai');
  });
});

describe('the one strip (M4-01-R12, A8, P2-Q41)', () => {
  function withCalibration(state) {
    const tournament = tournamentOf(state);
    return { ...state, data: { ...state.data, tournament: { ...tournament, table: { ...tournament.table, isPositionToCalibrate: true } } } };
  }

  test('A8: position, then no network, then the break', () => {
    const offline = setCondition(start(SITUATION_ID.BREAK), CONDITION_ID.NETWORK, NETWORK.OFF);
    assert.equal(stripOf(offline).id, 'noNetwork');
    const toCalibrate = withCalibration(offline);
    assert.equal(stripOf(toCalibrate).id, 'calibrate');
    assert.equal(stripOf(calibrateFromBar(toCalibrate, 'CO', NOW)).id, 'noNetwork');
    assert.equal(stripOf(setCondition(offline, CONDITION_ID.NETWORK, NETWORK.ON)).id, 'break');
  });

  test('L4 (b): the break has the countdown and "To complete 2"', () => {
    const strip = stripOf(start(SITUATION_ID.BREAK), null);
    assert.deepEqual([strip.text, strip.actions.map((action) => action.label)], ['Break 09:58', ['To complete 2']]);
  });

  test('the usual page has no strip, and the start of the tournament has its three keys (P06-R)', () => {
    assert.equal(stripOf(start()), null);
    const strip = stripOf(start(SITUATION_ID.BEFORE_START));
    assert.deepEqual(strip.actions.map((action) => action.label), ['Scan clock', 'Enter manually', 'Set up table']);
  });

  test('the undo of "Next level" comes first; a new snapshot shows until the next key (P2-Q57)', () => {
    assert.equal(stripOf(withCalibration(listed('SB-11')), null).id, 'undoLevel');
    const onChips = navigateTo(withCalibration(press(start(), AKO)), createRoute('P10'));
    const saved = saveSnapshot(pressChipsKey(onChips, '9', NOW), NOW);
    assert.deepEqual([stripOf(saved).id, stripOf(saved).text], ['snapshot', 'Snapshot saved: 9 (0BB)']);
    assert.equal(stripOf(press(saved, ['r'])).id, 'calibrate');
    assert.equal(modelOf(saved).text, 'AKo');
  });

  test('a different hand shows only its save error, the undo of the Level, and "No network"', () => {
    const completing = openRecordInput(start(SITUATION_ID.BREAK), 22);
    assert.equal(stripOf(completing), null);
    assert.equal(stripOf(setCondition(completing, CONDITION_ID.NETWORK, NETWORK.OFF)).id, 'noNetwork');
  });
});

describe('the settled balance is 0 (M4-01-R13, A9, O17)', () => {
  test('the strip has three keys, and the input of the next hand stays', () => {
    const state = listed('P06-Q');
    const strip = stripOf(state);
    assert.deepEqual([strip.text, strip.actions.map((action) => action.label)], ['Chips 0', ['End tournament', 'Re-buy', 'Not now']]);
    assert.deepEqual(shownHand(state), ['HAND 29', 'KQs', [], 'HJ']);
    assert.equal(modelOf(state).lastHand.title, '#28 Lose -61BB');
  });

  test('an all-in with no result does not show it; the completion of the hand does', () => {
    const saved = tickAppState(saveAndNext(press(start(), ['Q', 'Q', 'ai']), NOW), NOW);
    assert.equal(stripOf(saved), null);
    const typed = press(saved, ['K', 'Q', 's']);
    const completed = saveOtherHand(press(openRecordInput(typed, 28), ['BB', 'c', 'lose']), NOW);
    const settled = tickAppState(goBack(completed), NOW);
    assert.equal(stripOf(settled).id, 'zeroBalance');
    assert.equal(modelOf(settled).text, 'KQs');
  });

  test('"Not now" closes it for this hand; the tournament and the balance do not change', () => {
    const closed = closeZeroBalance(listed('P06-Q'));
    assert.equal(stripOf(closed), null);
    assert.equal(stripOf(tapFold(closed, NOW)), null);
    assert.deepEqual([activeTournament(closed.data) !== null, balanceOf(tournamentOf(closed)).chips], [true, 0]);
  });

  test('"Re-buy" adds a Buy-in and opens P10; the input stays', () => {
    const state = listed('P06-Q');
    const bought = reBuyFromStrip(state, NOW);
    assert.equal(pageOf(bought), 'P10');
    assert.equal(tournamentOf(bought).buyIns.length, tournamentOf(state).buyIns.length + 1);
    assert.equal(stripOf(goBack(bought)), null);
    assert.equal(modelOf(goBack(bought)).text, 'KQs');
  });

  test('"Re-buy" with no Buy-in asks for the amount first, with no strip of a snapshot (P03-I)', () => {
    const state = listed('P06-Q');
    const withoutBuyIn = { ...state, data: { ...state.data, tournament: { ...tournamentOf(state), buyIns: [] } } };
    const asked = reBuyFromStrip(withoutBuyIn, NOW);
    const notice = buildChipNoticeModel(tournamentOf(asked), asked.chipNotice);
    assert.deepEqual([pageOf(asked), notice.lines, notice.dialog.kind], ['P06', null, 'amount']);
  });

  test('a snapshot of 0 has its own question, with no strip (M5-01-A12)', () => {
    const saved = saveSnapshot(pressChipsKey(navigateTo(start(), createRoute('P10')), '0', NOW), NOW);
    assert.equal(saved.chipNotice.isDialogOpen, true);
    assert.equal(stripOf({ ...saved, chipNotice: null }), null);
  });
});

describe('P07 is a part of P06 (POKER-54, O2)', () => {
  const fileUrlOf = (fileId) => new URL(`../${fileId}`, import.meta.url);

  test('the file of P07 stays in the repository, and the App does not use it', () => {
    assert.equal(existsSync(fileUrlOf('js/pages/p07-hand-input.js')), true);
    const moduleIds = collectModules((moduleId) => readFileSync(fileUrlOf(moduleId), 'utf8'), 'js/app.js').map((module) => module.id);
    assert.ok(moduleIds.includes('js/pages/p06-live-main.js'));
    assert.equal(moduleIds.includes('js/pages/p07-hand-input.js'), false);
  });
});

describe('the content of the drafts P06-L to P06-W', () => {
  test('P06-L: the last hand waits, and the chips are the last confirmed balance with "Pending"', () => {
    const { lastHand, hand } = modelOf(listed('P06-L'));
    assert.deepEqual([lastHand.title, lastHand.detail, lastHand.isPending, lastHand.canUndo], ['#26 AKo r2bb BB c / K72 b1k BB f', 'Saved', true, false]);
    assert.deepEqual([hand.title, hand.context, hand.isPending], ['HAND 27', 'BTN - 9 players - 23,200 (58BB)', true]);
  });

  test('P06-M and P06-N: "Check" after the settlement, and "Undo" after a fold in the BB', () => {
    const settled = modelOf(listed('P06-M')).lastHand;
    assert.deepEqual([settled.title, settled.checkRecordId, settled.canUndo, settled.history], ['#26 Win +3BB', 26, false, 'History 26']);
    const inBigBlind = modelOf(listed('P06-N'));
    assert.deepEqual([inBigBlind.lastHand.title, inBigBlind.lastHand.canUndo, inBigBlind.hand.context], [
      '#25 Lose -2BB - not recorded', true, 'SB - 9 players - 23,200 (58BB)',
    ]);
    assert.deepEqual(shownHand(undoFold(listed('P06-N'))), ['HAND 25', '', [], 'BB']);
  });

  test('P06-P, P06-R, and P06-T: the BB of the next Level, before the first hand, and the end of the structure', () => {
    assert.equal(modelOf(listed('P06-P')).hand.context, 'CO - 9 players - 24,400 (31BB)');
    const before = modelOf(listed('P06-R'));
    assert.deepEqual([before.lastHand.title, before.lastHand.history, before.hand.title, before.hand.context, before.keyboard.heroKey], [
      'No hands yet', 'History 0', 'HAND 1', 'Position unknown - 20,000 (—)', null,
    ]);
    assert.equal(lastHandOf(tournamentOf(listed('P06-R'))), null);
    assert.equal(modelOf(listed('P06-T')).hand.context, 'CO - 9 players - 24,400 (15BB)');
  });

  test('P06-V and P06-W: 8 and 10 players, and the added amount', () => {
    const eight = modelOf(listed('P06-V'));
    assert.deepEqual([eight.keyboard.playerCount, eight.hand.context, eight.conversion], [8, 'CO - 8 players - 24,400 (61BB)', 'r1k = 1,000 chips = 2.5BB (BB 400)']);
    const ten = modelOf(listed('P06-W'));
    assert.deepEqual([ten.keyboard.playerCount, ten.conversion], [10, 'r+2000 = 2,000 chips = 5BB (BB 400)']);
  });
});
