import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { settlementOf, startChipsOf } from '../js/chip-balance.js';
import {
  cardKeysTitleText, contextParts, currentContextText, handContextText, lastHandTexts, pastHandContextTexts,
  pickerRecordText, recordContextText, recordDescription, tagPanelTitleText, tagsButtonText,
} from '../js/labels.js';
import { CLOCK_STATUS, createSessionData, SITUATION_ID } from '../js/situations.js';
import { applyChanges } from '../js/state-list.js';
import { findRecord, recordFold, saveNewHand, setFoldCards } from '../js/tournament.js';

const L5_CONTEXT = {
  time: '16:17', level: 'L5', blinds: { smallBlind: 200, bigBlind: 400, ante: 400 }, heroPosition: 'CO', playerCount: 9,
};

function sampleTournament(changes = []) {
  return applyChanges(createSessionData(SITUATION_ID.IN_PROGRESS), changes).tournament;
}

/** The texts of a label function for a record and its settlement. */
function textOf(labelOf, tournament, recordId) {
  return labelOf(findRecord(tournament, recordId), settlementOf(tournament, recordId));
}

describe('the context line of the quick input page (M4-08-R8)', () => {
  test('A10: the position, the players, and the chips; the Level is in the status bar', () => {
    assert.equal(currentContextText(L5_CONTEXT, { chips: 24000, showsLevel: false }), 'CO - 9 players - 24,000 (60BB)');
  });

  test('A11: a hand of a different Level shows its Level and its blinds', () => {
    assert.equal(currentContextText(L5_CONTEXT, { chips: 24000, showsLevel: true }), 'L5 - 200/400/400 - CO - 9 players - 24,000 (60BB)');
  });

  test('P06-R: an unknown position has no players, and an unknown BB gives "—"', () => {
    const context = { level: null, blinds: null, heroPosition: null, playerCount: 9 };
    assert.equal(currentContextText(context, { chips: 20000, showsLevel: false }), 'Position unknown - 20,000 (—)');
  });

  test('P06-S: a position to calibrate has the mark "?"', () => {
    const context = { ...L5_CONTEXT, isPositionToCalibrate: true };
    assert.equal(currentContextText(context, { chips: 24400, showsLevel: false }), 'CO ? - 9 players - 24,400 (61BB)');
  });

  test('P06-X: a hand of the history has its time, its Level, and its position as the position keys show it', () => {
    assert.equal(recordContextText(findRecord(sampleTournament(), 22).context), '16:05 - L5 - 200/400/400 - MP2 - 9 players');
    assert.equal(recordContextText({ ...L5_CONTEXT, heroPosition: null }), '16:17 - L5 - 200/400/400 - Position unknown - 9 players');
  });

  test('P06-Y: a missed hand names the record before it, and its Level is not sure', () => {
    const { context } = findRecord(sampleTournament(), 12);
    assert.deepEqual(pastHandContextTexts(context, 12), { text: 'Past hand, after #12 -', unsureText: 'L3 - 100/200/200' });
  });
});

describe('the last-hand strip (M4-04-R6, drafts P06-I to P06-Q)', () => {
  test('a fold with no input shows its status and "not recorded"', () => {
    const tournament = sampleTournament();
    assert.deepEqual(textOf(lastHandTexts, tournament, 27), { title: '#27 Fold - not recorded', detail: '' });
    assert.deepEqual(textOf(lastHandTexts, tournament, 25), { title: '#25 Lose -2BB - not recorded', detail: '' });
  });

  test('a settled hand shows its status and its text; a hand that waits shows its text and "Saved"', () => {
    const tournament = sampleTournament();
    const text = 'AKo r2bb BB c / K72 b1k BB f';
    assert.deepEqual(textOf(lastHandTexts, tournament, 26), { title: '#26 Win +3BB', detail: text });
    const saved = saveNewHand(tournament, { text, tags: [], context: L5_CONTEXT, isDraft: false });
    assert.deepEqual(textOf(lastHandTexts, saved, 28), { title: `#28 ${text}`, detail: 'Saved' });
  });

  test('A9: after "+ Add cards", the fold shows "72o f" and no "not recorded"', () => {
    const tournament = setFoldCards(sampleTournament(), 27, '72o');
    assert.deepEqual(textOf(lastHandTexts, tournament, 27), { title: '#27 Fold', detail: '72o f' });
    assert.equal(cardKeysTitleText(findRecord(tournament, 27)), '#27 cards: 72o');
    assert.equal(cardKeysTitleText(findRecord(sampleTournament(), 27)), '#27 cards:');
  });

  test('a fold with an unknown position is pending (M5-05-R11)', () => {
    const tournament = { ...sampleTournament(), heroPosition: null, table: { ...sampleTournament().table, isSet: false } };
    assert.equal(textOf(lastHandTexts, recordFold(tournament, { time: '16:17' }), 28).title, '#28 Pending - not recorded');
  });
});

describe('the tags and the texts that other pages use', () => {
  test('the control "Tags" shows the number of the selected tags (P06-I, P06-J, P06-K)', () => {
    assert.deepEqual([tagsButtonText(0), tagsButtonText(2), tagPanelTitleText(28)], ['Tags', 'Tags 2', 'Tags - hand 28']);
  });

  test('the positions UTG+1 to UTG+3 show as "MP" (P1-C17)', () => {
    const parts = contextParts({ level: 'L5', blinds: null, heroPosition: 'UTG+2' }, null);
    assert.deepEqual(parts, ['L5', 'Blinds unknown', 'MP', 'Chips unknown']);
  });

  test('the context line of P08', () => {
    assert.equal(handContextText(L5_CONTEXT, 24000), '16:17 · L5 · 200/400/400 · CO · 24,000 (60BB)');
    assert.equal(handContextText({ ...L5_CONTEXT, level: null, blinds: null }, 24000), '16:17 · Level unknown · Blinds unknown · CO · 24,000 (—)');
  });

  test('a clock status that is not running does not change the text of a saved context', () => {
    const tournament = sampleTournament([{ path: 'tournament.clock.status', value: CLOCK_STATUS.NOT_SYNCED }]);
    assert.equal(handContextText(findRecord(tournament, 26).context, startChipsOf(tournament, 26)), '16:13 · L5 · 200/400/400 · SB · 23,200 (58BB)');
  });

  test('a record is its text, or the status of a hand that is not recorded', () => {
    const tournament = sampleTournament();
    assert.equal(textOf(recordDescription, tournament, 24), '72o f');
    assert.deepEqual(textOf(pickerRecordText, tournament, 12), { head: '#12 · 15:20 · L3', main: 'Fold - not recorded' });
  });
});
