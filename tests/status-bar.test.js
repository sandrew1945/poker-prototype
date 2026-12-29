import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { openListedState } from '../js/app-state.js';
import { activeTournament } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { buildStatusBar, formatBlinds, NOTICE_ACTION } from '../js/status-bar.js';

/** The status bar of a state of the tool "State list". */
function statusBarOf(stateId) {
  return buildStatusBar(activeTournament(openListedState(findListedState(stateId)).data));
}

function zones(bar) {
  return [bar.level, bar.time, bar.clockLabel, bar.blinds, bar.blindsLabel, bar.position, bar.chips, bar.depth];
}

function noticeSummary(bar) {
  return bar.notices.map((notice) => [notice.text, notice.actions.map((action) => action.label)]);
}

describe('status bar states of the new drafts (Part 1, section 7.3)', () => {
  test('SB-1 normal: L5 · 12:34 · 200/400/400 · CO · 24,400 · 61BB', () => {
    const bar = statusBarOf('SB-1');
    assert.deepEqual(zones(bar), ['L5', '12:34', 'Level · Time left', '200/400/400', 'SB/BB/Ante', 'CO', '24,400', '61BB']);
    assert.equal(bar.positionLabel, 'Position');
    assert.deepEqual(bar.notices, []);
  });

  test('SB-2 before the start: not synced, and the keys of the three set-up tasks', () => {
    const bar = statusBarOf('SB-2');
    assert.deepEqual(zones(bar), ['L–', '--:--', 'Level · Time left', 'Not synced', 'SB/BB/Ante', '—', '—', '—']);
    assert.deepEqual(noticeSummary(bar), [['Clock not synced. Table not set.', ['Scan clock', 'Enter manually', 'Set up table']]]);
  });

  test('SB-5 position to calibrate: "CO ?" with the highlight, and the calibration bar', () => {
    const bar = statusBarOf('SB-5');
    assert.equal(bar.position, 'CO ?');
    assert.equal(bar.isPositionHighlighted, true);
    assert.deepEqual(noticeSummary(bar), [
      ['Tap your position now:', ['UTG', 'MP1', 'MP2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']],
    ]);
    assert.ok(bar.notices[0].actions.every((action) => action.action === NOTICE_ACTION.CALIBRATE));
  });

  test('SB-6 break: the break time, the blinds of the next Level, and "Stage review"', () => {
    const bar = statusBarOf('SB-6');
    assert.deepEqual(zones(bar), ['Break', '09:58', 'Break · Time left', '400/800/800', 'Next: L7', 'CO', '24,400', '31BB']);
    assert.deepEqual(noticeSummary(bar), [['Break', ['Stage review']]]);
  });

  test('SB-7 undo bar after "Next level": L6 · 30:00 · 300/600/600 · 41BB, and "Now in L6" with "Undo"', () => {
    const bar = statusBarOf('SB-7');
    assert.deepEqual(zones(bar), ['L6', '30:00', 'Level · Time left', '300/600/600', 'SB/BB/Ante', 'CO', '24,400', '41BB']);
    assert.deepEqual(noticeSummary(bar), [['Now in L6', ['Undo']]]);
  });

  test('SB-8 structure ended: L10 · --:-- · 800/1,600/1,600 · 15BB, and no bar', () => {
    const bar = statusBarOf('SB-8');
    assert.deepEqual(zones(bar), ['L10', '--:--', 'Structure ended', '800/1,600/1,600', 'SB/BB/Ante', 'CO', '24,400', '15BB']);
    assert.deepEqual(bar.notices, []);
  });
});

describe('status bar details', () => {
  test('with only one of the two set-up tasks done, the key of the other task stays (P1-Q35)', () => {
    const tournament = activeTournament(openListedState(findListedState('SB-2')).data);
    const chipSnapshots = [{ time: '14:00', levelId: 'L1', chips: 20000, isStartingChips: true, afterRecordId: null }];
    const clockSynced = buildStatusBar({ ...tournament, clock: { ...tournament.clock, status: 'running' }, chipSnapshots });
    assert.deepEqual(noticeSummary(clockSynced), [['Table not set.', ['Set up table']]]);
    assert.equal(clockSynced.position, '—');
    assert.equal(clockSynced.chips, '20,000');
  });

  test('the positions UTG+1, UTG+2, and UTG+3 show as "MP" (Part 1, section 4.3, P1-C17)', () => {
    const tournament = activeTournament(openListedState(findListedState('SB-1')).data);
    assert.equal(buildStatusBar({ ...tournament, heroPosition: 'UTG+1' }).position, 'MP');
    assert.equal(buildStatusBar({ ...tournament, heroPosition: 'UTG+2' }).position, 'MP');
    assert.equal(buildStatusBar({ ...tournament, heroPosition: 'UTG+3', playerCount: 10 }).position, 'MP');
    assert.equal(buildStatusBar({ ...tournament, heroPosition: 'UTG' }).position, 'UTG');
  });

  test('a middle position to calibrate shows "MP ?", and the calibration bar keeps MP1 and MP2', () => {
    const tournament = activeTournament(openListedState(findListedState('SB-5')).data);
    const bar = buildStatusBar({ ...tournament, heroPosition: 'UTG+2' });
    assert.equal(bar.position, 'MP ?');
    assert.equal(bar.isPositionHighlighted, true);
    assert.deepEqual(bar.notices[0].actions.slice(0, 3).map((action) => action.label), ['UTG', 'MP1', 'MP2']);
  });

  test('while a hand is pending, the chips are the last confirmed balance with the mark "Pending" (P2-Q40)', () => {
    const tournament = activeTournament(openListedState(findListedState('SB-1')).data);
    const records = tournament.records.map((record) => (record.id === 26 ? { ...record, isToParse: true } : record));
    const bar = buildStatusBar({ ...tournament, records });
    assert.deepEqual([bar.chips, bar.depth], ['23,200', '58BB · Pending']);
  });

  test('formats the blinds with thousands separators', () => {
    assert.equal(formatBlinds({ smallBlind: 800, bigBlind: 1600, ante: 1600 }), '800/1,600/1,600');
  });
});
