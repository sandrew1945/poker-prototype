/**
 * The stages of the stage review (P12) and the data of a stage ("Poker PRD
 * Part 3", M6-02-R2 to R6, R18, and M6-03-R3, R4). The data are confirmed
 * facts and fixed calculations: they need no AI and no network, and they
 * agree with P09 and P10 (M6-02-R5). All functions are pure.
 *
 * A stage is { kind, levelId, from, to, fromRecordId, toRecordId, fromSnapshot, toSnapshot }:
 * - kind: a STAGE_KIND value. levelId: the Level of a stage of one Level.
 * - from, to: the clock times of the start and of the end; "to" is null for a
 *   stage "to now".
 * - fromRecordId, toRecordId: the bounds by the order of the records. The stage has the
 *   records after the record fromRecordId, up to and with the record toRecordId. A
 *   stage that starts at a review uses them, because a record of the
 *   prototype has the clock time of the phone (README, "Limits of P09 and P10").
 *   After a delete or an undo, the bounds move (stage-bounds.js).
 * - fromSnapshot, toSnapshot: the bounds by the index of the chip snapshots.
 * A bound that is null uses the clock time ("from", "to") or no bound.
 *
 * The nodes of a stage come from Part 1 (M6-02-R18): each Level, the end of
 * the last break, the close of the registration, and ITM. A node with a time
 * that is not known gives no option, and the App does not guess it (P3-Q32).
 */
import { currentBigBlind, reconcile, snapshotBigBlind } from './chips.js';
import { isObject } from './data-utils.js';
import { balanceOf, settleTournament } from './chip-balance.js';
import { percentOf } from './hand-list-model.js';
import { ACTION_TYPE, resolveStandardRecord, standardRecordOf } from './hand-record.js';
import { milestonesOf } from './milestones.js';
import { hasContent } from './record-facts.js';
import { positionAfterBound } from './stage-bounds.js';
import {
  breakAfter, breakKeyOf, clockTimeOf, findLevel, levelAtTime, levelMinutesOf, levelNumberOf, levelStartMinutes, minutesOf,
  nextLevel,
} from './structure.js';
import { hasGoldStar } from './tags.js';
import { countHands } from './tournament.js';
import { CLOCK_STATUS } from './tournament-status.js';

export const STAGE_KIND = Object.freeze({
  SINCE_LAST_REVIEW: 'sinceLastReview',
  TOURNAMENT_SO_FAR: 'tournamentSoFar',
  LEVEL: 'level',
  SINCE_LAST_BREAK: 'sinceLastBreak',
  BEFORE_REGISTRATION: 'beforeRegistration',
  AFTER_REGISTRATION: 'afterRegistration',
  BEFORE_ITM: 'beforeItm',
  AFTER_ITM: 'afterItm',
});

/** The maximum number of notable hands (recommended answer of P3-Q21: 5). */
export const KEY_HAND_LIMIT = 5;

const MAX_LEVEL_FRACTION = 0.95;
const HOLE_CARDS_PATTERN = /^[AKQJT2-9?][♠♥♦♣]?[AKQJT2-9?][♠♥♦♣]?[os]?$/;
const ALL_IN_PATTERN = /(^|\s)ai\d*(?=\s|$)/i;

/**
 * Makes a stage with no bounds by order.
 * @param {{ kind: string, levelId?: string | null, from: string, to?: string | null, fromRecordId?: number | null,
 *   toRecordId?: number | null, fromSnapshot?: number | null, toSnapshot?: number | null }} parts - the parts
 * @returns {object} the stage
 */
export function createStage(parts) {
  const { kind, levelId = null, from, to = null, fromRecordId = null, toRecordId = null, fromSnapshot = null, toSnapshot = null } = parts;
  return { kind, levelId, from, to, fromRecordId, toRecordId, fromSnapshot, toSnapshot };
}

/**
 * Tells if two stages are the same stage for a request or a saved review: the same kind, Level, and start.
 * @param {object} first - a stage
 * @param {object} second - a stage
 * @returns {boolean} true if they are the same stage
 */
export function isSameStage(first, second) {
  return (
    first.kind === second.kind &&
    first.levelId === second.levelId &&
    first.from === second.from &&
    first.fromRecordId === second.fromRecordId
  );
}

/**
 * Gives the key of the current item of the clock: the Level, or the break after a Level ("break:L6").
 * @param {object} tournament - the tournament
 * @returns {string} the key
 */
export function currentItemKey(tournament) {
  return tournament.clock.status === CLOCK_STATUS.BREAK ? breakKeyOf(tournament.level) : tournament.level;
}

/**
 * Gives the stage of a selection that is not "Since last review" (stage-review.js gives that stage).
 * @param {object} tournament - the tournament
 * @param {{ kind: string, levelId?: string | null }} selection - the selection of the page
 * @returns {object | null} the stage; null if a node of the stage is not known now
 */
export function timedStageOf(tournament, selection) {
  const { kind } = selection;
  const milestones = milestonesOf(tournament);
  if (kind === STAGE_KIND.TOURNAMENT_SO_FAR) {
    return createStage({ kind, from: tournament.startTime });
  }
  if (kind === STAGE_KIND.LEVEL) {
    return levelStage(tournament, selection.levelId);
  }
  if (kind === STAGE_KIND.SINCE_LAST_BREAK) {
    const breakEnd = lastBreakEnd(tournament);
    return breakEnd ? createStage({ kind, from: breakEnd }) : null;
  }
  const registration = milestones.registrationClosedAt;
  const itm = milestones.inTheMoneyAt;
  if (kind === STAGE_KIND.BEFORE_REGISTRATION) {
    return registration ? createStage({ kind, from: tournament.startTime, to: registration }) : null;
  }
  if (kind === STAGE_KIND.AFTER_REGISTRATION) {
    return registration ? createStage({ kind, from: registration }) : null;
  }
  if (kind === STAGE_KIND.BEFORE_ITM) {
    return itm ? createStage({ kind, from: tournament.startTime, to: itm }) : null;
  }
  if (kind === STAGE_KIND.AFTER_ITM) {
    return itm ? createStage({ kind, from: itm }) : null;
  }
  return null;
}

/**
 * Gives the options of the sheet "Select a stage" in the order of the drafts P12-D and P12-E: each Level until
 * now, the stage since the last break, the stages of the registration and of ITM, and the tournament so far.
 * A node that is not known gives no option (M6-02-R18). The full tournament is P18 after the end (M6-04).
 * @param {object} tournament - the tournament
 * @returns {{ levels: object[], nodes: object[] }} the Level options ({ kind, levelId }) and the other options
 *   ({ kind, stage })
 */
export function stageOptions(tournament) {
  const levels = levelsUntilNow(tournament).map((level) => ({ kind: STAGE_KIND.LEVEL, levelId: level.id }));
  const nodeKinds = [
    STAGE_KIND.SINCE_LAST_BREAK,
    STAGE_KIND.BEFORE_REGISTRATION,
    STAGE_KIND.AFTER_REGISTRATION,
    STAGE_KIND.BEFORE_ITM,
    STAGE_KIND.AFTER_ITM,
    STAGE_KIND.TOURNAMENT_SO_FAR,
  ];
  const nodes = nodeKinds
    .map((kind) => ({ kind, stage: timedStageOf(tournament, { kind }) }))
    .filter((option) => option.stage !== null);
  return { levels, nodes };
}

/**
 * Gives the Levels of a stage, from the Level of its start to the Level of its end or of now.
 * @param {object} tournament - the tournament
 * @param {object} stage - the stage
 * @returns {object[]} the Levels of the structure
 */
export function stageLevels(tournament, stage) {
  const { structure } = tournament;
  if (stage.kind === STAGE_KIND.LEVEL) {
    return hasStructureLevel(structure, stage.levelId) ? [findLevel(structure, stage.levelId)] : [];
  }
  const first = firstLevelOf(tournament, stage);
  const last = stage.to ? safeLevelAt(tournament, clockTimeOf(minutesOf(stage.to) - 1)) : currentLevel(tournament);
  if (!first || !last) {
    return [];
  }
  const firstIndex = structure.levels.findIndex((level) => level.id === first.id);
  const lastIndex = structure.levels.findIndex((level) => level.id === last.id);
  return lastIndex < firstIndex ? [first] : structure.levels.slice(firstIndex, lastIndex + 1);
}

/**
 * Gives the records of a stage, in the order of the records.
 * @param {object} tournament - the tournament
 * @param {object} stage - the stage
 * @returns {object[]} the records
 */
export function stageRecords(tournament, stage) {
  const { records } = tournament;
  const start = stage.fromRecordId !== null ? positionAfterBound(records, stage.fromRecordId) : timeIndex(records, stage, 'from', recordTime);
  const end = stage.toRecordId !== null ? positionAfterBound(records, stage.toRecordId) : timeIndex(records, stage, 'to', recordTime);
  const inside = records.slice(start, Math.max(start, end));
  return stage.kind === STAGE_KIND.LEVEL ? inside.filter((record) => record.context.level === stage.levelId) : inside;
}

/**
 * Gives the chip snapshots of a stage, with their index in the tournament.
 * @param {object} tournament - the tournament
 * @param {object} stage - the stage
 * @returns {{ index: number, snapshot: object }[]} the snapshots
 */
export function stageSnapshots(tournament, stage) {
  const snapshots = snapshotsOf(tournament);
  const start = stage.fromSnapshot !== null ? stage.fromSnapshot : timeIndex(snapshots, stage, 'from', snapshotTime);
  const end = stage.toSnapshot !== null ? stage.toSnapshot : timeIndex(snapshots, stage, 'to', snapshotTime);
  const inside = snapshots.map((snapshot, index) => ({ index, snapshot })).slice(start, Math.max(start, end));
  return stage.kind === STAGE_KIND.LEVEL ? inside.filter((item) => item.snapshot.levelId === stage.levelId) : inside;
}

/**
 * Gives the data of a stage (M6-02-R3, R4, R6; M6-03-R3, R4).
 * @param {object} tournament - the tournament
 * @param {object} stage - the stage
 * @returns {object} { levels, counts, coverage, completeness, balance, intervals, snapshots, nextLevel, stats,
 *   keyHands, curve }
 */
export function buildStageData(tournament, stage) {
  const records = stageRecords(tournament, stage);
  const snapshots = stageSnapshots(tournament, stage);
  const levels = stageLevels(tournament, stage);
  const counts = countHands(records);
  return {
    levels,
    counts,
    coverage: percentOf(counts.recorded, counts.all),
    completeness: percentOf(counts.complete, counts.recorded),
    balance: stageBalanceOf(tournament),
    intervals: intervalsInside(tournament, snapshots),
    snapshots: snapshots.map((item) => ({ ...item.snapshot, bigBlind: snapshotBigBlind(item.snapshot, tournament.structure) })),
    nextLevel: nextLevelOf(tournament),
    stats: isObject(tournament.clockStats) ? tournament.clockStats : null,
    keyHands: keyHandsOf(tournament, records),
    curve: stageCurve(tournament, levels, snapshots.map((item) => item.snapshot), hasBreakColumn(tournament, stage, levels)),
  };
}

/**
 * Gives the balance of now (M6-02-R3): the settled balance, or the last confirmed balance while a hand is pending. It
 * agrees with "Balance now" of P10.
 * @param {object} tournament - the tournament
 * @param {number | null} [bigBlind] - the BB for the depth; as standard, the BB of now
 * @returns {{ chips: number | null, bigBlind: number | null, isPending: boolean, confirmedAfterId: number | null,
 *   pendingIds: number[] }} the chips (null with no snapshot), the BB of now, the last hand in the chips, and the hands
 *   that wait
 */
export function stageBalanceOf(tournament, bigBlind = currentBigBlind(tournament)) {
  const { chips, isPending, confirmedAfterId, waitsFor } = balanceOf(tournament);
  return {
    chips,
    bigBlind,
    isPending,
    confirmedAfterId,
    pendingIds: waitsFor.map((waiting) => waiting.recordId),
  };
}

/**
 * Gives the next Level (M6-03-R3): during a break the Level after the break; else the Level after the current Level.
 * After the end of the structure, the next Level is not known (M6-03-R4).
 * @param {object} tournament - the tournament
 * @returns {object | null} the Level, or null if it is not known
 */
export function nextLevelOf(tournament) {
  const { clock, structure } = tournament;
  if (clock.status === CLOCK_STATUS.STRUCTURE_ENDED) {
    return null;
  }
  if (clock.status === CLOCK_STATUS.BREAK) {
    return hasStructureLevel(structure, clock.nextLevelId) ? findLevel(structure, clock.nextLevelId) : null;
  }
  return hasStructureLevel(structure, tournament.level) ? nextLevel(structure, tournament.level) : null;
}

/**
 * Selects the notable hands of a stage (M6-02-R6): the hands with the gold star, the hands with an all-in, and the hand
 * with the largest known chip change. A maximum of KEY_HAND_LIMIT hands: the gold stars come first, then the all-ins,
 * then the largest chip change (recommended answer of P3-Q58). The list shows the newest hand first.
 * @param {object} tournament - the tournament
 * @param {object[]} records - the records of the stage
 * @returns {{ record: object, isAllIn: boolean, settlement: { status: string, net: number | null } }[]} the hands
 */
export function keyHandsOf(tournament, records) {
  const settlements = new Map(settleTournament(tournament).entries.map((entry) => [entry.record.id, entry.settlement]));
  const hands = records
    .filter(hasContent)
    .map((record) => ({ record, isAllIn: hasAllIn(record), settlement: settlements.get(record.id) }))
    .sort(newestFirst);
  const inOrder = new Set([
    ...hands.filter((hand) => hasGoldStar(hand.record)),
    ...hands.filter((hand) => hand.isAllIn),
    ...largestChangeOf(hands),
  ]);
  return [...inOrder].slice(0, KEY_HAND_LIMIT).sort(newestFirst);
}

/**
 * Gives the hole cards at the start of the text of a hand, for example "A♠K♦" or "AQs".
 * @param {object} record - the record
 * @returns {string | null} the hole cards, or null if the text does not start with them
 */
export function holeCardsTextOf(record) {
  const first = String(record.text ?? '').trim().split(/\s+/)[0] ?? '';
  return HOLE_CARDS_PATTERN.test(first) ? first : null;
}

// ---- Helpers ---------------------------------------------------------------

function snapshotsOf(tournament) {
  return Array.isArray(tournament.chipSnapshots) ? tournament.chipSnapshots : [];
}

function currentLevel(tournament) {
  return hasStructureLevel(tournament.structure, tournament.level) ? findLevel(tournament.structure, tournament.level) : null;
}

function hasStructureLevel(structure, levelId) {
  return structure.levels.some((level) => level.id === levelId);
}

/**
 * The first Level of a stage: the Level at its start. A start in a break gives the Level after the break
 * (draft P12-E: "17:06 to now · L7–L14"). A start time before the start of the tournament, for example a clock
 * time of the phone, gives the Level of the first record of the stage.
 */
function firstLevelOf(tournament, stage) {
  const { structure, startTime } = tournament;
  const minutes = safeMinutes(stage.from);
  if (minutes === null || minutes < minutesOf(startTime)) {
    const first = stageRecords(tournament, stage)[0];
    const level = first ? first.context.level : null;
    return hasStructureLevel(structure, level) ? findLevel(structure, level) : currentLevel(tournament);
  }
  const level = safeLevelAt(tournament, stage.from);
  if (!level) {
    return null;
  }
  const end = levelStartMinutes(structure, startTime, level.id) + levelMinutesOf(structure, level);
  return minutes >= end ? nextLevel(structure, level.id) ?? level : level;
}

function safeLevelAt(tournament, time) {
  try {
    return levelAtTime(tournament.structure, tournament.startTime, time);
  } catch {
    return null;
  }
}

/** The Levels from L1 to the current Level (the Level before a break). Before the start, no Level. */
function levelsUntilNow(tournament) {
  if (tournament.clock.status === CLOCK_STATUS.NOT_SYNCED) {
    return [];
  }
  const index = tournament.structure.levels.findIndex((level) => level.id === tournament.level);
  return index === -1 ? [] : tournament.structure.levels.slice(0, index + 1);
}

/** A stage of one Level: from its start to its end, or to now for the current Level. */
function levelStage(tournament, levelId) {
  if (!levelsUntilNow(tournament).some((level) => level.id === levelId)) {
    return null;
  }
  const { structure, startTime } = tournament;
  const start = levelStartMinutes(structure, startTime, levelId);
  const isCurrent = levelId === tournament.level && tournament.clock.status !== CLOCK_STATUS.BREAK;
  const end = start + levelMinutesOf(structure, findLevel(structure, levelId));
  return createStage({ kind: STAGE_KIND.LEVEL, levelId, from: clockTimeOf(start), to: isCurrent ? null : clockTimeOf(end) });
}

/** The end of the last break that is over, or null (P3-Q32: no option during the first break). */
function lastBreakEnd(tournament) {
  const { structure, startTime } = tournament;
  const currentNumber = levelNumberOf(tournament.level);
  const over = structure.breaks.filter((pause) => levelNumberOf(pause.afterLevelId) < currentNumber);
  const last = over.at(-1);
  if (!last) {
    return null;
  }
  const after = nextLevel(structure, last.afterLevelId);
  return after ? clockTimeOf(levelStartMinutes(structure, startTime, after.id)) : null;
}

/** The index of the first item at or after the time bound; the length if none; 0 or the length with no bound. */
function timeIndex(items, stage, bound, timeOf) {
  const time = stage[bound];
  const isNoBound = !time || (bound === 'from' && (stage.kind === STAGE_KIND.TOURNAMENT_SO_FAR || stage.kind === STAGE_KIND.LEVEL));
  if (isNoBound) {
    return bound === 'from' ? 0 : items.length;
  }
  const minutes = minutesOf(time);
  const index = items.findIndex((item) => {
    const itemMinutes = safeMinutes(timeOf(item));
    return itemMinutes !== null && itemMinutes >= minutes;
  });
  return index === -1 ? items.length : index;
}

function recordTime(record) {
  return record.context ? record.context.time : null;
}

function snapshotTime(snapshot) {
  return snapshot.time;
}

function safeMinutes(time) {
  try {
    return minutesOf(time);
  } catch {
    return null;
  }
}

/** The intervals of the reconciliation between two snapshots of the stage (M5-03). */
function intervalsInside(tournament, snapshots) {
  const indexes = new Set(snapshots.map((item) => item.index));
  return reconcile(tournament).filter((interval) => indexes.has(interval.fromIndex) && indexes.has(interval.toIndex));
}

function hasAllIn(record) {
  const standard = standardRecordOf(record);
  if (standard) {
    const resolved = resolveStandardRecord(standard, record);
    return resolved.streets.some((street) => street.actions.some((action) => action.type === ACTION_TYPE.ALL_IN));
  }
  return ALL_IN_PATTERN.test(String(record.text ?? ''));
}

/** The hand with the largest known chip change as a list; an empty list if no hand has a chip change. */
function largestChangeOf(hands) {
  const sizeOf = (hand) => Math.abs(hand.settlement.net ?? 0);
  const largest = hands.reduce((best, hand) => (best === null || sizeOf(hand) > sizeOf(best) ? hand : best), null);
  return largest && sizeOf(largest) > 0 ? [largest] : [];
}

function newestFirst(first, second) {
  return second.record.handNumber - first.record.handNumber;
}

/** A stage to now during a break shows one more column: the break (draft P12-C). */
function hasBreakColumn(tournament, stage, levels) {
  return stage.to === null && tournament.clock.status === CLOCK_STATUS.BREAK && levels.at(-1)?.id === tournament.level;
}

/**
 * The geometry of the chip curve of a stage (M5-02-R1 to R3): one column for each Level of the stage, and one
 * point for each snapshot of the stage. The coordinates are from 0 to 1: x from the left, y from the bottom.
 * A snapshot of the break after the last Level has the Level after the break (as on P10). It is a point in the
 * column "Break". A stage with no column "Break" gets the columns of the later Levels of its snapshots, as P10.
 */
function stageCurve(tournament, levels, snapshots, withBreak) {
  if (snapshots.length === 0 || levels.length === 0) {
    return null;
  }
  const slots = curveSlots(tournament.structure, levels, snapshots, withBreak);
  const columns = slots.map((slot, index) => {
    const x = index / slots.length;
    return slot.isBreak ? { label: null, isBreak: true, x } : { label: slot.level.id, x };
  });
  const xs = [];
  for (const snapshot of snapshots) {
    const x = curvePosition(tournament, slots, snapshot) / slots.length;
    xs.push(Math.max(x, xs.at(-1) ?? 0));
  }
  const values = snapshots.map((snapshot) => snapshot.chips);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const points = snapshots.map((snapshot, index) => ({
    x: xs[index],
    y: high === low ? 0.5 : (snapshot.chips - low) / (high - low),
    chips: snapshot.chips,
    bigBlind: snapshotBigBlind(snapshot, tournament.structure),
    isLabelBelow: isLocalLow(values, index),
  }));
  return { columns, points };
}

/**
 * The columns of the curve: { level, isBreak }. The column of a break keeps the Level before the break.
 */
function curveSlots(structure, levels, snapshots, withBreak) {
  const slots = levels.map((level) => ({ level, isBreak: false }));
  const lastLevel = levels.at(-1);
  if (withBreak) {
    return [...slots, { level: lastLevel, isBreak: true }];
  }
  const lastIndex = levelIndexOf(structure, lastLevel.id);
  const latestIndex = Math.max(lastIndex, ...snapshots.map((snapshot) => levelIndexOf(structure, snapshot.levelId)));
  const laterSlots = structure.levels.slice(lastIndex + 1, latestIndex + 1).map((level) => ({ level, isBreak: false }));
  return [...slots, ...laterSlots];
}

/**
 * The place of a snapshot on the curve, in columns: the index of its column plus its place in the column. A
 * snapshot of a Level before the stage, or with no Level, stays at the start of the first column.
 */
function curvePosition(tournament, slots, snapshot) {
  const levelIndex = slots.findIndex((slot) => !slot.isBreak && slot.level.id === snapshot.levelId);
  if (levelIndex !== -1) {
    return levelIndex + levelFraction(tournament, snapshot, slots[levelIndex].level);
  }
  const breakIndex = slots.findIndex((slot) => slot.isBreak);
  const { structure } = tournament;
  if (breakIndex !== -1 && levelIndexOf(structure, snapshot.levelId) > levelIndexOf(structure, slots[breakIndex].level.id)) {
    return breakIndex + breakFraction(tournament, snapshot, slots[breakIndex].level);
  }
  return levelFraction(tournament, snapshot, slots[0].level);
}

function levelIndexOf(structure, levelId) {
  return levelId ? structure.levels.findIndex((level) => level.id === levelId) : -1;
}

function levelFraction(tournament, snapshot, level) {
  if (!tournament.startTime) {
    return 0;
  }
  const start = levelStartMinutes(tournament.structure, tournament.startTime, level.id);
  return columnFraction(snapshot, start, levelMinutesOf(tournament.structure, level));
}

/** The place of a snapshot in the column of the break after a Level, by its time. */
function breakFraction(tournament, snapshot, levelBefore) {
  const { structure, startTime } = tournament;
  const pause = breakAfter(structure, levelBefore.id);
  if (!startTime || !pause) {
    return 0;
  }
  const start = levelStartMinutes(structure, startTime, levelBefore.id) + levelMinutesOf(structure, levelBefore);
  return columnFraction(snapshot, start, pause.minutes);
}

/** The place of a time in a column. A time outside the column stays at its edge. */
function columnFraction(snapshot, startMinutes, lengthMinutes) {
  const minutes = safeMinutes(snapshot.time);
  if (minutes === null || !(lengthMinutes > 0)) {
    return 0;
  }
  return Math.min(Math.max((minutes - startMinutes) / lengthMinutes, 0), MAX_LEVEL_FRACTION);
}

function isLocalLow(values, index) {
  const before = values[index - 1];
  const after = values[index + 1];
  return before !== undefined && after !== undefined && values[index] < before && values[index] < after;
}
