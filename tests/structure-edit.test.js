import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { CHANGE_MARK, changeCountOf, changeLogOf } from '../js/change-log.js';
import {
  advanceClock, anchorClock, applyClockSync, goToNextItem, nextItemOf, SYNC_METHOD, timeLeftMs, undoNextItem,
} from '../js/clock.js';
import { manualFormFor } from '../js/clock-sync.js';
import { ANTE_TYPE, withAnteType } from '../js/forced-bets.js';
import { milestonesOf, recordInTheMoney, setRegistrationCloses } from '../js/milestones.js';
import { SAMPLE_DATA } from '../js/sample-data/index.js';
import { createSessionData, SITUATION_ID } from '../js/situations.js';
import { breakAfter, findLevel, levelMinutesOf } from '../js/structure.js';
import {
  addBreak, addLevel, changeAnteType, changeBreak, changeLevel, checkLevelTexts, deleteBreak, deleteLevel,
  deleteLevelAndLater, insertLevelBefore, ITEM_STATE, itemsWithState, LEVEL_CHECK_TEXT, levelsForNewBreak, newLevelId,
  newNumbersOf, pastStructureTournaments, replaceStructure, setSameDuration, SOURCE_KIND, structureForAnteType,
  structureSourceOf,
} from '../js/structure-edit.js';
import {
  addSheetRow, canUseSheet, deleteSheetRow, editSheetValue, mergeSheetRows, sheetImageRows, sheetSummary, structureOfSheet,
} from '../js/structure-sheet.js';
import { addSnapshot, snapshotBigBlind } from '../js/chips.js';
import { buildStatusBar } from '../js/status-bar.js';
import { buildHandContext } from '../js/tournament.js';
import { CLOCK_STATUS } from '../js/tournament-status.js';

const NOW = new Date(2026, 10, 28, 16, 17, 26).getTime();
const L7_VALUES = Object.freeze({ smallBlind: 500, bigBlind: 1000, ante: 1000, minutes: 30 });

function inProgress() {
  return anchorClock(createSessionData(SITUATION_ID.IN_PROGRESS).tournament, NOW);
}

function levelIds(tournament) {
  return tournament.structure.levels.map((level) => level.id);
}

/** The Levels and the breaks as short texts, for example "L6 300/600" and "break 15". */
function itemTexts(tournament) {
  return itemsWithState(tournament).map(({ level, minutes }) =>
    (level ? `${level.id} ${level.smallBlind}/${level.bigBlind} ${minutes}` : `break ${minutes}`));
}

function registrationKey(tournament) {
  return milestonesOf(tournament).registrationClosesAfter;
}

describe('the items of the structure on the page (M2-05-R1, R4)', () => {
  test('the Levels before L5 are over, L5 is "Now", and the later items can change', () => {
    const items = itemsWithState(inProgress());
    assert.deepEqual(items.map((item) => `${item.key}:${item.state}`), [
      'L1:over', 'L2:over', 'L3:over', 'L4:over', 'L5:now', 'L6:later', 'break:L6:later', 'L7:later', 'L8:later', 'L9:later', 'L10:later',
    ]);
  });

  test('during the break, the break is "Now" and L6 is over; before the start, all items are later', () => {
    const atBreak = itemsWithState(createSessionData(SITUATION_ID.BREAK).tournament);
    assert.deepEqual(atBreak.filter((item) => item.state === ITEM_STATE.NOW).map((item) => item.key), ['break:L6']);
    assert.equal(atBreak.find((item) => item.key === 'L6').state, ITEM_STATE.OVER);
    const beforeStart = itemsWithState(createSessionData(SITUATION_ID.BEFORE_START).tournament);
    assert.ok(beforeStart.every((item) => item.state === ITEM_STATE.LATER));
  });

  test('the source of the sample structure is the default structure (M2-04-R3)', () => {
    assert.equal(structureSourceOf(inProgress()).kind, SOURCE_KIND.DEFAULT);
  });
});

describe('the check of a Level (M2-05-R5; draft P04-Q)', () => {
  test('BB less than SB and a duration of 0 give the messages of the draft', () => {
    const { values, errors } = checkLevelTexts({ smallBlind: '800', bigBlind: '600', ante: '800', minutes: '0' });
    assert.equal(values, null);
    assert.deepEqual(errors, { bigBlind: LEVEL_CHECK_TEXT.BIG_BLIND_LESS, minutes: LEVEL_CHECK_TEXT.MORE_THAN_ZERO });
  });

  test('correct values give numbers; an Ante of 0 is correct', () => {
    assert.deepEqual(checkLevelTexts({ smallBlind: '500', bigBlind: '1,000', ante: '0', minutes: '25' }).values, {
      smallBlind: 500, bigBlind: 1000, ante: 0, minutes: 25,
    });
    assert.equal(checkLevelTexts({ smallBlind: 'abc', bigBlind: '1000', ante: '0', minutes: '25' }).errors.smallBlind, LEVEL_CHECK_TEXT.WHOLE_NUMBER);
  });
});

describe('the changes of the structure (M2-05, M2-06)', () => {
  test('a change of L7 changes the structure and adds an entry to the change log (M2-05-A2, R7)', () => {
    const changed = changeLevel(inProgress(), 'L7', L7_VALUES, NOW);
    assert.deepEqual(changed.structure.levels[6], { id: 'L7', ...L7_VALUES });
    assert.equal(changeLogOf(changed).at(-1).text, 'L7 changed: 400/800/800 → 500/1,000/1,000');
    assert.equal(changed.isStructureChanged, true);
  });

  test('a Level that is over, and the current Level, do not change (M2-05-R4; A5)', () => {
    const tournament = inProgress();
    assert.equal(changeLevel(tournament, 'L3', L7_VALUES, NOW), tournament);
    assert.equal(changeLevel(tournament, 'L5', L7_VALUES, NOW), tournament);
    assert.equal(deleteLevel(tournament, 'L4', NOW), tournament);
    assert.equal(deleteLevelAndLater(tournament, 'L5', NOW), tournament);
    assert.equal(insertLevelBefore(tournament, 'L5', L7_VALUES, NOW), tournament);
  });

  test('the delete of L7 makes L8 the new L7; the break stays after L6, and the clock of L5 continues (M2-06-A7)', () => {
    const tournament = inProgress();
    const deleted = deleteLevel(tournament, 'L7', NOW);
    assert.deepEqual(itemTexts(deleted).slice(4), [
      'L5 200/400 30', 'L6 300/600 30', 'break 15', 'L7 500/1000 30', 'L8 600/1200 30', 'L9 800/1600 30',
    ]);
    assert.deepEqual(changeLogOf(deleted).at(-1), { time: '16:17', text: 'L7 deleted: 400/800/800, 30 min', mark: CHANGE_MARK.DELETED });
    assert.equal(timeLeftMs(deleted.clock, NOW + 13000), timeLeftMs(tournament.clock, NOW + 13000));
    assert.deepEqual([deleted.level, deleted.blinds, deleted.isStructureChanged], ['L5', tournament.blinds, true]);
  });

  test('the break after a deleted Level stays in its place', () => {
    const deleted = deleteLevel(inProgress(), 'L6', NOW);
    assert.deepEqual(itemTexts(deleted).slice(4, 7), ['L5 200/400 30', 'break 15', 'L6 400/800 30']);
    const afterL5 = advanceClock(deleted, NOW + (754 + 15 * 60) * 1000);
    assert.deepEqual([afterL5.level, afterL5.blinds.bigBlind], ['L6', 800]);
  });

  test('"Add a level before" L7 makes a new L7 after the break; the later Levels get 1 more (M2-06-A8)', () => {
    const tournament = inProgress();
    const added = insertLevelBefore(tournament, 'L7', { smallBlind: 350, bigBlind: 700, ante: 700, minutes: 30 }, NOW);
    assert.deepEqual(itemTexts(added).slice(5), [
      'L6 300/600 30', 'break 15', 'L7 350/700 30', 'L8 400/800 30', 'L9 500/1000 30', 'L10 600/1200 30', 'L11 800/1600 30',
    ]);
    assert.equal(changeLogOf(added).at(-1).text, 'New level added before L7: 350/700/700, 30 min');
    assert.equal(added.clock.endsAtMs, tournament.clock.endsAtMs);
  });

  test('a new Level and the delete of a Level keep the durations and the breaks of the other Levels', () => {
    const own = addBreak(changeLevel(inProgress(), 'L9', { smallBlind: 600, bigBlind: 1200, ante: 1200, minutes: 20 }, NOW), 'L9', 10, NOW);
    const added = insertLevelBefore(own, 'L6', { smallBlind: 250, bigBlind: 500, ante: 500, minutes: 25 }, NOW);
    assert.deepEqual(itemTexts(added).slice(5), [
      'L6 250/500 25', 'L7 300/600 30', 'break 15', 'L8 400/800 30', 'L9 500/1000 30', 'L10 600/1200 20', 'break 10', 'L11 800/1600 30',
    ]);
    const deleted = deleteLevel(added, 'L6', NOW);
    assert.deepEqual(deleted.structure, own.structure);
  });

  test('the preview gives the new numbers of both changes (M2-06-R2)', () => {
    const { add, remove } = newNumbersOf(inProgress().structure, 'L9');
    assert.deepEqual(add, [{ from: 'L9', to: 'L10' }, { from: 'L10', to: 'L11' }]);
    assert.deepEqual(remove, [{ from: 'L10', to: 'L9' }]);
    assert.deepEqual(newNumbersOf(inProgress().structure, 'L10').remove, []);
  });

  test('the status bar, "Next level", the manual input, and the automatic change read the same Levels (M2-05-R9, A8)', () => {
    const changed = deleteLevel(changeLevel(inProgress(), 'L6', { smallBlind: 300, bigBlind: 500, ante: 500, minutes: 30 }, NOW), 'L7', NOW);
    const l6 = { id: 'L6', smallBlind: 300, bigBlind: 500, ante: 500 };
    const { minutes, ...nextLevel } = nextItemOf(changed).level;
    assert.deepEqual([nextLevel, minutes], [l6, 30]);
    const form = manualFormFor(changed, 7, NOW);
    assert.deepEqual([form.smallBlindText, form.bigBlindText, form.anteText], ['500', '1000', '1000']);
    const endOfL5 = NOW + 754 * 1000;
    assert.equal(buildStatusBar(advanceClock(changed, endOfL5), endOfL5).blinds, '300/500/500');
    const startOfL7 = endOfL5 + (30 + 15) * 60 * 1000;
    const bar = buildStatusBar(advanceClock(changed, startOfL7), startOfL7);
    assert.deepEqual([bar.level, bar.blinds], ['L7', '500/1,000/1,000']);
  });

  test('during a break, the next Level follows the change of the structure', () => {
    const atBreak = anchorClock(createSessionData(SITUATION_ID.BREAK).tournament, NOW);
    const deleted = deleteLevel(atBreak, 'L7', NOW);
    assert.deepEqual([deleted.clock.nextLevelId, buildStatusBar(deleted, NOW).blinds], ['L7', '500/1,000/1,000']);
    const added = insertLevelBefore(atBreak, 'L7', { smallBlind: 350, bigBlind: 700, ante: 700, minutes: 30 }, NOW);
    assert.equal(buildStatusBar(added, NOW).blinds, '350/700/700');
  });

  test('before the start, the first Level can change and go away', () => {
    const beforeStart = createSessionData(SITUATION_ID.BEFORE_START).tournament;
    const deleted = deleteLevel(beforeStart, 'L1', NOW);
    assert.deepEqual([deleted.level, deleted.blinds.bigBlind, deleted.structure.levels.length], ['L1', 150, 9]);
  });

  test('an old "L6" in a record stays, also when the player went back to L5 and deleted L6 (M2-06-R5)', () => {
    const atL6 = advanceClock(inProgress(), NOW + 754 * 1000);
    const withFacts = recordInTheMoney(addSnapshot(atL6, { chips: 30000, time: '16:35' }), NOW, 'L6');
    const back = applyClockSync(withFacts, {
      method: SYNC_METHOD.MANUAL, levelNumber: 5, blinds: atL6.structure.levels[4], timeLeftMs: 60000, countsFromMs: NOW,
    }, NOW);
    const deleted = deleteLevelAndLater(back, 'L6', NOW);
    const snapshot = deleted.chipSnapshots.at(-1);
    assert.deepEqual([snapshot.levelId, snapshotBigBlind(snapshot, deleted.structure)], ['L6', 600]);
    assert.deepEqual([milestonesOf(deleted).inTheMoneyLevelId, milestonesOf(deleted).inTheMoneySaved.bigBlind], ['L6', 600]);
    assert.equal(snapshotBigBlind({ ...snapshot, blinds: null }, deleted.structure), null);
  });

  test('"Delete this level and all later levels" ends the structure; at the end, the structure ended (M2-06-A2)', () => {
    const deleted = deleteLevelAndLater(inProgress(), 'L8', NOW);
    assert.deepEqual(levelIds(deleted), ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7']);
    assert.equal(changeLogOf(deleted).at(-1).mark, CHANGE_MARK.DELETED);
    const ended = advanceClock(deleted, NOW + (754 + 30 * 60 + 15 * 60 + 30 * 60) * 1000);
    assert.equal(ended.clock.status, CLOCK_STATUS.STRUCTURE_ENDED);
    assert.equal(ended.level, 'L7');
  });

  test('"+ Level" adds the Level after the last Level; "+ Break" and "Same duration" change only later items (M2-05-A1, A3, A6)', () => {
    const tournament = inProgress();
    assert.equal(newLevelId(tournament), 'L11');
    const added = addLevel(tournament, { smallBlind: 1000, bigBlind: 2000, ante: 2000, minutes: 30 }, NOW);
    assert.deepEqual(levelIds(added).slice(-1), ['L11']);
    assert.deepEqual(levelsForNewBreak(tournament), ['L5', 'L7', 'L8', 'L9', 'L10']);
    const withBreak = addBreak(tournament, 'L8', 15, NOW);
    assert.deepEqual(breakAfter(withBreak.structure, 'L8'), { afterLevelId: 'L8', minutes: 15 });
    assert.equal(addBreak(tournament, 'L3', 15, NOW), tournament);
    const same = setSameDuration(tournament, 20, NOW);
    const minutes = same.structure.levels.map((level) => levelMinutesOf(same.structure, level));
    assert.deepEqual(minutes, [30, 30, 30, 30, 30, 20, 20, 20, 20, 20]);
    assert.equal(changeLogOf(same).at(-1).text, 'L6 and all later levels: 20 min');
  });

  test('the break: a change of its duration and its delete', () => {
    const changed = changeBreak(inProgress(), 'L6', 20, NOW);
    assert.equal(breakAfter(changed.structure, 'L6').minutes, 20);
    assert.equal(changeLogOf(changed).at(-1).text, 'Break after L6 changed: 15 min → 20 min');
    const deleted = deleteBreak(changed, 'L6', NOW);
    assert.equal(breakAfter(deleted.structure, 'L6'), null);
  });

  test('the change is only for this tournament: the default structure and the records do not change (M2-04-R8, M2-05-R6)', () => {
    const tournament = inProgress();
    const changed = deleteLevel(changeLevel(tournament, 'L7', L7_VALUES, NOW), 'L8', NOW);
    assert.deepEqual(changed.records, tournament.records);
    assert.equal(SAMPLE_DATA.part1.structure.levels[6].smallBlind, 400);
    assert.deepEqual(createSessionData(SITUATION_ID.ENDED).tournament.structure.levels[6].smallBlind, 400);
  });

  test('a hand recorded before a change keeps its Level and its blinds (M2-05-A4)', () => {
    const tournament = inProgress();
    const before = buildHandContext(tournament, '16:20');
    const changed = setSameDuration(changeLevel(tournament, 'L6', { ...L7_VALUES, minutes: 20 }, NOW), 25, NOW);
    assert.deepEqual([before.level, before.blinds], ['L5', { smallBlind: 200, bigBlind: 400, ante: 400 }]);
    assert.deepEqual(buildHandContext(changed, '16:21').blinds, { smallBlind: 200, bigBlind: 400, ante: 400 });
  });
});

describe('"Registration closes" follows its Level or its break (M2-08-R16)', () => {
  const closesAfter = (key) => setRegistrationCloses(inProgress(), key);

  test('after the delete of L7, the setting L8 shows L7: it is the same Level (M2-08-A17)', () => {
    assert.equal(registrationKey(deleteLevel(closesAfter('L8'), 'L7', NOW)), 'L7');
    assert.equal(registrationKey(insertLevelBefore(closesAfter('L8'), 'L7', L7_VALUES, NOW)), 'L9');
    assert.equal(registrationKey(insertLevelBefore(closesAfter('break:L6'), 'L6', L7_VALUES, NOW)), 'break:L7');
  });

  test('a setting before the change stays', () => {
    assert.equal(registrationKey(deleteLevel(closesAfter('L6'), 'L7', NOW)), 'L6');
    assert.equal(registrationKey(insertLevelBefore(closesAfter('break:L6'), 'L7', L7_VALUES, NOW)), 'break:L6');
  });

  test('after the delete of its item, the setting goes to the item before it', () => {
    assert.equal(registrationKey(deleteLevel(closesAfter('L7'), 'L7', NOW)), 'break:L6');
    assert.equal(registrationKey(deleteLevel(closesAfter('L8'), 'L8', NOW)), 'L7');
    assert.equal(registrationKey(deleteLevelAndLater(closesAfter('L9'), 'L7', NOW)), 'break:L6');
    assert.equal(registrationKey(deleteBreak(closesAfter('break:L6'), 'L6', NOW)), 'L6');
  });

  test('a break that stays after the delete of its Level keeps the setting', () => {
    assert.equal(registrationKey(deleteLevel(closesAfter('break:L6'), 'L6', NOW)), 'break:L5');
  });

  test('the App saves the time at the end of the same Level after the new numbers', () => {
    const open = { ...inProgress(), milestones: null };
    const deleted = deleteLevel(setRegistrationCloses(open, 'L8'), 'L7', NOW);
    // L5 has 12:34 left. Then L6, the break, and the new L7 (the old L8) run.
    const endOfL7 = NOW + (754 + (30 + 15 + 30) * 60) * 1000;
    assert.equal(milestonesOf(advanceClock(deleted, endOfL7 - 1000)).registrationClosedAt, null);
    const closed = milestonesOf(advanceClock(deleted, endOfL7));
    assert.deepEqual([closed.registrationClosedAt, closed.registrationSaved.bigBlind], ['17:45', 1000]);
  });

  test('"Undo" of "Next level" after a delete keeps the new number of the setting', () => {
    const next = goToNextItem(closesAfter('L9'), NOW).tournament;
    const undone = undoNextItem(deleteLevel(next, 'L8', NOW + 1000), NOW + 2000);
    assert.deepEqual([undone.level, registrationKey(undone)], ['L5', 'L8']);
  });
});

describe('the source "Custom" and the number of the changes (M2-06-R4, R10)', () => {
  test('"Default structure used" is not a change; each change counts', () => {
    const tournament = inProgress();
    assert.deepEqual([changeCountOf(tournament), changeLogOf(tournament).length], [0, 1]);
    const changed = deleteLevel(changeLevel(tournament, 'L9', { ...L7_VALUES, minutes: 20 }, NOW), 'L7', NOW);
    assert.equal(changeCountOf(changed), 2);
  });

  test('a clock sync with other blinds changes the structure; the same blinds do not', () => {
    const { blinds } = inProgress();
    const sync = { method: SYNC_METHOD.MANUAL, levelNumber: 5, timeLeftMs: 60000, countsFromMs: NOW };
    const same = applyClockSync(inProgress(), { ...sync, blinds }, NOW);
    assert.deepEqual([same.isStructureChanged, changeCountOf(same)], [false, 0]);
    const other = applyClockSync(inProgress(), { ...sync, blinds: { ...blinds, ante: 0 } }, NOW);
    assert.deepEqual([other.isStructureChanged, changeCountOf(other)], [true, 1]);
  });

  test('a structure sheet replaces the source "Custom"', () => {
    const changed = deleteLevel(inProgress(), 'L7', NOW);
    const replaced = replaceStructure(changed, structureOfSheet(sheetImageRows(0)), { kind: SOURCE_KIND.SHEET }, NOW);
    assert.deepEqual([structureSourceOf(replaced).kind, replaced.isStructureChanged], [SOURCE_KIND.SHEET, false]);
  });
});

describe('the type of the Ante "Each player" (M2-04-R9, P1-Q38)', () => {
  const antes = (tournament) => tournament.structure.levels.map((level) => level.ante);

  test('the Antes from the preset are not known; "BB Ante" gives them back (M2-04-A9)', () => {
    const tournament = inProgress();
    const eachPlayer = changeAnteType(tournament, ANTE_TYPE.EACH_PLAYER);
    assert.deepEqual(antes(eachPlayer), [100, 150, 200, 300, null, null, null, null, null, null]);
    assert.deepEqual(eachPlayer.blinds, { smallBlind: 200, bigBlind: 400, ante: null });
    assert.equal(buildStatusBar(eachPlayer, NOW).blinds, '200/400/—');
    const back = changeAnteType(eachPlayer, ANTE_TYPE.BB_ANTE);
    assert.deepEqual([antes(back), back.blinds], [antes(tournament), tournament.blinds]);
    assert.equal(back.isStructureChanged, false);
  });

  test('an Ante that the player typed stays after both changes of the type', () => {
    const eachPlayer = changeAnteType(inProgress(), ANTE_TYPE.EACH_PLAYER);
    const typed = changeLevel(eachPlayer, 'L7', { smallBlind: 400, bigBlind: 800, ante: 100, minutes: 30 }, NOW);
    assert.equal(changeLogOf(typed).at(-1).text, 'L7 changed: 400/800/— → 400/800/100');
    const back = changeAnteType(typed, ANTE_TYPE.BB_ANTE);
    assert.deepEqual([findLevel(back.structure, 'L7').ante, findLevel(back.structure, 'L8').ante], [100, 1000]);
  });

  test('an empty Ante is correct only with "Each player"', () => {
    const texts = { smallBlind: '500', bigBlind: '1000', ante: '', minutes: '30' };
    assert.equal(checkLevelTexts(texts).values, null);
    assert.equal(checkLevelTexts(texts, ANTE_TYPE.EACH_PLAYER).values.ante, null);
  });

  test('a structure sheet gives its Antes; an unknown Ante stays not known', () => {
    const levels = structureOfSheet(sheetImageRows(0), ANTE_TYPE.EACH_PLAYER).levels;
    assert.deepEqual([levels[8].ante, levels[9].ante], [1200, null]);
    const { structure } = SAMPLE_DATA.part1;
    assert.equal(structureForAnteType(structure, ANTE_TYPE.EACH_PLAYER, true).levels[0].ante, 100);
    assert.equal(structureForAnteType(structure, ANTE_TYPE.EACH_PLAYER, false).levels[0].ante, null);
    assert.equal(withAnteType(inProgress(), ANTE_TYPE.EACH_PLAYER).structure.levels[4].ante, 400);
  });
});

describe('a structure sheet or a past structure replaces the later Levels (M2-10-R8, R11)', () => {
  const sheetStructure = structureOfSheet(sheetImageRows(0).map((row) => (row.levelNumber === 3 ? { ...row, smallBlind: 150, bigBlind: 300, ante: 300 } : row)));

  test('the Levels that are over stay; the current Level keeps its number and its time left (A3)', () => {
    const tournament = inProgress();
    const replaced = replaceStructure(tournament, structureOfSheet(sheetImageRows(0)), { kind: SOURCE_KIND.SHEET }, NOW);
    assert.equal(structureSourceOf(replaced).kind, SOURCE_KIND.SHEET);
    assert.equal(replaced.level, 'L5');
    assert.equal(replaced.clock.endsAtMs, tournament.clock.endsAtMs);
    assert.equal(changeLogOf(replaced).at(-1).text, 'Structure sheet used');
    assert.deepEqual(replaced.records, tournament.records);
  });

  test('the current Level gets the blinds of the same Level of the new structure; a Level that is over does not change', () => {
    const atL3 = { ...inProgress(), level: 'L3', blinds: { smallBlind: 100, bigBlind: 200, ante: 200 } };
    const replaced = replaceStructure(atL3, sheetStructure, { kind: SOURCE_KIND.SHEET }, NOW);
    assert.deepEqual(replaced.blinds, { smallBlind: 150, bigBlind: 300, ante: 300 });
    const atL5 = replaceStructure(inProgress(), sheetStructure, { kind: SOURCE_KIND.SHEET }, NOW);
    assert.equal(atL5.structure.levels[2].smallBlind, 100);
  });

  test('the list of past structures has the structure sheets and the changed structures, the newest first', () => {
    const data = createSessionData(SITUATION_ID.IN_PROGRESS);
    const past = pastStructureTournaments(data, data.tournament.id);
    assert.deepEqual(past.map((tournament) => `${tournament.name} ${tournament.date}`), [
      'Main Event Day 1 2026-11-16', '2026-11-09 MTT NLH 2026-11-09', 'Deep Stack 2026-11-02',
    ]);
  });

  test('a copied structure has the source "Past tournament"; the past tournament does not change (A11)', () => {
    const data = createSessionData(SITUATION_ID.IN_PROGRESS);
    const [mainEvent] = pastStructureTournaments(data, data.tournament.id);
    const source = { kind: SOURCE_KIND.PAST, copiedFromName: mainEvent.name, copiedFromDate: mainEvent.date };
    const copied = replaceStructure(anchorClock(data.tournament, NOW), mainEvent.structure, source, NOW);
    assert.deepEqual(structureSourceOf(copied), source);
    assert.equal(changeLogOf(copied).at(-1).text, 'Structure copied from Main Event Day 1 (2026-11-16)');
    const changedCopy = changeLevel(copied, 'L8', L7_VALUES, NOW);
    assert.equal(mainEvent.structure.levels[7].smallBlind, 500);
    assert.notEqual(changedCopy.structure, mainEvent.structure);
  });
});

describe('the result of a structure sheet (M2-10-R2 to R6; draft P04-E)', () => {
  test('the sample image has 10 Levels, 1 break, 1 mark "Check", and 1 "Unknown"', () => {
    assert.deepEqual(sheetSummary(sheetImageRows(0)), { levels: 10, breaks: 1, checks: 1, unknown: 1 });
  });

  test('a second image adds the new Levels, one row for each Level (R4; A10)', () => {
    const merged = mergeSheetRows(sheetImageRows(0), sheetImageRows(1));
    assert.deepEqual(sheetSummary(merged), { levels: 12, breaks: 1, checks: 1, unknown: 1 });
  });

  test('a value changes in place, and its mark goes; a wrong value gives a message (R6)', () => {
    const rows = sheetImageRows(0);
    const index = rows.findIndex((row) => row.levelNumber === 8);
    const edited = editSheetValue(rows, index, 'bigBlind', '1000');
    assert.equal(edited.rows[index].checks.length, 0);
    assert.equal(editSheetValue(rows, index, 'bigBlind', 'x').error, 'Type a whole number.');
    assert.equal(editSheetValue(rows, index, 'minutes', '0').error, 'Must be more than 0.');
  });

  test('a Level with an unknown SB or BB must be completed or deleted before "Use this structure" (R6)', () => {
    const withRow = addSheetRow(sheetImageRows(0));
    assert.equal(withRow.at(-1).levelNumber, 11);
    assert.equal(canUseSheet(withRow), false);
    assert.equal(canUseSheet(deleteSheetRow(withRow, withRow.length - 1)), true);
  });

  test('the structure of the sheet: an unknown Ante gets the preset value, the BB; the break follows L6', () => {
    const structure = structureOfSheet(sheetImageRows(0));
    assert.deepEqual(structure.levels[9], { id: 'L10', smallBlind: 800, bigBlind: 1600, ante: 1600, minutes: 30 });
    assert.deepEqual(structure.breaks, [{ afterLevelId: 'L6', minutes: 15 }]);
  });

  test('a structure with Levels of other durations runs each Level with its own duration', () => {
    const deepStack = SAMPLE_DATA.part1.pastStructures['Deep Stack'].structure;
    assert.equal(levelMinutesOf(deepStack, deepStack.levels[0]), 40);
    const tournament = replaceStructure(createSessionData(SITUATION_ID.BEFORE_START).tournament, deepStack, { kind: SOURCE_KIND.SHEET }, NOW);
    assert.equal(levelMinutesOf(tournament.structure, tournament.structure.levels[3]), 40);
  });
});
