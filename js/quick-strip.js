/**
 * The strip of the quick input page (P06): one line below the status bar that shows only when it is necessary
 * (M4-01-R12). It is a part of the page: it has no sound and no vibration, and it does not stop the input.
 *
 * One strip shows at a time. The order is: a failed save (P06-Z), the undo of "Next level" (SB-11), the balance of 0
 * (P06-Q), a new snapshot (P10-L), the position to calibrate (P06-S), the start of the tournament (P06-R), no network
 * (P06-L), and the break (P06-P). Sources: "Poker PRD Part 2", M4-01-R12, R13, P2-Q41, P2-Q57, and M4-09-R13.
 * All functions are pure.
 */
import { zeroBalanceHandOf } from './chip-balance.js';
import { formatTimeLeft, timeLeftMs } from './clock.js';
import { hasInputText } from './quick-input.js';
import {
  calibrationNotice, createNotice, NOTICE_ACTION, NOTICE_LAYOUT, setupNotice, undoLevelNotice,
} from './status-bar.js';
import { countHands } from './tournament.js';
import { CLOCK_STATUS } from './tournament-status.js';

export const STRIP_TEXT = Object.freeze({
  SAVE_FAILED: 'Not saved: the phone storage is full',
  TEXT_IS_HERE: 'Your text is still here. Make space on the phone.',
  MAKE_SPACE: 'Make space on the phone.',
  NO_NETWORK: 'No network. Records are saved on this phone and sync later.',
  BALANCE_0: 'Chips 0',
  END_TOURNAMENT: 'End tournament',
  RE_BUY: 'Re-buy',
  NOT_NOW: 'Not now',
});

/**
 * Gives the strip that the page shows now.
 * @param {{ tournament: object, input: object, isOtherHand: boolean, nowMs: number | null, isNetworkOn: boolean,
 *   snapshotLines: string[] | null }} facts - the tournament, the input that the page shows, true for a different hand,
 *   the present time, the condition "Network", and the lines after "Save snapshot"
 * @returns {object | null} the strip (status-bar.js, createNotice), or null
 */
export function quickInputStrip({ tournament, input, isOtherHand, nowMs, isNetworkOn, snapshotLines }) {
  const firstStrip = saveFailedStrip(input) ?? undoLevelNotice(tournament, nowMs);
  if (firstStrip) {
    return firstStrip;
  }
  // The strips of the consecutive record belong to the current hand (drafts P06-X and P06-Y have none).
  const currentHandStrip = isOtherHand
    ? null
    : zeroBalanceStrip(tournament) ?? snapshotStrip(snapshotLines) ?? calibrationNotice(tournament) ?? setupNotice(tournament);
  return currentHandStrip ?? networkStrip(isNetworkOn) ?? (isOtherHand ? null : breakStrip(tournament, nowMs));
}

function saveFailedStrip(input) {
  if (!input.hasSaveFailed) {
    return null;
  }
  const line = hasInputText(input) ? STRIP_TEXT.TEXT_IS_HERE : STRIP_TEXT.MAKE_SPACE;
  return createNotice('saveFailed', STRIP_TEXT.SAVE_FAILED, { lines: [line], isFailure: true });
}

/** The App asks one time after the hand that made the balance 0 (M4-01-R13, M5-01-R15). */
function zeroBalanceStrip(tournament) {
  const recordId = zeroBalanceHandOf(tournament);
  if (recordId === null || recordId === tournament.closedZeroBalanceId) {
    return null;
  }
  return createNotice('zeroBalance', STRIP_TEXT.BALANCE_0, {
    layout: NOTICE_LAYOUT.ROW,
    actions: [
      { action: NOTICE_ACTION.END_TOURNAMENT, label: STRIP_TEXT.END_TOURNAMENT },
      { action: NOTICE_ACTION.RE_BUY, label: STRIP_TEXT.RE_BUY },
      { action: NOTICE_ACTION.NOT_NOW, label: STRIP_TEXT.NOT_NOW },
    ],
  });
}

function snapshotStrip(lines) {
  return lines ? createNotice('snapshot', lines[0], { lines: lines.slice(1) }) : null;
}

function networkStrip(isNetworkOn) {
  return isNetworkOn ? null : createNotice('noNetwork', STRIP_TEXT.NO_NETWORK);
}

function breakStrip(tournament, nowMs) {
  if (tournament.clock.status !== CLOCK_STATUS.BREAK) {
    return null;
  }
  const { toComplete } = countHands(tournament.records);
  const actions = [{ action: NOTICE_ACTION.TO_COMPLETE, label: `To complete ${toComplete}`, isLink: true }];
  return createNotice('break', `Break ${formatTimeLeft(timeLeftMs(tournament.clock, nowMs))}`, { actions });
}
