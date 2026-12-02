import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  contextParts, continuationTitleText, countsText, firstToCompleteText, handContextText, handsButtonText,
  inputTitleText, lastSnapshotTexts, nextHandContextText, nextHandTitleText, pastHandContextText, pickerRecordText,
  recentRecordText, recordDescription, resultBarText, toCompleteTitleText,
} from '../js/labels.js';
import { CLOCK_STATUS, createSessionData, SITUATION_ID } from '../js/situations.js';
import { applyChanges, findListedState } from '../js/state-list.js';
import { draftQueue, findRecord, lastChipSnapshot, RECORD_KIND } from '../js/tournament.js';

function tournamentOf(situationId, changes = []) {
  return applyChanges(createSessionData(situationId), changes).tournament;
}

function listedTournament(stateId) {
  const listed = findListedState(stateId);
  return tournamentOf(listed.situationId, listed.changes);
}

describe('P06: the next-hand card and the counts (drafts P06-A to P06-H)', () => {
  test('P06-A: "Next: hand 28" and "L5 · 200/400/400 · CO · 24,000 (60BB)"', () => {
    const tournament = tournamentOf(SITUATION_ID.IN_PROGRESS);
    assert.equal(nextHandTitleText(tournament.nextHandNumber), 'Next: hand 28');
    assert.equal(nextHandContextText(tournament), 'L5 · 200/400/400 · CO · 24,000 (60BB)');
    assert.equal(countsText(tournament.counts), 'Recorded 23 · Skipped 4 · To complete 3');
    assert.equal(handsButtonText(tournament.counts.pending), 'Hands · 3');
  });

  test('P06-B: the position to calibrate has the mark "?"', () => {
    assert.equal(nextHandContextText(listedTournament('P06-B')), 'L5 · 200/400/400 · HJ ? · 24,000 (60BB)');
    assert.equal(continuationTitleText(28), 'Hand 28 · Draft · saved automatically');
  });

  test('P06-C: during the break, the next hand has the context of L7', () => {
    assert.equal(nextHandContextText(tournamentOf(SITUATION_ID.BREAK)), 'L7 · 400/800/800 · CO · 24,000 (30BB)');
  });

  test('P06-D: before the start, the unknown context stays "unknown" (M4-08-R4)', () => {
    const tournament = tournamentOf(SITUATION_ID.BEFORE_START);
    assert.equal(nextHandTitleText(tournament.nextHandNumber), 'Next: hand 1');
    assert.equal(nextHandContextText(tournament), 'Level unknown · Position unknown · Chips unknown');
    assert.equal(handsButtonText(0), 'Hands');
  });

  test('P06-G and P06-H: the BB number uses the new BB (M5-02-R5)', () => {
    assert.equal(nextHandContextText(listedTournament('P06-G')), 'L6 · 300/600/600 · CO · 24,000 (40BB)');
    assert.equal(nextHandContextText(listedTournament('P06-H')), 'L10 · 800/1,600/1,600 · CO · 24,000 (15BB)');
  });

  test('the positions UTG+1 to UTG+3 show as "MP" (P1-C17)', () => {
    const parts = contextParts({ level: 'L5', blinds: null, heroPosition: 'UTG+2', chips: null });
    assert.deepEqual(parts, ['L5', 'Blinds unknown', 'MP', 'Chips unknown']);
  });
});

describe('P06: the last records and the result strip', () => {
  test('the rows of the drafts: a fold, a Draft, and a skip', () => {
    const tournament = tournamentOf(SITUATION_ID.IN_PROGRESS);
    assert.deepEqual(recentRecordText(findRecord(tournament, 27)), { head: '#27 · 16:15', main: 'Fold (cards unknown)', tag: '' });
    assert.deepEqual(recentRecordText(findRecord(tournament, 26)), { head: '#26 · 16:13', main: 'AKo r2.5bb BB c', tag: 'Draft' });
    assert.deepEqual(recentRecordText(findRecord(tournament, 25)), { head: '#25 · 16:11', main: 'Skip', tag: '' });
  });

  test('P06-E and P06-F: a fold with cards, and a hand "To parse"', () => {
    assert.equal(recordDescription(findRecord(listedTournament('P06-E'), 27)), '72o f');
    assert.equal(recentRecordText(findRecord(listedTournament('P06-F'), 28)).tag, 'To parse');
  });

  test('the result strip after a one-tap record, after the cards, and after a save', () => {
    const fold = { handNumber: 27, kind: RECORD_KIND.FOLD, text: '', canUndo: true, isUpdate: false };
    assert.equal(resultBarText(fold, true), 'Hand 27: Fold');
    assert.equal(resultBarText({ ...fold, text: '72o f' }, true), 'Hand 27: 72o f');
    assert.equal(resultBarText({ ...fold, kind: RECORD_KIND.SKIP, handNumber: 25 }, true), 'Hand 25: Skip');
    const saved = { handNumber: 28, kind: RECORD_KIND.HAND, text: 'AQs r', canUndo: false, isUpdate: false };
    assert.equal(resultBarText(saved, true), 'Hand 28 saved.');
    assert.equal(resultBarText(saved, false), 'Hand 28 saved. Parse waits for the network.');
  });

  test('P06-C: the cards of the break', () => {
    const tournament = tournamentOf(SITUATION_ID.BREAK);
    assert.equal(toCompleteTitleText(3), 'To complete: 3 hands');
    assert.equal(toCompleteTitleText(1), 'To complete: 1 hand');
    assert.equal(firstToCompleteText(draftQueue(tournament)[0]), 'First: #22 · QQ ai · Important');
    assert.deepEqual(lastSnapshotTexts(lastChipSnapshot(tournament), tournament.structure), {
      title: 'Last snapshot: 24,000 (60BB)',
      detail: '16:02 · L5',
    });
  });
});

describe('P07: the title and the context bar (drafts P07-A to P07-J)', () => {
  test('a new hand: "Hand 28" and "16:17 · L5 · 200/400/400 · CO · 24,000 (60BB)"', () => {
    const context = {
      time: '16:17', level: 'L5', blinds: { smallBlind: 200, bigBlind: 400, ante: 400 }, heroPosition: 'CO', chips: 24000,
    };
    assert.equal(inputTitleText(28, false), 'Hand 28');
    assert.equal(handContextText(context), '16:17 · L5 · 200/400/400 · CO · 24,000 (60BB)');
  });

  test('P07-H: the BB is not known', () => {
    const context = { time: '16:17', level: null, blinds: null, heroPosition: 'CO', chips: 24000 };
    assert.equal(handContextText(context), '16:17 · Level unknown · Blinds unknown · CO · 24,000 (—)');
  });

  test('P07-I and P07-J: a past hand', () => {
    assert.equal(inputTitleText(28, true), 'Past hand');
    assert.equal(pastHandContextText(27), 'Past hand · after hand 27');
    const tournament = tournamentOf(SITUATION_ID.IN_PROGRESS);
    assert.deepEqual(pickerRecordText(findRecord(tournament, 12)), { head: '#12 · 15:20 · L3', main: 'Fold (cards unknown)' });
  });

  test('a clock status that is not running does not change the text of a saved context', () => {
    const tournament = tournamentOf(SITUATION_ID.IN_PROGRESS, [{ path: 'tournament.clock.status', value: CLOCK_STATUS.NOT_SYNCED }]);
    assert.equal(handContextText(findRecord(tournament, 26).context), '16:13 · L5 · 200/400/400 · SB · 24,000 (60BB)');
  });
});
