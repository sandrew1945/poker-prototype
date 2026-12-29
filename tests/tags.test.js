import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { hasGoldStar, TAG_ID, tagLabelsOf, TAGS, tagsOf, toggleTag } from '../js/tags.js';

describe('the four star tags (M4-09-R17, O5)', () => {
  test('the tags have a fixed order, a color, and a text', () => {
    assert.deepEqual(TAGS.map(({ color, label }) => [color, label]), [
      ['gold', 'Key hand'], ['orange', 'Turning point'], ['blue', 'Question'], ['purple', 'Review later'],
    ]);
  });

  test('the player can select none, one, or more tags, and remove a tag', () => {
    const one = toggleTag([], TAG_ID.QUESTION);
    const two = toggleTag(one, TAG_ID.KEY_HAND);
    assert.deepEqual([one, two], [['question'], ['keyHand', 'question']]);
    assert.deepEqual(toggleTag(toggleTag(two, TAG_ID.KEY_HAND), TAG_ID.QUESTION), []);
    assert.throws(() => toggleTag([], 'important'), RangeError);
  });

  test('an old mark "Important" becomes the gold star', () => {
    assert.deepEqual(tagsOf({ isImportant: true }), [TAG_ID.KEY_HAND]);
    assert.deepEqual(tagsOf({ isImportant: false }), []);
    assert.equal(hasGoldStar({ isImportant: true }), true);
  });

  test('only the gold star has the function of the old mark', () => {
    assert.equal(hasGoldStar({ tags: ['turningPoint', 'question', 'reviewLater'] }), false);
    assert.equal(hasGoldStar({ tags: ['keyHand'] }), true);
  });

  test('a value that is not a tag is left out, and the texts follow the fixed order', () => {
    assert.deepEqual(tagsOf({ tags: ['reviewLater', 'red', 'keyHand'] }), ['keyHand', 'reviewLater']);
    assert.deepEqual(tagLabelsOf({ tags: ['reviewLater', 'keyHand'] }), ['Key hand', 'Review later']);
  });
});
