import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { formatTimeLeft, timeLeftMs } from '../js/clock.js';
import { SAMPLE_DATA } from '../js/sample-data/index.js';
import {
  activeTournament, CLOCK_STATUS, countRecords, createSessionData, findSituation, sessionFacts, SITUATION_ID, SITUATIONS,
  TOURNAMENT_STATUS,
} from '../js/situations.js';
import { RECORD_KIND } from '../js/tournament.js';

describe('the sample data are in one place and do not change', () => {
  test('the sample data are frozen', () => {
    assert.equal(Object.isFrozen(SAMPLE_DATA), true);
    assert.equal(Object.isFrozen(SAMPLE_DATA.part1.structure.levels[0]), true);
    assert.equal(Object.isFrozen(SAMPLE_DATA.part2.lastRecords[0]), true);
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
    assert.equal(tournament.nextHandNumber, 1);
  });

  test('"In progress": L5, 12:34, 200/400/400, CO, 24,000, records #1 to #27', () => {
    const tournament = activeTournament(createSessionData(SITUATION_ID.IN_PROGRESS));
    assert.deepEqual(
      [tournament.level, formatTimeLeft(timeLeftMs(tournament.clock, 0)), tournament.blinds, tournament.heroPosition, tournament.chips],
      ['L5', '12:34', { smallBlind: 200, bigBlind: 400, ante: 400 }, 'CO', 24000],
    );
    assert.deepEqual(tournament.records.map((record) => record.handNumber), Array.from({ length: 27 }, (_, index) => index + 1));
    assert.equal(tournament.nextHandNumber, 28);
  });

  test('"In progress": the records agree with the counts of Part 2', () => {
    const { records } = activeTournament(createSessionData(SITUATION_ID.IN_PROGRESS));
    const expected = SAMPLE_DATA.part2.records;
    assert.deepEqual(countRecords(records), { recorded: expected.recorded, skipped: expected.skipped, pending: expected.drafts });
    assert.equal(records.filter((record) => record.kind === RECORD_KIND.FOLD).length, expected.oneTapFolds);
    assert.equal(records.filter((record) => record.kind === RECORD_KIND.HAND).length, expected.handsWithContent);
  });

  test('"In progress": each record has the Level and the chips of its time', () => {
    const { records } = activeTournament(createSessionData(SITUATION_ID.IN_PROGRESS));
    const hand10 = records[9];
    assert.deepEqual([hand10.context.time, hand10.context.level, hand10.context.heroPosition, hand10.context.chips], ['15:06', 'L3', 'CO', 21500]);
    const hand19 = records[18];
    assert.deepEqual([hand19.context.level, hand19.context.heroPosition, hand19.context.chips], ['L5', 'CO', 18400]);
    assert.equal(records[25].isDraft, true);
  });

  test('"Break": the break after L6, with the next Level L7', () => {
    const tournament = activeTournament(createSessionData(SITUATION_ID.BREAK));
    assert.equal(tournament.clock.status, CLOCK_STATUS.BREAK);
    assert.equal(tournament.clock.nextLevelId, 'L7');
    assert.equal(tournament.level, 'L6');
    assert.equal(tournament.records.length, 27);
  });

  test('"Ended": the tournament is ended, with the records #1 to #102 and the result "Final table"', () => {
    const data = createSessionData(SITUATION_ID.ENDED);
    assert.equal(activeTournament(data), null);
    assert.equal(data.tournament.status, TOURNAMENT_STATUS.ENDED);
    assert.equal(data.tournament.result, 'Final table');
    assert.equal(data.tournament.records.length, 102);
    assert.deepEqual(sessionFacts(data), { hasAccount: true, hasTournament: true, isTournamentInProgress: false });
  });

  test('"Ended": the records agree with the counts of Part 3', () => {
    const { records } = createSessionData(SITUATION_ID.ENDED).tournament;
    const expected = SAMPLE_DATA.part3.endedTournament.records;
    assert.deepEqual(countRecords(records), { recorded: expected.recorded, skipped: expected.skipped, pending: expected.drafts });
    assert.equal(records.filter((record) => record.kind === RECORD_KIND.FOLD).length, expected.oneTapFolds);
    assert.equal(records.filter((record) => record.kind === RECORD_KIND.HAND).length, expected.handsWithContent);
    const hand44 = records[43];
    assert.deepEqual([hand44.context.time, hand44.context.level, hand44.context.heroPosition, hand44.text], ['18:32', 'L9', 'BTN', 'A♥Q♥ ai']);
  });

  test('"Ended": each hand that Part 3 gives agrees with its record', () => {
    const { records } = createSessionData(SITUATION_ID.ENDED).tournament;
    const { handOverQuestion, endedTournament } = SAMPLE_DATA.part3;
    const hands = [handOverQuestion, ...endedTournament.otherSummaryHands, ...endedTournament.keyHands];
    assert.deepEqual(endedTournament.keyHands.map((hand) => hand.handNumber), [102, 89, 71, 44, 22]);
    for (const hand of hands) {
      const record = records[hand.handNumber - 1];
      const label = `#${hand.handNumber}`;
      assert.equal(record.handNumber, hand.handNumber, label);
      assert.equal(record.kind, RECORD_KIND.HAND, label);
      assert.equal(record.context.level, hand.levelId, label);
      assert.equal(record.context.heroPosition, hand.position, label);
      assert.equal(record.text, hand.text, label);
      assert.equal(record.isDraft, Boolean(hand.isDraft), label);
      assert.equal(record.isImportant, Boolean(hand.isImportant), label);
      if (hand.time) {
        assert.equal(record.context.time, hand.time, label);
      }
    }
  });
});
