/**
 * The content of a hand card (hand-card.js) for the page: the compact card
 * of the chat (M7-04-R6; drafts P14-A to P14-C) and the full record that the
 * player cannot change (M7-04-R7, M7-03-R14; drafts P14-E and P14-F).
 *
 * The card uses the card shapes and the texts of P08 (M7-03-R15). It shows
 * only the data of the card: it never adds data (M7-03-R4). A hidden field does
 * not show as "Unknown" (M7-07-R7). The positions UTG+1 to UTG+3 show as "MP",
 * as on P08 and in the status bar (decisions.md, POKER-16, P1-C17).
 * All functions are pure.
 */
import { netText, outcomeText } from './hand-detail-labels.js';
import { buildReadOnlyRecordBody } from './hand-detail-model.js';
import {
  cardContextText, cardRecordTitleText, cardResultText, cardSentAtText, cardStackText, HAND_CARD_TEXT,
  recordContextText, stageCountsText, stageMilestoneText,
} from './hand-card-labels.js';
import { STREET } from './hand-record.js';
import { shortPositionName } from './positions.js';

/**
 * Builds the compact card of the chat.
 * @param {object} card - the hand card
 * @returns {object} the model: { tournamentName, isDraft, isParsing, heroCards, heroCardKind, contextText,
 *   stackText, board, result }
 */
export function buildHandCardModel(card) {
  const context = shownContext(card.context);
  const { record } = card;
  return {
    tournamentName: card.tournamentName,
    isDraft: card.isDraft && !card.isParsing,
    isParsing: card.isParsing,
    heroCards: record ? record.heroCards.map((field) => cardModel(field.card)) : [],
    heroCardKind: record ? record.heroCardKind : null,
    contextText: cardContextText(context),
    stackText: cardStackText(context),
    board: record ? boardOf(record) : null,
    result: record ? resultOf(record, context) : null,
  };
}

/**
 * Builds the page of the full record of a card (P14-E, P14-F).
 * @param {object} card - the hand card
 * @param {{ friendNickname: string | null, sentAt: string }} message - the friend that sent the card (null for an
 *   own card) and the time of the send
 * @returns {object} the model: { title, tag, sentAtText, tournamentName, contextText, stageLines, body, actualText,
 *   hasLegend, isParsing }
 */
export function buildCardRecordModel(card, { friendNickname, sentAt }) {
  const context = shownContext(card.context);
  const body = card.record ? buildReadOnlyRecordBody(card.record, context) : null;
  return {
    title: cardRecordTitleText(card, friendNickname),
    tag: friendNickname ? HAND_CARD_TEXT.READ_ONLY : HAND_CARD_TEXT.RECORD_DELETED,
    sentAtText: cardSentAtText(friendNickname, sentAt),
    tournamentName: card.tournamentName,
    contextText: recordContextText(context),
    stageLines: stageLinesOf(card.stage),
    body,
    actualText: card.record && card.record.actual ? netText(card.record.actual.net, bigBlindOf(context)) : null,
    // A friend sees the legend of the highlight (the note below the draft P14-chat-v2-2); an own card shows it with a highlight.
    hasLegend: Boolean(friendNickname) || Boolean(body && body.hasUnsureField),
    isParsing: card.isParsing,
  };
}

/**
 * The lines of the stage of a card (M7-03-R13). An item with no data does not show.
 * @param {object | null} stage - the stage of the card
 * @returns {string[]} for example ["Stage: 148 / 412 left · Avg 31,200 · synced 15:58", "After registration closed"]
 */
export function stageLinesOf(stage) {
  if (!stage) {
    return [];
  }
  return [stage.counts ? stageCountsText(stage.counts) : null, ...stage.milestones.map(stageMilestoneText)].filter((line) => line);
}

function shownContext(context) {
  return { ...context, heroPosition: context.heroPosition ? shortPositionName(context.heroPosition) : null };
}

/**
 * The board of the card: the cards of the known streets. A hand with streets after the pre-flop and no known
 * card shows "Board: Unknown" (M7-03-A3). A hand that ended pre-flop has no board.
 */
function boardOf(record) {
  const streets = record.streets.filter((street) => street.street !== STREET.PREFLOP);
  if (streets.length === 0) {
    return null;
  }
  const cards = streets.filter((street) => street.isKnown).flatMap((street) => street.board.map((field) => cardModel(field.card)));
  return { cards, isUnknown: cards.length === 0 };
}

/** The result line: the system decision of a showdown, the result that the player selected, or the result of the record. */
function resultOf(record, context) {
  const net = record.actual ? record.actual.net : null;
  const text = record.showdown ? record.showdown.decision.text : outcomeOrResultText(record);
  return {
    text: cardResultText(text, net, bigBlindOf(context)),
    isUnsure: Boolean(record.showdown && record.showdown.decision.isUnsure),
  };
}

function outcomeOrResultText(record) {
  return record.outcome ? outcomeText(record.outcome) ?? null : record.result ?? null;
}

function bigBlindOf(context) {
  return context.blinds ? context.blinds.bigBlind : null;
}

function cardModel(card) {
  return { card, fieldId: null, isControl: false };
}
