import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { currentHandNumber, handNumberOf, recordIdOf, withHandNumbers, withHandNumbersOfNow } from '../js/hand-numbers.js';
import { createSessionData, SITUATION_ID } from '../js/situations.js';
import { deleteRecord, savePastHand } from '../js/tournament.js';

const PAST_HAND = { text: 'QQ r1k BTN c', tags: [], isDraft: false, time: '16:20' };

function sampleTournament() {
  return createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
}

describe('the internal number and the display number of a hand (M4-10-R19, O12)', () => {
  test('the display numbers follow the order of the hands from 1', () => {
    const records = withHandNumbers([{ id: 4 }, { id: 9, handNumber: 7 }, { id: 5, handNumber: 3 }]);
    assert.deepEqual(records, [{ id: 4, handNumber: 1 }, { id: 9, handNumber: 2 }, { id: 5, handNumber: 3 }]);
  });

  test('a hand is found by its internal number and by its display number', () => {
    const tournament = savePastHand(sampleTournament(), { ...PAST_HAND, afterRecordId: 12 });
    assert.deepEqual([handNumberOf(tournament, 20), recordIdOf(tournament, 21)], [21, 20]);
    assert.deepEqual([handNumberOf(tournament, 29), recordIdOf(tournament, 13)], [13, 29]);
  });

  test('the current hand has the two numbers before its save', () => {
    const tournament = sampleTournament();
    assert.deepEqual([handNumberOf(tournament, 28), recordIdOf(tournament, 28)], [28, 28]);
    const inserted = savePastHand(tournament, { ...PAST_HAND, afterRecordId: 12 });
    assert.deepEqual([handNumberOf(inserted, 28), recordIdOf(inserted, 29), currentHandNumber(inserted)], [29, 28, 29]);
  });

  test('a number with no hand gives null', () => {
    const tournament = sampleTournament();
    for (const handNumber of [0, 29, 99]) {
      assert.equal(recordIdOf(tournament, handNumber), null, String(handNumber));
    }
    assert.equal(handNumberOf(deleteRecord(tournament, 20), 20), null);
  });

  test('a saved AI text shows the numbers of now, and it names a deleted hand', () => {
    const text = '#19 won. #20 and #22 are Drafts.';
    const inserted = savePastHand(sampleTournament(), { ...PAST_HAND, afterRecordId: 19 });
    assert.equal(withHandNumbersOfNow(text, inserted), '#19 won. #21 and #23 are Drafts.');
    assert.equal(withHandNumbersOfNow(text, deleteRecord(sampleTournament(), 20)), '#19 won. a deleted hand and #21 are Drafts.');
  });
});
