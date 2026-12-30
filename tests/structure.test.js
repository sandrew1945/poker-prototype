import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { SAMPLE_DATA } from '../js/sample-data/index.js';
import { clockTimeOf, findLevel, levelAtTime, minutesFromStart, minutesOf, nextLevel } from '../js/structure.js';

const STRUCTURE = SAMPLE_DATA.part1.structure;

describe('clock times', () => {
  test('converts a clock time to minutes and back', () => {
    assert.equal(minutesOf('16:15'), 975);
    assert.equal(clockTimeOf(975), '16:15');
    assert.equal(clockTimeOf(845.6), '14:06');
  });

  test('gives the minutes from the start of a tournament, also after midnight', () => {
    assert.deepEqual(['20:00', '23:30', '00:00', '00:30'].map((time) => minutesFromStart('20:00', time)), [0, 210, 240, 270]);
  });

  test('rejects a text that is not a clock time', () => {
    assert.throws(() => minutesOf('4pm'), RangeError);
  });
});

describe('the sample structure (30 minutes for each Level, break after L6)', () => {
  test('gives the Level at a clock time', () => {
    assert.equal(levelAtTime(STRUCTURE, '14:00', '14:00').id, 'L1');
    assert.equal(levelAtTime(STRUCTURE, '14:00', '16:15').id, 'L5');
    assert.equal(levelAtTime(STRUCTURE, '14:00', '17:05').id, 'L6');
    assert.equal(levelAtTime(STRUCTURE, '14:00', '17:15').id, 'L7');
    assert.equal(levelAtTime(STRUCTURE, '14:00', '23:00').id, 'L10');
  });

  test('gives the next Level, and null after the last Level', () => {
    assert.equal(nextLevel(STRUCTURE, 'L6').id, 'L7');
    assert.equal(nextLevel(STRUCTURE, 'L10'), null);
    assert.deepEqual(findLevel(STRUCTURE, 'L5'), { id: 'L5', smallBlind: 200, bigBlind: 400, ante: 400 });
    assert.throws(() => findLevel(STRUCTURE, 'L11'), RangeError);
  });
});
