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
import { depthText } from './chips-labels.js';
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
 * @returns {object} the texts of the three zones, the highlight, and the bars below
 *   (notices: [{ id, text, actions: [{ action, label, isMain, value? }] }])
 */
export function buildStatusBar(tournament) {
  return {
    ...clockZone(tournament),
    ...positionZone(tournament),
    ...chipsZone(tournament),
    notices: buildNotices(tournament),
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

function clockZone(tournament) {
  const { clock } = tournament;
  if (clock.status === CLOCK_STATUS.NOT_SYNCED) {
    return zone(STATUS_BAR_TEXT.NO_LEVEL, STATUS_BAR_TEXT.NO_TIME, STATUS_BAR_TEXT.CLOCK_LABEL, STATUS_BAR_TEXT.NOT_SYNCED, STATUS_BAR_TEXT.BLINDS_LABEL);
  }
  if (clock.status === CLOCK_STATUS.BREAK) {
    const next = findLevel(tournament.structure, clock.nextLevelId);
    return zone(STATUS_BAR_TEXT.BREAK, tournament.countdown, STATUS_BAR_TEXT.BREAK_CLOCK_LABEL, formatBlinds(next), `Next: ${next.id}`);
  }
  if (clock.status === CLOCK_STATUS.STRUCTURE_ENDED) {
    return zone(tournament.level, STATUS_BAR_TEXT.NO_TIME, STATUS_BAR_TEXT.STRUCTURE_ENDED_LABEL, formatBlinds(tournament.blinds), STATUS_BAR_TEXT.BLINDS_LABEL);
  }
  return zone(tournament.level, tournament.countdown, STATUS_BAR_TEXT.CLOCK_LABEL, formatBlinds(tournament.blinds), STATUS_BAR_TEXT.BLINDS_LABEL);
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
 * The chip zone: the chips of the last snapshot and the BB depth now (M5-02-R5).
 * With no snapshot, the chips show "--" (M5-02-R6, draft P10-F). Before the
 * start, the zone shows "—" (draft SB-2).
 */
function chipsZone(tournament) {
  if (tournament.clock.status === CLOCK_STATUS.NOT_SYNCED) {
    return { chips: STATUS_BAR_TEXT.UNKNOWN, depth: STATUS_BAR_TEXT.UNKNOWN };
  }
  if (tournament.chips === null) {
    return { chips: STATUS_BAR_TEXT.NO_CHIPS, depth: STATUS_BAR_TEXT.UNKNOWN };
  }
  // The BB depth is a whole number, as the drafts show it: "21,300 · 53BB" (P10-C, M5-01-A2).
  return { chips: formatChips(tournament.chips), depth: depthText(tournament.chips, depthBigBlind(tournament)) };
}

/** During a break, the BB depth uses the BB of the next Level (Part 3: "24,000 = 30BB" at the break after L6). */
function depthBigBlind(tournament) {
  if (tournament.clock.status === CLOCK_STATUS.BREAK) {
    return findLevel(tournament.structure, tournament.clock.nextLevelId).bigBlind;
  }
  return tournament.blinds.bigBlind;
}

function buildNotices(tournament) {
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
  if (tournament.clock.undoLevelId) {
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
