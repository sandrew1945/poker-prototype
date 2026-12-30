import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  advanceClock, anchorClock, applyClockSync, formatTimeLeft, goToNextItem, isOlderThanInput, isUndoBarShown, keepClockCurrent, nextItemOf,
  SYNC_METHOD, timeLeftMs, UNDO_BAR_MS, undoNextItem,
} from '../js/clock.js';
import { changeMilestoneTime, MILESTONE, milestonesOf, readDayTime, recordInTheMoney, recordRegistrationClosed } from '../js/milestones.js';
import { createSessionData, SITUATION_ID } from '../js/situations.js';
import { buildStatusBar } from '../js/status-bar.js';
import { buildHandContext } from '../js/tournament.js';
import { CLOCK_STATUS } from '../js/tournament-status.js';

const NOW = new Date(2026, 10, 28, 16, 17, 26).getTime();
const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** The tournament of a situation, with its clock started at NOW. */
function started(situationId = SITUATION_ID.IN_PROGRESS) {
  return anchorClock(createSessionData(situationId).tournament, NOW);
}

function clockText(tournament, nowMs) {
  const bar = buildStatusBar(tournament, nowMs);
  return [bar.level, bar.time, bar.clockLabel, bar.blinds].join(' · ');
}

describe('the countdown (M2-07)', () => {
  test('formats the time left; a part of a second is a full second; an unknown time is "--:--"', () => {
    assert.equal(formatTimeLeft(754 * SECOND), '12:34');
    assert.equal(formatTimeLeft(753.2 * SECOND), '12:34');
    assert.equal(formatTimeLeft(0), '00:00');
    assert.equal(formatTimeLeft(null), '--:--');
  });

  test('a sample situation starts its countdown when the App shows it first', () => {
    const sample = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
    assert.equal(sample.clock.endsAtMs, null);
    assert.equal(timeLeftMs(sample.clock, NOW), 754 * SECOND);
    const tournament = anchorClock(sample, NOW);
    assert.equal(tournament.clock.endsAtMs, NOW + 754 * SECOND);
    assert.equal(anchorClock(tournament, NOW + MINUTE), tournament);
  });

  test('one minute later the status bar shows L5 with 11:34 left (M2-07-A1)', () => {
    assert.equal(clockText(started(), NOW + MINUTE), 'L5 · 11:34 · Level · Time left · 200/400/400');
  });

  test('the countdown comes from a saved time, so a later time after a reload gives the right time left (M2-07-A3)', () => {
    const kept = JSON.parse(JSON.stringify(started()));
    assert.equal(clockText(kept, NOW + 5 * MINUTE), 'L5 · 07:34 · Level · Time left · 200/400/400');
  });

  test('a clock that is not synced shows "Not synced" and "--:--" (M2-07-R5)', () => {
    assert.equal(clockText(started(SITUATION_ID.BEFORE_START), NOW), 'L– · --:-- · Level · Time left · Not synced');
  });
});

describe('the automatic change of the Level (M2-08)', () => {
  test('at 0, the App goes to the next Level with its blinds and its full duration, with no question (R1; A1)', () => {
    const changed = advanceClock(started(), NOW + 754 * SECOND);
    assert.equal(changed.level, 'L6');
    assert.deepEqual(changed.blinds, { smallBlind: 300, bigBlind: 600, ante: 600 });
    assert.equal(clockText(changed, NOW + 754 * SECOND), 'L6 · 30:00 · Level · Time left · 300/600/600');
    assert.deepEqual(buildStatusBar(changed, NOW + 754 * SECOND).notice, null);
  });

  test('after L6 comes the break with the blinds of L7; after the break comes L7 (R8; A8, A14)', () => {
    const atBreak = advanceClock(started(), NOW + (754 + 30 * 60) * SECOND);
    assert.equal(atBreak.clock.status, CLOCK_STATUS.BREAK);
    assert.equal(clockText(atBreak, NOW + (754 + 30 * 60) * SECOND), 'Break · 15:00 · Break · Time left · 400/800/800');
    const afterBreak = advanceClock(atBreak, NOW + (754 + 45 * 60) * SECOND);
    assert.equal(afterBreak.level, 'L7');
    assert.equal(afterBreak.clock.status, CLOCK_STATUS.RUNNING);
  });

  test('after a long time, the App goes directly to the item of the present time (R9)', () => {
    const later = advanceClock(started(), NOW + (754 + 30 * 60 + 15 * 60 + 30 * 60 + 10 * 60) * SECOND);
    assert.equal(later.level, 'L8');
    assert.equal(formatTimeLeft(timeLeftMs(later.clock, NOW + (754 + 85 * 60) * SECOND)), '20:00');
  });

  test('after the last Level, the Level and its blinds stay, the time is "--:--", and the bar says "Structure ended" (R13; A11)', () => {
    const tournament = { ...started(), level: 'L10', blinds: { smallBlind: 800, bigBlind: 1600, ante: 1600 } };
    const ended = advanceClock(tournament, NOW + 20 * MINUTE);
    assert.equal(ended.clock.status, CLOCK_STATUS.STRUCTURE_ENDED);
    assert.equal(clockText(ended, NOW + 20 * MINUTE), 'L10 · --:-- · Structure ended · 800/1,600/1,600');
    assert.deepEqual(buildStatusBar(ended, NOW + 20 * MINUTE).notice, null);
    assert.deepEqual(buildHandContext(ended, '18:40').blinds, { smallBlind: 800, bigBlind: 1600, ante: 1600 });
  });

  test('a time left that is not known does not change the Level (M2-03-R7)', () => {
    const tournament = { ...started(), clock: { ...started().clock, endsAtMs: null, remainingMs: null } };
    assert.equal(advanceClock(tournament, NOW + 60 * MINUTE), tournament);
    assert.equal(buildStatusBar(tournament, NOW).time, '--:--');
  });

  test('the registration closes automatically at the end of the selected Level (M2-08-R16; A16)', () => {
    const tournament = { ...started(), milestones: { ...milestonesOf(started()), registrationClosesAfter: 'L6', registrationClosedAt: null } };
    const changed = advanceClock(tournament, NOW + (754 + 30 * 60 + 1) * SECOND);
    assert.equal(milestonesOf(changed).registrationClosedAt, new Date(NOW + (754 + 30 * 60) * SECOND).toTimeString().slice(0, 5));
    assert.equal(milestonesOf(changed).isRegistrationAuto, true);
  });
});

describe('"Next level" and the undo bar (M2-08-R11, R12)', () => {
  test('the next item has the blinds of L6 in the key (draft P04-A)', () => {
    const next = nextItemOf(started());
    assert.deepEqual([next.kind, next.level.id], ['level', 'L6']);
  });

  test('"Next level" at L5 with 08:00 left: L6 with its full duration, and the undo bar (A9)', () => {
    const tournament = started();
    const tapAt = NOW + (754 - 480) * SECOND;
    const { tournament: changed, manualLevelNumber } = goToNextItem(tournament, tapAt);
    assert.equal(manualLevelNumber, null);
    assert.equal(clockText(changed, tapAt), 'L6 · 30:00 · Level · Time left · 300/600/600');
    assert.equal(buildStatusBar(changed, tapAt).notice.text, 'Now in L6');
    assert.equal(isUndoBarShown(changed.clock, tapAt + UNDO_BAR_MS - 1), true);
    assert.equal(advanceClock(changed, tapAt + UNDO_BAR_MS).clock.undo, null);
  });

  test('"Undo" gives L5 back, and its countdown continues from the time left before (A10)', () => {
    const tapAt = NOW + (754 - 480) * SECOND;
    const { tournament: changed } = goToNextItem(started(), tapAt);
    const undone = undoNextItem(changed, tapAt + 3 * SECOND);
    assert.equal(clockText(undone, tapAt + 3 * SECOND), 'L5 · 07:57 · Level · Time left · 200/400/400');
    assert.equal(undone.clock.undo, null);
    assert.equal(undoNextItem(changed, tapAt + UNDO_BAR_MS), changed);
  });

  test('at L6, "Next level" starts the break; during the break it starts L7', () => {
    const atL6 = advanceClock(started(), NOW + 754 * SECOND);
    const atBreak = goToNextItem(atL6, NOW + 800 * SECOND).tournament;
    assert.equal(atBreak.clock.status, CLOCK_STATUS.BREAK);
    assert.equal(goToNextItem(atBreak, NOW + 801 * SECOND).tournament.level, 'L7');
  });

  test('after the last Level, "Next level" does not change the Level: the manual input of L11 opens (R13; A12)', () => {
    const atL10 = { ...started(), level: 'L10', blinds: { smallBlind: 800, bigBlind: 1600, ante: 1600 } };
    const result = goToNextItem(atL10, NOW);
    assert.equal(result.tournament, atL10);
    assert.equal(result.manualLevelNumber, 11);
    const ended = advanceClock(atL10, NOW + 20 * MINUTE);
    assert.equal(goToNextItem(ended, NOW + 21 * MINUTE).manualLevelNumber, 11);
  });

  test('before the start, "Next level" does nothing', () => {
    const beforeStart = started(SITUATION_ID.BEFORE_START);
    assert.deepEqual(goToNextItem(beforeStart, NOW), { tournament: beforeStart, manualLevelNumber: null });
  });
});

describe('the result of a clock sync (M2-02, M2-03, M2-09)', () => {
  const blinds = { smallBlind: 200, bigBlind: 400, ante: 400 };

  test('a scan counts from the time of the photo (M2-01-R3; A3)', () => {
    const photoAt = NOW;
    const sync = { method: SYNC_METHOD.SCAN, levelNumber: 5, blinds, timeLeftMs: 754 * SECOND, countsFromMs: photoAt };
    const synced = applyClockSync(started(SITUATION_ID.BEFORE_START), sync, photoAt + 20 * SECOND);
    assert.equal(clockText(synced, photoAt + 20 * SECOND), 'L5 · 12:14 · Level · Time left · 200/400/400');
    assert.deepEqual(synced.clockSyncs, [{ atMs: photoAt + 20 * SECOND, method: SYNC_METHOD.SCAN, levelId: 'L5' }]);
  });

  test('other values of the same Level change the structure from this time (M2-02-R7; A5)', () => {
    const sync = { method: SYNC_METHOD.SCAN, levelNumber: 5, blinds: { smallBlind: 250, bigBlind: 500, ante: 500 }, timeLeftMs: 600 * SECOND, countsFromMs: NOW };
    const tournament = started();
    const synced = applyClockSync(tournament, sync, NOW);
    assert.deepEqual(synced.structure.levels.find((level) => level.id === 'L5'), { id: 'L5', smallBlind: 250, bigBlind: 500, ante: 500 });
    assert.equal(synced.changeLog.at(-1).text, 'L5 changed by a clock sync: 200/400/400 → 250/500/500');
    assert.deepEqual(synced.records, tournament.records);
  });

  test('the blinds of the next Level on the photo go into the next Level (M2-02-R8)', () => {
    const sync = { method: SYNC_METHOD.SCAN, levelNumber: 5, blinds, timeLeftMs: 600 * SECOND, countsFromMs: NOW, nextBlinds: { smallBlind: 350, bigBlind: 700, ante: 700 } };
    const synced = applyClockSync(started(), sync, NOW);
    assert.deepEqual(synced.structure.levels.find((level) => level.id === 'L6'), { id: 'L6', smallBlind: 350, bigBlind: 700, ante: 700 });
  });

  test('a manual input with no time left shows "--:--" (M2-03-A4); the same Level and time keep the countdown', () => {
    const noTime = applyClockSync(started(), { method: SYNC_METHOD.MANUAL, levelNumber: 5, blinds, timeLeftMs: null, countsFromMs: NOW }, NOW);
    assert.equal(buildStatusBar(noTime, NOW).time, '--:--');
    const kept = applyClockSync(started(), { method: SYNC_METHOD.MANUAL, levelNumber: 5, blinds, timeLeftMs: 754 * SECOND, countsFromMs: NOW + MINUTE, keepsTimer: true }, NOW + MINUTE);
    assert.equal(buildStatusBar(kept, NOW + MINUTE).time, '11:34');
  });

  test('a photo from before the newest manual input or "Next level" is too old; a scan does not make it old (M2-09-R7)', () => {
    const photoAt = NOW;
    const sync = { levelNumber: 6, blinds, timeLeftMs: 60 * SECOND, countsFromMs: photoAt };
    assert.equal(isOlderThanInput(started(), photoAt), false);
    assert.equal(isOlderThanInput(applyClockSync(started(), { ...sync, method: SYNC_METHOD.SCAN }, photoAt + SECOND), photoAt), false);
    const manual = applyClockSync(started(), { ...sync, method: SYNC_METHOD.MANUAL }, photoAt + SECOND);
    assert.deepEqual([isOlderThanInput(manual, photoAt), isOlderThanInput(manual, photoAt + 2 * SECOND)], [true, false]);
    assert.equal(isOlderThanInput(goToNextItem(started(), photoAt + SECOND).tournament, photoAt), true);
  });

  test('after the end of the structure, the confirmation of the last Level with no time left keeps "Structure ended"', () => {
    const ended = { ...started(), clock: { ...started().clock, status: CLOCK_STATUS.STRUCTURE_ENDED, endsAtMs: null } };
    const sync = { method: SYNC_METHOD.MANUAL, levelNumber: 5, blinds, timeLeftMs: null, countsFromMs: NOW };
    assert.equal(applyClockSync(ended, sync, NOW).clock.status, CLOCK_STATUS.STRUCTURE_ENDED);
    assert.equal(applyClockSync(ended, { ...sync, levelNumber: 6 }, NOW).clock.status, CLOCK_STATUS.RUNNING);
  });

  test('the values of the clock go to the tournament; players left not more than places paid save "In the money" (R12; M2-08-R17)', () => {
    const stats = { averageStack: 31200, playersLeft: 50, entries: 412, placesPaid: 54, nextBreakMs: null };
    const synced = applyClockSync(started(), { method: SYNC_METHOD.SCAN, levelNumber: 5, blinds, timeLeftMs: 600 * SECOND, countsFromMs: NOW, stats }, NOW);
    assert.deepEqual([synced.entries, synced.placesPaid, synced.clockStats.playersLeft], [412, 54, 50]);
    const milestones = milestonesOf(synced);
    assert.deepEqual([milestones.inTheMoneyAt, milestones.inTheMoneyLevelId, milestones.isInTheMoneyEstimated], ['16:17', 'L5', true]);
    assert.deepEqual([synced.clockStats.bigBlind, milestones.inTheMoneySaved], [400, { time: '16:17', bigBlind: 400 }]);
  });

  test('a hand keeps the Level and the blinds of the time of its record (M2-08-R10)', () => {
    const tournament = started();
    const before = buildHandContext(tournament, '16:20');
    const changed = advanceClock(tournament, NOW + 754 * SECOND);
    assert.deepEqual([before.level, before.blinds.bigBlind], ['L5', 400]);
    assert.deepEqual([buildHandContext(changed, '16:31').level, buildHandContext(changed, '16:31').blinds.bigBlind], ['L6', 600]);
  });
});

describe('the milestones (M2-08-R16, R17)', () => {
  test('"In the money" saves the time and the Level; "Edit" changes the time', () => {
    const recorded = recordInTheMoney(started(), NOW, 'L5');
    assert.deepEqual([milestonesOf(recorded).inTheMoneyAt, milestonesOf(recorded).inTheMoneyLevelId], ['16:17', 'L5']);
    assert.equal(milestonesOf(changeMilestoneTime(recorded, MILESTONE.IN_THE_MONEY, '16:30')).inTheMoneyAt, '16:30');
    assert.throws(() => changeMilestoneTime(recorded, MILESTONE.IN_THE_MONEY, '25:00'), RangeError);
  });

  test('each milestone keeps the BB of the status bar when the App saved it; "Edit" of the time does not change it', () => {
    const saved = { time: '16:17', bigBlind: 400 };
    const inTheMoney = recordInTheMoney(started(), NOW, 'L5');
    assert.deepEqual(milestonesOf(inTheMoney).inTheMoneySaved, saved);
    assert.deepEqual(milestonesOf(changeMilestoneTime(inTheMoney, MILESTONE.IN_THE_MONEY, '16:30')).inTheMoneySaved, saved);
    const closed = recordRegistrationClosed(started(), NOW);
    assert.deepEqual(milestonesOf(closed).registrationSaved, saved);
    assert.deepEqual(milestonesOf(changeMilestoneTime(closed, MILESTONE.REGISTRATION, '16:00')).registrationSaved, saved);
    const beforeSync = recordRegistrationClosed(started(SITUATION_ID.BEFORE_START), NOW);
    assert.deepEqual(milestonesOf(beforeSync).registrationSaved, { time: '16:17', bigBlind: null });
  });

  test('the automatic close of the registration keeps the BB of the item that ends', () => {
    const closesAfter = (itemKey) => ({ ...started(), milestones: { ...milestonesOf({}), registrationClosesAfter: itemKey } });
    const endOfL5 = NOW + 754 * SECOND;
    assert.equal(milestonesOf(advanceClock(closesAfter('L5'), endOfL5)).registrationSaved.bigBlind, 400);
    // During the break after L6, the status bar shows the blinds of L7 (400/800/800).
    assert.equal(milestonesOf(advanceClock(closesAfter('break:L6'), endOfL5 + 60 * MINUTE)).registrationSaved.bigBlind, 800);
  });

  test('reads a typed clock time', () => {
    assert.deepEqual(['15:32', '1532', '9.05', '7:5', 'x'].map(readDayTime), ['15:32', '15:32', '09:05', null, null]);
  });

  test('keepClockCurrent starts and advances the clock in one step', () => {
    const sample = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
    assert.equal(keepClockCurrent(sample, NOW).clock.endsAtMs, NOW + 754 * SECOND);
  });
});
