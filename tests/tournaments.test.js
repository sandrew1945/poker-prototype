import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { moneyText, netText, roiText } from '../js/part1-labels.js';
import { SAMPLE_DATA } from '../js/sample-data/index.js';
import { balanceOf } from '../js/chip-balance.js';
import { ANTE_TYPE } from '../js/forced-bets.js';
import { currentHandNumber } from '../js/hand-numbers.js';
import { createSessionData } from '../js/situations.js';
import { buildSummary, isInPeriod, readPeriod } from '../js/summary.js';
import { CLOCK_STATUS, TOURNAMENT_STATUS } from '../js/tournament-status.js';
import {
  addBuyIn, allTournaments, buyInTotalOf, changeBuyIn, changeDetails, createTournament, defaultCurrency,
  defaultTournamentName, deleteTournament, endedTournaments, endTournament, findTournament, handCountOf,
  makeCurrent, netResultOf, readDate, readMoney, readStartChips, readTournamentForm, removeBuyIn, reopenTournament,
  TOURNAMENT_RESULT,
} from '../js/tournaments.js';

const { part1 } = SAMPLE_DATA;

/** An ended tournament for the examples of M1-04: one Buy-in, a prize, and a result. */
function ended(id, { currency = 'USD', buyIn = 500, prize = 0, result = TOURNAMENT_RESULT.NO_FINAL_TABLE, date = '2026-11-10' } = {}) {
  return { id, name: id, date, currency, buyIns: [{ time: '14:00', amount: buyIn }], status: TOURNAMENT_STATUS.ENDED, prize, result };
}

function newTournament(values = {}) {
  return createTournament({
    id: 't1',
    name: '2026-11-28 MTT NLH',
    date: '2026-11-28',
    currency: 'USD',
    buyIn: null,
    startChips: null,
    startTime: '13:50',
    ...values,
  });
}

describe('the summary of P02 (M1-04)', () => {
  test('the sample data give the numbers of the draft P02-A', () => {
    const summary = buildSummary(allTournaments(createSessionData('in-progress')), null);
    const { hasEndedTournament, ...numbers } = summary;
    assert.equal(hasEndedTournament, true);
    assert.deepEqual(numbers, {
      counted: part1.summary.counted,
      notCounted: part1.summary.notCounted,
      cashes: part1.summary.cashes,
      itmPercent: part1.summary.itmPercent,
      finalTablePercent: part1.summary.finalTablePercent,
      winnerPercent: part1.summary.winnerPercent,
      byCurrency: part1.summary.byCurrency,
    });
  });

  test('the period of the draft P02-D gives its numbers; the period of P02-E has no tournament', () => {
    const tournaments = allTournaments(createSessionData('in-progress'));
    const november = buildSummary(tournaments, part1.periodSummary.period);
    assert.deepEqual(
      [november.counted, november.notCounted, november.cashes, november.itmPercent, november.finalTablePercent, november.winnerPercent],
      [5, 1, 2, 40, 20, 0],
    );
    assert.deepEqual(november.byCurrency, part1.periodSummary.byCurrency);
    const january = buildSummary(tournaments, part1.emptyPeriod);
    assert.deepEqual([january.counted, january.itmPercent, january.finalTablePercent, january.winnerPercent], [0, null, null, null]);
    assert.deepEqual(january.byCurrency, []);
  });

  test('A2 and A7: three tournaments, one cash with a final table', () => {
    const summary = buildSummary([
      ended('a', { buyIn: 500, prize: 0 }),
      ended('b', { buyIn: 1000, prize: 2400, result: TOURNAMENT_RESULT.FINAL_TABLE }),
      ended('c', { buyIn: 500, prize: 0 }),
    ], null);
    assert.deepEqual([summary.counted, summary.cashes, summary.itmPercent, summary.finalTablePercent, summary.winnerPercent], [3, 1, 33, 33, 0]);
    assert.deepEqual(summary.byCurrency, [{ currency: 'USD', tournaments: 3, buyInTotal: 2000, prizeTotal: 2400, net: 400, roiPercent: 20 }]);
  });

  test('A3 and A4: a tournament in progress and a prize that is not recorded do not change the numbers', () => {
    const base = [ended('a'), ended('b', { buyIn: 1000, prize: 2400 })];
    const withMore = [...base, { ...ended('c'), status: TOURNAMENT_STATUS.IN_PROGRESS }, ended('d', { prize: null })];
    const summary = buildSummary(withMore, null);
    assert.deepEqual(summary.byCurrency, buildSummary(base, null).byCurrency);
    assert.equal(summary.notCounted, 1);
  });

  test('A6: with no ended tournament, P02 shows no summary', () => {
    assert.equal(buildSummary([], null).hasEndedTournament, false);
    assert.equal(buildSummary([{ ...ended('a'), status: TOURNAMENT_STATUS.IN_PROGRESS }], null).hasEndedTournament, false);
  });

  test('A9 and R12: each currency has its own amounts; the rates use all the tournaments', () => {
    const summary = buildSummary([ended('a'), ended('b', { prize: 900 }), ended('c', { currency: 'EUR', buyIn: 300 })], null);
    assert.deepEqual(summary.byCurrency.map((group) => [group.currency, group.tournaments, group.buyInTotal]), [['USD', 2, 1000], ['EUR', 1, 300]]);
    assert.equal(summary.itmPercent, 33);
  });

  test('R5: with a Buy-in total of 0, the ROI is not known', () => {
    const summary = buildSummary([ended('a', { buyIn: 0, prize: 100 })], null);
    assert.equal(summary.byCurrency[0].roiPercent, null);
    assert.equal(roiText(summary.byCurrency[0].roiPercent), '—');
  });

  test('a period has two dates of the calendar, the first one not after the second one', () => {
    assert.deepEqual(readPeriod('2026-11-01', '2026-11-30'), { from: '2026-11-01', to: '2026-11-30' });
    assert.equal(readPeriod('2026-11-30', '2026-11-01'), null);
    assert.equal(readPeriod('2026-02-30', '2026-03-01'), null);
    assert.equal(readPeriod('', '2026-03-01'), null);
    assert.equal(isInPeriod({ date: '2026-11-30' }, { from: '2026-11-01', to: '2026-11-30' }), true);
    assert.equal(isInPeriod({ date: '2026-12-01' }, { from: '2026-11-01', to: '2026-11-30' }), false);
  });

  test('the amounts show with their currency and their sign (M1-02-R8)', () => {
    assert.equal(moneyText('USD', 7300), 'USD 7,300');
    assert.equal(netText('USD', 1350), 'USD +1,350');
    assert.equal(netText('EUR', -300), 'EUR -300');
    assert.equal(netText('USD', 0), 'USD 0');
    assert.equal(roiText(18.5), '+18.5%');
    assert.equal(roiText(-100), '-100%');
  });
});

describe('the list of the tournaments', () => {
  test('the session has the tournament of the situation and 14 ended sample tournaments, the newest first', () => {
    const data = createSessionData('ended');
    assert.equal(allTournaments(data).length, 15);
    const names = endedTournaments(data).map((tournament) => tournament.name);
    assert.deepEqual(names.slice(0, 7), [
      '2026-11-28 MTT NLH', '2026-11-24 MTT NLH', '2026-11-20 MTT NLH', 'Main Event Day 1', 'Side Event',
      '2026-11-09 MTT NLH', 'Deep Stack',
    ]);
    assert.equal(handCountOf(data.tournament), 87);
    assert.equal(handCountOf(findTournament(data, endedTournaments(data)[1].id)), 0);
  });

  test('a new player has no tournament; the currency of a first tournament is the first currency of the list', () => {
    const data = createSessionData('new-player');
    assert.deepEqual(allTournaments(data), []);
    assert.equal(defaultCurrency(data), 'USD');
  });

  test('the currency of a new tournament is the currency of the newest tournament (M1-02-R7)', () => {
    const data = { tournament: null, pastTournaments: [ended('a', { currency: 'USD', date: '2026-10-01' }), ended('b', { currency: 'EUR', date: '2026-11-01' })] };
    assert.equal(defaultCurrency(data), 'EUR');
  });
});

describe('a new tournament (M1-01, T01)', () => {
  test('the default name is the date, "MTT", and "NLH" (M1-01-R2, P1-Q15)', () => {
    assert.equal(defaultTournamentName('2026-11-28'), '2026-11-28 MTT NLH');
  });

  test('with no typed value, the form gives the default name and the date of today', () => {
    const { errors, values } = readTournamentForm({ name: '', date: '', currency: 'USD', buyIn: '', startChips: '' }, '2026-11-28');
    assert.deepEqual(errors, []);
    assert.deepEqual(values, { name: '2026-11-28 MTT NLH', date: '2026-11-28', currency: 'USD', startChips: null, buyIn: null, anteType: ANTE_TYPE.BB_ANTE });
  });

  test('A5 of M1-02: a negative Buy-in or a text that is not a number is not saved', () => {
    for (const buyIn of ['-500', 'abc', '5-0']) {
      assert.deepEqual(readTournamentForm({ name: 'x', date: '2026-11-28', currency: 'USD', buyIn, startChips: '' }, '2026-11-28').errors, ['buyIn'], buyIn);
    }
    assert.deepEqual(readMoney('1,250.50'), { isEmpty: false, isValid: true, value: 1250.5 });
    assert.equal(readMoney('0').value, 0);
  });

  test('the starting chips are a whole number of 1 or more; the date is a date of the calendar', () => {
    assert.deepEqual(readStartChips('20,000'), { isEmpty: false, isValid: true, value: 20000 });
    assert.equal(readStartChips('0').isValid, false);
    assert.equal(readStartChips('2.5k').isValid, false);
    assert.equal(readDate('2026-11-28'), '2026-11-28');
    assert.equal(readDate('2026-13-01'), null);
    assert.equal(readDate('28/11/2026'), null);
  });

  test('the new tournament is in progress, with the default structure, the clock not synced, and the table not set (SB-2)', () => {
    const tournament = newTournament();
    assert.equal(tournament.status, TOURNAMENT_STATUS.IN_PROGRESS);
    assert.equal(tournament.game, 'NLH MTT');
    assert.equal(tournament.clock.status, CLOCK_STATUS.NOT_SYNCED);
    assert.equal(tournament.table.isSet, false);
    assert.deepEqual(tournament.structure, part1.structure);
    assert.deepEqual([tournament.records, tournament.buyIns, tournament.chipSnapshots], [[], [], []]);
    assert.deepEqual([currentHandNumber(tournament), tournament.anteType], [1, ANTE_TYPE.BB_ANTE]);
  });

  test('A13: the starting chips make the first snapshot "Starting chips"; the Buy-in is the first Buy-in', () => {
    const tournament = newTournament({ buyIn: 500, startChips: 20000 });
    assert.deepEqual(tournament.buyIns, [{ time: '13:50', amount: 500 }]);
    assert.deepEqual(tournament.chipSnapshots, [{ time: '13:50', levelId: 'L1', chips: 20000, isStartingChips: true, afterRecordId: null }]);
    assert.equal(balanceOf(tournament).chips, 20000);
  });
});

describe('Buy-ins, prize, end, and the open again (M1-01, M1-02, M1-03)', () => {
  test('A1 to A3 of M1-02: add, change, and delete a Buy-in', () => {
    let tournament = newTournament({ buyIn: 500 });
    tournament = addBuyIn(tournament, { amount: 500, time: '16:10' });
    assert.equal(buyInTotalOf(tournament), 1000);
    tournament = changeBuyIn(tournament, 1, 300);
    assert.equal(buyInTotalOf(tournament), 800);
    assert.equal(tournament.buyIns[1].time, '16:10');
    tournament = removeBuyIn(tournament, 1);
    assert.equal(buyInTotalOf(tournament), 500);
    assert.equal(buyInTotalOf(removeBuyIn(tournament, 0)), null);
  });

  test('A1 to A3 of M1-03 and A1 of M1-04: the prize, "not recorded", and the net result', () => {
    const tournament = addBuyIn(newTournament({ buyIn: 500 }), { amount: 500, time: '16:10' });
    const withPrize = endTournament(tournament, { prize: 2400, result: TOURNAMENT_RESULT.FINAL_TABLE, time: '23:30' });
    assert.equal(withPrize.status, TOURNAMENT_STATUS.ENDED);
    assert.equal(netResultOf(withPrize), 1400);
    const skipped = endTournament(tournament, { prize: null, result: TOURNAMENT_RESULT.NO_FINAL_TABLE, time: '23:30' });
    assert.equal(netResultOf(skipped), null);
    assert.equal(netResultOf({ ...skipped, prize: 0 }), -1000);
  });

  test('after "Skip", the prize and the result are not recorded (M1-03-R7)', () => {
    const skipped = endTournament(newTournament(), { prize: null, result: null, time: '20:00' });
    assert.deepEqual([skipped.prize, skipped.result, skipped.endTime], [null, null, '20:00']);
    assert.equal(endTournament(newTournament(), { prize: 0, result: 'Maybe', time: '20:00' }).result, null);
  });

  test('A7 of M1-02: a change of the currency does not convert the amounts', () => {
    const changed = changeDetails(newTournament({ buyIn: 500 }), { name: 'x', date: '2026-11-28', currency: 'EUR', startChips: null, anteType: ANTE_TYPE.BB_ANTE });
    assert.equal(moneyText(changed.currency, changed.buyIns[0].amount), 'EUR 500');
  });

  test('a change of the starting chips changes the first snapshot and keeps the other snapshots', () => {
    const tournament = createSessionData('in-progress').tournament;
    const details = { name: tournament.name, date: tournament.date, currency: 'USD', anteType: ANTE_TYPE.BB_ANTE };
    const changed = changeDetails(tournament, { ...details, startChips: 25000 });
    assert.equal(changed.chipSnapshots.length, tournament.chipSnapshots.length);
    assert.equal(changed.chipSnapshots[0].chips, 25000);
    const cleared = changeDetails(tournament, { ...details, startChips: null });
    assert.equal(cleared.chipSnapshots.some((snapshot) => snapshot.isStartingChips), false);
  });

  test('A6 of M1-01: open again keeps the data; an ended sample tournament gets the fields of the on-site pages', () => {
    const data = createSessionData('ended');
    const reopened = reopenTournament(data.tournament);
    assert.equal(reopened.status, TOURNAMENT_STATUS.IN_PROGRESS);
    assert.equal(reopened.records.length, 87);
    const [, sample] = endedTournaments(data);
    const reopenedSample = reopenTournament(sample);
    assert.deepEqual([reopenedSample.name, reopenedSample.prize, reopenedSample.records], [sample.name, sample.prize, []]);
    assert.equal(reopenedSample.clock.status, CLOCK_STATUS.NOT_SYNCED);
    assert.equal('handCount' in reopenedSample, false);
  });

  test('a tournament becomes the tournament of the on-site pages; the other one goes to the list', () => {
    const data = createSessionData('ended');
    const [, sample] = endedTournaments(data);
    const current = makeCurrent(data, reopenTournament(sample));
    assert.equal(current.tournament.id, sample.id);
    assert.equal(allTournaments(current).length, 15);
    assert.ok(current.pastTournaments.some((tournament) => tournament.id === data.tournament.id));
  });

  test('R13 of M1-01: the delete removes the tournament and its data', () => {
    const data = createSessionData('ended');
    const deleted = deleteTournament(data, data.tournament.id);
    assert.equal(deleted.tournament, null);
    assert.equal(allTournaments(deleted).length, 14);
    const [, sample] = endedTournaments(data);
    assert.equal(findTournament(deleteTournament(data, sample.id), sample.id), null);
  });
});
