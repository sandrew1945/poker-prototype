/**
 * The parts of the content that P18 (Tournament review) and P19 (Result card)
 * share: the chip curve of the full tournament, the rows of the key hands, and
 * the AI part (the AI summary or the message) with its request states. The
 * pages build their content from these parts (tournament-review-model.js,
 * result-card-model.js). All functions are pure.
 */
import { AI_REQUEST_STATUS } from './ai-request.js';
import { AI_RESULT_TEXT, generatedText } from './ai-result-labels.js';
import { depthText } from './chips-labels.js';
import { isCard } from './cards.js';
import { standardRecordOf } from './hand-record.js';
import { hasEnoughPostData, postResultOf } from './post-tournament-ai.js';
import { changedHandsText, keyHandNetText, POST_TEXT } from './post-tournament-labels.js';
import { holeCardsTextOf } from './stage-data.js';
import { minutesOf } from './structure.js';
import { KEY_HAND_LABEL } from './tags.js';
import { compareBasis } from './tournament-facts.js';

/** The kinds of the AI part of P18 and P19. */
export const POST_AI_KIND = Object.freeze({
  NOT_MADE: 'notMade',
  PROGRESS: 'progress',
  NOTICE: 'notice',
  RESULT: 'result',
});

const CARD_PATTERN = /[AKQJT2-9?][♠♥♦♣]?/g;
const HOLE_CARD_COUNT = 2;

/**
 * Builds the chip curve of a full tournament (M5-02; drafts P18-A and P19-A): one point for each chip snapshot at
 * its time, from the start to the end of the tournament. With labels (P18): the times of the start and of the end,
 * the dashed lines of the milestones, the chips of the first, the highest, and the last snapshot, and the BB depth
 * of each snapshot in two rows.
 * @param {object} facts - the facts of tournament-facts.js
 * @param {{ withLabels: boolean }} options - true for the curve of P18
 * @returns {object | null} { points, markers, startText, endText, withLabels }, or null with no snapshot
 */
export function buildCurveModel(facts, { withLabels }) {
  const { snapshots } = facts;
  if (snapshots.length === 0) {
    return null;
  }
  const range = timeRange(facts);
  const highestChips = Math.max(...snapshots.map((snapshot) => snapshot.chips), 1);
  const highestIndex = snapshots.findIndex((snapshot) => snapshot.chips === highestChips);
  const labelIndexes = new Set([0, highestIndex, snapshots.length - 1]);
  const points = snapshots.map((snapshot, index) => ({
    x: positionOf(snapshot.time, range),
    y: Math.max(snapshot.chips, 0) / highestChips,
    chipsText: labelIndexes.has(index) ? chipsLabel(snapshot.chips) : null,
    depthText: depthText(snapshot.chips, snapshot.bigBlind),
    depthRow: index % 2,
    // A point that is lower than the point before it has its chips below it, so that the label does not cover the line.
    isChipsBelow: index > 0 && snapshot.chips < snapshots[index - 1].chips,
  }));
  const markers = [
    facts.milestones.registration ? { x: positionOf(facts.milestones.registration.time, range), text: POST_TEXT.REGISTRATION_CLOSED_SHORT } : null,
    facts.milestones.itm ? { x: positionOf(facts.milestones.itm.time, range), text: POST_TEXT.ITM } : null,
  ].filter((marker) => marker !== null);
  return { points, markers, startText: range.startText, endText: range.endText, withLabels };
}

/**
 * Builds the rows of the key hands (M6-02-R6). A tap on a row opens P08.
 * @param {object[]} keyHands - the key hands of stage-data.js
 * @param {{ withTime: boolean, withTags: boolean, unknownNetText: string }} options - P18: the time and the tags
 *   "Key hand", "All-in", and "Draft"; P19: no time and no tag
 * @returns {object[]} { recordId, cards, line, tags, netText }
 */
export function buildKeyHandRows(keyHands, { withTime, withTags, unknownNetText }) {
  return keyHands.map((hand) => {
    const { record } = hand;
    const { context } = record;
    const bigBlind = context.blinds ? context.blinds.bigBlind : null;
    const parts = [`#${record.handNumber}`, withTime ? context.time : null, context.level ?? POST_TEXT.UNKNOWN, context.heroPosition ?? POST_TEXT.UNKNOWN];
    return {
      recordId: record.id,
      cards: holeCardsOf(record),
      line: parts.filter((part) => part !== null && part !== undefined).join(' · '),
      tags: withTags ? keyHandTags(hand) : [],
      netText: hand.net === null ? unknownNetText : keyHandNetText(hand.net, bigBlind),
    };
  });
}

/**
 * Builds the AI part of P18 or P19 from the entry of the tournament (post-tournament-ai.js).
 * @param {{ tournament: object, kind: string, facts: object, isNetworkOn: boolean, texts: object }} input - the
 *   tournament, a POST_RESULT_KIND value, the facts, the condition "Network", and the texts of the page (see
 *   tournament-review-model.js and result-card-model.js)
 * @returns {object} the AI part: { kind, ... }
 */
export function buildPostAiPart({ tournament, kind, facts, isNetworkOn, texts }) {
  const entry = postResultOf(tournament, kind);
  const request = entry ? entry.request : null;
  if (!hasEnoughPostData(facts, kind) || (request && request.status === AI_REQUEST_STATUS.NOT_ENOUGH_DATA)) {
    return { kind: POST_AI_KIND.NOTICE, title: texts.noDataTitle, lines: texts.noDataLines, action: null };
  }
  if (entry && entry.result) {
    return resultPart(tournament, entry, texts);
  }
  if (request) {
    const part = requestPart(request, texts);
    if (part) {
      return part;
    }
  }
  return {
    kind: POST_AI_KIND.NOT_MADE,
    title: texts.notMadeTitle,
    lines: texts.notMadeLines,
    network: isNetworkOn ? null : { title: POST_TEXT.NEEDS_NETWORK, text: texts.needsNetwork },
    action: { text: texts.generateText, control: 'generate' },
  };
}

/**
 * Gives the hole cards of a record as two cards: the cards of the standard record, or the cards at the start of
 * the text, for example "A♦J♦" or "JJ". A card with no suit shows its rank only (M4-05-R9).
 * @param {object} record - the record
 * @returns {string[]} the cards, or an empty list if the record has no hole cards
 */
export function holeCardsOf(record) {
  const standard = standardRecordOf(record);
  if (standard && Array.isArray(standard.heroCards)) {
    return standard.heroCards.filter(isCard);
  }
  const text = holeCardsTextOf(record);
  return text ? (text.match(CARD_PATTERN) ?? []).slice(0, HOLE_CARD_COUNT) : [];
}

// ---- Helpers ---------------------------------------------------------------

/** The range of the curve: the start and the end of the tournament, or the first and the last snapshot. */
function timeRange(facts) {
  const { snapshots } = facts;
  const startText = facts.startTime ?? snapshots[0].time;
  const endText = facts.endTime ?? snapshots.at(-1).time;
  const start = minutesOf(startText);
  let end = minutesOf(endText);
  if (end <= start) {
    end = start + 1;
  }
  return { start, end, startText, endText };
}

function positionOf(time, range) {
  const value = (minutesOf(time) - range.start) / (range.end - range.start);
  return Math.min(Math.max(value, 0), 1);
}

function chipsLabel(chips) {
  return Math.round(chips).toLocaleString('en-US');
}

/** The tag of a key hand on P18 (draft P18-C): the gold star "Key hand", else "All-in"; and "Draft" for a Draft. */
function keyHandTags(hand) {
  const tags = [];
  if (hand.hasGoldStar) {
    tags.push(KEY_HAND_LABEL);
  } else if (hand.isAllIn) {
    tags.push(POST_TEXT.ALL_IN);
  }
  if (hand.record.isDraft) {
    tags.push(POST_TEXT.DRAFT);
  }
  return tags;
}

function requestPart(request, texts) {
  switch (request.status) {
    case AI_REQUEST_STATUS.IN_PROGRESS:
      return { kind: POST_AI_KIND.PROGRESS, title: texts.progressTitle, lines: texts.progressLines };
    case AI_REQUEST_STATUS.WAITING_NETWORK:
      return { kind: POST_AI_KIND.NOTICE, title: POST_TEXT.NEEDS_NETWORK, lines: [texts.needsNetwork, texts.requestSaved], action: null };
    case AI_REQUEST_STATUS.TIMED_OUT:
      return { kind: POST_AI_KIND.NOTICE, title: POST_TEXT.TIMED_OUT, lines: [texts.timedOut], action: retryAction() };
    case AI_REQUEST_STATUS.FAILED:
      return { kind: POST_AI_KIND.NOTICE, title: texts.failedTitle, lines: [texts.failed], action: retryAction() };
    default:
      return null;
  }
}

function retryAction() {
  return { text: POST_TEXT.RETRY, control: 'retry' };
}

/** The saved result: its time, its rating, and the bar "Record changed" with "Regenerate" (M6-04-R10, M6-07-R10). */
function resultPart(tournament, entry, texts) {
  const { result } = entry;
  const comparison = compareBasis(result.basis, tournament);
  const changedLine = changedHandsText(comparison.handNumbers);
  return {
    kind: POST_AI_KIND.RESULT,
    generatedText: generatedText(result.generatedAt),
    rating: result.rating,
    changed: comparison.isChanged
      ? { title: POST_TEXT.RECORD_CHANGED, text: changedLine ? `${texts.fromOldRecords} ${changedLine}` : texts.fromOldRecords, actionText: POST_TEXT.REGENERATE }
      : null,
    conditionsTitle: AI_RESULT_TEXT.CONDITIONS,
    limitsTitle: AI_RESULT_TEXT.LIMITS,
  };
}
