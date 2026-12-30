/**
 * The facts of a full ended tournament for the pages P18 (Tournament review)
 * and P19 (Result card) of "Poker PRD Part 3" (M6-04-R2, R3; M6-05-R2 to R4).
 * The facts are confirmed facts and fixed calculations: they need no AI and no
 * network, and they come from the same data as P03, P09, and P10. A value that
 * is not known is null; the pages show "Unknown" or "—" (main page, section 9.4).
 *
 * Facts that the sample records cannot give: the drafts give an unexplained
 * difference of −38,400 in 11 intervals for the sample tournament. The late
 * sample records have no known net, so the reconciliation of P10 gives a
 * different total. The card POKER-36 says that the values of the data part of
 * this tournament are sample data. Thus the sample tournament uses the
 * unexplained difference of the drafts while its chip snapshots do not change.
 *
 * The Level and the BB come from the values that the App saved: a clock sync can change the Level at any time, so a
 * clock time does not give the Level. A clock time has no date: the order of two times is their order from the start of
 * the tournament, also after midnight.
 * All functions are pure.
 */
import { currentBigBlind, reconcile, snapshotBigBlind } from './chips.js';
import { isObject } from './data-utils.js';
import { recordSignature } from './hand-review.js';
import { percentOf } from './hand-list-model.js';
import { milestonesOf } from './milestones.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { keyHandsOf, stageBalanceOf } from './stage-data.js';
import { clockTimeText, findLevel, hasLevel, minutesFromStart, minutesOf } from './structure.js';
import { countHands } from './tournament.js';
import { CLOCK_STATUS } from './tournament-status.js';

/** The two milestones of the important stages, in the order of their time (M6-05-R2). */
export const MILESTONE_KIND = Object.freeze({ REGISTRATION: 'registration', ITM: 'itm' });

/**
 * Tells if a tournament is the sample ended tournament "2026-11-28 MTT NLH" of the drafts P18 and P19: the same
 * name, start time, and end time.
 * @param {object} tournament - the tournament
 * @returns {boolean} true for the sample tournament
 */
export function isSampleEndedTournament(tournament) {
  const { endedTournament } = SAMPLE_DATA.part3;
  return (
    tournament.name === SAMPLE_DATA.part1.tournament.name &&
    tournament.startTime === endedTournament.startTime &&
    tournament.endTime === endedTournament.endTime
  );
}

/**
 * Gives the facts of an ended tournament.
 * @param {object} tournament - the tournament; a past sample tournament can have no records and no structure
 * @returns {object} { counts, coverage, completeness, startTime, endTime, durationMinutes, levels, snapshots,
 *   milestones, clockSync, keyHands, unexplained, chipTrend, endBalance, importantStages, entries, hasContent,
 *   hasSnapshot }
 */
export function buildTournamentFacts(tournament) {
  const records = recordsOf(tournament);
  const counts = countHands(records);
  const snapshots = snapshotsWithBigBlind(tournament);
  const milestones = knownMilestones(tournament);
  return {
    counts,
    coverage: percentOf(counts.recorded, counts.all),
    completeness: percentOf(counts.complete, counts.recorded),
    startTime: tournament.startTime ?? null,
    endTime: tournament.endTime ?? null,
    durationMinutes: durationMinutesOf(tournament),
    levels: levelsPlayedOf(tournament),
    snapshots,
    milestones,
    clockSync: clockSyncOf(tournament),
    entries: firstKnown(tournament.entries, clockStatsOf(tournament)?.entries),
    keyHands: keyHandsOf(tournament, records),
    unexplained: unexplainedOf(tournament, snapshots),
    chipTrend: chipTrendOf(tournament, snapshots),
    endBalance: stageBalanceOf(tournament, endBigBlindOf(tournament)),
    importantStages: importantStagesOf(tournament, milestones),
    hasContent: counts.recorded > 0,
    hasSnapshot: snapshots.length > 0,
  };
}

/**
 * The basis of an AI result of a tournament: the signature of each record, the chip snapshots, and the result. A
 * different basis means that the records changed after the result (M6-04-R10, M6-05-R6, M6-07-R10). The basis uses the
 * internal numbers: a new display number alone is not a change.
 * @param {object} tournament - the tournament
 * @returns {{ records: [number, string][], snapshots: string, result: string | null }} the basis
 */
export function tournamentBasis(tournament) {
  return {
    records: recordsOf(tournament).map((record) => [record.id, `${record.kind}|${recordSignature(record)}`]),
    snapshots: JSON.stringify(snapshotsOf(tournament).map((snapshot) => [snapshot.time, snapshot.levelId ?? null, snapshot.chips])),
    result: tournament.result ?? null,
  };
}

/**
 * Compares a saved basis with the tournament now.
 * @param {object} basis - the basis of the result (tournamentBasis)
 * @param {object} tournament - the tournament now
 * @returns {{ isChanged: boolean, handNumbers: number[] }} true if a record, a snapshot, or the result changed, and
 *   the display numbers of the records that changed or came, in their order (a deleted record has no number)
 */
export function compareBasis(basis, tournament) {
  const now = tournamentBasis(tournament);
  const before = new Map(basis.records);
  const keptIds = new Set(now.records.map(([recordId]) => recordId));
  const changedIds = new Set(now.records.filter(([recordId, signature]) => before.get(recordId) !== signature).map(([recordId]) => recordId));
  const hasDeletedRecord = basis.records.some(([recordId]) => !keptIds.has(recordId));
  const handNumbers = recordsOf(tournament).filter((record) => changedIds.has(record.id)).map((record) => record.handNumber);
  const isChanged = hasDeletedRecord || changedIds.size > 0 || basis.snapshots !== now.snapshots || basis.result !== now.result;
  return { isChanged, handNumbers };
}

/**
 * Makes sure that a basis from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the basis can be used
 */
export function isValidBasis(value) {
  return (
    isObject(value) &&
    Array.isArray(value.records) &&
    value.records.every((item) => Array.isArray(item) && Number.isInteger(item[0]) && typeof item[1] === 'string') &&
    typeof value.snapshots === 'string' &&
    (value.result === null || typeof value.result === 'string')
  );
}

// ---- Helpers ---------------------------------------------------------------

function recordsOf(tournament) {
  return Array.isArray(tournament.records) ? tournament.records : [];
}

function snapshotsOf(tournament) {
  return Array.isArray(tournament.chipSnapshots) ? tournament.chipSnapshots : [];
}

function clockStatsOf(tournament) {
  return isObject(tournament.clockStats) ? tournament.clockStats : null;
}

function hasStructure(tournament) {
  return isObject(tournament.structure) && Array.isArray(tournament.structure.levels) && tournament.structure.levels.length > 0;
}

/** Before the first clock sync, the Level is not known. A past sample tournament has no clock. */
function isClockSynced(tournament) {
  return isObject(tournament.clock) && tournament.clock.status !== CLOCK_STATUS.NOT_SYNCED;
}

/** The BB at the end: the clock stops at the end, so it is the last BB of the status bar and of P10 (M6-05-A2). */
function endBigBlindOf(tournament) {
  return isClockSynced(tournament) ? currentBigBlind(tournament) : null;
}

function firstKnown(...values) {
  return values.find((value) => Number.isFinite(value)) ?? null;
}

function snapshotsWithBigBlind(tournament) {
  return snapshotsOf(tournament).map((snapshot) => ({
    ...snapshot,
    bigBlind: hasStructure(tournament) && (snapshot.blinds || hasLevel(tournament.structure, snapshot.levelId))
      ? snapshotBigBlind(snapshot, tournament.structure)
      : null,
  }));
}

/** The duration from the start to the end (M6-04-R2). */
function durationMinutesOf(tournament) {
  return tournament.startTime && tournament.endTime ? minutesFromStart(tournament.startTime, tournament.endTime) : null;
}

/** The Levels played: from the first Level to the Level of the clock at the end. Null if the Level is not known. */
function levelsPlayedOf(tournament) {
  return hasStructure(tournament) && isClockSynced(tournament)
    ? { first: tournament.structure.levels[0].id, last: tournament.level }
    : null;
}

/** The milestones with a known time (M2-08-R16, R17). The App does not guess a time. */
function knownMilestones(tournament) {
  const milestones = milestonesOf(tournament);
  return {
    registration: milestones.registrationClosedAt
      ? { time: milestones.registrationClosedAt, itemKey: milestones.registrationClosesAfter, saved: milestones.registrationSaved }
      : null,
    itm: milestones.inTheMoneyAt
      ? { time: milestones.inTheMoneyAt, levelId: milestones.inTheMoneyLevelId, saved: milestones.inTheMoneySaved }
      : null,
  };
}

/** The values of the last clock sync (M2-02-R12), with the BB at the time of the sync for the average stack. */
function clockSyncOf(tournament) {
  const stats = clockStatsOf(tournament);
  if (!stats) {
    return null;
  }
  return {
    time: stats.time ?? (Number.isFinite(stats.atMs) ? clockTimeText(stats.atMs) : null),
    entries: firstKnown(stats.entries, tournament.entries),
    placesPaid: firstKnown(stats.placesPaid, tournament.placesPaid),
    playersLeft: firstKnown(stats.playersLeft),
    averageStack: firstKnown(stats.averageStack),
    bigBlind: firstKnown(stats.bigBlind),
  };
}

/**
 * The unexplained difference of the full tournament (M5-03; P3-Q40): the total of all intervals in chips, the
 * number of intervals, and the interval with the largest absolute value in chips and BB.
 */
function unexplainedOf(tournament, snapshots) {
  if (snapshots.length < 2) {
    return null;
  }
  const sample = sampleUnexplained(tournament, snapshots);
  if (sample) {
    return sample;
  }
  const intervals = reconcile(tournament);
  if (intervals.length === 0) {
    // Each later snapshot is a Re-buy: there is no reconciliation (M5-03-R9).
    return null;
  }
  const largest = intervals.reduce((best, interval) => (Math.abs(interval.unexplained) > Math.abs(best.unexplained) ? interval : best));
  return {
    total: intervals.reduce((sum, interval) => sum + interval.unexplained, 0),
    count: intervals.length,
    largest: { from: largest.from.time, to: largest.to.time, chips: largest.unexplained, bigBlind: largest.bigBlind ?? null },
  };
}

/** The unexplained difference of the drafts for the sample tournament while its snapshots do not change (see above). */
function sampleUnexplained(tournament, snapshots) {
  const { endedTournament } = SAMPLE_DATA.part3;
  if (!isSampleEndedTournament(tournament) || !hasSampleSnapshots(snapshots, endedTournament.chipSnapshots)) {
    return null;
  }
  const { total, intervals, largest } = endedTournament.unexplained;
  const later = snapshots.find((snapshot) => snapshot.time === largest.to);
  return { total, count: intervals, largest: { from: largest.from, to: largest.to, chips: largest.chips, bigBlind: later ? later.bigBlind : null } };
}

function hasSampleSnapshots(snapshots, samples) {
  return (
    snapshots.length === samples.length &&
    snapshots.every((snapshot, index) => snapshot.time === samples[index].time && snapshot.chips === samples[index].chips)
  );
}

/**
 * The chip trend of the result card (M6-05-R2): the starting chips and the highest snapshot, each with its BB. The end
 * of the trend is the balance at the end (endBalance). The starting chips are the first snapshot "Starting chips", or the starting chips of P03.
 */
function chipTrendOf(tournament, snapshots) {
  const first = snapshots[0];
  const start = first && first.isStartingChips ? first : startChipsItem(tournament);
  if (snapshots.length === 0) {
    return { start, highest: null };
  }
  const highest = snapshots.reduce((best, snapshot) => (snapshot.chips > best.chips ? snapshot : best));
  return { start, highest };
}

function startChipsItem(tournament) {
  if (!Number.isFinite(tournament.startChips)) {
    return null;
  }
  const bigBlind = hasStructure(tournament) ? findLevel(tournament.structure, tournament.structure.levels[0].id).bigBlind : null;
  return { time: tournament.startTime ?? null, chips: tournament.startChips, bigBlind };
}

/** The important stages (M6-05-R2): each known milestone and the balance at its time. */
function importantStagesOf(tournament, milestones) {
  const items = [
    milestones.registration ? { kind: MILESTONE_KIND.REGISTRATION, ...milestones.registration } : null,
    milestones.itm ? { kind: MILESTONE_KIND.ITM, ...milestones.itm } : null,
  ].filter((item) => item !== null);
  return items
    .sort((first, second) => orderOf(tournament, first.time) - orderOf(tournament, second.time))
    .map(({ kind, time, saved }) => ({ kind, time, balance: balanceAt(tournament, time, saved) }));
}

/**
 * The balance after the hands and the snapshots before the time of a milestone (stageBalanceOf), with the BB at that time.
 * "saved" is the time and the BB when the App saved the milestone (milestones.js). After "Edit" of the time, the hands,
 * the snapshots, and the saved BB around the new time give the BB.
 */
function balanceAt(tournament, time, saved) {
  const isBefore = (itemTime) => orderOf(tournament, itemTime) < orderOf(tournament, time);
  const records = recordsOf(tournament);
  // The order of the hands is the rule: a past hand can have the later time of its input.
  const lastIndex = records.findLastIndex((record) => isBefore(record.context.time));
  const before = { ...tournament, records: records.slice(0, lastIndex + 1), chipSnapshots: snapshotsOf(tournament).filter((snapshot) => isBefore(snapshot.time)) };
  if (saved?.time === time) {
    return stageBalanceOf(before, saved.bigBlind);
  }
  const after = { ...tournament, records: records.slice(lastIndex + 1), chipSnapshots: snapshotsOf(tournament).filter((snapshot) => !isBefore(snapshot.time)) };
  const isSavedBefore = saved ? isBefore(saved.time) : false;
  const bigBlindsBefore = [...bigBlindsOf(before), isSavedBefore ? saved.bigBlind : null];
  const bigBlindsAfter = [...bigBlindsOf(after), isSavedBefore ? null : saved?.bigBlind, endBigBlindOf(tournament)];
  return stageBalanceOf(before, bigBlindBetween(bigBlindsBefore, bigBlindsAfter));
}

/** The BB of each hand and of each snapshot of a part of a tournament. */
function bigBlindsOf(part) {
  return [
    ...recordsOf(part).map((record) => record.context.blinds?.bigBlind),
    ...snapshotsWithBigBlind(part).map((snapshot) => snapshot.bigBlind),
  ];
}

/**
 * The BB between two parts of a tournament. The BB goes up from Level to Level: if the highest BB before is also the
 * lowest BB after, it is the BB between them. Else the BB is not known, and the App does not guess it (M6-05-R4).
 */
function bigBlindBetween(bigBlindsBefore, bigBlindsAfter) {
  const highestBefore = Math.max(...bigBlindsBefore.filter(Number.isFinite));
  const lowestAfter = Math.min(...bigBlindsAfter.filter(Number.isFinite));
  return highestBefore === lowestAfter ? highestBefore : null;
}

/** The place of a clock time in the tournament, in minutes from its start. */
function orderOf(tournament, time) {
  return tournament.startTime ? minutesFromStart(tournament.startTime, time) : minutesOf(time);
}
