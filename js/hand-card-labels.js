/**
 * The English texts of the hand card (M7-03, M7-04): the card in the chat
 * (P14) and its full record that the player cannot change (P14-E, P14-F).
 * The texts come from the tables of the texts below the drafts
 * P14-chat-v2-1 and -2 of "Poker PRD Part 3", section 5.3. A few texts of the
 * prototype are not in the drafts: they are marked "prototype" below.
 * All functions are pure.
 */
import { formatChips, formatChipsWithBigBlinds } from './amount.js';
import { netParts } from './hand-detail-labels.js';

const SEPARATOR = ' · ';
/** netParts() gives "Net +6,200". The card shows the amount without the word. */
const NET_PREFIX = 'Net ';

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
 * @returns {string | null} for example "18,400 (46BB)"; null if the chips are not known
 */
export function cardStackText(context) {
  if (!Number.isFinite(context.chips)) {
    return null;
  }
  return formatChipsWithBigBlinds(context.chips, context.blinds ? context.blinds.bigBlind : null);
}

/**
 * The context line of the full record (P14-E, P14-F).
 * @param {{ level: string | null, blinds: object | null, heroPosition: string | null, playerCount: number | null,
 *   chips: number | null }} context - the context of the hand
 * @returns {string} for example "L5 · 200/400/400 · CO · 9 players · 18,400 (46BB)"
 */
export function recordContextText(context) {
  return [
    context.level,
    context.blinds ? formatBlinds(context.blinds) : null,
    context.heroPosition,
    Number.isInteger(context.playerCount) ? `${context.playerCount} players` : null,
    cardStackText(context),
  ]
    .filter((part) => part)
    .join(SEPARATOR);
}

/**
 * The line of the clock sync of the stage (M7-03-R13, M7-03-A10).
 * @param {{ playersLeft: number, entries: number | null, averageStack: number | null, syncedAt: string }} counts
 *   the values of the clock sync before the hand
 * @returns {string} for example "Stage: 148 / 412 left · Avg 31,200 · synced 15:58"
 */
export function stageCountsText(counts) {
  const players = Number.isInteger(counts.entries) ? `${counts.playersLeft} / ${counts.entries} left` : `${counts.playersLeft} left`;
  const average = Number.isFinite(counts.averageStack) ? `${SEPARATOR}Avg ${formatChips(counts.averageStack)}` : '';
  return `Stage: ${players}${average}${SEPARATOR}synced ${counts.syncedAt}`;
}

/**
 * The blinds of a Level, as the status bar shows them. The hand card does not use status-bar.js, because the
 * session data of situations.js make the sample cards (the build does not allow a circular import).
 * @param {{ smallBlind: number, bigBlind: number, ante: number }} blinds - the blinds
 * @returns {string} for example "200/400/400"
 */
function formatBlinds(blinds) {
  return [blinds.smallBlind, blinds.bigBlind, blinds.ante].map(formatChips).join('/');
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
 * The result line of a card (M7-04-R6).
 * @param {string | null} resultText - for example "Hero wins"; null if not known
 * @param {number | null} net - the net result in chips; null if not known
 * @param {number | null} bigBlind - the BB of the hand
 * @returns {string} for example "Hero wins · +6,200 (+15.5BB)", or "Result: Unknown"
 */
export function cardResultText(resultText, net, bigBlind) {
  const parts = netParts(net, bigBlind);
  const amount = parts ? `${parts.chipsText.slice(NET_PREFIX.length)} ${parts.bigBlindsText}` : null;
  if (resultText && amount) {
    return `${resultText}${SEPARATOR}${amount}`;
  }
  return resultText ?? amount ?? HAND_CARD_TEXT.RESULT_UNKNOWN;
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
