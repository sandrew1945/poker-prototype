/**
 * The English texts of the hand card (M7-03, M7-04): the card in the chat
 * (P14), its full record that the player cannot change (P14-E, P14-F), and the
 * card of a share (P15, P17). The texts come from the tables of the texts below
 * the drafts P14-chat-v2-1 and -2, P15-card-share-v2-1 to -10, and
 * P17-share-page-v2-1 of "Poker PRD Part 3", section 5.3. A few texts of the
 * prototype are not in the drafts: they are marked "prototype" below.
 * All functions are pure.
 */
import { formatBlinds, formatChips, formatChipsWithBigBlinds } from './amount.js';
import { ACTION_TYPE } from './hand-actions.js';
import { actionLabel, actionText } from './hand-detail-labels.js';
import { signedBigBlindsText, signedChipsText, statusText } from './hand-status-labels.js';
import { HAND_STATUS } from './settlement.js';

const SEPARATOR = ' · ';
/** The separator of the card of a share (drafts P15-Q to P15-AA). */
const PART_SEPARATOR = ' - ';
/** The end of the result of a hand that the folds decide (hand-record.js). */
const NO_SHOWDOWN_SUFFIX = ', no showdown';

export const HAND_CARD_TEXT = Object.freeze({
  VIEW_FULL_RECORD: 'View full record',
  BOARD_UNKNOWN: 'Board: Unknown',
  PARSING: 'Parsing…',
  DRAFT: 'Draft',
  READ_ONLY: 'Read-only',
  RECORD_DELETED: 'Record deleted',
  LEGEND: 'Highlight = a value that is not sure',
  /** Prototype: the result of a card that has no result (M7-03-R4, M7-03-A3). */
  RESULT_UNKNOWN: 'Result: Unknown',
  YOU: 'You',
  HAND_CARD: 'Hand card',
  STAGE: 'Stage',
  SHOWDOWN: 'Showdown',
  RESULT: 'Result',
  UNKNOWN: 'Unknown',
  STACK_UNKNOWN: 'Stack unknown',
  /** Prototype: the status of a hand with no settlement (M7-03-R2). */
  STATUS_UNKNOWN: 'Status unknown',
  ALL_IN_UNKNOWN: 'All-in, amount unknown',
  OPPONENTS: 'Opponents',
  HERO_NOT_IN: 'Hero: not in this hand',
  PARSING_LINE: 'The hand shows after the parse.',
  /** Prototype: the label of the notes of the player on a card (M7-03-R12). */
  NOTES: 'Notes',
});

/** The milestone lines of the stage of a card (M7-03-R13). */
export const STAGE_MILESTONE = Object.freeze({
  BEFORE_REGISTRATION: 'beforeRegistration',
  AFTER_REGISTRATION: 'afterRegistration',
  BEFORE_ITM: 'beforeItm',
  AFTER_ITM: 'afterItm',
});

const STAGE_MILESTONE_TEXTS = Object.freeze({
  [STAGE_MILESTONE.BEFORE_REGISTRATION]: 'Before registration closed',
  [STAGE_MILESTONE.AFTER_REGISTRATION]: 'After registration closed',
  [STAGE_MILESTONE.BEFORE_ITM]: 'Before ITM',
  [STAGE_MILESTONE.AFTER_ITM]: 'After ITM',
});

/**
 * The position, the Level, and the blinds of a card (P14-A).
 * @param {{ heroPosition: string | null, level: string | null, blinds: object | null }} context - the context of the hand
 * @returns {string} for example "CO · L5 · 200/400/400"
 */
export function cardContextText(context) {
  return [context.heroPosition, context.level, context.blinds ? formatBlinds(context.blinds) : null]
    .filter((part) => part)
    .join(SEPARATOR);
}

/**
 * The chips of Hero with the BB depth (M7-04-R6, M5-02-R11).
 * @param {{ chips: number | null, blinds: object | null }} context - the context of the hand
 * @returns {string} for example "18,400 (46BB)"; "Stack unknown" if the chips are not known (M7-03-R4)
 */
export function cardStackText(context) {
  if (!Number.isFinite(context.chips)) {
    return HAND_CARD_TEXT.STACK_UNKNOWN;
  }
  return formatChipsWithBigBlinds(context.chips, context.blinds ? context.blinds.bigBlind : null);
}

/**
 * The chips of Hero on the card of a share (P15, P17). A card with the field "Level and SB/BB/Ante" hidden has no
 * BB, so it shows the chips only: a hidden field does not show as "Unknown" (M7-07-R7).
 * @param {{ chips: number | null, blinds: object | null }} context - the context of the card
 * @returns {string} for example "18,400 (46BB)" or "18,400"; "Stack unknown" if the chips are not known (P15-R)
 */
export function shareStackText(context) {
  if (!Number.isFinite(context.chips)) {
    return HAND_CARD_TEXT.STACK_UNKNOWN;
  }
  return context.blinds ? formatChipsWithBigBlinds(context.chips, context.blinds.bigBlind) : formatChips(context.chips);
}

/**
 * The context line of the card of a share (P15-Q, P17-A): the Level, the blinds, Hero's position, and the players.
 * @param {{ level: string | null, blinds: object | null, heroPosition: string | null, playerCount: number | null }}
 *   context - the context of the card
 * @returns {string} for example "L5 - 200/400/400 - CO - 9 players"
 */
export function shareContextText(context) {
  return shareContextParts(context).join(PART_SEPARATOR);
}

/**
 * The context line of the full record (P14-E, P14-F).
 * @param {{ level: string | null, blinds: object | null, heroPosition: string | null, playerCount: number | null }}
 *   context - the context of the hand
 * @param {string | null} stackText - the chips of Hero, or null if the record does not show them
 * @returns {string} for example "L5 · 200/400/400 · CO · 9 players · 18,400 (46BB)"
 */
export function recordContextText(context, stackText) {
  return [...shareContextParts(context), stackText].filter((part) => part).join(SEPARATOR);
}

function shareContextParts(context) {
  return [
    context.level,
    context.blinds ? formatBlinds(context.blinds) : null,
    context.heroPosition,
    Number.isInteger(context.playerCount) ? `${context.playerCount} players` : null,
  ].filter((part) => part);
}

/**
 * The values of the clock sync of the stage (M7-03-R13, M7-03-A10), as the card of a share shows them after "Stage".
 * @param {{ playersLeft: number, entries: number | null, averageStack: number | null, syncedAt: string }} counts
 *   the values of the clock sync before the hand
 * @returns {string} for example "148 / 412 left - Avg 31,200 - synced 15:58"
 */
export function stageCountsValueText(counts) {
  return stageCountsParts(counts).join(PART_SEPARATOR);
}

function stageCountsParts(counts) {
  return [
    Number.isInteger(counts.entries) ? `${counts.playersLeft} / ${counts.entries} left` : `${counts.playersLeft} left`,
    Number.isFinite(counts.averageStack) ? `Avg ${formatChips(counts.averageStack)}` : null,
    `synced ${counts.syncedAt}`,
  ].filter((part) => part);
}

/**
 * The line of the clock sync of the stage (M7-03-R13, M7-03-A10).
 * @param {{ playersLeft: number, entries: number | null, averageStack: number | null, syncedAt: string }} counts
 *   the values of the clock sync before the hand
 * @returns {string} for example "Stage: 148 / 412 left · Avg 31,200 · synced 15:58"
 */
export function stageCountsText(counts) {
  return `${HAND_CARD_TEXT.STAGE}: ${stageCountsParts(counts).join(SEPARATOR)}`;
}

/**
 * The text of an action on the card of a share (M7-03-R3). With no BB (the field "Level and SB/BB/Ante" is hidden),
 * the amount shows in chips only (M7-07-R7).
 * @param {{ type: string, chips?: number | null, totalChips?: number }} action - the action
 * @param {number | null} bigBlind - the BB of the card, or null
 * @returns {string} for example "Raise to 1,000 (2.5BB)", "Raise to 1,000", or "All-in, amount unknown" (P15-R)
 */
export function shareActionText(action, bigBlind) {
  if (action.type === ACTION_TYPE.ALL_IN && !Number.isFinite(action.chips)) {
    return HAND_CARD_TEXT.ALL_IN_UNKNOWN;
  }
  if (Number.isFinite(bigBlind) || !Number.isFinite(action.chips)) {
    return actionText(action, bigBlind);
  }
  return `${actionLabel(action.type)} ${formatChips(action.chips)}`;
}

/**
 * The result on a card. The card does not say that the hand had no showdown: it shows "Hero wins" (P15-Q), and "BTN wins"
 * (P15-AA).
 * @param {string} text - the result of the record, for example "Hero wins, no showdown"
 * @returns {string} for example "Hero wins"
 */
export function cardResultText(text) {
  return text.endsWith(NO_SHOWDOWN_SUFFIX) ? text.slice(0, -NO_SHOWDOWN_SUFFIX.length) : text;
}

/**
 * The status of Hero on a card with the chip change (M7-03-R2, M7-04-R6). A hand with no settlement shows "Status unknown".
 * With no BB (the field "Level and SB/BB/Ante" is hidden), the chip change shows in chips only (M7-07-R7).
 * @param {{ status: string, net: number | null }} settlement - the status (HAND_STATUS) and the chip change
 * @param {number | null} bigBlind - the BB of the card, or null
 * @returns {string} for example "Win +1,200 (+3BB)", "Win +1,200", "Fold 0 (0BB)", or "Status unknown"
 */
export function cardStatusText({ status, net }, bigBlind) {
  if (status === HAND_STATUS.PENDING || net === null) {
    return HAND_CARD_TEXT.STATUS_UNKNOWN;
  }
  const isBigBlindKnown = Number.isFinite(bigBlind) && bigBlind > 0;
  const bigBlindsText = isBigBlindKnown ? ` (${signedBigBlindsText(net / bigBlind)})` : '';
  return `${statusText(status)} ${signedChipsText(net)}${bigBlindsText}`;
}

/**
 * The line of the nickname of the player on the share page (M7-06-R12).
 * @param {string} nickname - the nickname
 * @returns {string} for example "Shared by Jay"
 */
export function sharedByText(nickname) {
  return `Shared by ${nickname}`;
}

/**
 * The text of a milestone of the stage.
 * @param {string} milestone - a STAGE_MILESTONE value
 * @returns {string} for example "After registration closed"
 */
export function stageMilestoneText(milestone) {
  return STAGE_MILESTONE_TEXTS[milestone] ?? '';
}

/**
 * The title of the full record of a card (P14-E, P14-F).
 * @param {{ handNumber: number | null }} card - the card
 * @param {string | null} friendNickname - the friend that sent the card; null for an own card
 * @returns {string} "Hand of Mika" or "Hand 19"
 */
export function cardRecordTitleText(card, friendNickname) {
  if (friendNickname) {
    return `Hand of ${friendNickname}`;
  }
  return Number.isInteger(card.handNumber) ? `Hand ${card.handNumber}` : 'Hand';
}

/**
 * The line below the title of the full record (M7-04-R7, M7-03-R14).
 * @param {string | null} friendNickname - the friend that sent the card; null for an own card
 * @param {string} sentAt - the time of the send
 * @returns {string} "The card as Mika sent it at 16:24" or "The card as you sent it at 16:19"
 */
export function cardSentAtText(friendNickname, sentAt) {
  return `The card as ${friendNickname ?? 'you'} sent it at ${sentAt}`;
}

/**
 * The short text of a card in the friend list (M7-01-R9).
 * @param {{ handNumber: number | null, context: object }} card - the card
 * @param {boolean} isOwn - true for a card that the player sent
 * @returns {string} for example "You: Hand #15 · UTG · L4"
 */
export function cardSummaryText(card, isOwn) {
  const hand = Number.isInteger(card.handNumber) ? `Hand #${card.handNumber}` : 'Hand';
  const text = [hand, card.context.heroPosition, card.context.level].filter((part) => part).join(SEPARATOR);
  return isOwn ? `${HAND_CARD_TEXT.YOU}: ${text}` : text;
}
