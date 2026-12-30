/**
 * The content of the page P19 (Result card) of "Poker PRD Part 3" (M6-05,
 * M6-07; drafts P19-result-card-v2-1 to -6): the result card of the
 * tournament, the post-tournament message, and the key "Tournament review".
 * The card shows at once and needs no network (M6-05-R4). It has no place, no
 * Buy-in, no prize, and no share control (M6-05-R3, R5, R7). The message comes
 * only after "Generate message" (M6-07-R1). The player can change its text, copy it, and generate it again
 * (M6-07-R11 to R13). The App does not send it. All functions are pure.
 */
import { hasEnoughPostData, isPostResultPending, postResultOf, POST_RESULT_KIND } from './post-tournament-ai.js';
import {
  cardDateLine, countText, durationText, endBalanceText, importantStageText, levelsPlayedText, messageBasisText,
  percentText, POST_TEXT, trendLabelText, trendValueText,
} from './post-tournament-labels.js';
import { buildCurveModel, buildKeyHandRows, buildPostAiPart, buildRequestPart, POST_AI_KIND } from './post-tournament-model.js';
import { COPY_RESULT, postViewOf } from './post-tournament-route.js';
import { withHandNumbersOfNow } from './hand-numbers.js';
import { buildTournamentFacts, MILESTONE_KIND } from './tournament-facts.js';

/** The texts of the AI part of P19 (post-tournament-model.js). */
const MESSAGE_TEXTS = Object.freeze({
  notMadeTitle: null,
  notMadeLines: [POST_TEXT.MESSAGE_INTRO],
  generateText: POST_TEXT.GENERATE_MESSAGE,
  progressTitle: POST_TEXT.GENERATING_MESSAGE,
  progressLines: POST_TEXT.MESSAGE_WAIT_LINES,
  needsNetwork: POST_TEXT.MESSAGE_NEEDS_NETWORK,
  requestSaved: POST_TEXT.MESSAGE_REQUEST_SAVED,
  timedOutLines: [POST_TEXT.MESSAGE_TIMED_OUT],
  failedTitle: POST_TEXT.MESSAGE_NOT_MADE,
  failedLines: POST_TEXT.MESSAGE_FAILED_LINES,
  noDataTitle: POST_TEXT.NO_DATA_FOR_MESSAGE,
  noDataLines: [POST_TEXT.NO_MESSAGE_DATA],
  fromOldRecords: POST_TEXT.MESSAGE_FROM_OLD_RECORDS,
  // The key "Generate again" is below the text box.
  regenerateText: null,
});

/** The texts of a request while the page has an earlier message: that message stays (M6-07-R9, P19-Q). */
const NEXT_MESSAGE_TEXTS = Object.freeze({
  ...MESSAGE_TEXTS,
  timedOutLines: [POST_TEXT.MESSAGE_TIMED_OUT, POST_TEXT.TEXT_DID_NOT_CHANGE],
  failedTitle: POST_TEXT.NEW_MESSAGE_NOT_MADE,
  failedLines: [POST_TEXT.TEXT_DID_NOT_CHANGE],
});

/** The question of "Generate again" after a change of the player (P19-O). */
const REPLACE_DIALOG = Object.freeze({
  title: POST_TEXT.REPLACE_TITLE,
  lines: POST_TEXT.REPLACE_LINES,
  replaceText: POST_TEXT.REPLACE,
  cancelText: POST_TEXT.CANCEL,
});

const COPY_TEXTS = Object.freeze({ [COPY_RESULT.COPIED]: POST_TEXT.COPIED, [COPY_RESULT.FAILED]: POST_TEXT.NOT_COPIED });

const STAGE_NAMES = Object.freeze({
  [MILESTONE_KIND.REGISTRATION]: POST_TEXT.REGISTRATION_CLOSED,
  [MILESTONE_KIND.ITM]: POST_TEXT.ITM,
});

/**
 * Builds the content of P19 for an ended tournament.
 * @param {{ tournament: object, isNetworkOn: boolean, view?: object | null }} input - the tournament, the condition
 *   "Network", and the page state (post-tournament-route.js)
 * @returns {object} the model of the page
 */
export function buildResultCardModel({ tournament, isNetworkOn, view = null }) {
  const { isReplaceOpen, copyResult } = postViewOf(view ?? {});
  const facts = buildTournamentFacts(tournament);
  const entry = postResultOf(tournament, POST_RESULT_KIND.MESSAGE);
  return {
    title: POST_TEXT.CARD_TITLE,
    card: buildCard(tournament, facts),
    messageTitle: POST_TEXT.POST_MESSAGE,
    message: buildMessagePart({ tournament, facts, isNetworkOn, copyResult }),
    replaceDialog: isReplaceOpen ? REPLACE_DIALOG : null,
    reviewKeyText: POST_TEXT.TOURNAMENT_REVIEW,
    // With a request or a message, the page shows the lower part of the card and the message (P19-K to P19-O, P19-Q, P19-R).
    scrollsToMessage: Boolean(entry && (entry.request || entry.result) && hasEnoughPostData(facts, POST_RESULT_KIND.MESSAGE)),
  };
}

function buildCard(tournament, facts) {
  const { counts, chipTrend } = facts;
  const balanceText = (balance) => withHandNumbersOfNow(endBalanceText(balance), tournament);
  return {
    name: tournament.name,
    dateLine: cardDateLine(tournament.date, tournament.game),
    result: { label: POST_TEXT.RESULT, value: tournament.result ?? POST_TEXT.UNKNOWN },
    cells: [
      { value: countText(facts.entries), label: POST_TEXT.ENTRIES },
      { value: durationText(facts.durationMinutes), label: POST_TEXT.DURATION },
      { value: levelsPlayedText(facts.levels), label: POST_TEXT.LEVELS },
      { value: countText(counts.recorded), label: POST_TEXT.RECORDED },
      { value: countText(counts.all), label: POST_TEXT.ALL_HANDS },
      { value: percentText(facts.coverage), label: POST_TEXT.COVERAGE },
    ],
    trendTitle: POST_TEXT.CHIP_TREND,
    curve: buildCurveModel(facts, { withLabels: false }),
    curveEmptyText: POST_TEXT.NO_CHIP_SNAPSHOT,
    trend: [
      { label: POST_TEXT.START, value: trendValueText(chipTrend.start) },
      { label: trendLabelText(POST_TEXT.HIGHEST, chipTrend.highest?.time ?? null), value: trendValueText(chipTrend.highest) },
      { label: trendLabelText(POST_TEXT.END, facts.endTime), value: balanceText(facts.endBalance) },
    ],
    stagesTitle: POST_TEXT.IMPORTANT_STAGES,
    stages: facts.importantStages.map((stage) => ({
      label: importantStageText(stage.time, STAGE_NAMES[stage.kind]),
      value: balanceText(stage.balance),
    })),
    keyHandsTitle: POST_TEXT.NOTABLE_HANDS,
    keyHands: buildKeyHandRows(facts.keyHands, { withTime: false, withMarks: false }),
    emptyText: POST_TEXT.DASH,
  };
}

/**
 * The message: the key "Generate message", the wait, and the notices before the first message; then the text box with
 * its keys. While a new message waits or fails, the box keeps its text (M6-07-R9). The player cannot change the text
 * during the wait, because the new message replaces it.
 */
function buildMessagePart({ tournament, facts, isNetworkOn, copyResult }) {
  const part = buildPostAiPart({ tournament, kind: POST_RESULT_KIND.MESSAGE, facts, isNetworkOn, texts: MESSAGE_TEXTS });
  if (part.kind !== POST_AI_KIND.RESULT) {
    return part;
  }
  const isPending = isPostResultPending(tournament, POST_RESULT_KIND.MESSAGE);
  const text = messageTextOfNow(tournament);
  return {
    ...part,
    title: POST_TEXT.MESSAGE_DRAFT,
    text,
    isReadOnly: isPending,
    editNote: POST_TEXT.EDIT_NOTE,
    generateAgain: { text: POST_TEXT.GENERATE_AGAIN, isEnabled: !isPending },
    copy: { text: POST_TEXT.COPY, isEnabled: text.trim() !== '', resultText: COPY_TEXTS[copyResult] ?? '' },
    status: buildRequestPart(postResultOf(tournament, POST_RESULT_KIND.MESSAGE).request, NEXT_MESSAGE_TEXTS),
    basisLines: [messageBasisText(facts), POST_TEXT.MESSAGE_NO_RECORD_LIMIT],
  };
}

/** The text of the box: a message of the App has the hand numbers of now; a text of the player does not change (O12). */
function messageTextOfNow(tournament) {
  const { text, isEdited } = postResultOf(tournament, POST_RESULT_KIND.MESSAGE).result;
  return isEdited ? text : withHandNumbersOfNow(text, tournament);
}
