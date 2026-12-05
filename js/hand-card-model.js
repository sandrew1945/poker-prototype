/**
 * The content of a hand card (hand-card.js) for the page: the compact card
 * of the chat (M7-04-R6; drafts P14-A to P14-C), the full record that the
 * player cannot change (M7-04-R7, M7-03-R14; drafts P14-E and P14-F), and the
 * card of a share (P15 and P17; drafts P15-card-share-v2-1 to -5 and
 * P17-share-page-v2-1 and -2).
 *
 * The card uses the card shapes and the texts of P08 (M7-03-R15). It shows
 * only the data of the card: it never adds data (M7-03-R4). A hidden field does
 * not show as "Unknown" (M7-07-R7): a card of a share (with "shownFields") shows
 * no part of a hidden field, also in the chat and in its full record. With no
 * BB, its amounts show in chips only. The positions UTG+1 to UTG+3 show as "MP",
 * as on P08 and in the status bar (decisions.md, POKER-16, P1-C17).
 * All functions are pure.
 */
import { amountSemanticText, netText, outcomeText, streetLabel } from './hand-detail-labels.js';
import { buildReadOnlyRecordBody } from './hand-detail-model.js';
import {
  cardContextText, cardRecordTitleText, cardResultText, cardSentAtText, cardStackText, HAND_CARD_TEXT,
  recordContextText, shareActionText, shareContextText, sharedByText, shareNetText, shareStackText, stageCountsText,
  stageCountsValueText, stageMilestoneText,
} from './hand-card-labels.js';
import { STREET } from './hand-record.js';
import { shortPositionName } from './positions.js';
import { SHARE_FIELD, SHARE_FIELD_ORDER } from './share-fields.js';

const HERO = 'Hero';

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
    stackText: stackTextOf(card, context),
    board: record && isFieldShown(card, SHARE_FIELD.BOARD) ? boardOf(record) : null,
    result: record && isFieldShown(card, SHARE_FIELD.RESULT) ? resultOf(record, context, isShareCard(card)) : null,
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
  const body = card.record ? readOnlyBodyOf(card, context) : null;
  return {
    title: cardRecordTitleText(card, friendNickname),
    tag: friendNickname ? HAND_CARD_TEXT.READ_ONLY : HAND_CARD_TEXT.RECORD_DELETED,
    sentAtText: cardSentAtText(friendNickname, sentAt),
    tournamentName: card.tournamentName,
    contextText: recordContextOf(card, context),
    stageLines: stageLinesOf(card.stage),
    body,
    actualText: card.record && card.record.actual ? actualTextOf(card, context) : null,
    // A friend sees the legend of the highlight (the note below the draft P14-chat-v2-2); an own card shows it with a highlight.
    hasLegend: Boolean(friendNickname) || Boolean(body && body.hasUnsureField),
    isParsing: card.isParsing,
  };
}

/**
 * The body of the full record. The body of a card of a share has no part of a hidden field (M7-07-R6, R7): no
 * result row when "Result" is hidden, no street that has no shown part, and with no BB the amounts in chips only.
 */
function readOnlyBodyOf(card, context) {
  if (!isShareCard(card)) {
    return buildReadOnlyRecordBody(card.record, context);
  }
  const body = buildReadOnlyRecordBody(card.record, context, { actionTextOf: shareActionText });
  return {
    ...body,
    streets: body.streets.filter((street) => hasShownPart(street, card)),
    resultRow: isFieldShown(card, SHARE_FIELD.RESULT) ? body.resultRow : null,
  };
}

/**
 * Tells if a street of the full record of a card of a share has a shown part: cards, actions, or "Unknown" for a
 * street with no data. A street with no data shows "Unknown" only when "Board" or "Actions and amounts" shows, as
 * on the card of a share (buildShareCardModel).
 */
function hasShownPart(street, card) {
  const cards = street.hero ? street.hero.cards : street.board;
  const isUnknownShown = !street.isKnown && (isFieldShown(card, SHARE_FIELD.BOARD) || isFieldShown(card, SHARE_FIELD.ACTIONS));
  return cards.length > 0 || street.actions.length > 0 || isUnknownShown;
}

/** The net result of the full record. A card of a share with no BB shows the net in chips only (M7-07-R7). */
function actualTextOf(card, context) {
  const { net } = card.record.actual;
  const bigBlind = bigBlindOf(context);
  const shareText = isShareCard(card) ? shareNetText(net, bigBlind) : null;
  return shareText ?? netText(net, bigBlind);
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

/**
 * Builds the card of a share (P15-A to P15-E, P17-A, P17-C): the context of the tournament, the stage, the streets
 * with the cards at the left and the actions at the right, the cards that the opponents showed, and the result.
 * The card shows only the shown fields (M7-07-R6). A hidden field does not show as "Unknown" (M7-07-R7). A field
 * that is shown and has no data shows "Unknown" (M7-03-R4).
 * @param {object} card - the hand card, usually a card of a share (share-fields.js)
 * @returns {object} the model: { tournamentName, isDraft, sharedByText, contextText, stackText, stage, isParsing,
 *   parsingLine, streets, showdown, result, notes }
 */
export function buildShareCardModel(card) {
  const context = shownContext(card.context);
  const shownFields = card.shownFields ?? SHARE_FIELD_ORDER;
  const isShown = (field) => shownFields.includes(field);
  const bigBlind = bigBlindOf(context);
  const { record } = card;
  return {
    tournamentName: card.tournamentName,
    // A card that waits for the parse shows only the context and "Parsing…" (P15-E).
    isDraft: card.isDraft && !card.isParsing,
    sharedByText: card.sharedBy ? sharedByText(card.sharedBy) : null,
    contextText: shareContextText(context),
    stackText: shareStackText(context),
    stage: shareStageOf(card.stage),
    isParsing: card.isParsing,
    parsingLine: card.isParsing ? HAND_CARD_TEXT.PARSING_LINE : null,
    streets: record ? shareStreetsOf(record, isShown, bigBlind) : [],
    showdown: record ? shareShowdownOf(record) : null,
    result: record && isShown(SHARE_FIELD.RESULT) ? shareResultOf(record, bigBlind) : null,
    notes: card.notes ?? null,
  };
}

function shareStageOf(stage) {
  if (!stage) {
    return null;
  }
  return {
    countsText: stage.counts ? stageCountsValueText(stage.counts) : null,
    milestoneTexts: stage.milestones.map(stageMilestoneText).filter((text) => text),
  };
}

/** The streets that have a shown part: the cards, the actions, or "Unknown" for a street with no data. */
function shareStreetsOf(record, isShown, bigBlind) {
  const isBoardShown = isShown(SHARE_FIELD.BOARD);
  const isActionsShown = isShown(SHARE_FIELD.ACTIONS);
  return record.streets
    .map((street) => {
      const isPreflop = street.street === STREET.PREFLOP;
      const cards = isPreflop ? record.heroCards : street.board;
      const isUnknown = !street.isKnown && (isBoardShown || isActionsShown);
      return {
        street: street.street,
        label: streetLabel(street.street),
        cards: (isUnknown || isPreflop || isBoardShown ? cards : []).map((field) => cardModel(field.card)),
        cardKind: isPreflop ? record.heroCardKind : null,
        unknownText: isUnknown ? HAND_CARD_TEXT.UNKNOWN : null,
        actions: street.actions.map((action) => ({
          actor: action.actor,
          text: shareActionText(action, bigBlind),
          semantic: 'chips' in action ? amountSemanticText(action.type) : null,
          isUnsure: Boolean(action.isUnsure),
        })),
      };
    })
    .filter((street) => street.cards.length > 0 || street.actions.length > 0 || street.unknownText !== null);
}

/** The cards that the opponents showed. Hero's cards are in the row of the pre-flop. */
function shareShowdownOf(record) {
  if (!record.showdown) {
    return null;
  }
  const players = record.showdown.players
    .filter((player) => player.actor !== HERO && player.cards.length > 0)
    .map((player) => ({
      actor: player.actor,
      cards: player.cards.map((field) => cardModel(field.card)),
      cardKind: player.cardKind,
      handName: player.handName ?? null,
    }));
  return players.length > 0 ? { label: HAND_CARD_TEXT.SHOWDOWN, players } : null;
}

/**
 * The result row: the system decision or the result, and at the right the net result or the note of the decision,
 * for example "Ranks only · Flush possible" (M7-03-R15). A decision that is not sure has the highlight.
 */
function shareResultOf(record, bigBlind) {
  const netText = shareNetText(record.actual ? record.actual.net : null, bigBlind);
  if (record.showdown) {
    const { decision } = record.showdown;
    const note = decision.note ?? null;
    return {
      label: HAND_CARD_TEXT.RESULT,
      text: decision.text,
      isUnsure: Boolean(decision.isUnsure),
      isUnknown: false,
      sideText: netText ?? note,
      noteText: netText && note ? note : null,
    };
  }
  const text = record.outcome ? outcomeText(record.outcome) ?? null : record.result ?? null;
  return {
    label: HAND_CARD_TEXT.RESULT,
    text: text ?? HAND_CARD_TEXT.UNKNOWN,
    isUnsure: false,
    isUnknown: text === null,
    sideText: netText,
    noteText: null,
  };
}

/** A card of a share with the field "Level and SB/BB/Ante" hidden has no BB: its chips show with no BB. */
function stackTextOf(card, context) {
  return isShareCard(card) ? shareStackText(context) : cardStackText(context);
}

/** A card of a share has the list of its shown fields (share-fields.js). A card of a friend has all fields. */
function isShareCard(card) {
  return Array.isArray(card.shownFields);
}

function isFieldShown(card, field) {
  return !isShareCard(card) || card.shownFields.includes(field);
}

function recordContextOf(card, context) {
  if (!isShareCard(card)) {
    return recordContextText(context);
  }
  return [shareContextText(context), shareStackText(context)].filter((part) => part).join(' · ');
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
function resultOf(record, context, isShare) {
  const net = record.actual ? record.actual.net : null;
  const text = record.showdown ? record.showdown.decision.text : outcomeOrResultText(record);
  return {
    text: cardResultText(text, net, bigBlindOf(context), { isShareCard: isShare }),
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
