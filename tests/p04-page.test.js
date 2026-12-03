import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  currentPageRoute, isRouteAvailable, isValidAppState, navigateTo, openListedState, registerTap, setCondition, startFreeSession,
  tickAppState,
} from '../js/app-state.js';
import { anchorClock } from '../js/clock.js';
import { buildClockModel, CLOCK_PAGE_KIND, resultConfirmModel, SCAN_AREA_KIND } from '../js/clock-page-model.js';
import {
  confirmManual, confirmScan, editResultField, enterManuallyFromScan, leaveClockPage, pressShutter, retakeClockScan,
  selectClockSegment, stepManualLevel, tapNextLevel, undoLevelChange,
} from '../js/clock-page-state.js';
import {
  checkManualForm, manualFormFor, readResultField, readTimeText, resultConfirmError, resultFieldText, SCAN_OUTCOME, scanResult,
  suggestedTexts,
} from '../js/clock-sync.js';
import { CLOCK_READING_MS, CLOCK_SCREEN, clockViewOf, SCAN_PHASE, SHEET_READING_MS } from '../js/clock-view.js';
import { CLOCK_SCAN, CONDITION_ID, NETWORK } from '../js/conditions.js';
import { createRoute } from '../js/navigation.js';
import { SAMPLE_DATA } from '../js/sample-data/index.js';
import { activeTournament, createSessionData, SITUATION_ID } from '../js/situations.js';
import { findListedState, STATE_LIST } from '../js/state-list.js';
import { buildStatusBar } from '../js/status-bar.js';
import { buildStructureModel, STRUCTURE_PAGE_KIND } from '../js/structure-page-model.js';
import {
  changeStructureLevel, discardSheet, openLevelEdit, openSheetCapture, saveLevelEdit, takeSheetImage,
} from '../js/structure-page-state.js';

const NOW = new Date(2026, 10, 28, 16, 17, 26).getTime();
const SECOND = 1000;
const P04 = createRoute('P04');

/** A free session on P04, with its clock started at NOW. */
function onClockPage(situationId = SITUATION_ID.IN_PROGRESS) {
  return tickAppState(navigateTo(startFreeSession(situationId), P04), NOW);
}

function pageOf(state) {
  return currentPageRoute(state).page;
}

function clockModel(state, openedAtMs = NOW) {
  const view = clockViewOf(state.clockView);
  return buildClockModel({ tournament: activeTournament(state.data), view, conditions: state.conditions, openedAtMs });
}

function structureModel(state) {
  const view = clockViewOf(state.clockView);
  return buildStructureModel({ data: state.data, tournament: activeTournament(state.data), view, conditions: state.conditions });
}

function statusTime(state, nowMs) {
  const bar = buildStatusBar(activeTournament(state.data), nowMs);
  return `${bar.level} · ${bar.time} · ${bar.blinds}`;
}

describe('the simulated scan of the clock (M2-01, M2-02)', () => {
  test('the sample result of the draft P04-B, with the Ante from the structure and the next blinds to check', () => {
    const { values, marks } = scanResult(SCAN_OUTCOME.RESULT, SAMPLE_DATA.part1.structure);
    assert.deepEqual(
      Object.entries(values).map(([field, value]) => resultFieldText(field, value)),
      ['5', '12:34', '200', '400', '400', '300/600/600', '31,200', '148', '412', '54', '42:34'],
    );
    assert.deepEqual(marks, { nextBlinds: 'check', ante: 'fromStructure' });
  });

  test('the result with an unknown BB (P04-K), and the failed scan (P04-H) that keeps the values it found', () => {
    const unknown = scanResult(SCAN_OUTCOME.UNKNOWN_BB, SAMPLE_DATA.part1.structure).values;
    assert.deepEqual([unknown.bigBlind, unknown.placesPaid, unknown.nextBreakMs], [null, null, null]);
    const failed = scanResult(SCAN_OUTCOME.FAILED, SAMPLE_DATA.part1.structure).values;
    assert.deepEqual([failed.levelNumber, failed.smallBlind, failed.bigBlind, failed.timeLeftMs], [5, 200, 400, null]);
  });

  test('a typed value of a field: an empty text is "Unknown"; a wrong text gives a message', () => {
    assert.deepEqual(readResultField('smallBlind', '250'), { value: 250, error: null });
    assert.deepEqual(readResultField('bigBlind', ''), { value: null, error: null });
    assert.deepEqual(readResultField('nextBlinds', '300/600'), { value: { smallBlind: 300, bigBlind: 600, ante: 600 }, error: null });
    assert.equal(readResultField('timeLeftMs', '12:75').error, 'Type the time as mm:ss, for example 12:34.');
    assert.equal(readResultField('levelNumber', '0').error, 'Type a whole number.');
  });

  test('a typed SB or BB must be more than 0; the next blinds obey the rules of a Level (M2-05-R5)', () => {
    assert.equal(readResultField('smallBlind', '0').error, 'Type a whole number.');
    assert.equal(readResultField('bigBlind', '0').error, 'Type a whole number.');
    assert.deepEqual(readResultField('ante', '0'), { value: 0, error: null });
    assert.equal(readResultField('nextBlinds', '600/300').error, 'BB must not be less than SB.');
    assert.equal(readResultField('nextBlinds', '0/0').error, 'Type the blinds as SB/BB/Ante, for example 300/600/600.');
  });

  test('the result cannot be confirmed with a missing SB or BB, or with a BB that is less than the SB', () => {
    const { values } = scanResult(SCAN_OUTCOME.RESULT, SAMPLE_DATA.part1.structure);
    assert.equal(resultConfirmError(values), null);
    assert.deepEqual(resultConfirmError({ ...values, bigBlind: null }), { field: 'bigBlind', text: 'Enter the BB. Then confirm.' });
    assert.deepEqual(resultConfirmError({ ...values, smallBlind: 500 }), { field: 'bigBlind', text: 'BB must not be less than SB.' });
    assert.equal(resultConfirmError({ ...values, smallBlind: 400 }), null);
  });

  test('a time left can be typed as "12:34", "12.34", "1234", or "12"', () => {
    assert.deepEqual(['12:34', '12.34', '1234', '12', '7:5', 'x'].map(readTimeText), [754000, 754000, 754000, 720000, null, null]);
  });
});

describe('the manual input (M2-03)', () => {
  const tournament = anchorClock(createSessionData(SITUATION_ID.IN_PROGRESS).tournament, NOW);

  test('the default is the current Level with its blinds and the time left now (R3, R5; draft P04-A)', () => {
    const form = manualFormFor(tournament, null, NOW + 60 * SECOND);
    assert.deepEqual([form.levelNumber, form.timeText, form.smallBlindText, form.bigBlindText, form.anteText], [5, '11:34', '200', '400', '400']);
  });

  test('a different Level of the structure fills in its blinds and its full duration (A2)', () => {
    const form = manualFormFor(tournament, 6, NOW);
    assert.deepEqual([form.timeText, form.smallBlindText, form.bigBlindText, form.anteText], ['30:00', '300', '600', '600']);
  });

  test('a Level that is not in the structure has empty boxes: the App suggests the BB and the Ante (R4; A3, A6)', () => {
    const form = manualFormFor(tournament, 11, NOW);
    assert.deepEqual([form.smallBlindText, form.isBigBlindSuggested, form.isAnteSuggested], ['', true, true]);
    assert.deepEqual(suggestedTexts({ ...form, smallBlindText: '300' }), { bigBlindText: '600', anteText: '600' });
    assert.deepEqual(suggestedTexts({ ...form, smallBlindText: '300', bigBlindText: '500', isBigBlindSuggested: false }), {
      bigBlindText: '500',
      anteText: '500',
    });
  });

  test('SB and BB are necessary (A5); BB less than SB is not correct; an empty Ante is the preset value', () => {
    const form = manualFormFor(tournament, 11, NOW);
    assert.equal(checkManualForm(form, NOW).error.text, 'Enter the SB. Then confirm.');
    assert.equal(checkManualForm({ ...form, smallBlindText: '300' }, NOW).error.text, 'Enter the BB. Then confirm.');
    assert.equal(checkManualForm({ ...form, smallBlindText: '300', bigBlindText: '200' }, NOW).error.text, 'BB must not be less than SB.');
    const { sync } = checkManualForm({ ...form, smallBlindText: '300', bigBlindText: '600', anteText: '' }, NOW);
    assert.deepEqual([sync.levelNumber, sync.blinds, sync.timeLeftMs], [11, { smallBlind: 300, bigBlind: 600, ante: 600 }, null]);
  });
});

describe('the segment "Clock sync" of P04', () => {
  test('P04 needs a tournament in progress', () => {
    assert.equal(isRouteAvailable(startFreeSession(SITUATION_ID.ENDED), P04), false);
    assert.equal(isRouteAvailable(startFreeSession(SITUATION_ID.BEFORE_START), P04), true);
  });

  test('the shutter key, the reading, the result, and "Confirm and start timer" (T02)', () => {
    const reading = pressShutter(onClockPage(SITUATION_ID.BEFORE_START), NOW + 5 * SECOND);
    assert.equal(clockModel(reading).scanArea.kind, SCAN_AREA_KIND.READING);
    assert.equal(clockModel(reading).manual, null);
    const result = tickAppState(reading, NOW + 5 * SECOND + CLOCK_READING_MS);
    assert.equal(clockModel(result).kind, CLOCK_PAGE_KIND.RESULT);
    const confirmed = confirmScan(result, '', NOW + 10 * SECOND);
    assert.equal(pageOf(confirmed), 'P06');
    // The countdown counts from the photo (M2-01-R3): 12:34 at the photo, 12:29 five seconds after it.
    assert.equal(statusTime(confirmed, NOW + 10 * SECOND), 'L5 · 12:29 · 200/400/400');
  });

  test('"Enter manually" during the reading shows the manual input at once (M2-01-A6)', () => {
    const reading = pressShutter(onClockPage(), NOW);
    const manual = enterManuallyFromScan(reading, NOW + SECOND);
    assert.equal(clockModel(manual).scanArea.kind, SCAN_AREA_KIND.CAMERA);
    assert.equal(clockModel(manual).manual.levelText, 'L5');
  });

  test('a tap on a field changes it in place (P04-J); "Retake" goes back to the camera', () => {
    const result = tickAppState(pressShutter(onClockPage(), NOW), NOW + CLOCK_READING_MS);
    const editing = editResultField(result, 'smallBlind', '');
    assert.equal(clockModel(editing).rows.find((row) => row.field === 'smallBlind').isEditing, true);
    const changed = editResultField(editing, 'bigBlind', '250');
    assert.equal(clockModel(changed).rows.find((row) => row.field === 'smallBlind').text, '250');
    assert.equal(clockModel(retakeClockScan(changed)).scanArea.kind, SCAN_AREA_KIND.CAMERA);
  });

  test('the conditions: no network (P04-G), no camera (P04-I), and a failed scan (P04-H)', () => {
    const offline = setCondition(onClockPage(), CONDITION_ID.NETWORK, NETWORK.OFF);
    assert.equal(clockModel(offline).scanArea.title, 'No network');
    assert.equal(pressShutter(offline, NOW), offline);
    const noCamera = setCondition(onClockPage(), CONDITION_ID.CLOCK_SCAN, CLOCK_SCAN.NO_CAMERA);
    assert.equal(clockModel(noCamera).scanArea.title, 'No camera access');
    const failing = setCondition(onClockPage(), CONDITION_ID.CLOCK_SCAN, CLOCK_SCAN.FAILED);
    const failed = tickAppState(pressShutter(failing, NOW), NOW + CLOCK_READING_MS);
    assert.equal(clockViewOf(failed.clockView).clockScan.phase, SCAN_PHASE.FAILED);
    assert.equal(clockModel(failed).scanArea.title, 'The scan failed');
    // The manual input operates in each of these states (M2-03-R1).
    assert.ok(clockModel(offline).manual && clockModel(noCamera).manual && clockModel(failed).manual);
  });

  test('after a failed scan, the manual input has the values that the App found and no time left (M2-01-R8; P04-H)', () => {
    const manualTexts = (model) => {
      const { levelText, timeText, prefilledTimeText, smallBlindText, bigBlindText, anteText } = model.manual;
      return { levelText, timeText, prefilledTimeText, smallBlindText, bigBlindText, anteText };
    };
    const expected = { levelText: 'L5', timeText: '', prefilledTimeText: null, smallBlindText: '200', bigBlindText: '400', anteText: '400' };
    for (const situationId of [SITUATION_ID.BEFORE_START, SITUATION_ID.IN_PROGRESS]) {
      const failing = setCondition(onClockPage(situationId), CONDITION_ID.CLOCK_SCAN, CLOCK_SCAN.FAILED);
      const reading = pressShutter(failing, NOW + SECOND);
      const failed = tickAppState(reading, NOW + SECOND + CLOCK_READING_MS);
      assert.equal(clockModel(failed).scanArea.title, 'The scan failed', situationId);
      assert.deepEqual(manualTexts(clockModel(failed)), expected, situationId);
    }
    // The flow gives the content of the listed state P04-H.
    const listed = tickAppState(openListedState(findListedState('P04-H')), NOW);
    assert.deepEqual(manualTexts(clockModel(listed)), expected);
  });

  test('"Confirm and start timer" after a failed scan saves the values that the App found, with no time left', () => {
    const failing = setCondition(onClockPage(SITUATION_ID.BEFORE_START), CONDITION_ID.CLOCK_SCAN, CLOCK_SCAN.FAILED);
    const failed = tickAppState(pressShutter(failing, NOW), NOW + CLOCK_READING_MS);
    const later = tickAppState(failed, NOW + 10 * SECOND);
    assert.equal(clockModel(later).manual.smallBlindText, '200');
    const confirmed = confirmManual(later, {}, NOW + 10 * SECOND);
    assert.equal(pageOf(confirmed), 'P06');
    assert.equal(statusTime(confirmed, NOW + 10 * SECOND), 'L5 · --:-- · 200/400/400');
  });

  test('the result with a BB that is less than the SB shows the message and is not confirmed (M2-05-R5)', () => {
    const result = tickAppState(pressShutter(onClockPage(), NOW), NOW + CLOCK_READING_MS);
    const editing = editResultField(result, 'smallBlind', '');
    const kept = confirmScan(editing, '500', NOW + 2 * SECOND);
    assert.equal(pageOf(kept), 'P04');
    const model = clockModel(kept);
    assert.deepEqual([model.confirmErrorText, model.isConfirmAvailable], ['BB must not be less than SB.', false]);
    assert.equal(model.rows.find((row) => row.field === 'bigBlind').mark, 'check');
    const levelL5 = activeTournament(kept.data).structure.levels.find((level) => level.id === 'L5');
    assert.deepEqual([levelL5.smallBlind, levelL5.bigBlind], [200, 400]);
    // The player corrects the BB. Then the result can be confirmed.
    const corrected = editResultField(kept, 'bigBlind', '');
    const confirmed = confirmScan(corrected, '1000', NOW + 3 * SECOND);
    assert.equal(pageOf(confirmed), 'P06');
    assert.match(statusTime(confirmed, NOW + 3 * SECOND), /^L5 · .* · 500\/1,000\/400$/);
  });

  test('P04-K: the typed BB counts at once, and one tap on "Confirm and start timer" confirms (M2-02-R2)', () => {
    const listed = tickAppState(openListedState(findListedState('P04-K')), NOW);
    const editing = editResultField(registerTap(listed, NOW), 'bigBlind', '');
    const scan = clockViewOf(editing.clockView).clockScan;
    const keyWhileTyping = (text) => {
      const { confirmErrorText, isConfirmAvailable } = resultConfirmModel(scan, text);
      return [confirmErrorText, isConfirmAvailable];
    };
    // The box of the BB is open and empty: the key is not available.
    assert.deepEqual([clockModel(editing).confirmErrorText, clockModel(editing).isConfirmAvailable], ['Enter the BB. Then confirm.', false]);
    assert.deepEqual(keyWhileTyping(''), ['Enter the BB. Then confirm.', false]);
    assert.deepEqual(keyWhileTyping('4'), ['BB must not be less than SB.', false]);
    assert.deepEqual(keyWhileTyping('400'), [null, true]);
    // The tap on the key confirms with the typed BB: 2 taps and 1 typed field from P04-K.
    const confirmed = confirmScan(registerTap(editing, NOW + 2 * SECOND), '400', NOW + 2 * SECOND);
    assert.equal(pageOf(confirmed), 'P06');
    assert.match(statusTime(confirmed, NOW + 2 * SECOND), /^L5 · .* · 200\/400\/400$/);
  });

  test('the correction of a BB that is less than the SB counts at once for "Confirm and start timer" (M2-05-R5)', () => {
    const result = tickAppState(pressShutter(onClockPage(), NOW), NOW + CLOCK_READING_MS);
    const kept = confirmScan(editResultField(result, 'smallBlind', ''), '500', NOW + 2 * SECOND);
    const correcting = editResultField(kept, 'bigBlind', '');
    const scan = clockViewOf(correcting.clockView).clockScan;
    assert.equal(scan.editingText, '400');
    assert.deepEqual(resultConfirmModel(scan, '400'), { confirmErrorText: 'BB must not be less than SB.', isConfirmAvailable: false });
    assert.deepEqual(resultConfirmModel(scan, '1000'), { confirmErrorText: null, isConfirmAvailable: true });
    // A correct SB also removes the cause.
    const smallBlindOpen = clockViewOf(editResultField(kept, 'smallBlind', '').clockView).clockScan;
    assert.deepEqual(resultConfirmModel(smallBlindOpen, '300'), { confirmErrorText: null, isConfirmAvailable: true });
  });

  test('a typed text that is not a correct value keeps the key available: the tap shows its message', () => {
    const listed = tickAppState(openListedState(findListedState('P04-K')), NOW);
    const editing = editResultField(listed, 'bigBlind', '');
    const scan = clockViewOf(editing.clockView).clockScan;
    assert.deepEqual(resultConfirmModel(scan, '0'), { confirmErrorText: null, isConfirmAvailable: true });
    const kept = confirmScan(editing, '0', NOW + SECOND);
    assert.equal(pageOf(kept), 'P04');
    const model = clockModel(kept);
    assert.equal(model.fieldError, 'Type a whole number.');
    assert.equal(model.rows.find((row) => row.field === 'bigBlind').editingText, '0');
    // With no open field, the values of the result give the state of the key.
    const closed = { ...scan, editingField: null, editingText: '' };
    assert.deepEqual(resultConfirmModel(closed, '400'), { confirmErrorText: 'Enter the BB. Then confirm.', isConfirmAvailable: false });
  });

  test('the keys "–" and "+", and the confirmation of a Level of the structure (T03)', () => {
    const stepped = stepManualLevel(onClockPage(SITUATION_ID.BEFORE_START), 1, NOW);
    assert.equal(clockModel(stepped).manual.levelText, 'L2');
    assert.equal(stepManualLevel(onClockPage(SITUATION_ID.BEFORE_START), -1, NOW).clockView.manual.levelNumber, 1);
    const confirmed = confirmManual(stepped, {}, NOW + SECOND);
    assert.equal(statusTime(confirmed, NOW + SECOND), 'L2 · 30:00 · 75/150/150');
  });

  test('a missing SB keeps the page and its typed texts with the message (M2-03-A5)', () => {
    const state = onClockPage();
    const texts = { timeText: '05:00', smallBlindText: '', bigBlindText: '400', anteText: '400', isBigBlindSuggested: false, isAnteSuggested: false };
    const kept = confirmManual(state, texts, NOW);
    assert.equal(pageOf(kept), 'P04');
    assert.equal(clockModel(kept).manual.error.text, 'Enter the SB. Then confirm.');
    assert.equal(clockModel(kept).manual.timeText, '05:00');
  });

  test('"Next level" goes back with the undo bar; "Undo" gives L5 back (T04)', () => {
    const state = navigateTo(tickAppState(startFreeSession(SITUATION_ID.IN_PROGRESS), NOW), P04);
    const next = tapNextLevel(state, NOW + SECOND);
    assert.equal(pageOf(next), 'P06');
    assert.equal(statusTime(next, NOW + SECOND), 'L6 · 30:00 · 300/600/600');
    const undone = undoLevelChange(next, NOW + 2 * SECOND);
    assert.equal(statusTime(undone, NOW + 2 * SECOND), 'L5 · 12:32 · 200/400/400');
  });

  test('"Next level" after the last Level opens the manual input of L11 with the focus in the SB (P04-L)', () => {
    const state = openListedState(findListedState('SB-8'));
    const onPage = tickAppState(navigateTo(state, P04), NOW);
    const manual = tapNextLevel(onPage, NOW);
    assert.equal(pageOf(manual), 'P04');
    const model = clockModel(manual);
    assert.deepEqual([model.manual.levelText, model.manual.focusField, model.manual.isBigBlindSuggested], ['L11', 'smallBlind', true]);
  });

  test('the back control leaves P04 and reports the event that stops a task', () => {
    const left = leaveClockPage(registerTap(onClockPage(), NOW), NOW);
    assert.equal(pageOf(left), 'P06');
    assert.equal(left.clockView, null);
  });
});

describe('the segment "Structure" of P04', () => {
  test('a segment change keeps the typed texts of the manual input', () => {
    const texts = { timeText: '09:00', smallBlindText: '200', bigBlindText: '400', anteText: '400', isBigBlindSuggested: false, isAnteSuggested: false };
    const structure = selectClockSegment(onClockPage(), 'structure', texts, NOW);
    assert.equal(structureModel(structure).kind, STRUCTURE_PAGE_KIND.MAIN);
    const back = selectClockSegment(structure, 'clock', null, NOW);
    assert.equal(clockModel(back).manual.timeText, '09:00');
  });

  test('the edit of a Level, its check, and a skip (P04-D, P04-Q)', () => {
    const editing = openLevelEdit(selectClockSegment(onClockPage(), 'structure', null, NOW), 'L7');
    assert.equal(structureModel(editing).title, 'Edit L7');
    const wrong = saveLevelEdit(editing, { smallBlind: '800', bigBlind: '600', ante: '800', minutes: '0' }, NOW);
    const model = structureModel(wrong);
    assert.deepEqual(model.fields.map((field) => field.message), [null, 'BB must not be less than SB.', null, 'Must be more than 0.']);
    assert.equal(model.isSaveAvailable, false);
    const skipped = changeStructureLevel(wrong, 'skip', NOW);
    assert.equal(structureModel(skipped).kind, STRUCTURE_PAGE_KIND.MAIN);
    assert.equal(structureModel(skipped).history.countText, '4 changes');
  });

  test('the structure sheet stays when the player leaves P04 during the reading (M2-10-R7)', () => {
    const structure = selectClockSegment(onClockPage(), 'structure', null, NOW);
    const camera = openSheetCapture(structure, CLOCK_SCREEN.SHEET_CAMERA);
    assert.equal(structureModel(camera).kind, STRUCTURE_PAGE_KIND.CAPTURE);
    const reading = takeSheetImage(camera, NOW);
    assert.equal(structureModel(reading).kind, STRUCTURE_PAGE_KIND.SHEET_READING);
    const left = leaveClockPage(reading, NOW + SECOND);
    assert.equal(pageOf(left), 'P06');
    const later = tickAppState(left, NOW + SHEET_READING_MS);
    const again = selectClockSegment(navigateTo(later, P04), 'structure', null, NOW + SHEET_READING_MS);
    assert.equal(structureModel(again).kind, STRUCTURE_PAGE_KIND.SHEET_RESULT);
    assert.equal(structureModel(discardSheet(again)).kind, STRUCTURE_PAGE_KIND.MAIN);
  });

  test('without a network, the scan of a sheet is not available; a past structure is available (P04-S)', () => {
    const offline = setCondition(selectClockSegment(onClockPage(), 'structure', null, NOW), CONDITION_ID.NETWORK, NETWORK.OFF);
    assert.equal(structureModel(offline).sheetButtons.isScanAvailable, false);
    assert.equal(openSheetCapture(offline, CLOCK_SCREEN.SHEET_CAMERA), offline);
  });
});

describe('the 20 states of P04 in the tool "State list"', () => {
  const p04States = STATE_LIST.filter((listedState) => listedState.group === 'P04');

  test('each state opens P04 with a state that the browser can keep', () => {
    assert.equal(p04States.length, 20);
    for (const listedState of p04States) {
      const state = tickAppState(openListedState(listedState), NOW);
      assert.equal(pageOf(state), 'P04', listedState.stateId);
      assert.equal(isValidAppState(JSON.parse(JSON.stringify(state))), true, listedState.stateId);
    }
  });

  test('each state shows the content of its draft', () => {
    const contentOf = (stateId) => {
      const state = tickAppState(openListedState(findListedState(stateId)), NOW);
      const view = clockViewOf(state.clockView);
      return view.segment === 'structure' ? structureModel(state) : clockModel(state);
    };
    assert.equal(contentOf('P04-A').scanArea.kind, SCAN_AREA_KIND.CAMERA);
    assert.equal(contentOf('P04-A').nextLevel.detail, 'L6 · 300/600/600');
    assert.equal(contentOf('P04-F').scanArea.readingText, 'Reading the clock…');
    assert.equal(contentOf('P04-B').isConfirmAvailable, true);
    assert.equal(contentOf('P04-J').rows.find((row) => row.isEditing).editingText, '250');
    assert.deepEqual([contentOf('P04-K').confirmErrorText, contentOf('P04-K').isConfirmAvailable], ['Enter the BB. Then confirm.', false]);
    assert.deepEqual([contentOf('P04-L').manual.levelText, contentOf('P04-L').manual.bigBlindText, contentOf('P04-L').manual.anteText], ['L11', '2000', '2000']);
    assert.equal(contentOf('P04-G').scanArea.title, 'No network');
    assert.deepEqual([contentOf('P04-H').scanArea.title, contentOf('P04-H').manual.timeText], ['The scan failed', '']);
    assert.equal(contentOf('P04-I').scanArea.title, 'No camera access');
    assert.deepEqual([contentOf('P04-C').source.name, contentOf('P04-C').source.note], ['Default structure', 'The default structure is not the official structure.']);
    assert.equal(contentOf('P04-M').scrollTarget, 'milestones');
    assert.equal(contentOf('P04-D').title, 'Edit L7');
    assert.equal(contentOf('P04-Q').isSaveAvailable, false);
    assert.deepEqual(contentOf('P04-N').entries.slice(0, 3).map((entry) => [entry.time, entry.text, entry.mark]), [
      ['16:12', 'L9 skipped', 'Skipped'],
      ['16:10', 'L8 deleted', 'Deleted'],
      ['16:08', 'L7 changed: 400/800/800 → 500/1,000/1,000', null],
    ]);
    assert.equal(contentOf('P04-O').panel.title, 'Add a break');
    assert.equal(contentOf('P04-P').panel.note, 'For L6 and all later levels. Breaks do not change.');
    assert.equal(contentOf('P04-R').readingText, 'Reading the structure sheet…');
    assert.deepEqual([contentOf('P04-E').summaryText, contentOf('P04-E').checkText, contentOf('P04-E').unknownText], ['10 levels · 1 break', 'Check: 1', 'Unknown: 1']);
    assert.deepEqual([contentOf('P04-S').source.note, contentOf('P04-S').networkNotice.title], ['Copied from Main Event Day 1 (2026-11-16)', 'No network']);
    assert.equal(contentOf('P04-T').rows.length, 3);
  });

  test('the readings of the listed states P04-F and P04-R stay on their pages', () => {
    const f = tickAppState(tickAppState(openListedState(findListedState('P04-F')), NOW), NOW + 60 * SECOND);
    assert.equal(clockViewOf(f.clockView).clockScan.phase, SCAN_PHASE.READING);
    const r = tickAppState(openListedState(findListedState('P04-R')), NOW + 60 * SECOND);
    assert.equal(clockViewOf(r.clockView).sheet.phase, SCAN_PHASE.READING);
  });

  test('the entry "L5 with 5 seconds left" changes to L6 after 5 seconds', () => {
    const state = tickAppState(openListedState(findListedState('L5-5s')), NOW);
    assert.equal(pageOf(state), 'P06');
    assert.equal(statusTime(tickAppState(state, NOW + 5 * SECOND), NOW + 5 * SECOND), 'L6 · 30:00 · 300/600/600');
  });

  test('a page state with a wrong shape from the browser storage is not used', () => {
    const state = JSON.parse(JSON.stringify(onClockPage()));
    assert.equal(isValidAppState({ ...state, clockView: { segment: 'other' } }), false);
    assert.equal(isValidAppState({ ...state, clockView: { ...clockViewOf(null), manual: { levelNumber: 0 } } }), false);
    assert.equal(isValidAppState(state), true);
  });
});
