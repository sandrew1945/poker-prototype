/**
 * The content of the page P10 (Chips): the model that ui/chips-page-view.js
 * shows. P10 has two parts: the input of a snapshot (drafts P10-A, P10-E,
 * P10-H, and SF-2), and the part below it with the curve, the reconciliation,
 * and the snapshots (drafts P10-B, P10-D, P10-F, and P10-I). All functions are pure.
 *
 * Sources: "Poker PRD Part 2", M5-01 to M5-03, and "Poker PRD Part 3", M8-01-R7.
 */
import { formatChips } from './amount.js';
import { buildCurve, currentBigBlind, readChipsText, reBuyAmount, reconcile, snapshotBigBlind } from './chips.js';
import {
  CHIPS_TEXT, changeFromLastText, editTitleText, intervalTexts, lastSnapshotText, reBuyText, resultStripLines,
  snapshotRowText, typedChipsText, typedDepthText,
} from './chips-labels.js';
import { CHIP_NOTICE_REASON, chipsInputOf } from './chips-view.js';
import { INFO_TEXT, withCurrencyText } from './part1-labels.js';

/** The kinds of a notice below "Chips now". */
export const CHIPS_NOTICE = Object.freeze({ ERROR: 'error', INFO: 'info' });

const DIGITS_ONLY = /^\d+$/;

/**
 * Builds the content of P10.
 * @param {object} tournament - the tournament
 * @param {object | null} chipsInput - the page state (chips-view.js)
 * @returns {object} the model: { title, isReviewShown, input, review, edit }
 */
export function buildChipsModel(tournament, chipsInput) {
  const input = chipsInputOf(chipsInput);
  return {
    title: CHIPS_TEXT.TITLE,
    isReviewShown: input.isReviewShown,
    input: buildInput(tournament, input),
    review: buildReview(tournament),
    edit: buildEdit(tournament, input.edit),
  };
}

/**
 * The input of a snapshot: the last snapshot, the typed value, its chips, its
 * BB depth, and its change from the last snapshot (M5-01-R7), or the notices.
 * @param {object} tournament - the tournament
 * @param {object} input - the page state
 * @returns {object} the model of the input
 */
export function buildInput(tournament, input) {
  const snapshots = tournament.chipSnapshots ?? [];
  const last = snapshots.at(-1) ?? null;
  const typed = readChipsText(input.text);
  const bigBlind = currentBigBlind(tournament);
  const notices = buildNotices(input, typed);
  const showsValues = typed.isValid && !input.hasSaveFailed;
  return {
    lastSnapshotLabel: CHIPS_TEXT.LAST_SNAPSHOT,
    lastSnapshot: last ? lastSnapshotText(last, snapshotBigBlind(last, tournament.structure)) : CHIPS_TEXT.NONE,
    label: CHIPS_TEXT.CHIPS_NOW,
    text: input.text,
    typedChips: typed.isValid ? typedChipsText(typed.chips) : null,
    notices,
    depth: showsValues ? typedDepthText(typed.chips, bigBlind) : null,
    change: showsValues && last ? changeFromLastText(typed.chips - last.chips, bigBlind) : null,
    reviewLink: CHIPS_TEXT.REVIEW_LINK,
    saveText: CHIPS_TEXT.SAVE_SNAPSHOT,
    isSaveEnabled: typed.isValid,
  };
}

/**
 * The part below the input: the chip curve, the reconciliation table (newest
 * interval first), and the snapshot list (newest first).
 * @param {object} tournament - the tournament
 * @returns {object} the model of the part
 */
export function buildReview(tournament) {
  const snapshots = tournament.chipSnapshots ?? [];
  const intervals = reconcile(tournament).reverse();
  return {
    curveTitle: CHIPS_TEXT.CHIP_CURVE,
    curve: buildCurve(tournament),
    noSnapshotText: CHIPS_TEXT.NO_SNAPSHOT,
    reconciliationTitle: CHIPS_TEXT.RECONCILIATION,
    headers: [CHIPS_TEXT.INTERVAL, CHIPS_TEXT.MEASURED, CHIPS_TEXT.LEDGER, CHIPS_TEXT.UNEXPLAINED],
    intervals: intervals.map((interval) => ({ ...intervalTexts(interval), isLedgerUnsure: interval.isLedgerUnsure })),
    needsTwoText: intervals.length === 0 ? CHIPS_TEXT.NEEDS_TWO : null,
    notes: intervals.length > 0 ? [CHIPS_TEXT.UNEXPLAINED_NOTE, CHIPS_TEXT.NO_ERROR_NOTE] : [],
    snapshotsTitle: CHIPS_TEXT.SNAPSHOTS,
    snapshots: snapshots
      .map((snapshot, index) => ({
        index,
        text: snapshotRowText(snapshot, snapshotBigBlind(snapshot, tournament.structure)),
        tag: snapshot.isStartingChips ? CHIPS_TEXT.STARTING_CHIPS : null,
        editText: CHIPS_TEXT.EDIT,
      }))
      .reverse(),
    noSnapshotsText: CHIPS_TEXT.NONE,
    recordChipsText: CHIPS_TEXT.RECORD_CHIPS,
  };
}

/**
 * The edit panel of one snapshot (draft P10-D), or null when it does not show.
 * @param {object} tournament - the tournament
 * @param {{ index: number, text: string } | null} edit - the edit of the page state
 * @returns {object | null} the model of the panel
 */
export function buildEdit(tournament, edit) {
  const snapshot = edit ? (tournament.chipSnapshots ?? [])[edit.index] : null;
  if (!snapshot) {
    return null;
  }
  const typed = readChipsText(edit.text);
  return {
    title: editTitleText(snapshot),
    label: CHIPS_TEXT.EDIT_CHIPS,
    valueText: DIGITS_ONLY.test(edit.text) ? formatChips(Number(edit.text)) : edit.text,
    depth: typed.isValid ? typedDepthText(typed.chips, snapshotBigBlind(snapshot, tournament.structure)) : null,
    errorText: !typed.isValid && !typed.isEmpty ? CHIPS_TEXT.NOT_A_NUMBER : null,
    isSaveEnabled: typed.isValid,
    deleteText: CHIPS_TEXT.DELETE_SNAPSHOT,
    saveText: CHIPS_TEXT.SAVE,
    closeText: CHIPS_TEXT.CLOSE,
  };
}

/**
 * The notice after "Save snapshot" on the page before P10: the result strip of
 * the last snapshot (draft P10-C, M5-01-R6) and, after a snapshot of 0, the
 * question "Re-buy" or "End tournament" (draft P10-G, M5-01-R15). The same
 * question shows after a bust of Hero, with no result strip (Part 1, P03-E).
 * When the tournament has no Buy-in, "Re-buy" shows the box of the amount (P03-I).
 * @param {object} tournament - the tournament
 * @param {{ isDialogOpen: boolean, reason?: string, isAmountOpen?: boolean, hasAmountError?: boolean } | null} chipNotice
 *   the notice of the state, or null
 * @returns {{ lines: string[] | null, dialog: object | null } | null} the model, or null when no notice shows
 */
export function buildChipNoticeModel(tournament, chipNotice) {
  const snapshots = tournament && Array.isArray(tournament.chipSnapshots) ? tournament.chipSnapshots : [];
  const last = snapshots.at(-1);
  const isBust = Boolean(chipNotice) && chipNotice.reason === CHIP_NOTICE_REASON.BUST;
  const isOfSnapshot = Boolean(chipNotice) && (chipNotice.reason ?? CHIP_NOTICE_REASON.SNAPSHOT) === CHIP_NOTICE_REASON.SNAPSHOT;
  if (!chipNotice || !tournament || (!last && isOfSnapshot)) {
    return null;
  }
  const lines = isOfSnapshot ? snapshotLines(tournament, snapshots, last) : null;
  if (!chipNotice.isDialogOpen) {
    return { lines, dialog: null };
  }
  const dialog = chipNotice.isAmountOpen ? buildReBuyAmountDialog(tournament, chipNotice) : buildQuestion(tournament, isBust);
  return { lines, dialog };
}

function snapshotLines(tournament, snapshots, last) {
  const interval = reconcile(tournament).find((candidate) => candidate.toIndex === snapshots.length - 1) ?? null;
  return resultStripLines({ chips: last.chips, bigBlind: snapshotBigBlind(last, tournament.structure), interval });
}

function buildQuestion(tournament, isBust) {
  return {
    kind: 'question',
    title: CHIPS_TEXT.OUT_OF_CHIPS,
    question: CHIPS_TEXT.OUT_OF_CHIPS_QUESTION,
    reBuyText: CHIPS_TEXT.RE_BUY,
    reBuyDetail: reBuyText(reBuyAmount(tournament)),
    endText: CHIPS_TEXT.END_TOURNAMENT,
    keepText: isBust ? CHIPS_TEXT.UNDO_BUST : CHIPS_TEXT.KEEP_SNAPSHOT_ONLY,
    closeText: CHIPS_TEXT.CLOSE,
  };
}

/** The amount of a Re-buy when the tournament has no Buy-in (draft P03-I, M1-02-R6). */
function buildReBuyAmountDialog(tournament, chipNotice) {
  return {
    kind: 'amount',
    title: INFO_TEXT.RE_BUY,
    label: withCurrencyText(INFO_TEXT.AMOUNT, tournament.currency),
    placeholder: INFO_TEXT.AMOUNT,
    errorText: chipNotice.hasAmountError ? INFO_TEXT.AMOUNT_NOT_VALID : null,
    skipText: INFO_TEXT.SKIP,
    saveText: INFO_TEXT.SAVE,
  };
}

/** The notices below "Chips now": the error (P10-E), the kept value (P10-H), or the failed save (SF-2). */
function buildNotices(input, typed) {
  const notices = [];
  if (!typed.isValid && !typed.isEmpty) {
    notices.push({ kind: CHIPS_NOTICE.ERROR, title: CHIPS_TEXT.NOT_A_NUMBER, lines: [] });
  }
  if (input.isNotSavedLastTime && !typed.isEmpty) {
    notices.push({ kind: CHIPS_NOTICE.INFO, title: CHIPS_TEXT.NOT_SAVED_LAST_TIME, lines: [] });
  }
  if (input.hasSaveFailed) {
    notices.push({
      kind: CHIPS_NOTICE.ERROR,
      title: CHIPS_TEXT.STORAGE_FULL,
      lines: [CHIPS_TEXT.NUMBER_STILL_HERE, CHIPS_TEXT.MAKE_SPACE_SNAPSHOT],
    });
  }
  return notices;
}
