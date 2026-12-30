/**
 * The content of the page P11 (AI hand review) for one hand: the model that
 * ui/hand-review-view.js shows. All functions are pure.
 *
 * The page has a summary of the hand (P11-A), one part for the state of the
 * request (P11-A, P11-D to P11-G), or the result (P11-B, P11-H, P11-I), and
 * the two keys "Back to quick input" and "Back to hand" in the lower half of
 * the page (M6-01-R17). A result has no fixed statement (P3-C2): it has
 * "Conditions" and "Limits", the time, and the one-tap rating. A hand with
 * missing items has no result: the page lists the items (P11-O).
 *
 * Sources: "Poker PRD Part 3", M6-01-R1 to R25, and the drafts
 * P11-ai-hand-review-v2-1 to -6.
 */
import { AI_REQUEST_STATUS } from './ai-request.js';
import { formatChipsWithBigBlinds } from './amount.js';
import { AI_RESULT_TEXT, generatedText, timedOutText } from './ai-result-labels.js';
import { settlementOf, startChipsOf } from './chip-balance.js';
import { DETAIL_TEXT } from './hand-detail-labels.js';
import { ACTION_TYPE, STREET } from './hand-record.js';
import { canReviewRecord, isRecordChanged, sampleHandReview } from './hand-review.js';
import {
  HAND_REVIEW_TEXT, handReviewTitleText, handSummaryTitleText, reviewContextText, summaryContextText,
} from './hand-review-labels.js';
import { statusWithChangeText } from './hand-status-labels.js';
import { recordContextParts, recordDescription } from './labels.js';
import { buildMissingRows } from './missing-information.js';
import { settledRecordOf } from './settled-record.js';

/** The kinds of the part that shows the state of the request. */
export const REVIEW_STATUS_KIND = Object.freeze({ PROGRESS: 'progress', NOTICE: 'notice', MISSING: 'missing' });

const HERO = 'Hero';
const UNKNOWN_CARD = '?';

/**
 * Builds the content of P11.
 * @param {{ record: object, tournament: object, entry: object | null, canOpenMainScreen: boolean,
 *   openItem?: string | null }} input - the record, its tournament, the entry of the hand (hand-review.js), false when P06
 *   cannot show, and the missing item that shows its values in place
 * @returns {object} the model: { handNumber, title, changedBar, summary, status, usedData, result, backToMain }
 */
export function buildHandReviewModel({ record, tournament, entry, canOpenMainScreen, openItem = null }) {
  const startChips = startChipsOf(tournament, record.id);
  const settlement = settlementOf(tournament, record.id);
  const facts = { record, tournament, startChips, settlement, resolved: settledRecordOf(record, settlement, startChips) };
  const status = buildStatus(facts, entry, openItem);
  const result = status ? null : buildResult(facts, entry);
  const isChanged = Boolean(result) && isRecordChanged(entry, record);
  const hasOtherMainAction = Boolean(status && (status.action || status.kind === REVIEW_STATUS_KIND.MISSING)) || isChanged;
  return {
    title: handReviewTitleText(record.handNumber),
    changedBar: isChanged
      ? { title: HAND_REVIEW_TEXT.RECORD_CHANGED, text: HAND_REVIEW_TEXT.EARLIER_RECORD, actionText: HAND_REVIEW_TEXT.REVIEW_AGAIN }
      : null,
    summary: buildSummary(facts),
    status,
    usedData: status && status.kind === REVIEW_STATUS_KIND.PROGRESS ? buildUsedData() : null,
    result,
    backToMain: { text: AI_RESULT_TEXT.BACK_TO_QUICK_INPUT, isAccent: !hasOtherMainAction, isEnabled: canOpenMainScreen },
    backToHand: { text: HAND_REVIEW_TEXT.BACK_TO_HAND },
  };
}

// ---- Summary of the hand ---------------------------------------------------

/**
 * The summary of the hand (M6-01-R10): the hole cards, the number and the time, the context, the board, and
 * the status with the chip change. A hand that is not recorded shows unknown cards and its status (P11-E). A Draft has the
 * mark "Draft" (P11-O).
 */
function buildSummary({ record, startChips, settlement, resolved }) {
  return {
    title: handSummaryTitleText(record.handNumber, record.context.time),
    context: summaryContextText(recordContextParts(record.context), startChipsText(record, startChips)),
    isDraft: Boolean(record.isDraft),
    draftText: HAND_REVIEW_TEXT.DRAFT,
    cards: resolved ? resolved.heroCards.map((field) => field.card) : [UNKNOWN_CARD, UNKNOWN_CARD],
    cardKind: resolved ? resolved.heroCardKind : null,
    ...summaryResult(record, resolved, settlement),
  };
}

function summaryResult(record, resolved, settlement) {
  if (!resolved) {
    return { boardLabel: null, board: [], line: recordDescription(record, settlement), statusText: null };
  }
  const board = resolved.streets.filter((street) => street.street !== STREET.PREFLOP && street.isKnown).flatMap((street) => street.board);
  const bigBlind = record.context.blinds ? record.context.blinds.bigBlind : null;
  const statusText = statusWithChangeText(settlement, bigBlind);
  if (board.length === 0) {
    const line = hasUnknownAllIn(resolved) ? HAND_REVIEW_TEXT.ALL_IN_UNKNOWN : HAND_REVIEW_TEXT.BOARD_UNKNOWN;
    return { boardLabel: null, board: [], line, statusText };
  }
  return { boardLabel: HAND_REVIEW_TEXT.BOARD, board: board.map((field) => field.card), line: null, statusText };
}

function hasUnknownAllIn(resolved) {
  return resolved.streets.some((street) =>
    street.actions.some((action) => action.actor === HERO && action.type === ACTION_TYPE.ALL_IN && !Number.isFinite(action.chips)));
}

function startChipsText(record, startChips) {
  return startChips === null ? null : formatChipsWithBigBlinds(startChips, record.context.blinds?.bigBlind ?? null);
}

// ---- State of the request --------------------------------------------------

/** The part for a request that has no result: the wait, no network, missing items, not enough data, a time-out, or a failure. */
function buildStatus({ record, tournament, resolved }, entry, openItem) {
  if (!canReviewRecord(record)) {
    return notEnoughData();
  }
  if (!entry || (!entry.request && !entry.review)) {
    return null;
  }
  const status = entry.request ? entry.request.status : AI_REQUEST_STATUS.READY;
  if (status === AI_REQUEST_STATUS.IN_PROGRESS) {
    return { kind: REVIEW_STATUS_KIND.PROGRESS, title: HAND_REVIEW_TEXT.GENERATING, lines: [HAND_REVIEW_TEXT.CAN_LEAVE], action: null };
  }
  if (status === AI_REQUEST_STATUS.WAITING_NETWORK) {
    return notice(AI_RESULT_TEXT.NEEDS_NETWORK, [HAND_REVIEW_TEXT.KEEPS_REQUEST], null);
  }
  if (status === AI_REQUEST_STATUS.MISSING_ITEMS) {
    return resolved && resolved.missingItems.length > 0 ? missingItems({ record, tournament, resolved }, openItem) : null;
  }
  if (status === AI_REQUEST_STATUS.NOT_ENOUGH_DATA) {
    return notEnoughData();
  }
  if (status === AI_REQUEST_STATUS.TIMED_OUT) {
    return notice(AI_RESULT_TEXT.TIMED_OUT, [timedOutText('review')], { control: 'retry', text: AI_RESULT_TEXT.RETRY });
  }
  if (status === AI_REQUEST_STATUS.FAILED) {
    // The App does not show the internal error text (M6-01-R13).
    return notice(AI_RESULT_TEXT.REVIEW_FAILED, [HAND_REVIEW_TEXT.COULD_NOT_MAKE], { control: 'retry', text: AI_RESULT_TEXT.RETRY });
  }
  return null;
}

/** P11-O: the items and the keys of the pop-up of P08 (M6-01-R12, R23). */
function missingItems({ record, tournament, resolved }, openItem) {
  return {
    kind: REVIEW_STATUS_KIND.MISSING,
    title: HAND_REVIEW_TEXT.MISSING_INFORMATION,
    rows: buildMissingRows(resolved, { context: record.context, playerCount: tournament.playerCount, openItem }),
    note: DETAIL_TEXT.AI_REVIEW_NEEDS_ITEMS,
    buttons: [{ text: DETAIL_TEXT.CANCEL, control: 'missing-cancel' }, { text: DETAIL_TEXT.ADD_NOW, control: 'complete' }],
    action: null,
  };
}

function notEnoughData() {
  return notice(
    HAND_REVIEW_TEXT.NOT_ENOUGH_DATA,
    [HAND_REVIEW_TEXT.NO_CARDS_NO_ACTIONS, HAND_REVIEW_TEXT.NO_REVIEW_MADE],
    { control: 'complete', text: HAND_REVIEW_TEXT.COMPLETE },
  );
}

function notice(title, lines, action) {
  return { kind: REVIEW_STATUS_KIND.NOTICE, title, lines, action };
}

/** "The review will use" during the wait (M6-01-R2, P11-A). */
function buildUsedData() {
  return { title: HAND_REVIEW_TEXT.WILL_USE, items: [...HAND_REVIEW_TEXT.USED_DATA], note: HAND_REVIEW_TEXT.NOT_USED };
}

// ---- Result ----------------------------------------------------------------

/**
 * The result (P11-N): the sample review of the drafts, or the line of the prototype for a hand with no
 * sample. The conditions and the limits of a hand with no sample come from the record (M6-01-R4, R7).
 */
function buildResult({ record, startChips }, entry) {
  if (!entry || !entry.review) {
    return null;
  }
  const sample = sampleHandReview(record);
  const { review } = entry;
  return {
    conclusionTitle: HAND_REVIEW_TEXT.CONCLUSION,
    conclusion: sample ? sample.conclusion : null,
    prototypeLine: sample ? null : HAND_REVIEW_TEXT.NO_SAMPLE,
    problemsTitle: HAND_REVIEW_TEXT.PROBLEMS,
    items: sample ? sample.items.map((item) => ({ ...item })) : [],
    conditionsTitle: AI_RESULT_TEXT.CONDITIONS,
    conditions: sample ? [...sample.conditions] : [reviewContextText(recordContextParts(record.context), startChipsText(record, startChips))],
    limitsTitle: AI_RESULT_TEXT.LIMITS,
    limits: sample ? [...sample.limits] : recordLimits(record),
    generatedText: generatedText(review.generatedAt),
    rating: review.rating,
  };
}

/** The limits that the App knows from the record (M6-01-R7). */
function recordLimits(record) {
  const limits = [];
  if (record.isDraft) {
    limits.push(HAND_REVIEW_TEXT.LIMIT_DRAFT);
  }
  if (record.isPositionToCalibrate || (record.context && record.context.isPositionToCalibrate)) {
    limits.push(HAND_REVIEW_TEXT.LIMIT_TO_CALIBRATE);
  }
  if (record.isPastHand) {
    limits.push(HAND_REVIEW_TEXT.LIMIT_ADDED_LATER);
  }
  return limits.length > 0 ? limits : [HAND_REVIEW_TEXT.LIMIT_THIS_HAND_ONLY];
}
