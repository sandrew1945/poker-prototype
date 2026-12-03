import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { CHANGE_MARK, changeLogOf } from '../js/change-log.js';
import { advanceClock, anchorClock } from '../js/clock.js';
import { SAMPLE_DATA } from '../js/sample-data/index.js';
import { createSessionData, SITUATION_ID } from '../js/situations.js';
import { breakAfter, levelMinutesOf } from '../js/structure.js';
import {
  addBreak, addLevel, changeBreak, changeLevel, checkLevelTexts, deleteBreak, deleteLevel, deleteLevelAndLater, ITEM_STATE,
  itemsWithState, LEVEL_CHECK_TEXT, levelsForNewBreak, newLevelId, pastStructureTournaments, replaceStructure,
  setSameDuration, skipLevel, SOURCE_KIND, structureSourceOf,
} from '../js/structure-edit.js';
import {
  addSheetRow, canUseSheet, deleteSheetRow, editSheetValue, mergeSheetRows, sheetImageRows, sheetSummary, structureOfSheet,
} from '../js/structure-sheet.js';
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
    assert.equal(skipLevel(tournament, 'L4', NOW), tournament);
  });

  test('a skipped Level does not run; the change log keeps it with "Skipped" (M2-06-R1, R6; A1)', () => {
    const skipped = skipLevel(inProgress(), 'L6', NOW);
    assert.deepEqual(levelIds(skipped), ['L1', 'L2', 'L3', 'L4', 'L5', 'L7', 'L8', 'L9', 'L10']);
    assert.deepEqual(changeLogOf(skipped).at(-1), { time: '16:17', text: 'L6 skipped', mark: CHANGE_MARK.SKIPPED });
    // The break after L6 stays in its place: it is now after L5.
    assert.deepEqual(skipped.structure.breaks, [{ afterLevelId: 'L5', minutes: 15 }]);
    const afterL5 = advanceClock(skipped, NOW + (754 + 15 * 60) * 1000);
    assert.equal(afterL5.level, 'L7');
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
    assert.equal(changeLogOf(changed).at(-1).text, 'Break after L6 changed: 15 → 20 min');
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
