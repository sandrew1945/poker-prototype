import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  AMOUNT_UNIT, conversionText, convertAmount, EMPTY_CONVERSION_TEXT, findLatestAmount, formatBigBlinds,
  formatChipsWithBigBlinds,
} from '../js/amount.js';

const BIG_BLIND = 400;

describe('conversion bar (M4-06)', () => {
  test('an amount of chips shows the BB multiple (M4-06-A1)', () => {
    assert.equal(conversionText('b4000', BIG_BLIND), 'b4000 = 4,000 chips = 10BB (BB 400)');
  });

  test('a BB multiple shows the chips (M4-06-A2; draft P07-B)', () => {
    assert.equal(conversionText('AKo r2.5bb', BIG_BLIND), 'r2.5bb = 2.5BB = 1,000 chips (BB 400)');
  });

  test('an added amount "r+" shows its chips and BB (draft P07-G)', () => {
    assert.equal(conversionText('AKo b4000 BB r+8000', BIG_BLIND), 'r+8000 = 8,000 chips = 20BB (BB 400)');
  });

  test('the text of the conversion bar with no amount is the text of the draft P07-A', () => {
    assert.equal(EMPTY_CONVERSION_TEXT, 'Chips and BB of the last amount show here');
  });

  test('"k" multiplies by 1,000 (M4-06-A3)', () => {
    assert.deepEqual(findLatestAmount('b3k'), { token: 'b3k', number: 3000, unit: AMOUNT_UNIT.CHIPS });
  });

  test('accepts an amount that is not on a fixed step (M4-06-A4)', () => {
    assert.equal(conversionText('r4150', BIG_BLIND), 'r4150 = 4,150 chips = 10.38BB (BB 400)');
  });

  test('shows the last amount of the text (page draft P07-B)', () => {
    assert.equal(
      conversionText('AKo r2.5bb BB c / K72 b1200', BIG_BLIND),
      'b1200 = 1,200 chips = 3BB (BB 400)',
    );
  });

  test('reads the raise amount "r+" and the all-in "ai"', () => {
    assert.equal(findLatestAmount('BB r+3500').token, 'r+3500');
    assert.equal(findLatestAmount('ai18500').number, 18500);
  });

  test('shows "—" for the other unit if the BB is not known (M4-06-R8; draft P07-H)', () => {
    assert.equal(conversionText('AKo b4000', null), 'b4000 = 4,000 chips = — BB (BB unknown)');
    assert.equal(conversionText('r2.5bb', null), 'r2.5bb = 2.5BB = — chips (BB unknown)');
    assert.equal(convertAmount({ number: 2.5, unit: AMOUNT_UNIT.BIG_BLINDS }, null).chips, null);
  });

  test('shows the empty text if the text has no amount', () => {
    assert.equal(conversionText('AKo r BB c / Q72', BIG_BLIND), EMPTY_CONVERSION_TEXT);
  });

  test('does not read a letter inside a word as an action', () => {
    assert.equal(findLatestAmount('abc12'), null);
  });
});

describe('number format', () => {
  test('a chip count shows the absolute value and the number of BB (M5-02-R11, M5-02-A9)', () => {
    assert.equal(formatChipsWithBigBlinds(24000, 400), '24,000 (60BB)');
    assert.equal(formatChipsWithBigBlinds(24000, 1600), '24,000 (15BB)');
    assert.equal(formatChipsWithBigBlinds(24000, null), '24,000 (—)');
    // A chip count has a whole number of BB, as the drafts of Part 2 show it (P08-J, P08-K, P08-N).
    assert.equal(formatChipsWithBigBlinds(18400, 300), '18,400 (61BB)');
    assert.equal(formatChipsWithBigBlinds(21500, 200), '21,500 (108BB)');
    assert.equal(formatChipsWithBigBlinds(20000, 150), '20,000 (133BB)');
  });

  test('a BB multiple has a maximum of two decimals', () => {
    assert.equal(formatBigBlinds(46.25), '46.25');
    assert.equal(formatBigBlinds(10), '10');
    assert.equal(formatBigBlinds(10.375), '10.38');
  });
});
