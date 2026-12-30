/**
 * The content of the page P12 (Stage review): the model that
 * ui/stage-review-view.js shows. All functions are pure.
 *
 * The page has the stage control, the data of the stage (no AI, no network;
 * M6-02-R5), the key hands, the AI part, "Record chips" and "Complete", the
 * earlier reviews, and "Back to quick input". The AI part is one of: "Not made
 * yet" with "Generate review" (P12-C), the wait (P12-A), the notices (P12-F to
 * P12-I), or the result with its conditions and limits (P12-B, P12-J, P12-L).
 * With no network, "Not made yet" also says that the AI part needs the network,
 * and "Generate review" stays available (the table of P12-stage-review-v2-3).
 * An earlier review opens as a page that the player cannot change (P12-K).
 *
 * Sources: "Poker PRD Part 3", M6-02-R1 to R19, M6-03-R1 to R11, and the drafts
 * P12-stage-review-v2-1 to -4.
 */
import { AI_REQUEST_STATUS } from './ai-request.js';
import { AI_RESULT_TEXT, generatedText, timedOutText } from './ai-result-labels.js';
import { withHandNumbersOfNow } from './hand-numbers.js';
import { buildStageData, holeCardsTextOf, STAGE_KIND, stageLevels, stageOptions, timedStageOf } from './stage-data.js';
import {
  DEFAULT_STAGE_LIMITS, DEFAULT_STAGE_SELECTION, findSavedReview, hasEnoughStageData, newDataOf, savedReviewsOf,
  stageFocus, stageRequestFor, syncTimeOf,
} from './stage-review.js';
import {
  averageStackRowText, blindsRowText, chipsRowText, completeKeyText, completenessRowText, earlierReviewText,
  keyHandLineText, keyHandReasonText, lastSnapshotLineText, levelBlindsText, levelsText, newDataText, nextDepthText,
  nextLevelRowText, playersRowText, recordsRowText, resultHeadText, savedReviewTitleText, STAGE_REVIEW_TEXT,
  stageLineText, stageNameText, stageTimeText, unexplainedRowText,
} from './stage-review-labels.js';
import { draftQueue } from './tournament.js';

/** The kinds of the AI part of P12. */
export const STAGE_AI_KIND = Object.freeze({
  NOT_MADE: 'notMade',
  PROGRESS: 'progress',
  NOTICE: 'notice',
  RESULT: 'result',
});

/** The three parts of the stage control (P12-C): two stages and the sheet of the other stages. */
export const STAGE_SEGMENT = Object.freeze({
  SINCE_LAST_REVIEW: 'sinceLastReview',
  TOURNAMENT_SO_FAR: 'tournamentSoFar',
  OTHER: 'other',
});

/**
 * Builds the content of P12 for the stage that the player selected.
 * @param {{ tournament: object, view: object, outcome: string, isNetworkOn: boolean, canOpenMainScreen: boolean }}
 *   input - the tournament, the page state (stage-view.js), the value of the condition "AI result", false when the
 *   phone has no network, and false when P06 cannot show
 * @returns {object} the model of the page
 */
export function buildStageReviewModel({ tournament, view, outcome, isNetworkOn, canOpenMainScreen }) {
  const requested = stageFocus(tournament, view.selection);
  const selection = requested ? view.selection : DEFAULT_STAGE_SELECTION;
  const focus = requested ?? stageFocus(tournament, DEFAULT_STAGE_SELECTION);
  const data = buildStageData(tournament, focus.stage);
  const levels = levelsText(data.levels);
  const ai = buildAiPart({ tournament, focus, data, outcome, isNetworkOn });
  const newData = ai.kind === STAGE_AI_KIND.RESULT && focus.shownReview ? newDataOf(tournament, focus.shownReview) : null;
  return {
    title: STAGE_REVIEW_TEXT.TITLE,
    isReadOnly: false,
    readOnlyBar: null,
    newDataBar: newData && newData.hasNewData
      ? { title: STAGE_REVIEW_TEXT.NEW_DATA, text: newDataText(newData), actionText: STAGE_REVIEW_TEXT.REGENERATE }
      : null,
    segments: buildSegments(selection),
    stageLine: stageLineText(focus.stage, levels, focus.reviewTime),
    curve: buildCurve(data.curve),
    rows: buildDataRows(data),
    keyHands: buildKeyHands(data.keyHands),
    ai: ai.kind === STAGE_AI_KIND.RESULT ? { ...ai, head: resultHeadOf(focus, newData, levels) } : ai,
    recordKeys:
      ai.kind === STAGE_AI_KIND.RESULT
        ? null
        : { recordChipsText: STAGE_REVIEW_TEXT.RECORD_CHIPS, completeText: completeKeyText(draftQueue(tournament).length) },
    earlierReviews: buildEarlierReviews(tournament, focus.shownReview),
    backToMain: {
      text: AI_RESULT_TEXT.BACK_TO_QUICK_INPUT,
      isAccent: ai.kind === STAGE_AI_KIND.RESULT && !(newData && newData.hasNewData) && !ai.noSnapshot,
      isEnabled: canOpenMainScreen,
    },
    sheet: view.isSheetOpen ? buildSheet(tournament, selection) : null,
  };
}

/**
 * Builds the content of an earlier review that the player opened with "View" (P12-K): the saved data, the AI
 * summary, the advice, the conditions and the limits, the time, and the rating. The player cannot change the
 * content, but can change the rating (M6-02-R16).
 * @param {{ tournament: object, reviewId: string, canOpenMainScreen: boolean }} input - the tournament, the ID
 *   of the review, and false when P06 cannot show
 * @returns {object | null} the model, or null if the review does not exist
 */
export function buildSavedReviewModel({ tournament, reviewId, canOpenMainScreen }) {
  const review = findSavedReview(tournament, reviewId);
  if (!review) {
    return null;
  }
  const data = buildStageData(tournament, review.stage);
  return {
    title: STAGE_REVIEW_TEXT.TITLE,
    isReadOnly: true,
    readOnlyBar: { title: savedReviewTitleText(review), tag: STAGE_REVIEW_TEXT.READ_ONLY },
    newDataBar: null,
    segments: null,
    stageLine: null,
    curve: null,
    rows: [
      { label: STAGE_REVIEW_TEXT.BLINDS, value: blindsRowText(data.levels) },
      { label: STAGE_REVIEW_TEXT.CHIPS, value: chipsRowText(data.snapshots) },
      { label: STAGE_REVIEW_TEXT.RECORDS, value: recordsRowText(data.counts, data.coverage) },
    ],
    keyHands: null,
    ai: { ...resultOf(tournament, review, { isCurrent: false }), head: null },
    recordKeys: null,
    earlierReviews: null,
    backToMain: { text: AI_RESULT_TEXT.BACK_TO_QUICK_INPUT, isAccent: false, isEnabled: canOpenMainScreen },
    sheet: null,
  };
}

// ---- Stage control and sheet -----------------------------------------------

function buildSegments(selection) {
  const isOther = selection.kind !== STAGE_KIND.SINCE_LAST_REVIEW && selection.kind !== STAGE_KIND.TOURNAMENT_SO_FAR;
  return [
    {
      id: STAGE_SEGMENT.SINCE_LAST_REVIEW,
      text: STAGE_REVIEW_TEXT.SINCE_LAST_REVIEW,
      isSelected: selection.kind === STAGE_KIND.SINCE_LAST_REVIEW,
    },
    {
      id: STAGE_SEGMENT.TOURNAMENT_SO_FAR,
      text: STAGE_REVIEW_TEXT.TOURNAMENT_SO_FAR,
      isSelected: selection.kind === STAGE_KIND.TOURNAMENT_SO_FAR,
    },
    { id: STAGE_SEGMENT.OTHER, text: isOther ? stageNameText(selection) : STAGE_REVIEW_TEXT.OTHER_STAGE, isSelected: isOther },
  ];
}

/** The sheet "Select a stage" (P12-D, P12-E): the Levels, then the nodes with their times and Levels. */
function buildSheet(tournament, selection) {
  const options = stageOptions(tournament);
  return {
    title: STAGE_REVIEW_TEXT.SELECT_A_STAGE,
    closeText: STAGE_REVIEW_TEXT.CLOSE,
    levelTitle: STAGE_REVIEW_TEXT.ONE_LEVEL,
    levels: options.levels.map((option) => ({
      levelId: option.levelId,
      isSelected: selection.kind === STAGE_KIND.LEVEL && selection.levelId === option.levelId,
    })),
    nodes: options.nodes.map((option) => ({
      kind: option.kind,
      label: stageNameText(option),
      detail: `${stageTimeText(option.stage)} · ${levelsText(stageLevels(tournament, option.stage))}`,
      isSelected: selection.kind === option.kind,
    })),
  };
}

// ---- Data of the stage -----------------------------------------------------

function buildCurve(curve) {
  if (!curve) {
    return null;
  }
  return {
    columns: curve.columns.map((column) => ({ label: column.isBreak ? STAGE_REVIEW_TEXT.BREAK_COLUMN : column.label, x: column.x })),
    points: curve.points,
  };
}

function buildDataRows(data) {
  const syncTime = data.stats ? syncTimeOf(data.stats) : null;
  return [
    { label: STAGE_REVIEW_TEXT.BLINDS, value: blindsRowText(data.levels) },
    { label: STAGE_REVIEW_TEXT.NEXT_LEVEL, value: nextLevelRowText(data.nextLevel) },
    { label: STAGE_REVIEW_TEXT.RECORDS, value: recordsRowText(data.counts, data.coverage) },
    { label: STAGE_REVIEW_TEXT.COMPLETENESS, value: completenessRowText(data.counts, data.completeness) },
    { label: STAGE_REVIEW_TEXT.UNEXPLAINED, value: unexplainedRowText(data.intervals) },
    { label: STAGE_REVIEW_TEXT.PLAYERS, value: playersRowText(data.stats) },
    { label: STAGE_REVIEW_TEXT.AVG_STACK, value: averageStackRowText(data.stats, syncTime) },
  ];
}

/** The key hands (M6-02-R6). A tap on a row opens P08. */
function buildKeyHands(keyHands) {
  return {
    title: STAGE_REVIEW_TEXT.KEY_HANDS,
    emptyText: STAGE_REVIEW_TEXT.NO_KEY_HANDS,
    rows: keyHands.map((hand) => {
      const { record } = hand;
      const bigBlind = record.context.blinds ? record.context.blinds.bigBlind : null;
      return {
        recordId: record.id,
        numberText: `#${record.handNumber}`,
        line: keyHandLineText(holeCardsTextOf(record), record.context),
        reason: keyHandReasonText(hand, bigBlind),
      };
    }),
  };
}

function buildEarlierReviews(tournament, shownReview) {
  const reviews = savedReviewsOf(tournament)
    .filter((review) => review !== shownReview)
    .reverse();
  if (reviews.length === 0) {
    return null;
  }
  return {
    title: STAGE_REVIEW_TEXT.EARLIER_REVIEWS,
    rows: reviews.map((review) => ({ reviewId: review.id, text: earlierReviewText(review), viewText: STAGE_REVIEW_TEXT.VIEW })),
  };
}

// ---- AI part ---------------------------------------------------------------

/**
 * The AI part of the focus: the state of a request of this stage, the saved review, "No hands to analyze", or
 * "Not made yet" with "Generate review".
 */
function buildAiPart({ tournament, focus, data, outcome, isNetworkOn }) {
  const request = stageRequestFor(tournament, focus.stage);
  const status = request ? request.status : null;
  if (status === AI_REQUEST_STATUS.IN_PROGRESS) {
    return {
      kind: STAGE_AI_KIND.PROGRESS,
      title: STAGE_REVIEW_TEXT.GENERATING,
      lines: [STAGE_REVIEW_TEXT.DATA_NO_NETWORK, STAGE_REVIEW_TEXT.CAN_RECORD_NOW],
    };
  }
  if (status === AI_REQUEST_STATUS.WAITING_NETWORK) {
    return notice(AI_RESULT_TEXT.NEEDS_NETWORK, [STAGE_REVIEW_TEXT.DATA_NO_NETWORK, STAGE_REVIEW_TEXT.KEEPS_REQUEST], null);
  }
  if (status === AI_REQUEST_STATUS.TIMED_OUT) {
    return notice(AI_RESULT_TEXT.TIMED_OUT, [timedOutText('summary'), STAGE_REVIEW_TEXT.DATA_STAY], retryAction());
  }
  if (status === AI_REQUEST_STATUS.FAILED) {
    return notice(AI_RESULT_TEXT.REVIEW_FAILED, [STAGE_REVIEW_TEXT.COULD_NOT_MAKE], retryAction());
  }
  if (focus.shownReview && status !== AI_REQUEST_STATUS.NOT_ENOUGH_DATA) {
    return resultOf(tournament, focus.shownReview, { isCurrent: true });
  }
  if (status === AI_REQUEST_STATUS.NOT_ENOUGH_DATA || !hasEnoughStageData(data, outcome)) {
    const reason = data.counts.all === 0 ? STAGE_REVIEW_TEXT.NO_HANDS : STAGE_REVIEW_TEXT.ONLY_NOT_RECORDED;
    const lines = [reason, STAGE_REVIEW_TEXT.NO_SUMMARY_MADE];
    return notice(STAGE_REVIEW_TEXT.NO_HANDS_TO_ANALYZE, lines, null);
  }
  return {
    kind: STAGE_AI_KIND.NOT_MADE,
    title: STAGE_REVIEW_TEXT.AI_SUMMARY_AND_ADVICE,
    text: STAGE_REVIEW_TEXT.NOT_MADE_YET,
    network: isNetworkOn ? null : { title: AI_RESULT_TEXT.NEEDS_NETWORK, text: STAGE_REVIEW_TEXT.DATA_NO_NETWORK },
    action: { control: 'generate', text: STAGE_REVIEW_TEXT.GENERATE_REVIEW },
  };
}

function notice(title, lines, action) {
  return { kind: STAGE_AI_KIND.NOTICE, title, lines, action };
}

function retryAction() {
  return { control: 'retry', text: AI_RESULT_TEXT.RETRY };
}

/**
 * The result of a saved review (P12-B, P12-J, P12-K, P12-L): the AI summary, the advice with the next Level,
 * the conditions and the limits, the time, and the rating. A stage with no sample has a line of the prototype.
 */
function resultOf(tournament, review, { isCurrent }) {
  const { content } = review;
  const textOfNow = (text) => withHandNumbersOfNow(text, tournament);
  return {
    kind: STAGE_AI_KIND.RESULT,
    reviewId: review.id,
    summaryTitle: STAGE_REVIEW_TEXT.AI_SUMMARY,
    summary: content ? content.summary.map(textOfNow) : [STAGE_REVIEW_TEXT.NO_SAMPLE],
    adviceTitle: STAGE_REVIEW_TEXT.ADVICE,
    nextLevel: nextLevelPart(review.nextLevel),
    noSnapshot: isCurrent && review.stageSnapshotCount === 0 && review.lastSnapshot ? noSnapshotPart(review.lastSnapshot) : null,
    advice: content ? content.advice.map((item) => ({ text: textOfNow(item.text), basis: textOfNow(item.basis) })) : [],
    conditionsTitle: AI_RESULT_TEXT.CONDITIONS,
    conditions: [...review.conditions],
    limitsTitle: AI_RESULT_TEXT.LIMITS,
    limits: content ? content.limits.map(textOfNow) : [...DEFAULT_STAGE_LIMITS],
    generatedText: generatedText(review.generatedAt),
    rating: review.rating,
  };
}

/** The next Level of the advice (M6-03-R3, R4): its blinds and the BB depth, or "Next level: unknown". */
function nextLevelPart(next) {
  if (!next) {
    return { isUnknown: true, text: STAGE_REVIEW_TEXT.NEXT_LEVEL_UNKNOWN, detail: STAGE_REVIEW_TEXT.STRUCTURE_ENDED };
  }
  const level = { id: next.levelId, ...next.blinds };
  return {
    isUnknown: false,
    text: `${STAGE_REVIEW_TEXT.NEXT_LEVEL} ${levelBlindsText(level)}`,
    detail: Number.isFinite(next.chips) ? nextDepthText(next.chips, next.blinds.bigBlind) : null,
  };
}

/** The prompt of a stage with no snapshot (M6-03-R9): it does not block the page. */
function noSnapshotPart(lastSnapshot) {
  return {
    title: STAGE_REVIEW_TEXT.NO_SNAPSHOT_IN_STAGE,
    lastText: lastSnapshotLineText(lastSnapshot),
    text: STAGE_REVIEW_TEXT.RECORD_CHIPS_FIRST,
    actionText: STAGE_REVIEW_TEXT.RECORD_CHIPS,
  };
}

/**
 * The line above the result: the stage of the review. A review with new data after it shows its end time (P12-J);
 * else the stage is "to now" (P12-B).
 */
function resultHeadOf(focus, newData, levels) {
  const review = focus.shownReview;
  if (!review) {
    return null;
  }
  const isOpen = review.stage.kind === STAGE_KIND.SINCE_LAST_REVIEW && !(newData && newData.hasNewData);
  const stage = isOpen ? { ...review.stage, to: null } : review.stage;
  return resultHeadText(stage, review.levelsText ?? levels);
}

/**
 * Tells if a selection is available now. The model uses the default stage for a selection that is not available.
 * @param {object} tournament - the tournament
 * @param {{ kind: string, levelId: string | null }} selection - the selection
 * @returns {boolean} true if the stage of the selection is available
 */
export function isSelectionAvailable(tournament, selection) {
  return selection.kind === STAGE_KIND.SINCE_LAST_REVIEW || timedStageOf(tournament, selection) !== null;
}
