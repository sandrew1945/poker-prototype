import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  createEntry, DELETE_KEY_ID, findKey, heroKeyId, isBlankText, keyboardRows, pressKey, removeSelection,
  replaceEntryText, ROLE_KEYS, SPACE_KEY, SPACE_KEY_ID, textForSave,
} from '../js/keyboard.js';
import { TEST_TASKS } from '../js/session-plan.js';

const PLAYER_COUNT = 9;

/** Presses the keys in order from an empty box and keeps the text after each key. */
function typeKeys(keyIds, start = createEntry()) {
  const steps = [];
  let entry = start;
  for (const keyId of keyIds) {
    entry = pressKey(entry, findKey(keyId, PLAYER_COUNT));
    steps.push(entry.text);
  }
  return { entry, steps };
}

describe('poker keyboard layout (P07-K1 to P07-K5)', () => {
  test('has five rows of nine keys for a table of nine players', () => {
    const rows = keyboardRows(PLAYER_COUNT);
    assert.deepEqual(rows.map((row) => row.rowId), ['K1', 'K2', 'K3', 'K4', 'K5']);
    for (const row of rows) {
      assert.equal(row.keys.length, 9, `row ${row.rowId}`);
    }
  });

  test('gives the keys of Part 2, section 4.2, with the position names of Part 1 (P07-K1, P2-X3)', () => {
    const labels = keyboardRows(PLAYER_COUNT).map((row) => row.keys.map((key) => key.label));
    assert.deepEqual(labels, [
      ['UTG', 'MP1', 'MP2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
      ['f', 'x', 'c', 'b', 'r', 'ai', '/', 'win', 'lose'],
      ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6'],
      ['5', '4', '3', '2', '1', '0', '.', 'k', 'bb'],
      ['♠', '♥', '♦', '♣', 's', 'o', '?', '+', '⌫'],
    ]);
  });

  test('gives the English hints of the draft P06-I', () => {
    const hints = keyboardRows(PLAYER_COUNT).slice(1).map((row) => row.keys.map((key) => key.hint));
    assert.deepEqual(hints, [
      ['fold', 'check', 'call', 'bet', 'raise to', 'all-in', 'street', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '×1000', 'BB'],
      ['', '', '', '', 'suited', 'offsuit', 'unknown', 'raise by', 'delete'],
    ]);
    assert.equal(SPACE_KEY.label, 'space');
  });

  test('shows the positions of the current number of players (M4-02-A3; drafts P06-V and P06-W)', () => {
    assert.deepEqual(keyboardRows(8)[0].keys.map((key) => key.label), ['UTG', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    assert.deepEqual(
      keyboardRows(10)[0].keys.map((key) => key.label),
      ['UTG', 'MP1', 'MP2', 'MP3', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
    );
  });

  test('marks the key of Hero by the position of the hand (M4-02-R4)', () => {
    assert.equal(heroKeyId('CO', 9), 'CO');
    assert.equal(heroKeyId('UTG+1', 9), 'MP1');
    assert.equal(heroKeyId('UTG+1', 8), 'MP');
    assert.equal(heroKeyId('MP2', 9), 'MP2');
    assert.equal(heroKeyId(null, 9), null);
  });

  test('a position key adds its name and a space (section 4.2)', () => {
    assert.equal(typeKeys(['K', 'Q', 's', 'r', 'MP1', 'c']).entry.text, 'KQs r MP1 c');
    assert.equal(pressKey(createEntry('QQ r1k'), findKey('MP3', 10)).text, 'QQ r1k MP3 ');
  });

  test('rejects an unknown key', () => {
    assert.throws(() => findKey('Z', PLAYER_COUNT), RangeError);
  });
});

describe('the keys H and V (M4-02-R9, R10, O6)', () => {
  test('are in row K6 with the hints "Hero" and "opponent"', () => {
    assert.deepEqual(ROLE_KEYS.map((key) => [key.id, key.label, key.hint]), [['H', 'H', 'Hero'], ['V', 'V', 'opponent']]);
  });

  test('A7: "AKo r2.5bb V c" needs 10 key presses, with no space key', () => {
    const { entry, steps } = typeKeys(['A', 'K', 'o', 'r', '2', '.', '5', 'bb', 'V', 'c']);
    assert.equal(entry.text, 'AKo r2.5bb V c');
    assert.equal(steps.length, 10);
    assert.equal(steps.at(-2), 'AKo r2.5bb V ');
  });

  test('A8: "BTN r2.5bb H c" needs 8 key presses; two presses of the delete key remove "c" and "H"', () => {
    const { entry, steps } = typeKeys(['BTN', 'r', '2', '.', '5', 'bb', 'H', 'c']);
    assert.deepEqual([entry.text, steps.length], ['BTN r2.5bb H c', 8]);
    assert.equal(typeKeys([DELETE_KEY_ID, DELETE_KEY_ID], entry).entry.text, 'BTN r2.5bb');
  });
});

describe('space rules (Part 2, section 4.2)', () => {
  test('gives the texts of the example in Part 2 after each key', () => {
    const { steps } = typeKeys(['A', 'K', 'o', 'r', '2', '.', '5', 'bb', 'BB', 'c']);
    assert.deepEqual(
      [steps[2], steps[3], steps[6], steps[7], steps[8], steps[9]],
      ['AKo', 'AKo r', 'AKo r2.5', 'AKo r2.5bb', 'AKo r2.5bb BB ', 'AKo r2.5bb BB c'],
    );
  });

  test('adds no leading space at the start of the box', () => {
    assert.equal(typeKeys(['BTN', 'r']).entry.text, 'BTN r');
  });

  test('adds no leading space after a space', () => {
    assert.equal(typeKeys(['A', SPACE_KEY_ID, 'x']).entry.text, 'A x');
  });

  test('inserts at the caret', () => {
    const start = createEntry('AKo BB c', 3);
    assert.equal(typeKeys(['r', '3', 'k'], start).entry.text, 'AKo r3k BB c');
  });

  test('removes the spaces at the end before the save (rule 4)', () => {
    assert.equal(textForSave('AKo r2.5bb BB '), 'AKo r2.5bb BB');
  });
});

describe('example hands of the task T09 (Part 2, section 4.3)', () => {
  const expectedKeyPresses = { 'T09-example-1': 10, 'T09-example-2': 19, 'T09-example-3': 43 };

  for (const task of TEST_TASKS.filter((candidate) => candidate.taskId === 'T09')) {
    test(`${task.id} gives the reference text with ${expectedKeyPresses[task.id]} key presses`, () => {
      const { entry } = typeKeys(task.keySequence);
      assert.equal(textForSave(entry.text), task.reference);
      assert.equal(task.keySequence.length, expectedKeyPresses[task.id]);
    });
  }

  test('the T10 tasks complete a Draft with their keys', () => {
    const shorthand = TEST_TASKS.find((task) => task.id === 'T10-shorthand');
    const fromDraft = typeKeys(shorthand.keySequence, createEntry('AKo r2.5bb BB c')).entry;
    assert.equal(fromDraft.text, 'AKo r2.5bb BB c / K72 x BB b1200 f');
    assert.equal(shorthand.keySequence.length, 12);
    const continued = TEST_TASKS.find((task) => task.id === 'T10-continue');
    assert.equal(typeKeys(continued.keySequence, createEntry('AKo r2.5bb')).entry.text, 'AKo r2.5bb BB c');
  });

  test('a fuzzy hole-card category takes 3 key presses (M4-05-A1)', () => {
    assert.equal(typeKeys(['A', 'K', 'o']).entry.text, 'AKo');
  });

  test('a fold with hole cards takes 4 key presses (M4-04-R8)', () => {
    assert.equal(typeKeys(['7', '2', 'o', 'f']).entry.text, '72o f');
  });
});

describe('delete key (M4-02-R5)', () => {
  test('removes a position key and its automatic spaces (M4-02-A4)', () => {
    const { entry } = typeKeys(['A', 'K', 'o', 'MP1', DELETE_KEY_ID]);
    assert.equal(entry.text, 'AKo');
  });

  test('removes the text of one key press each time', () => {
    const { entry } = typeKeys(['A', 'K', 'o', 'r', '2', 'bb', DELETE_KEY_ID, DELETE_KEY_ID]);
    assert.equal(entry.text, 'AKo r');
  });

  test('removes one character of text from the system keyboard', () => {
    const typed = replaceEntryText(createEntry('AKo'), 'AKo tight', 9);
    const entry = pressKey(typed, findKey(DELETE_KEY_ID, PLAYER_COUNT));
    assert.equal(entry.text, 'AKo tigh');
  });

  test('does nothing at the start of the box', () => {
    const entry = pressKey(createEntry('', 0), findKey(DELETE_KEY_ID, PLAYER_COUNT));
    assert.equal(entry.text, '');
  });
});

describe('selection and blank text', () => {
  test('a key press replaces the selected text', () => {
    const entry = removeSelection(createEntry('AKo r3k'), 4, 7);
    assert.equal(pressKey(entry, findKey('x', PLAYER_COUNT)).text, 'AKo x');
  });

  test('a box with only white space is empty (M4-09-R7)', () => {
    assert.equal(isBlankText('  '), true);
    assert.equal(isBlankText(' A'), false);
  });
});
