/**
 * The content of the page P18 (Tournament review) of "Poker PRD Part 3"
 * (M6-04; drafts P18-tournament-review-v2-1 to -4): the data of the full
 * tournament, the AI summary, the saved stage reviews, and the key hands. The
 * data show at once; the AI summary comes only after "Generate review"
 * (M6-04-R3, R4). An opened stage review (P18-J) is a page that the player
 * cannot change (M6-04-R11). All functions are pure.
 */
import { AI_RESULT_TEXT } from './ai-result-labels.js';
import { RATING } from './ai-request.js';
import { hasEnoughPostData, postResultOf, POST_RESULT_KIND } from './post-tournament-ai.js';
import {
  averageStackLabel, durationLabelText, durationText, intervalCountText, itmValueText, largestIntervalText, lastSyncText,
  levelsPlayedText, noMissingItemsText, percentText, POST_TEXT, recordedText, allHandsText, registrationValueText,
  savedRatingText, savedStageLineText, savedStageReviewTitle, stageRangeText, stageReviewRowText, summaryConditionLines,
  syncValueText,
} from './post-tournament-labels.js';
import { buildCurveModel, buildKeyHandRows, buildPostAiPart, POST_AI_KIND } from './post-tournament-model.js';
import { withHandNumbersOfNow } from './hand-numbers.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { stageLevels } from './stage-data.js';
import { savedReviewsOf } from './stage-review.js';
import { buildSavedReviewModel } from './stage-review-model.js';
import { signedChipsText } from './chips-labels.js';
import { buildTournamentFacts, isSampleEndedTournament } from './tournament-facts.js';

/**
 * The part of P18 that a scroll shows at the top when the page opens: the clock sync and the key hands while a
 * request waits or after a notice (drafts P18-D to P18-G), or the AI summary (P18-B, P18-I).
 */
export const REVIEW_SCROLL = Object.freeze({ CLOCK_SYNC: 'clockSync', AI: 'ai' });

/** The texts of the AI part of P18 (post-tournament-model.js). */
const SUMMARY_TEXTS = Object.freeze({
  notMadeTitle: POST_TEXT.NO_SUMMARY_YET,
  notMadeLines: [POST_TEXT.TAP_GENERATE_REVIEW],
  generateText: POST_TEXT.GENERATE_REVIEW,
  progressTitle: POST_TEXT.GENERATING_REVIEW,
  progressLines: POST_TEXT.REVIEW_WAIT_LINES,
  needsNetwork: POST_TEXT.SUMMARY_NEEDS_NETWORK,
  requestSaved: POST_TEXT.SUMMARY_REQUEST_SAVED,
  timedOut: POST_TEXT.REVIEW_TIMED_OUT,
  failedTitle: POST_TEXT.REVIEW_NOT_MADE,
  failed: POST_TEXT.REVIEW_FAILED,
  noDataTitle: POST_TEXT.NO_HANDS_TO_ANALYZE,
  fromOldRecords: POST_TEXT.SUMMARY_FROM_OLD_RECORDS,
});

/**
 * Builds the content of P18 for an ended tournament.
 * @param {{ tournament: object, isNetworkOn: boolean }} input - the tournament and the condition "Network"
 * @returns {object} the model of the page
 */
export function buildTournamentReviewModel({ tournament, isNetworkOn }) {
  const facts = buildTournamentFacts(tournament);
  const ai = buildSummaryPart(tournament, facts, isNetworkOn);
  return {
    title: POST_TEXT.REVIEW_TITLE,
    resultCardText: POST_TEXT.RESULT_CARD,
    name: tournament.name,
    summary: [
      { value: tournament.result ?? POST_TEXT.UNKNOWN, label: POST_TEXT.RESULT },
      { value: durationText(facts.durationMinutes), label: durationLabelText(facts.startTime, facts.endTime) },
      { value: levelsPlayedText(facts.levels), label: POST_TEXT.LEVELS_PLAYED },
    ],
    curveTitle: POST_TEXT.CHIP_CURVE,
    curve: buildCurveModel(facts, { withLabels: true }),
    curveEmptyText: POST_TEXT.NO_CHIP_SNAPSHOT,
    stats: buildStats(facts.counts, facts),
    unexplained: buildUnexplained(facts.unexplained),
    milestones: buildMilestones(facts.milestones),
    clockSync: buildClockSync(facts.clockSync),
    keyHands: {
      title: POST_TEXT.KEY_HANDS,
      emptyText: POST_TEXT.NO_KEY_HANDS,
      rows: buildKeyHandRows(facts.keyHands, { withTime: true, withTags: true, unknownNetText: POST_TEXT.NET_UNKNOWN }),
    },
    aiTitle: POST_TEXT.AI_SUMMARY,
    ai,
    stageReviews: buildStageReviews(tournament),
    // While the tournament has no saved summary, "Generate review" is in a fixed bar at the bottom (P3-Q39).
    generateBar: ai.kind === POST_AI_KIND.NOT_MADE ? { text: POST_TEXT.GENERATE_REVIEW } : null,
    scrollTo: scrollTargetOf(tournament, facts, ai),
  };
}

function scrollTargetOf(tournament, facts, ai) {
  if (ai.kind === POST_AI_KIND.RESULT) {
    return REVIEW_SCROLL.AI;
  }
  const entry = postResultOf(tournament, POST_RESULT_KIND.SUMMARY);
  return entry && entry.request && hasEnoughPostData(facts, POST_RESULT_KIND.SUMMARY) ? REVIEW_SCROLL.CLOCK_SYNC : null;
}

/**
 * Builds the content of a saved stage review that P18 opens (P18-J): the saved data, the AI summary, the advice,
 * the conditions and the limits, and the saved rating. It has no status bar and no "Regenerate".
 * @param {{ tournament: object, reviewId: string }} input - the tournament and the ID of the review
 * @returns {object | null} the model, or null if the review does not exist
 */
export function buildSavedStageReviewModel({ tournament, reviewId }) {
  const saved = buildSavedReviewModel({ tournament, reviewId, canOpenMainScreen: false });
  if (!saved) {
    return null;
  }
  const reviews = savedReviewsOf(tournament);
  const index = reviews.findIndex((review) => review.id === reviewId);
  const review = reviews[index];
  const ratingText = review.rating === RATING.USEFUL ? AI_RESULT_TEXT.USEFUL : review.rating === RATING.NOT_USEFUL ? AI_RESULT_TEXT.NOT_USEFUL : null;
  return {
    title: POST_TEXT.STAGE_REVIEW,
    readOnlyBar: {
      title: savedStageReviewTitle(index + 1, reviews.length, review.generatedAt),
      line: savedStageLineText(review.stage, reviewLevelsText(tournament, review)),
      tag: POST_TEXT.READ_ONLY,
    },
    rows: saved.rows,
    ai: { ...saved.ai, generatedText: null, ratingText: ratingText ? savedRatingText(ratingText) : null },
  };
}

// ---- Data part ---------------------------------------------------------------

function buildStats(counts, facts) {
  return {
    coverageLabel: POST_TEXT.RECORD_COVERAGE,
    coverage: percentText(facts.coverage),
    recordedLine: recordedText(counts),
    completenessLabel: POST_TEXT.INFORMATION_COMPLETENESS,
    completeness: percentText(facts.completeness),
    completenessLine: noMissingItemsText(counts),
    kindsLine: allHandsText(counts),
  };
}

/** The total of the unexplained differences, the number of intervals, and the largest interval (P3-Q40). */
function buildUnexplained(unexplained) {
  if (!unexplained) {
    return null;
  }
  return {
    label: POST_TEXT.UNEXPLAINED,
    total: signedChipsText(unexplained.total),
    count: intervalCountText(unexplained.count),
    largest: largestIntervalText(unexplained.largest),
  };
}

/** The milestones with a known time (M6-04-R2). With no known milestone, the page has no section. */
function buildMilestones(milestones) {
  const rows = [
    milestones.registration ? { label: POST_TEXT.REGISTRATION_CLOSED, value: registrationValueText(milestones.registration) } : null,
    milestones.itm ? { label: POST_TEXT.ITM, value: itmValueText(milestones.itm) } : null,
  ].filter((row) => row !== null);
  return rows.length > 0 ? { title: POST_TEXT.MILESTONES, rows } : null;
}

/** The values of the last clock sync (M2-02-R12), or "Unknown" with no clock sync (P18-H). */
function buildClockSync(sync) {
  const value = (field) => syncValueText(sync ? sync[field] : null);
  return {
    title: POST_TEXT.FROM_CLOCK_SYNC,
    side: sync ? lastSyncText(sync.time) : POST_TEXT.NO_CLOCK_SYNC,
    cells: [
      { value: value('entries'), label: POST_TEXT.ENTRIES },
      { value: value('placesPaid'), label: POST_TEXT.PLACES_PAID },
      { value: value('playersLeft'), label: POST_TEXT.PLAYERS_LEFT },
      { value: value('averageStack'), label: sync ? averageStackLabel(sync.averageStack, sync.bigBlind) : POST_TEXT.AVG_STACK },
    ],
  };
}

/** The stage reviews that the player made during the tournament, the newest first (M6-04-R11, M6-02-R15). */
function buildStageReviews(tournament) {
  const reviews = savedReviewsOf(tournament);
  return {
    title: POST_TEXT.STAGE_REVIEWS,
    emptyText: POST_TEXT.NONE,
    rows: reviews
      .map((review, index) => ({
        reviewId: review.id,
        title: stageReviewRowText(index + 1, review.generatedAt),
        range: stageRangeText(review.stage, reviewLevelsText(tournament, review)),
      }))
      .reverse(),
  };
}

function reviewLevelsText(tournament, review) {
  const levels = stageLevels(tournament, review.stage);
  if (levels.length === 0) {
    return review.levelsText ?? POST_TEXT.UNKNOWN;
  }
  return levelsPlayedText({ first: levels[0].id, last: levels.at(-1).id });
}

// ---- AI part ---------------------------------------------------------------

function buildSummaryPart(tournament, facts, isNetworkOn) {
  const texts = { ...SUMMARY_TEXTS, noDataLines: noDataLines(facts) };
  const part = buildPostAiPart({ tournament, kind: POST_RESULT_KIND.SUMMARY, facts, isNetworkOn, texts });
  if (part.kind !== POST_AI_KIND.RESULT) {
    return part;
  }
  const sample = isSampleEndedTournament(tournament) ? SAMPLE_DATA.part3.postTournament.summary : null;
  const textOfNow = (text) => withHandNumbersOfNow(text, tournament);
  return {
    ...part,
    title: POST_TEXT.AI_SUMMARY,
    stages: sample ? sample.stages.map((stage) => ({ ...stage, text: textOfNow(stage.text) })) : [],
    repeatedProblem: sample ? { title: POST_TEXT.REPEATED_PROBLEM, text: textOfNow(sample.repeatedProblem) } : null,
    nextTournament: sample ? { title: POST_TEXT.FOR_NEXT_TOURNAMENT, text: sample.nextTournament } : null,
    noSampleText: sample ? null : POST_TEXT.NO_SAMPLE_SUMMARY,
    conditions: summaryConditionLines(facts),
    limits: sample ? sample.limits : [POST_TEXT.SUMMARY_NO_RECORD_LIMIT],
  };
}

/** What is missing for a summary (M6-04-R9; P18-H). */
function noDataLines(facts) {
  const { counts } = facts;
  const first = counts.all === 0 ? POST_TEXT.NO_RECORDS : POST_TEXT.ONLY_NOT_RECORDED;
  return [first, POST_TEXT.SUMMARY_NEEDS_HAND];
}
