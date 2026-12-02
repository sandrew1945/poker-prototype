import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { applyCardKey, CARD_KEYS, isCardKeyId, isCompleteHoleCards } from '../js/card-keys.js';

function pressAll(keyIds, start = '') {
  return keyIds.reduce((holeCards, keyId) => applyCardKey(holeCards, keyId), start);
}

describe('card keys of P06 (P06-C19, M4-04-R13)', () => {
  test('has the 13 ranks, "s", "o", and the delete key', () => {
    assert.deepEqual(CARD_KEYS.map((key) => key.label), [
      'A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2', 's', 'o', '⌫',
    ]);
  });

  test('7, 2, o gives "72o" (M4-04-A9)', () => {
    assert.equal(pressAll(['7', '2', 'o']), '72o');
  });

  test('a third rank, or a class after a pair or after one rank, changes nothing', () => {
    assert.equal(pressAll(['A', 'K', 'Q']), 'AK');
    assert.equal(pressAll(['Q', 'Q', 's']), 'QQ');
    assert.equal(pressAll(['A', 's']), 'A');
  });

  test('a second class key replaces the class, and the delete key removes the last character', () => {
    assert.equal(pressAll(['7', '2', 'o', 's']), '72s');
    assert.equal(pressAll(['7', '2', 'o', 'delete', 'delete']), '7');
    assert.equal(applyCardKey('', 'delete'), '');
  });

  test('the cards are complete for a pair, or two ranks with "s" or "o"', () => {
    assert.equal(isCompleteHoleCards('72o'), true);
    assert.equal(isCompleteHoleCards('QQ'), true);
    assert.equal(isCompleteHoleCards('72'), false);
    assert.equal(isCompleteHoleCards('7'), false);
  });

  test('rejects a key that is not a card key', () => {
    assert.equal(isCardKeyId('x'), false);
    assert.throws(() => applyCardKey('', 'x'), RangeError);
  });
});
