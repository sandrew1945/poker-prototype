/**
 * The content of the page P11 (AI hand review) for one hand: the model that
 * ui/hand-review-view.js shows. All functions are pure.
 *
 * The page has a summary of the hand (P11-A), one part for the state of the
 * request (P11-A, P11-D to P11-G), or the result (P11-B, P11-H, P11-I), and
 * the two keys "Back to main screen" and "Back to hand" in the lower half of
 * the page (M6-01-R17). A result has no fixed statement (P3-C2): it has
 * "Conditions" and "Limits", the time, and the one-tap rating.
 *
 * Sources: "Poker PRD Part 3", M6-01-R1 to R22, and the drafts
 * P11-ai-hand-review-v2-1 to -3.
 */
import { AI_REQUEST_STATUS } from './ai-request.js';
import { AI_RESULT_TEXT, generatedText, timedOutText } from './ai-result-labels.js';
import { netText, oneTapResultText } from './hand-detail-labels.js';
import { findStandardRecord, resolveStandardRecord, STREET } from './hand-record.js';
import { canReviewRecord, isRecordChanged, sampleHandReview } from './hand-review.js';
import {
  HAND_REVIEW_TEXT, handReviewTitleText, handSummaryTitleText, reviewContextText,
} from './hand-review-labels.js';
import { contextParts } from './labels.js';
import { knownNetOf } from './record-facts.js';
import { RECORD_KIND } from './tournament.js';

/** The kinds of the part that shows the state of the request. */
export const REVIEW_STATUS_KIND = Object.freeze({ PROGRESS: 'progress', NOTICE: 'notice' });

const UNKNOWN_CARD = '?';

/**
 * Builds the content of P11.
 * @param {{ record: object, tournament: object, entry: object | null, canOpenMainScreen: boolean }} input - the
 *   record, its tournament, the entry of the hand (hand-review.js), and false when P06 cannot show
 * @returns {object} the model: { handNumber, title, changedBar, summary, status, usedData, result, backToMain }
 */
export function buildHandReviewModel({ record, tournament, entry, canOpenMainScreen }) {
  const status = buildStatus(record, entry);
  const result = status ? null : buildResult(record, tournament, entry);
  const isChanged = Boolean(result) && isRecordChanged(entry, record);
  const hasOtherMainAction = Boolean(status && status.action) || isChanged;
  return {
    handNumber: record.handNumber,
    title: handReviewTitleText(record.handNumber),
    changedBar: isChanged
      ? { title: HAND_REVIEW_TEXT.RECORD_CHANGED, text: HAND_REVIEW_TEXT.EARLIER_RECORD, actionText: HAND_REVIEW_TEXT.REVIEW_AGAIN }
      : null,
    summary: buildSummary(record),
    status,
    usedData: status && status.kind === REVIEW_STATUS_KIND.PROGRESS ? buildUsedData() : null,
    result,
    backToMain: { text: AI_RESULT_TEXT.BACK_TO_MAIN_SCREEN, isAccent: !hasOtherMainAction, isEnabled: canOpenMainScreen },
    backToHand: { text: HAND_REVIEW_TEXT.BACK_TO_HAND },
  };
}

// ---- Summary of the hand ---------------------------------------------------

/**
 * The summary of the hand (M6-01-R10): the hole cards, the number and the time, the context, the board, and
 * the net result. A one-tap record shows unknown cards and its result (P11-E). A Draft has the mark "Draft" (P11-I).
 */
function buildSummary(record) {
  const standard = findStandardRecord(record.text);
  const resolved = standard ? resolveStandardRecord(standard, record) : null;
  const [level, blinds, position, chips] = contextParts(record.context);
  return {
    title: handSummaryTitleText(record.handNumber, record.context.time),
    context: [level, blinds, position, chips].join(' · '),
    isDraft: Boolean(record.isDraft),
    draftText: HAND_REVIEW_TEXT.DRAFT,
    cards: resolved ? resolved.heroCards.map((field) => field.card) : [UNKNOWN_CARD, UNKNOWN_CARD],
    cardKind: resolved ? resolved.heroCardKind : null,
    ...summaryResult(record, resolved),
  };
}

function summaryResult(record, resolved) {
  if (!resolved) {
    const isOneTap = !record.text && record.kind !== RECORD_KIND.HAND;
    return { boardLabel: null, board: [], line: isOneTap ? oneTapResultText(record.kind) : record.text, net: null };
  }
  const board = resolved.streets.filter((street) => street.street !== STREET.PREFLOP && street.isKnown).flatMap((street) => street.board);
  const known = knownNetOf(record);
  const net = known ? netText(known.net, record.context.blinds ? record.context.blinds.bigBlind : null) : null;
  if (board.length === 0) {
    return { boardLabel: null, board: [], line: net ? HAND_REVIEW_TEXT.BOARD_UNKNOWN : HAND_REVIEW_TEXT.BOARD_AND_RESULT_UNKNOWN, net };
  }
  return { boardLabel: HAND_REVIEW_TEXT.BOARD, board: board.map((field) => field.card), line: null, net };
}

// ---- State of the request --------------------------------------------------

/** The part for a request that has no result: the wait, no network, not enough data, a time-out, or a failure. */
function buildStatus(record, entry) {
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
 * The result (P11-B, P11-I): the sample review of the drafts, or the line of the prototype for a hand with no
 * sample. The conditions and the limits of a hand with no sample come from the record (M6-01-R4, R7).
 */
function buildResult(record, tournament, entry) {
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
    conditions: sample ? [...sample.conditions] : [reviewContextText(contextParts(record.context), tournament.playerCount)],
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
