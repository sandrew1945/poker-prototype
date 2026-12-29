/**
 * The on-site status bar (rule R10 of the main page): the values of its three
 * zones and the bars below it.
 *
 * Source: the new drafts SB-status-bar-v2-1.svg and SB-status-bar-v2-2.svg of
 * "Poker PRD Part 1", section 7.3 (card POKER-20). The states are:
 * SB-1 normal, SB-2 before the start, SB-5 position to calibrate, SB-6 break,
 * SB-7 undo bar after "Next level", and SB-8 structure ended. The states SB-3
 * and SB-4 are not used. All functions are pure.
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

/** The actions of the controls in the bars below the status bar. */
export const NOTICE_ACTION = Object.freeze({
  SCAN_CLOCK: 'scanClock',
  ENTER_MANUALLY: 'enterManually',
  SET_UP_TABLE: 'setUpTable',
  STAGE_REVIEW: 'stageReview',
  UNDO_LEVEL: 'undoLevel',
  CALIBRATE: 'calibrate',
});

/**
 * Gives the content of the status bar for a tournament in progress.
 * @param {object} tournament - the tournament in progress
 * @param {number | null} [nowMs] - the present time for the countdown (M2-07-R4); null for a clock that did not start
 * @returns {object} the texts of the three zones, the highlight, and the bars below
 *   (notices: [{ id, text, actions: [{ action, label, isMain, value? }] }])
 */
export function buildStatusBar(tournament, nowMs = null) {
  return {
    ...clockZone(tournament, nowMs),
    ...positionZone(tournament),
    ...chipsZone(tournament),
    notices: buildNotices(tournament, nowMs),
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
 * start, the zone shows "—" (draft SB-2).
 */
function chipsZone(tournament) {
  if (tournament.clock.status === CLOCK_STATUS.NOT_SYNCED) {
    return { chips: STATUS_BAR_TEXT.UNKNOWN, depth: STATUS_BAR_TEXT.UNKNOWN };
  }
  const { chips, isPending } = balanceOf(tournament);
  if (chips === null) {
    return { chips: STATUS_BAR_TEXT.NO_CHIPS, depth: STATUS_BAR_TEXT.UNKNOWN };
  }
  // The BB depth is a whole number, as the drafts show it: "21,300 · 53BB" (P10-C, M5-01-A2).
  const depth = depthText(chips, depthBigBlind(tournament));
  return { chips: formatChips(chips), depth: isPending ? `${depth} · ${STATUS_BAR_TEXT.PENDING}` : depth };
}

/** During a break, the BB depth uses the BB of the next Level (Part 3: "24,000 = 30BB" at the break after L6). */
function depthBigBlind(tournament) {
  const next = tournament.clock.status === CLOCK_STATUS.BREAK ? breakNextLevel(tournament) : null;
  return next ? next.bigBlind : tournament.blinds.bigBlind;
}

function buildNotices(tournament, nowMs) {
  const notices = [];
  const setupNotice = buildSetupNotice(tournament);
  if (setupNotice) {
    notices.push(setupNotice);
  }
  if (tournament.table.isSet && tournament.table.isPositionToCalibrate) {
    notices.push(buildCalibrationNotice(tournament.playerCount));
  }
  if (tournament.clock.status === CLOCK_STATUS.BREAK) {
    notices.push({
      id: 'break',
      text: STATUS_BAR_TEXT.BREAK,
      actions: [{ action: NOTICE_ACTION.STAGE_REVIEW, label: 'Stage review', isMain: true }],
    });
  }
  // The undo bar after "Next level" shows for a short time, with no sound (M2-08-R12; SB-7).
  if (isUndoBarShown(tournament.clock, nowMs)) {
    notices.push({
      id: 'undoLevel',
      text: `Now in ${tournament.level}`,
      actions: [{ action: NOTICE_ACTION.UNDO_LEVEL, label: 'Undo', isMain: true }],
    });
  }
  return notices;
}

/**
 * Before the start (SB-2). If only one of the two tasks is complete, the key of
 * the other task stays (recommended answer of P1-Q35).
 */
function buildSetupNotice(tournament) {
  const isClockMissing = tournament.clock.status === CLOCK_STATUS.NOT_SYNCED;
  const isTableMissing = !tournament.table.isSet;
  if (!isClockMissing && !isTableMissing) {
    return null;
  }
  const texts = [isClockMissing ? 'Clock not synced.' : '', isTableMissing ? 'Table not set.' : ''];
  const actions = [];
  if (isClockMissing) {
    actions.push({ action: NOTICE_ACTION.SCAN_CLOCK, label: 'Scan clock', isMain: true });
    actions.push({ action: NOTICE_ACTION.ENTER_MANUALLY, label: 'Enter manually', isMain: false });
  }
  if (isTableMissing) {
    actions.push({ action: NOTICE_ACTION.SET_UP_TABLE, label: 'Set up table', isMain: !isClockMissing });
  }
  return { id: 'setup', text: texts.filter(Boolean).join(' '), actions };
}

function buildCalibrationNotice(playerCount) {
  return {
    id: 'calibrate',
    text: 'Tap your position now:',
    actions: displayPositionNames(playerCount).map((name) => ({
      action: NOTICE_ACTION.CALIBRATE,
      label: name,
      isMain: false,
      value: name,
    })),
  };
}
