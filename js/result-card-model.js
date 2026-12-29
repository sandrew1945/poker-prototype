/**
 * The content of the page P19 (Result card) of "Poker PRD Part 3" (M6-05,
 * M6-07; drafts P19-result-card-v2-1 to -3): the result card of the
 * tournament, the post-tournament message, and the key "Tournament review".
 * The card shows at once and needs no network (M6-05-R4). It has no place, no
 * Buy-in, no prize, and no share control (M6-05-R3, R5, R7). The message comes
 * only after "Generate message" (M6-07-R1). All functions are pure.
 */
import { hasEnoughPostData, postResultOf, POST_RESULT_KIND } from './post-tournament-ai.js';
import {
  cardDateLine, countText, durationText, importantStageText, levelsPlayedText, messageBasisText, percentText, POST_TEXT,
  stageSnapshotText, trendLabelText, trendValueText,
} from './post-tournament-labels.js';
import { buildCurveModel, buildKeyHandRows, buildPostAiPart, POST_AI_KIND } from './post-tournament-model.js';
import { withHandNumbersOfNow } from './hand-numbers.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { buildTournamentFacts, isSampleEndedTournament, MILESTONE_KIND } from './tournament-facts.js';

/** The texts of the AI part of P19 (post-tournament-model.js). */
const MESSAGE_TEXTS = Object.freeze({
  notMadeTitle: null,
  notMadeLines: [POST_TEXT.MESSAGE_INTRO],
  generateText: POST_TEXT.GENERATE_MESSAGE,
  progressTitle: POST_TEXT.GENERATING_MESSAGE,
  progressLines: POST_TEXT.MESSAGE_WAIT_LINES,
  needsNetwork: POST_TEXT.MESSAGE_NEEDS_NETWORK,
  requestSaved: POST_TEXT.MESSAGE_REQUEST_SAVED,
  timedOut: POST_TEXT.MESSAGE_TIMED_OUT,
  failedTitle: POST_TEXT.MESSAGE_NOT_MADE,
  failed: POST_TEXT.MESSAGE_FAILED,
  noDataTitle: POST_TEXT.NO_DATA_FOR_MESSAGE,
  noDataLines: [POST_TEXT.NO_MESSAGE_DATA],
  fromOldRecords: POST_TEXT.MESSAGE_FROM_OLD_RECORDS,
});

const STAGE_NAMES = Object.freeze({
  [MILESTONE_KIND.REGISTRATION]: POST_TEXT.REGISTRATION_CLOSED,
  [MILESTONE_KIND.ITM]: POST_TEXT.ITM,
});

/**
 * Builds the content of P19 for an ended tournament.
 * @param {{ tournament: object, isNetworkOn: boolean }} input - the tournament and the condition "Network"
 * @returns {object} the model of the page
 */
export function buildResultCardModel({ tournament, isNetworkOn }) {
  const facts = buildTournamentFacts(tournament);
  const entry = postResultOf(tournament, POST_RESULT_KIND.MESSAGE);
  return {
    title: POST_TEXT.CARD_TITLE,
    card: buildCard(tournament, facts),
    messageTitle: POST_TEXT.POST_MESSAGE,
    message: buildMessagePart(tournament, facts, isNetworkOn),
    reviewKeyText: POST_TEXT.TOURNAMENT_REVIEW,
    // With a request or a message, the page shows the lower part of the card and the message (P19-B, P19-D to P19-I).
    scrollsToMessage: Boolean(entry && (entry.request || entry.result) && hasEnoughPostData(facts, POST_RESULT_KIND.MESSAGE)),
  };
}

function buildCard(tournament, facts) {
  const { counts, chipTrend } = facts;
  return {
    name: tournament.name,
    dateLine: cardDateLine(tournament.date, tournament.game),
    result: { label: POST_TEXT.RESULT, value: tournament.result ?? POST_TEXT.UNKNOWN },
    cells: [
      { value: countText(facts.entries), label: POST_TEXT.ENTRIES },
      { value: durationText(facts.durationMinutes), label: POST_TEXT.DURATION },
      { value: levelsPlayedText(facts.levels), label: POST_TEXT.LEVELS },
      { value: countText(counts.recorded), label: POST_TEXT.HANDS_RECORDED },
      { value: countText(counts.all), label: POST_TEXT.ALL_HANDS },
      { value: percentText(facts.coverage), label: POST_TEXT.COVERAGE },
    ],
    trendTitle: POST_TEXT.CHIP_TREND,
    curve: buildCurveModel(facts, { withLabels: false }),
    curveEmptyText: POST_TEXT.NO_CHIP_SNAPSHOT,
    trend: [
      { label: POST_TEXT.START, value: trendValueText(chipTrend.start) },
      { label: trendLabelText(POST_TEXT.HIGHEST, chipTrend.highest), value: trendValueText(chipTrend.highest) },
      { label: trendLabelText(POST_TEXT.LAST, chipTrend.last), value: trendValueText(chipTrend.last) },
    ],
    stagesTitle: POST_TEXT.IMPORTANT_STAGES,
    stages: facts.importantStages.map((stage) => ({
      label: importantStageText(stage.time, STAGE_NAMES[stage.kind]),
      value: stageSnapshotText(stage.snapshot),
    })),
    keyHandsTitle: POST_TEXT.KEY_HANDS,
    keyHands: buildKeyHandRows(facts.keyHands, { withTime: false, withTags: false, unknownNetText: POST_TEXT.UNKNOWN }),
    emptyText: POST_TEXT.DASH,
  };
}

function buildMessagePart(tournament, facts, isNetworkOn) {
  const part = buildPostAiPart({ tournament, kind: POST_RESULT_KIND.MESSAGE, facts, isNetworkOn, texts: MESSAGE_TEXTS });
  if (part.kind !== POST_AI_KIND.RESULT) {
    return part;
  }
  const sample = isSampleEndedTournament(tournament) ? SAMPLE_DATA.part3.postTournament.message : null;
  return {
    ...part,
    text: sample ? withHandNumbersOfNow(sample.text, tournament) : null,
    noSampleText: sample ? null : POST_TEXT.NO_SAMPLE_MESSAGE,
    basisLines: [messageBasisText(facts), POST_TEXT.MESSAGE_NO_RECORD_LIMIT],
  };
}
