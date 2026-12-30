/**
 * The on-site status bar (rule R10 of the main page): the values of its three
 * zones and the strip below it.
 *
 * Source: the drafts SB-status-bar-v2-1.svg to SB-status-bar-v2-3.svg of
 * "Poker PRD Part 1", section 7.3 (cards POKER-20 and POKER-62). The states are:
 * SB-1 normal, SB-2 before the start, SB-5 position to calibrate, SB-8 structure
 * ended, SB-9 break, SB-10 balance of 0, and SB-11 undo strip after "Next level".
 * One strip shows at a time (Part 1, section 7.1). The quick input page (P06) has
 * more strips: quick-strip.js gives its strip. All functions are pure.
 *
 * The position zone shows "MP" for UTG+1, UTG+2, and UTG+3. The calibration
 * bar lists all positions with MP1 to MP3 (Part 1, section 4.3, P1-C17).
 */
import { formatChips } from './amount.js';
import { balanceOf } from './chip-balance.js';
import { depthText } from './chips-labels.js';
import { formatTimeLeft, isUndoBarShown, timeLeftMs } from './clock.js';
import { displayPositionNames, shortPositionName } from './positions.js';
import { CLOCK_STATUS } from './situations.js';
import { findLevel } from './structure.js';

export const STATUS_BAR_TEXT = Object.freeze({
  CLOCK_LABEL: 'Level · Time left',
  BREAK_CLOCK_LABEL: 'Break · Time left',
  STRUCTURE_ENDED_LABEL: 'Structure ended',
  BLINDS_LABEL: 'SB/BB/Ante',
  POSITION_LABEL: 'Position',
  NOT_SYNCED: 'Not synced',
  NO_LEVEL: 'L–',
  NO_TIME: '--:--',
  UNKNOWN: '—',
  NO_CHIPS: '--',
  PENDING: 'Pending',
  BREAK: 'Break',
  TO_CALIBRATE_MARK: ' ?',
});

/** The actions of the controls in the strip below the status bar. */
export const NOTICE_ACTION = Object.freeze({
  SCAN_CLOCK: 'scanClock',
  ENTER_MANUALLY: 'enterManually',
  SET_UP_TABLE: 'setUpTable',
  UNDO_LEVEL: 'undoLevel',
  CALIBRATE: 'calibrate',
  TO_COMPLETE: 'toComplete',
  END_TOURNAMENT: 'endTournament',
  RE_BUY: 'reBuy',
  NOT_NOW: 'notNow',
});

/** The places of the controls of a strip: at the right of the text, in a row below it, or as a row of small options. */
export const NOTICE_LAYOUT = Object.freeze({ LINE: 'line', ROW: 'row', OPTIONS: 'options' });

/**
 * Gives the content of the status bar for a tournament in progress.
 * @param {object} tournament - the tournament in progress
 * @param {number | null} [nowMs] - the present time for the countdown (M2-07-R4); null for a clock that did not start
 * @returns {object} the texts of the three zones, the highlight, and the strip below
 *   (notice: { id, text, lines, layout, actions: [{ action, label, value? }] }, or null)
 */
export function buildStatusBar(tournament, nowMs = null) {
  return {
    ...clockZone(tournament, nowMs),
    ...positionZone(tournament),
    ...chipsZone(tournament),
    notice: undoLevelNotice(tournament, nowMs) ?? calibrationNotice(tournament) ?? setupNotice(tournament),
  };
}

/**
 * Formats the blinds with thousands separators, for example "800/1,600/1,600".
 * @param {{ smallBlind: number, bigBlind: number, ante: number }} blinds - the blinds
 * @returns {string} the text
 */
export function formatBlinds(blinds) {
  return [blinds.smallBlind, blinds.bigBlind, blinds.ante].map(formatChips).join('/');
}

/**
 * The clock zone (M2-07-R4, R5; M2-08-R8, R13). During a break, it shows the
 * blinds of the Level after the break. A time left that is not known shows "--:--".
 */
function clockZone(tournament, nowMs) {
  const { clock } = tournament;
  const time = formatTimeLeft(timeLeftMs(clock, nowMs));
  if (clock.status === CLOCK_STATUS.NOT_SYNCED) {
    return zone(STATUS_BAR_TEXT.NO_LEVEL, STATUS_BAR_TEXT.NO_TIME, STATUS_BAR_TEXT.CLOCK_LABEL, STATUS_BAR_TEXT.NOT_SYNCED, STATUS_BAR_TEXT.BLINDS_LABEL);
  }
  if (clock.status === CLOCK_STATUS.BREAK) {
    const next = breakNextLevel(tournament);
    const nextLabel = `Next: ${next ? next.id : STATUS_BAR_TEXT.UNKNOWN}`;
    return zone(STATUS_BAR_TEXT.BREAK, time, STATUS_BAR_TEXT.BREAK_CLOCK_LABEL, formatBlinds(next ?? tournament.blinds), nextLabel);
  }
  if (clock.status === CLOCK_STATUS.STRUCTURE_ENDED) {
    return zone(tournament.level, STATUS_BAR_TEXT.NO_TIME, STATUS_BAR_TEXT.STRUCTURE_ENDED_LABEL, formatBlinds(tournament.blinds), STATUS_BAR_TEXT.BLINDS_LABEL);
  }
  return zone(tournament.level, time, STATUS_BAR_TEXT.CLOCK_LABEL, formatBlinds(tournament.blinds), STATUS_BAR_TEXT.BLINDS_LABEL);
}

/** The Level after a break, or null if the structure ends with the break. */
function breakNextLevel(tournament) {
  const { nextLevelId } = tournament.clock;
  return nextLevelId ? findLevel(tournament.structure, nextLevelId) : null;
}

function zone(level, time, clockLabel, blinds, blindsLabel) {
  return { level, time, clockLabel, blinds, blindsLabel };
}

function positionZone(tournament) {
  const { heroPosition, table } = tournament;
  if (!table.isSet || heroPosition === null) {
    return { position: STATUS_BAR_TEXT.UNKNOWN, positionLabel: STATUS_BAR_TEXT.POSITION_LABEL, isPositionHighlighted: false };
  }
  const name = shortPositionName(heroPosition);
  return table.isPositionToCalibrate
    ? { position: `${name}${STATUS_BAR_TEXT.TO_CALIBRATE_MARK}`, positionLabel: STATUS_BAR_TEXT.POSITION_LABEL, isPositionHighlighted: true }
    : { position: name, positionLabel: STATUS_BAR_TEXT.POSITION_LABEL, isPositionHighlighted: false };
}

/**
 * The chip zone: the balance and its BB depth now (M5-02-R5). While a hand is
 * pending, it shows the last confirmed balance with the mark "Pending" (P2-Q40).
 * With no snapshot, the chips show "--" (M5-02-R6, draft P10-F). Before the
 * clock sync, the BB is not known, and the depth shows "—" (draft P06-R).
 */
function chipsZone(tournament) {
  const { chips, isPending } = balanceOf(tournament);
  if (chips === null) {
    return { chips: STATUS_BAR_TEXT.NO_CHIPS, depth: STATUS_BAR_TEXT.UNKNOWN, isPending: false };
  }
  // The BB depth is a whole number, as the drafts show it: "21,300 · 53BB" (P10-C, M5-01-A2).
  const isBigBlindKnown = tournament.clock.status !== CLOCK_STATUS.NOT_SYNCED;
  const depth = isBigBlindKnown ? depthText(chips, depthBigBlind(tournament)) : STATUS_BAR_TEXT.UNKNOWN;
  return { chips: formatChips(chips), depth: isPending ? `${depth} · ${STATUS_BAR_TEXT.PENDING}` : depth, isPending };
}

/** During a break, the BB depth uses the BB of the next Level (Part 3: "24,000 = 30BB" at the break after L6). */
function depthBigBlind(tournament) {
  const next = tournament.clock.status === CLOCK_STATUS.BREAK ? breakNextLevel(tournament) : null;
  return next ? next.bigBlind : tournament.blinds.bigBlind;
}

/**
 * Makes a strip.
 * @param {string} id - the ID of the strip
 * @param {string} text - the first line
 * @param {{ lines?: string[], layout?: string, actions?: object[], isFailure?: boolean }} [options] - the other lines,
 *   the place of the controls (NOTICE_LAYOUT), the controls, and true for the mark "!" of a failed save
 * @returns {object} the strip
 */
export function createNotice(id, text, { lines = [], layout = NOTICE_LAYOUT.LINE, actions = [], isFailure = false } = {}) {
  return { id, text, lines, layout, actions, isFailure };
}

/**
 * The undo strip after "Next level" (SB-11, M2-08-R12). It shows for a short time, with no sound.
 * @param {object} tournament - the tournament
 * @param {number | null} nowMs - the present time
 * @returns {object | null} the strip, or null
 */
export function undoLevelNotice(tournament, nowMs) {
  if (!isUndoBarShown(tournament.clock, nowMs)) {
    return null;
  }
  return createNotice('undoLevel', `Now in ${tournament.level}`, { actions: [{ action: NOTICE_ACTION.UNDO_LEVEL, label: 'Undo' }] });
}

/**
 * The calibration strip (SB-5, M3-04-R2): all the positions of the table.
 * @param {object} tournament - the tournament
 * @returns {object | null} the strip, or null if the position is not "to calibrate"
 */
export function calibrationNotice(tournament) {
  if (!tournament.table.isSet || !tournament.table.isPositionToCalibrate) {
    return null;
  }
  const actions = displayPositionNames(tournament.playerCount).map((name) => ({ action: NOTICE_ACTION.CALIBRATE, label: name, value: name }));
  return createNotice('calibrate', 'Tap your position now:', { layout: NOTICE_LAYOUT.OPTIONS, actions });
}

/**
 * Before the start (SB-2). If only one of the two tasks is complete, the key of
 * the other task stays (recommended answer of P1-Q35).
 * @param {object} tournament - the tournament
 * @returns {object | null} the strip, or null if the clock is synced and the table is set
 */
export function setupNotice(tournament) {
  const isClockMissing = tournament.clock.status === CLOCK_STATUS.NOT_SYNCED;
  const isTableMissing = !tournament.table.isSet;
  if (!isClockMissing && !isTableMissing) {
    return null;
  }
  const texts = [isClockMissing ? 'Clock not synced.' : '', isTableMissing ? 'Table not set.' : ''];
  const actions = [];
  if (isClockMissing) {
    actions.push({ action: NOTICE_ACTION.SCAN_CLOCK, label: 'Scan clock' });
    actions.push({ action: NOTICE_ACTION.ENTER_MANUALLY, label: 'Enter manually' });
  }
  if (isTableMissing) {
    actions.push({ action: NOTICE_ACTION.SET_UP_TABLE, label: 'Set up table' });
  }
  return createNotice('setup', texts.filter(Boolean).join(' '), { layout: NOTICE_LAYOUT.ROW, actions });
}
