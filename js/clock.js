/**
 * The local clock of the tournament in progress ("Poker PRD Part 1", M2-07 and
 * M2-08): the countdown of the current Level or break, the automatic change to
 * the next item of the structure, the key "Next level" with its undo bar, and
 * the new state after a clock sync (M2-02, M2-03, M2-09).
 *
 * The tournament keeps its current Level and blinds in "level" and "blinds",
 * and its clock in "clock":
 * { status, nextLevelId, endsAtMs, remainingMs, undo }
 * - status: a CLOCK_STATUS value. During a break, "level" is the Level before the break.
 * - nextLevelId: during a break, the Level after the break, or null.
 * - endsAtMs: the time stamp at which the current Level or break ends. The time
 *   left comes from it, so a reload of the page does not stop the clock (M2-07-R3).
 * - remainingMs: the time left of a clock that the App did not start yet: the
 *   sample situations and the listed states have it. The App starts the
 *   countdown when it shows them first (anchorClock).
 * - With no endsAtMs and no remainingMs, the time left is not known: the
 *   countdown shows "--:--", and the App does not change the Level (M2-03-R7).
 * - undo: the undo bar after "Next level" (M2-08-R12), or null:
 *   { previous, untilMs, showMs }. "previous" has the fields of the tournament
 *   before the change. The bar shows until untilMs; showMs is its duration
 *   before the App starts it (listed states).
 *
 * "clockSyncs" of the tournament has the time and the method of each clock sync
 * and of each "Next level" (M2-09-R4): { atMs, method, levelId }. A photo that is
 * older than the newest manual input or "Next level" does not count (M2-09-R7).
 *
 * A hand keeps the Level and the blinds of the time of its record: the clock
 * does not change the records (M2-08-R10, R14). All functions are pure. Each
 * gets the present time as a parameter.
 */
import { formatBlinds } from './amount.js';
import { withChangeLogEntry } from './change-log.js';
import { withAutomaticInTheMoney, withAutomaticRegistration, milestonesOf } from './milestones.js';
import {
  blindsOf, breakAfter, breakKeyOf, levelAfterNumber, levelIdOf, levelMinutesOf, levelNumberOf,
} from './structure.js';
import { CLOCK_STATUS } from './tournament-status.js';

/** How long the undo bar shows after "Next level" (M2-08-R12: a short time). */
export const UNDO_BAR_MS = 10000;

/** The text of a countdown that is not known (M2-03-R7, M2-08-R13). */
export const NO_TIME_TEXT = '--:--';

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
export const MS_PER_MINUTE = MS_PER_SECOND * SECONDS_PER_MINUTE;
/** A limit for the automatic changes of one call, for a structure of very short items. */
const MAX_AUTOMATIC_CHANGES = 500;

/** The method of a clock sync, and "Next level" (M2-09-R4). */
export const SYNC_METHOD = Object.freeze({ SCAN: 'scan', MANUAL: 'manual', NEXT_LEVEL: 'nextLevel' });

/**
 * Gives the clock of a tournament before the start (draft SB-2): not synced.
 * @returns {object} the clock
 */
export function notSyncedClock() {
  return { status: CLOCK_STATUS.NOT_SYNCED, nextLevelId: null, endsAtMs: null, remainingMs: null, undo: null };
}

/**
 * Gives the clock of a sample situation: the App starts the countdown when it shows the situation.
 * @param {string} status - a CLOCK_STATUS value
 * @param {number | null} remainingMs - the time left, or null if it is not known
 * @param {string | null} [nextLevelId] - during a break, the Level after the break
 * @returns {object} the clock
 */
export function sampleClock(status, remainingMs, nextLevelId = null) {
  return { status, nextLevelId, endsAtMs: null, remainingMs, undo: null };
}

/**
 * Gives the time left of the current Level or break.
 * @param {object} clock - the clock
 * @param {number} nowMs - the present time
 * @returns {number | null} the milliseconds, or null if the time left is not known
 */
export function timeLeftMs(clock, nowMs) {
  if (!isCounting(clock)) {
    return null;
  }
  if (Number.isFinite(clock.endsAtMs)) {
    return Math.max(0, clock.endsAtMs - nowMs);
  }
  return Number.isFinite(clock.remainingMs) ? clock.remainingMs : null;
}

/**
 * Formats a time left, for example "12:34". A part of a second counts as a full second.
 * @param {number | null} milliseconds - the time left, or null
 * @returns {string} the text; "--:--" if the time is not known
 */
export function formatTimeLeft(milliseconds) {
  if (milliseconds === null || !Number.isFinite(milliseconds)) {
    return NO_TIME_TEXT;
  }
  const totalSeconds = Math.ceil(Math.max(0, milliseconds) / MS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Gives the number of the current Level for the rules of the structure page:
 * the Levels with a lower number are over. Before the start, no Level is over.
 * @param {object} tournament - the tournament
 * @returns {number} the number; 0 before the start
 */
export function currentLevelNumber(tournament) {
  return tournament.clock.status === CLOCK_STATUS.NOT_SYNCED ? 0 : levelNumberOf(tournament.level);
}

/**
 * Gives the next item of the structure after the current Level or break: the
 * "Next level" key shows it (draft P04-A).
 * @param {object} tournament - the tournament
 * @returns {{ kind: "level", level: object } | { kind: "break", minutes: number } | null} the item, or null if the structure ends
 */
export function nextItemOf(tournament) {
  const { clock, structure } = tournament;
  if (clock.status === CLOCK_STATUS.RUNNING) {
    const pause = breakAfter(structure, tournament.level);
    if (pause) {
      return { kind: 'break', minutes: pause.minutes };
    }
  }
  if (clock.status === CLOCK_STATUS.NOT_SYNCED || clock.status === CLOCK_STATUS.STRUCTURE_ENDED) {
    return null;
  }
  const next = levelAfterNumber(structure, levelNumberOf(tournament.level));
  return next ? { kind: 'level', level: next } : null;
}

/**
 * Starts the countdown of a clock that the App did not start yet, and the
 * time of its undo bar.
 * @param {object} tournament - the tournament
 * @param {number} nowMs - the present time
 * @returns {object} the new tournament; the same tournament if nothing changed
 */
export function anchorClock(tournament, nowMs) {
  const { clock } = tournament;
  let next = clock;
  if (isCounting(clock) && !Number.isFinite(clock.endsAtMs) && Number.isFinite(clock.remainingMs)) {
    next = { ...next, endsAtMs: nowMs + clock.remainingMs, remainingMs: null };
  }
  if (clock.undo && !Number.isFinite(clock.undo.untilMs) && Number.isFinite(clock.undo.showMs)) {
    next = { ...next, undo: { ...clock.undo, untilMs: nowMs + clock.undo.showMs, showMs: null } };
  }
  return next === clock ? tournament : { ...tournament, clock: next };
}

/**
 * The automatic change: at the end of the current Level or break, the App goes
 * to the next item of the structure with no question (M2-08-R1, R8). After a
 * reload, it goes directly to the item of the present time (R9). After the
 * last item, the Level and its blinds stay, and the status is "Structure
 * ended" (R13). The undo bar goes after its time.
 * @param {object} tournament - the tournament
 * @param {number} nowMs - the present time
 * @returns {object} the new tournament; the same tournament if nothing changed
 */
export function advanceClock(tournament, nowMs) {
  let current = tournament;
  for (let step = 0; step < MAX_AUTOMATIC_CHANGES && isDue(current.clock, nowMs); step += 1) {
    current = endCurrentItem(current, current.clock.endsAtMs).tournament;
  }
  const { undo } = current.clock;
  if (undo && Number.isFinite(undo.untilMs) && nowMs >= undo.untilMs) {
    current = { ...current, clock: { ...current.clock, undo: null } };
  }
  return current;
}

/**
 * Keeps the clock of a tournament current: starts it if necessary, and makes the automatic changes.
 * @param {object} tournament - the tournament
 * @param {number} nowMs - the present time
 * @returns {object} the new tournament; the same tournament if nothing changed
 */
export function keepClockCurrent(tournament, nowMs) {
  return advanceClock(anchorClock(tournament, nowMs), nowMs);
}

/**
 * The key "Next level" (M2-08-R11): the App ends the current Level or break
 * at once and starts the next item with its full duration. The undo bar shows
 * (R12). If the structure has no next item, the App does not change the
 * Level: it gives the number of the next Level for the manual input (R13).
 * @param {object} tournament - the tournament
 * @param {number} nowMs - the time of the tap
 * @returns {{ tournament: object, manualLevelNumber: number | null }} the new tournament, and the
 *   number of the Level for the manual input, or null if the App went to the next item
 */
export function goToNextItem(tournament, nowMs) {
  const { status } = tournament.clock;
  if (status === CLOCK_STATUS.NOT_SYNCED) {
    return { tournament, manualLevelNumber: null };
  }
  if (status === CLOCK_STATUS.STRUCTURE_ENDED || nextItemOf(tournament) === null) {
    return { tournament, manualLevelNumber: levelNumberOf(tournament.level) + 1 };
  }
  const previous = undoSnapshot(tournament);
  const { tournament: changed } = endCurrentItem(tournament, nowMs);
  const undo = { previous, untilMs: nowMs + UNDO_BAR_MS, showMs: null };
  const noted = withClockSync(changed, SYNC_METHOD.NEXT_LEVEL, nowMs);
  return { tournament: { ...noted, clock: { ...noted.clock, undo } }, manualLevelNumber: null };
}

/**
 * Tells if a photo of the clock is older than the newest manual input or "Next level": the App must not use its
 * result (M2-09-R7).
 * @param {object} tournament - the tournament
 * @param {number | null} photoAtMs - the time of the photo
 * @returns {boolean} true if the App must discard the result
 */
export function isOlderThanInput(tournament, photoAtMs) {
  return Number.isFinite(photoAtMs)
    && clockSyncsOf(tournament).some((sync) => sync.method !== SYNC_METHOD.SCAN && sync.atMs > photoAtMs);
}

/**
 * "Undo" of the undo bar: the Level before "Next level" and its countdown come
 * back. The countdown continues from the time left before (M2-08-A10).
 * @param {object} tournament - the tournament
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new tournament; the same tournament if the bar does not show
 */
export function undoNextItem(tournament, nowMs) {
  const { undo } = tournament.clock;
  if (!undo || (Number.isFinite(undo.untilMs) && nowMs >= undo.untilMs)) {
    return tournament;
  }
  const { level, blinds, status, nextLevelId, endsAtMs, remainingMs, milestones } = undo.previous;
  return {
    ...tournament,
    level,
    blinds: { ...blinds },
    milestones,
    clock: { status, nextLevelId, endsAtMs, remainingMs, undo: null },
  };
}

/**
 * Tells if the undo bar shows.
 * @param {object} clock - the clock
 * @param {number | null} nowMs - the present time, or null for a clock that the App did not start
 * @returns {boolean} true if the bar shows
 */
export function isUndoBarShown(clock, nowMs) {
  const { undo } = clock;
  if (!undo) {
    return false;
  }
  return !Number.isFinite(undo.untilMs) || nowMs === null || nowMs < undo.untilMs;
}

/**
 * The new state after a confirmed clock sync, from the scan or from the manual
 * input (M2-02-R6 to R8 and R12, M2-03-R8, M2-09-R3). The confirmed values
 * are the tournament state now. A Level of the structure with other values
 * changes from this time; the hands before do not change (M2-02-R7). The
 * blinds of the next Level from the photo go into the structure (R8). After
 * such a change, the source of the structure is "Custom" (M2-06-R10).
 * @param {object} tournament - the tournament
 * @param {{ method: string, levelNumber: number, blinds: { smallBlind: number, bigBlind: number, ante: number | null },
 *   timeLeftMs: number | null, countsFromMs: number, keepsTimer?: boolean, nextBlinds?: object | null,
 *   stats?: { averageStack: number | null, playersLeft: number | null, entries: number | null,
 *   placesPaid: number | null, nextBreakMs: number | null } | null }} sync - the values. countsFromMs is the time
 *   of the photo for a scan (M2-01-R3), and the time of the confirmation for a manual input (M2-03-R8).
 *   keepsTimer: the player did not change the Level and the time left, so the countdown continues.
 * @param {number} nowMs - the time of the confirmation
 * @returns {object} the new tournament
 */
export function applyClockSync(tournament, sync, nowMs) {
  const levelId = levelIdOf(sync.levelNumber);
  const blinds = { ...sync.blinds };
  let changed = withStructureLevel(tournament, levelId, blinds, sync.method, nowMs);
  changed = withNextBlinds(changed, sync.levelNumber, sync.nextBlinds ?? null, nowMs);
  const keepsTimer = Boolean(sync.keepsTimer) && tournament.level === levelId && tournament.clock.status === CLOCK_STATUS.RUNNING;
  const timing = keepsTimer
    ? { endsAtMs: tournament.clock.endsAtMs, remainingMs: tournament.clock.remainingMs }
    : { endsAtMs: Number.isFinite(sync.timeLeftMs) ? sync.countsFromMs + sync.timeLeftMs : null, remainingMs: null };
  // The structure does not start again when the player confirms its last Level with no time left.
  const isStillEnded = tournament.clock.status === CLOCK_STATUS.STRUCTURE_ENDED && tournament.level === levelId && timing.endsAtMs === null;
  const status = isStillEnded ? CLOCK_STATUS.STRUCTURE_ENDED : CLOCK_STATUS.RUNNING;
  changed = {
    ...changed,
    level: levelId,
    blinds,
    clock: { status, nextLevelId: null, ...timing, undo: null },
  };
  changed = withClockSync(withSyncStats(changed, sync, nowMs), sync.method, nowMs);
  return advanceClock(changed, nowMs);
}

// ---- Helpers ---------------------------------------------------------------

function isCounting(clock) {
  return clock.status === CLOCK_STATUS.RUNNING || clock.status === CLOCK_STATUS.BREAK;
}

function isDue(clock, nowMs) {
  return isCounting(clock) && Number.isFinite(clock.endsAtMs) && nowMs >= clock.endsAtMs;
}

/**
 * Ends the current Level or break at a time, and starts the next item of the
 * structure at that time with its full duration. The close of the
 * registration can come with the end (M2-08-R16).
 */
function endCurrentItem(tournament, endedAtMs) {
  const { clock, structure } = tournament;
  const isBreak = clock.status === CLOCK_STATUS.BREAK;
  const endedKey = isBreak ? breakKeyOf(tournament.level) : tournament.level;
  const withMilestone = withAutomaticRegistration(tournament, endedKey, endedAtMs);
  const next = levelAfterNumber(structure, levelNumberOf(tournament.level));
  const pause = isBreak ? null : breakAfter(structure, tournament.level);
  if (pause) {
    const nextLevelId = next ? next.id : null;
    return started(withMilestone, CLOCK_STATUS.BREAK, tournament.level, tournament.blinds, nextLevelId, endedAtMs + pause.minutes * MS_PER_MINUTE);
  }
  if (next) {
    const endsAtMs = endedAtMs + levelMinutesOf(structure, next) * MS_PER_MINUTE;
    return started(withMilestone, CLOCK_STATUS.RUNNING, next.id, blindsOf(next), null, endsAtMs);
  }
  return started(withMilestone, CLOCK_STATUS.STRUCTURE_ENDED, tournament.level, tournament.blinds, null, null);
}

function started(tournament, status, level, blinds, nextLevelId, endsAtMs) {
  const clock = { status, nextLevelId, endsAtMs, remainingMs: null, undo: tournament.clock.undo ?? null };
  return { tournament: { ...tournament, level, blinds: { ...blinds }, clock } };
}

function undoSnapshot(tournament) {
  const { clock } = tournament;
  return {
    level: tournament.level,
    blinds: { ...tournament.blinds },
    status: clock.status,
    nextLevelId: clock.nextLevelId ?? null,
    endsAtMs: clock.endsAtMs ?? null,
    remainingMs: clock.remainingMs ?? null,
    milestones: milestonesOf(tournament),
  };
}

function clockSyncsOf(tournament) {
  return Array.isArray(tournament.clockSyncs) ? tournament.clockSyncs : [];
}

function withClockSync(tournament, method, atMs) {
  return { ...tournament, clockSyncs: [...clockSyncsOf(tournament), { atMs, method, levelId: tournament.level }] };
}

/**
 * A Level of the structure with other values gets the confirmed values, with an entry in the change log. A sync with
 * the values of the structure is not a change of the structure (M2-06-R4).
 */
function withStructureLevel(tournament, levelId, blinds, method, nowMs) {
  const level = tournament.structure.levels.find((candidate) => candidate.id === levelId);
  if (!level || sameBlinds(level, blinds)) {
    return tournament;
  }
  const how = method === SYNC_METHOD.SCAN ? 'a clock sync' : 'a manual input';
  const text = `${levelId} changed by ${how}: ${formatBlinds(level)} → ${formatBlinds(blinds)}`;
  return withChangeLogEntry(withLevelBlinds(tournament, levelId, blinds), nowMs, text);
}

/** The blinds of the next Level on the photo go into the next Level of the structure (M2-02-R8). */
function withNextBlinds(tournament, levelNumber, nextBlinds, nowMs) {
  const next = nextBlinds ? levelAfterNumber(tournament.structure, levelNumber) : null;
  if (!next || levelNumberOf(next.id) !== levelNumber + 1 || sameBlinds(next, nextBlinds)) {
    return tournament;
  }
  const text = `${next.id} changed by a clock sync: ${formatBlinds(next)} → ${formatBlinds(nextBlinds)}`;
  return withChangeLogEntry(withLevelBlinds(tournament, next.id, nextBlinds), nowMs, text);
}

function withLevelBlinds(tournament, levelId, blinds) {
  const levels = tournament.structure.levels.map((level) =>
    level.id === levelId ? { ...level, smallBlind: blinds.smallBlind, bigBlind: blinds.bigBlind, ante: blinds.ante } : level,
  );
  return { ...tournament, structure: { ...tournament.structure, levels }, isStructureChanged: true };
}

function sameBlinds(level, blinds) {
  return level.smallBlind === blinds.smallBlind && level.bigBlind === blinds.bigBlind && level.ante === blinds.ante;
}

/**
 * The values of the clock that the App keeps for the stage review (M2-02-R12):
 * the average stack, the players left, the entries, the places paid, the BB, and
 * their time. The entries and the places paid also go to the tournament (P1-Q3).
 */
function withSyncStats(tournament, sync, nowMs) {
  const stats = sync.stats ?? null;
  if (!stats) {
    return tournament;
  }
  const changed = {
    ...tournament,
    clockStats: { ...stats, bigBlind: sync.blinds.bigBlind, atMs: nowMs },
    entries: Number.isInteger(stats.entries) ? stats.entries : tournament.entries,
    placesPaid: Number.isInteger(stats.placesPaid) ? stats.placesPaid : tournament.placesPaid ?? null,
  };
  return withAutomaticInTheMoney(changed, {
    playersLeft: stats.playersLeft,
    placesPaid: changed.placesPaid,
    atMs: sync.countsFromMs,
    levelId: levelIdOf(sync.levelNumber),
  });
}
