import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  contextParts, continuationTitleText, countsText, firstToCompleteText, handContextText, handsButtonText,
  inputTitleText, lastSnapshotTexts, nextHandContextText, nextHandTitleText, pastHandContextText, pickerRecordText,
  recentRecordText, recordDescription, resultBarText, toCompleteTitleText,
} from '../js/labels.js';
import { settlementOf, startChipsOf } from '../js/chip-balance.js';
import { currentHandNumber } from '../js/hand-numbers.js';
import { CLOCK_STATUS, createSessionData, SITUATION_ID } from '../js/situations.js';
import { applyChanges, findListedState } from '../js/state-list.js';
import { countHands, draftQueue, findRecord, lastChipSnapshot } from '../js/tournament.js';

function tournamentOf(situationId, changes = []) {
  return applyChanges(createSessionData(situationId), changes).tournament;
}

/** The texts of a label function for a record and its settlement. */
function textOf(labelOf, tournament, recordId) {
  return labelOf(findRecord(tournament, recordId), settlementOf(tournament, recordId));
}

function listedTournament(stateId) {
  const listed = findListedState(stateId);
  return tournamentOf(listed.situationId, listed.changes);
}

describe('P06: the next-hand card and the counts (drafts P06-A to P06-H)', () => {
  test('P06-A: "Next: hand 28" and "L5 · 200/400/400 · CO · 24,400 (61BB)"', () => {
    const tournament = tournamentOf(SITUATION_ID.IN_PROGRESS);
    assert.equal(nextHandTitleText(currentHandNumber(tournament)), 'Next: hand 28');
    assert.equal(nextHandContextText(tournament), 'L5 · 200/400/400 · CO · 24,400 (61BB)');
    assert.equal(countsText(countHands(tournament.records)), 'Recorded 9 · Not recorded 18 · To complete 2');
    assert.equal(handsButtonText(2), 'Hands · 2');
  });

  test('P06-B: the position to calibrate has the mark "?", and a pending hand gives the mark "Pending" (P2-Q40)', () => {
    assert.equal(nextHandContextText(listedTournament('P06-B')), 'L5 · 200/400/400 · HJ ? · 24,400 (61BB) · Pending');
    assert.equal(continuationTitleText(28), 'Hand 28 · Draft · saved automatically');
  });

  test('P06-C: during the break, the next hand has the context of L7', () => {
    assert.equal(nextHandContextText(tournamentOf(SITUATION_ID.BREAK)), 'L7 · 400/800/800 · CO · 24,400 (31BB)');
  });

  test('P06-D: before the start, the unknown context stays "unknown" (M4-08-R4)', () => {
    const tournament = tournamentOf(SITUATION_ID.BEFORE_START);
    assert.equal(nextHandTitleText(currentHandNumber(tournament)), 'Next: hand 1');
    assert.equal(nextHandContextText(tournament), 'Level unknown · Position unknown · Chips unknown');
    assert.equal(handsButtonText(0), 'Hands');
  });

  test('P06-G and P06-H: the BB number uses the new BB (M5-02-R5)', () => {
    assert.equal(nextHandContextText(listedTournament('P06-G')), 'L6 · 300/600/600 · CO · 24,400 (41BB)');
    assert.equal(nextHandContextText(listedTournament('P06-H')), 'L10 · 800/1,600/1,600 · CO · 24,400 (15BB)');
  });

  test('the positions UTG+1 to UTG+3 show as "MP" (P1-C17)', () => {
    const parts = contextParts({ level: 'L5', blinds: null, heroPosition: 'UTG+2' }, null);
    assert.deepEqual(parts, ['L5', 'Blinds unknown', 'MP', 'Chips unknown']);
  });
});

describe('P06: the last records and the result strip', () => {
  test('the rows: a hand that is not recorded shows its status, a different hand shows its text', () => {
    const tournament = tournamentOf(SITUATION_ID.IN_PROGRESS);
    const rowOf = (recordId) => textOf(recentRecordText, tournament, recordId);
    assert.deepEqual(rowOf(27), { head: '#27 · 16:15', main: 'Fold - not recorded', tag: '' });
    assert.deepEqual(rowOf(25), { head: '#25 · 16:11', main: 'Lose -2BB - not recorded', tag: '' });
    assert.deepEqual(rowOf(22), { head: '#22 · 16:05', main: 'QQ ai', tag: 'Draft' });
  });

  test('P06-E and P06-F: a fold with cards, and a hand "To parse"', () => {
    assert.equal(textOf(recordDescription, listedTournament('P06-E'), 27), '72o f');
    assert.equal(textOf(recentRecordText, listedTournament('P06-F'), 28).tag, 'To parse');
  });

  test('the result strip after a fold, after the cards, and after a save', () => {
    const stripOf = (stateId, isNetworkOn) => {
      const tournament = listedTournament(stateId);
      const { lastResult } = tournament;
      const record = findRecord(tournament, lastResult.recordId);
      return resultBarText(lastResult, { record, settlement: settlementOf(tournament, record.id), isNetworkOn });
    };
    assert.equal(stripOf('P06-A', true), 'Hand 27: Fold - not recorded');
    assert.equal(stripOf('P06-E', true), 'Hand 27: 72o f');
    assert.equal(stripOf('P06-F', true), 'Hand 28 saved.');
    assert.equal(stripOf('P06-F', false), 'Hand 28 saved. Parse waits for the network.');
  });

  test('P06-C: the cards of the break', () => {
    const tournament = tournamentOf(SITUATION_ID.BREAK);
    assert.equal(toCompleteTitleText(3), 'To complete: 3 hands');
    assert.equal(toCompleteTitleText(1), 'To complete: 1 hand');
    assert.equal(firstToCompleteText(draftQueue(tournament)[0]), 'First: #20 · A? r BB c / K72 · Key hand');
    assert.deepEqual(lastSnapshotTexts(lastChipSnapshot(tournament), tournament.structure), {
      title: 'Last snapshot: 24,000 (60BB)',
      detail: '16:08 · L5',
    });
  });
});

describe('P07: the title and the context bar (drafts P07-A to P07-J)', () => {
  test('a new hand: "Hand 28" and "16:17 · L5 · 200/400/400 · CO · 24,000 (60BB)"', () => {
    const context = {
      time: '16:17', level: 'L5', blinds: { smallBlind: 200, bigBlind: 400, ante: 400 }, heroPosition: 'CO',
    };
    assert.equal(inputTitleText(28, false), 'Hand 28');
    assert.equal(handContextText(context, 24000), '16:17 · L5 · 200/400/400 · CO · 24,000 (60BB)');
  });

  test('P07-H: the BB is not known', () => {
    const context = { time: '16:17', level: null, blinds: null, heroPosition: 'CO' };
    assert.equal(handContextText(context, 24000), '16:17 · Level unknown · Blinds unknown · CO · 24,000 (—)');
  });

  test('P07-I and P07-J: a past hand', () => {
    assert.equal(inputTitleText(28, true), 'Past hand');
    assert.equal(pastHandContextText(27), 'Past hand · after hand 27');
    const tournament = tournamentOf(SITUATION_ID.IN_PROGRESS);
    assert.deepEqual(textOf(pickerRecordText, tournament, 12), { head: '#12 · 15:20 · L3', main: 'Fold - not recorded' });
  });

  test('a clock status that is not running does not change the text of a saved context', () => {
    const tournament = tournamentOf(SITUATION_ID.IN_PROGRESS, [{ path: 'tournament.clock.status', value: CLOCK_STATUS.NOT_SYNCED }]);
    assert.equal(handContextText(findRecord(tournament, 26).context, startChipsOf(tournament, 26)), '16:13 · L5 · 200/400/400 · SB · 23,200 (58BB)');
  });
});
