import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { ACTION_TYPE, FOLD_DECISION, foldDecisionOf, withCalculatedAmounts } from '../js/hand-actions.js';
import { resolveStandardRecord, withActionEdit } from '../js/hand-record.js';
import { SAMPLE_DATA } from '../js/sample-data/index.js';

const BIG_BLIND = 400;

function action(actor, type, chips) {
  return chips === undefined ? { actor, type, isUnsure: false } : { actor, type, chips, isUnsure: false };
}

/** The amounts of the actions after the calculation; the total bet for a "Raise by". */
function amountsOf(actions, openingBet = 0) {
  return withCalculatedAmounts(actions, openingBet).map((value) => value.totalChips ?? value.chips);
}

function street(...actions) {
  return { street: 'preflop', actions };
}

describe('the amount of a call (M4-07-R5)', () => {
  test('a call with no amount gets the last bet or raise', () => {
    assert.deepEqual(amountsOf([action('Hero', 'bet', 4000), action('BB', 'call')]), [4000, 4000]);
    const raised = [action('Hero', 'bet', 1000), action('BB', 'raiseTo', 3000), action('BTN', 'call'), action('Hero', 'call')];
    assert.deepEqual(amountsOf(raised), [1000, 3000, 3000, 3000]);
  });

  test('before the flop, a call with no raise gets the BB', () => {
    assert.deepEqual(amountsOf([action('CO', 'call'), action('Hero', 'call')], BIG_BLIND), [BIG_BLIND, BIG_BLIND]);
    assert.deepEqual(amountsOf([action('CO', 'call')], null), [null]);
  });

  test('a call follows a raise below the BB, because the Level of a past hand can be incorrect', () => {
    assert.deepEqual(amountsOf([action('BTN', 'raiseTo', 300), action('Hero', 'call')], BIG_BLIND), [300, 300]);
  });

  test('a given amount stays, and it does not have the mark of a calculated amount', () => {
    const [, given] = withCalculatedAmounts([action('Hero', 'bet', 4000), action('BB', 'call', 2500)], 0);
    assert.deepEqual([given.chips, given.isAmountCalculated], [2500, undefined]);
    const [, calculated] = withCalculatedAmounts([action('Hero', 'bet', 4000), action('BB', 'call')], 0);
    assert.equal(calculated.isAmountCalculated, true);
  });

  test('a call of an unknown bet is unknown; a later known raise gives a known call (M4-07-R8)', () => {
    assert.deepEqual(amountsOf([action('Hero', 'raiseTo', null), action('BB', 'call')], BIG_BLIND), [null, null]);
    const known = [action('Hero', 'raiseTo', null), action('BB', 'raiseTo', 4000), action('Hero', 'call')];
    assert.deepEqual(amountsOf(known, BIG_BLIND), [null, 4000, 4000]);
    assert.deepEqual(amountsOf([action('Hero', 'check'), action('BB', 'call')]), [undefined, null]);
  });

  test('an all-in below the bet does not decrease the call; an all-in with no amount gives an unknown call', () => {
    assert.deepEqual(amountsOf([action('Hero', 'bet', 9000), action('BB', 'allIn', 2700), action('BTN', 'call')]), [9000, 2700, 9000]);
    assert.deepEqual(amountsOf([action('Hero', 'allIn', 9000), action('BB', 'call')]), [9000, 9000]);
    assert.deepEqual(amountsOf([action('Hero', 'allIn', null), action('BB', 'call')]), [null, null]);
  });

  test('a call of a bet that is not sure is not sure (M4-03-R15)', () => {
    const unsure = { ...action('BB', 'raiseTo', 3000), isUnsure: true };
    assert.deepEqual(withCalculatedAmounts([unsure, action('Hero', 'call')], BIG_BLIND).map((value) => value.isUnsure), [true, true]);
    assert.equal(withCalculatedAmounts([unsure, action('Hero', 'call', 3000)], BIG_BLIND)[1].isUnsure, false);
  });
});

describe('the total bet of a "Raise by" (M4-07-R4)', () => {
  test('the total bet is the bet before it and the added amount (M4-07-A2)', () => {
    assert.deepEqual(amountsOf([action('Hero', 'bet', 4000), action('BB', 'raiseBy', 8000), action('Hero', 'call')]), [4000, 12000, 12000]);
  });

  test('with an unknown bet before it, the total bet is unknown', () => {
    const [, raise, call] = withCalculatedAmounts([action('Hero', 'bet', null), action('BB', 'raiseBy', 8000), action('Hero', 'call')], 0);
    assert.deepEqual([raise.chips, 'totalChips' in raise, call.chips], [8000, false, null]);
  });

  test('the total bet of a reading follows a change of the raise before it (hand 21 of P08-E)', () => {
    const text = 'AQs r1k BB raise 3k f';
    const standard = SAMPLE_DATA.standardRecords.find((candidate) => candidate.text === text);
    const readingTotal = (record) => resolveStandardRecord(standard, record).streets[0].actions[1].readings[1].totalChips;
    const record = { kind: 'hand', text };
    assert.equal(readingTotal(record), 4000);
    assert.equal(readingTotal(withActionEdit(record, 'preflop-0', { type: ACTION_TYPE.RAISE_TO, chips: 1200 })), 4200);
  });
});

describe('the sample data', () => {
  test('a call has an amount only if the text gives it: "c" has no amount', () => {
    for (const standard of SAMPLE_DATA.standardRecords) {
      const calls = standard.streets.flatMap((value) => value.actions).filter((value) => value.type === ACTION_TYPE.CALL);
      assert.ok(calls.every((call) => !('chips' in call)), standard.text);
    }
  });
});

describe('the folds that decide a hand (M4-12-R15)', () => {
  test('Hero folded, or each opponent of the record folded', () => {
    assert.equal(foldDecisionOf([street(action('Hero', 'fold'))]), FOLD_DECISION.HERO_FOLDED);
    assert.equal(foldDecisionOf([street(action('Hero', 'bet', 900), action('BB', 'fold'))]), FOLD_DECISION.OPPONENTS_FOLDED);
    const oneIsLeft = street(action('Hero', 'bet', 900), action('BB', 'fold'), action('BTN', 'call'));
    assert.equal(foldDecisionOf([oneIsLeft]), null);
  });

  test('with no opponent in the record, no fold decides the hand', () => {
    assert.equal(foldDecisionOf([street(action('Hero', 'allIn', null))]), null);
    assert.equal(foldDecisionOf([street()]), null);
  });
});
