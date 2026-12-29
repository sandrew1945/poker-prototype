import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { formatTimeLeft, timeLeftMs } from '../js/clock.js';
import { SAMPLE_DATA } from '../js/sample-data/index.js';
import {
  activeTournament, CLOCK_STATUS, createSessionData, findSituation, sessionFacts, SITUATION_ID, SITUATIONS,
  TOURNAMENT_STATUS,
} from '../js/situations.js';
import { balanceOf, startChipsOf } from '../js/chip-balance.js';
import { currentHandNumber } from '../js/hand-numbers.js';
import { percentOf } from '../js/hand-list-model.js';
import { countHands, RECORD_KIND } from '../js/tournament.js';

/** The counts of a tournament in the form of the sample data. */
function countsOf(records) {
  const counts = countHands(records);
  return {
    ...counts,
    coveragePercent: percentOf(counts.recorded, counts.all),
    completenessPercent: percentOf(counts.complete, counts.recorded),
  };
}

describe('the sample data are in one place and do not change', () => {
  test('the sample data are frozen', () => {
    assert.equal(Object.isFrozen(SAMPLE_DATA), true);
    assert.equal(Object.isFrozen(SAMPLE_DATA.part1.structure.levels[0]), true);
    assert.equal(Object.isFrozen(SAMPLE_DATA.records.inProgress[0]), true);
  });

  test('a session works on a copy', () => {
    const data = createSessionData(SITUATION_ID.IN_PROGRESS);
    data.tournament.records[0].text = 'changed';
    data.tournament.structure.levels[0].bigBlind = 1;
    const again = createSessionData(SITUATION_ID.IN_PROGRESS);
    assert.equal(again.tournament.records[0].text, '');
    assert.equal(again.tournament.structure.levels[0].bigBlind, 100);
  });
});

describe('the five sample situations', () => {
  test('have the start pages of the card', () => {
    assert.deepEqual(SITUATIONS.map((situation) => [situation.name, situation.startRoute.page]), [
      ['New player', 'P01'], ['Before the start', 'P06'], ['In progress', 'P06'], ['Break', 'P06'], ['Ended', 'P02'],
    ]);
    assert.throws(() => findSituation('unknown'), RangeError);
  });

  test('"New player": no account and no tournament', () => {
    const data = createSessionData(SITUATION_ID.NEW_PLAYER);
    assert.deepEqual(sessionFacts(data), { hasAccount: false, hasTournament: false, isTournamentInProgress: false });
  });

  test('"Before the start": account Jay, a new tournament, clock not synced, table not set, no record', () => {
    const data = createSessionData(SITUATION_ID.BEFORE_START);
    const tournament = activeTournament(data);
    assert.equal(data.account.nickname, 'Jay');
    assert.equal(tournament.name, '2026-11-28 MTT NLH');
    assert.equal(tournament.clock.status, CLOCK_STATUS.NOT_SYNCED);
    assert.equal(tournament.table.isSet, false);
    assert.equal(tournament.heroPosition, null);
    assert.equal(tournament.records.length, 0);
    assert.equal(currentHandNumber(tournament), 1);
  });

  test('"In progress": L5, 12:34, 200/400/400, CO, 24,400, hands #1 to #27', () => {
    const tournament = activeTournament(createSessionData(SITUATION_ID.IN_PROGRESS));
    assert.deepEqual(
      [tournament.level, formatTimeLeft(timeLeftMs(tournament.clock, 0)), tournament.blinds, tournament.heroPosition, balanceOf(tournament).chips],
      ['L5', '12:34', { smallBlind: 200, bigBlind: 400, ante: 400 }, 'CO', 24400],
    );
    assert.deepEqual(tournament.records.map((record) => record.handNumber), Array.from({ length: 27 }, (_, index) => index + 1));
    assert.equal(currentHandNumber(tournament), 28);
  });

  test('"In progress": the hands agree with the counts of the card POKER-61 (layout L8)', () => {
    const { records } = activeTournament(createSessionData(SITUATION_ID.IN_PROGRESS));
    assert.deepEqual(countsOf(records), SAMPLE_DATA.part2.records);
  });

  test('"In progress": each hand has the Level and the start chips of its time', () => {
    const tournament = activeTournament(createSessionData(SITUATION_ID.IN_PROGRESS));
    const valuesOf = (record) => [record.context.time, record.context.level, record.context.heroPosition, startChipsOf(tournament, record.id)];
    assert.deepEqual(valuesOf(tournament.records[12]), ['15:22', 'L3', 'MP2', 21400]);
    assert.deepEqual(valuesOf(tournament.records[18]), ['16:01', 'L5', 'CO', 18400]);
    assert.deepEqual(tournament.records.filter((record) => record.isDraft).map((record) => record.id), [20, 22]);
  });

  test('"In progress": the positions follow the rotation of 9 seats, and the times are in order', () => {
    const { records } = activeTournament(createSessionData(SITUATION_ID.IN_PROGRESS));
    const cycle = ['CO', 'HJ', 'LJ', 'MP2', 'MP1', 'UTG', 'BB', 'SB', 'BTN'];
    assert.deepEqual(records.map((record) => record.context.heroPosition), records.map((_, index) => cycle[index % cycle.length]));
    const times = records.map((record) => record.context.time);
    assert.deepEqual(times, [...times].sort());
  });

  test('"Break": the break after L6, with the next Level L7', () => {
    const tournament = activeTournament(createSessionData(SITUATION_ID.BREAK));
    assert.equal(tournament.clock.status, CLOCK_STATUS.BREAK);
    assert.equal(tournament.clock.nextLevelId, 'L7');
    assert.equal(tournament.level, 'L6');
    assert.equal(tournament.records.length, 27);
  });

  test('"Ended": the tournament is ended, with the hands #1 to #87 and the result "Final table"', () => {
    const data = createSessionData(SITUATION_ID.ENDED);
    assert.equal(activeTournament(data), null);
    assert.equal(data.tournament.status, TOURNAMENT_STATUS.ENDED);
    assert.equal(data.tournament.result, 'Final table');
    assert.equal(data.tournament.records.length, 87);
    assert.deepEqual(sessionFacts(data), { hasAccount: true, hasTournament: true, isTournamentInProgress: false });
  });

  test('"Ended": the hands agree with the counts of the card POKER-63, and the balance at the end is 0', () => {
    const { tournament } = createSessionData(SITUATION_ID.ENDED);
    assert.deepEqual(countsOf(tournament.records), SAMPLE_DATA.part3.endedTournament.records);
    assert.deepEqual([balanceOf(tournament).chips, balanceOf(tournament).isPending], [0, false]);
  });

  test('"Ended": each hand that Part 3 names agrees with its record', () => {
    const { records } = createSessionData(SITUATION_ID.ENDED).tournament;
    const { namedHands } = SAMPLE_DATA.part3.endedTournament;
    assert.deepEqual(namedHands.map((hand) => hand.recordId), [59, 68, 81, 85, 87]);
    for (const hand of namedHands) {
      const record = records[hand.recordId - 1];
      const label = `#${hand.recordId}`;
      assert.deepEqual([record.id, record.handNumber, record.kind], [hand.recordId, hand.recordId, RECORD_KIND.HAND], label);
      assert.deepEqual([record.context.level, record.context.heroPosition, record.text], [hand.levelId, hand.position, hand.text], label);
      assert.deepEqual([record.isDraft, record.tags], [false, hand.tags ?? []], label);
      if (hand.time) {
        assert.equal(record.context.time, hand.time, label);
      }
    }
  });
});
