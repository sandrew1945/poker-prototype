/**
 * The English text of the page P08 (Hand detail). The texts come from the
 * tables of the texts below the drafts P08-hand-detail-v2-1 to -6 ("Poker PRD
 * Part 2", section 4.4). A few texts of the prototype are not in the drafts:
 * they are marked "prototype" below. All functions are pure.
 */
import { formatBigBlinds, formatChips } from './amount.js';
import { ACTION_TYPE, OUTCOME, STREET } from './hand-record.js';

const SEPARATOR = ' · ';
const MINUS_SIGN = '−';
const UNKNOWN_BB_TEXT = '(—)';

export const DETAIL_TEXT = Object.freeze({
  IMPORTANT: 'Important',
  EDIT: 'Edit',
  YOUR_TEXT: 'Your text',
  DRAFT: 'Draft',
  TO_PARSE: 'To parse',
  ADDED_LATER: 'Added later',
  CHECK_THIS: 'Check this',
  UNKNOWN: 'Unknown',
  SHOWDOWN: 'Showdown',
  SYSTEM_DECISION: 'System decision',
  ACTUAL_RESULT: 'Actual result',
  YOUR_RESULT: 'Your result',
  NEEDS_YOUR_CHECK: 'Needs your check',
  TYPE_NET_RESULT: 'Type your net result',
  SAVE: 'Save',
  DIFFERS: 'Differs from the system decision',
  RESULT: 'Result',
  MISSING_ITEMS: 'Missing items',
  STOP_COMPLETING: 'Stop completing',
  RESULT_OF_HERO: 'Result of Hero',
  COMPLETE: 'Complete',
  EDIT_TEXT: 'Edit text',
  DELETE: 'Delete',
  AI_REVIEW: 'AI review',
  SHARE: 'Share',
  /** Prototype: the reason when "Share" is not available for a record with no content ("Poker PRD Part 3", M7-03-R10, A5). */
  SHARE_NO_CONTENT: 'Nothing to share: no hole cards and no actions.',
  NO_NETWORK: 'No network',
  PARSE_WHEN_NETWORK: 'The App parses this hand when the network is back.',
  PARSE_FAILED: 'Parse failed',
  TRIES_AGAIN: 'The App tries again later.',
  RETRY: 'Retry',
  /** Prototype: the line of a hand with network whose text has no standard record (card POKER-28). */
  NO_PARSE_IN_PROTOTYPE: 'The prototype has no parse for this text.',
  STANDARD_RECORD: 'Standard record',
  SHOWS_AFTER_PARSE: 'Shows after the parse',
  SELECT_READING: 'Select the correct reading',
  SHOWN_READING: 'the reading that shows now',
  ENTER_DIFFERENT_VALUE: 'Enter a different value',
  ACTION: 'Action',
  AMOUNT: 'Amount',
  CHIPS: 'Chips',
  BB: 'BB',
  DONE: 'Done',
  /** Prototype: the labels of the card panel (P2-Q34 gives the panel, not its texts). */
  RANK: 'Rank',
  SUIT: 'Suit',
  LEVEL: 'Level',
  SB: 'SB',
  ANTE: 'Ante',
  POSITION: 'Position',
  CANCEL: 'Cancel',
  CLOSE: 'Close',
  DELETE_LINES: Object.freeze([
    'You cannot get this record back.',
    'The share links of this hand stop.',
    'Hand cards in chats stay.',
  ]),
  HAND_OVER_TITLE: 'Is this hand over?',
  HAND_OVER_TEXT: 'AI review and share use only a hand that is over.',
  HAND_IS_OVER: 'Hand is over',
  /** Prototype: the messages of a value that is not valid. */
  AMOUNT_ERROR: 'Type an amount in numbers, for example 1250.',
  CONTEXT_ERROR: 'Type the Level as L and a number, for example L5, and the blinds in numbers.',
  NET_ERROR: 'Type the net result in whole chips, for example -1000.',
});

const STREET_LABELS = Object.freeze({
  [STREET.PREFLOP]: 'Pre-flop',
  [STREET.FLOP]: 'Flop',
  [STREET.TURN]: 'Turn',
  [STREET.RIVER]: 'River',
});

const ACTION_LABELS = Object.freeze({
  [ACTION_TYPE.FOLD]: 'Fold',
  [ACTION_TYPE.CHECK]: 'Check',
  [ACTION_TYPE.CALL]: 'Call',
  [ACTION_TYPE.BET]: 'Bet',
  [ACTION_TYPE.RAISE_TO]: 'Raise to',
  [ACTION_TYPE.RAISE_BY]: 'Raise by',
  [ACTION_TYPE.ALL_IN]: 'All-in',
});

const MISSING_ITEM_LABELS = Object.freeze({
  holeCards: '+ Hole cards',
  actions: '+ Actions after pre-flop',
  result: '+ Result',
});

const OUTCOME_LABELS = Object.freeze({ [OUTCOME.WON]: 'Won', [OUTCOME.LOST]: 'Lost', [OUTCOME.SPLIT]: 'Split pot' });
const OUTCOME_TEXTS = Object.freeze({ [OUTCOME.WON]: 'Hero won', [OUTCOME.LOST]: 'Hero lost', [OUTCOME.SPLIT]: 'Split pot' });

const SHOWDOWN_MARKS = Object.freeze({ winner: 'Winner', tie: 'Tie', '1st': '1st', '2nd': '2nd', '3rd': '3rd' });

const SEMANTIC = Object.freeze({ TOTAL_BET: 'total bet', ADDED: 'added' });

/** The text of a one-tap record on P08 (the notes below the drafts: the page of P08-B). */
const ONE_TAP_RESULTS = Object.freeze({ fold: 'Fold (cards unknown)', skip: 'Skip' });

/**
 * The title of P08.
 * @param {number} handNumber - the number of the hand
 * @returns {string} for example "Hand 19"
 */
export function detailTitleText(handNumber) {
  return `Hand ${handNumber}`;
}

/**
 * The first line of the context of a past hand (P08-I, M4-10-R16).
 * @param {string} savedAt - the time of the input
 * @param {number} afterHandNumber - the record before the past hand
 * @returns {string} for example "Added 16:17 · after hand 12"
 */
export function pastHandAddedText(savedAt, afterHandNumber) {
  return `Added ${savedAt}${SEPARATOR}after hand ${afterHandNumber}`;
}

/**
 * The name of a street.
 * @param {string} street - a STREET value
 * @returns {string} for example "Pre-flop"
 */
export function streetLabel(street) {
  return STREET_LABELS[street];
}

/**
 * The name of an action kind.
 * @param {string} type - an ACTION_TYPE value
 * @returns {string} for example "Raise to"
 */
export function actionLabel(type) {
  return ACTION_LABELS[type];
}

/**
 * The meaning of an amount (M4-07-R7): "added" for a raise by, else "total bet".
 * @param {string} type - an ACTION_TYPE value
 * @returns {string} "total bet" or "added"
 */
export function amountSemanticText(type) {
  return type === ACTION_TYPE.RAISE_BY ? SEMANTIC.ADDED : SEMANTIC.TOTAL_BET;
}

/**
 * The text of a missing item (M4-10-R1).
 * @param {string} item - a MISSING_ITEM value
 * @returns {string} for example "+ Result"
 */
export function missingItemText(item) {
  return MISSING_ITEM_LABELS[item];
}

/**
 * The text of a value of "Result of Hero" (P08-C).
 * @param {string} outcome - an OUTCOME value
 * @returns {string} "Won", "Lost", or "Split pot"
 */
export function outcomeChoiceText(outcome) {
  return OUTCOME_LABELS[outcome];
}

/**
 * The text of a result that the player selected or wrote.
 * @param {string} outcome - an OUTCOME value
 * @returns {string} "Hero won", "Hero lost", or "Split pot"
 */
export function outcomeText(outcome) {
  return OUTCOME_TEXTS[outcome];
}

/**
 * The mark of a player in the showdown (M4-12-R3, R14).
 * @param {string | null} mark - "winner", "tie", "1st", "2nd", "3rd", or null
 * @returns {string | null} for example "Winner"
 */
export function showdownMarkText(mark) {
  return mark ? SHOWDOWN_MARKS[mark] ?? null : null;
}

/**
 * The result text of a one-tap record.
 * @param {string} kind - "fold" or "skip"
 * @returns {string} "Fold (cards unknown)" or "Skip"
 */
export function oneTapResultText(kind) {
  return ONE_TAP_RESULTS[kind] ?? kind;
}

/**
 * The parts of an amount: the chips and the number of BB (M4-03-R12, M5-02-R11).
 * @param {number | null} chips - the amount; null when it is not known
 * @param {number | null} bigBlind - the BB of the hand; null when it is not known
 * @returns {{ chipsText: string, bigBlindsText: string } | null} for example "1,000" and "(2.5BB)"; null for an unknown amount
 */
export function amountParts(chips, bigBlind) {
  if (!Number.isFinite(chips)) {
    return null;
  }
  return { chipsText: formatChips(chips), bigBlindsText: bigBlindsText(chips, bigBlind, '') };
}

/**
 * The parts of a net result with its sign (M4-12-R7).
 * @param {number | null} chips - the net result; null when it is not known
 * @param {number | null} bigBlind - the BB of the hand
 * @returns {{ chipsText: string, bigBlindsText: string } | null} for example "Net +6,200" and "(+15.5BB)"
 */
export function netParts(chips, bigBlind) {
  if (!Number.isFinite(chips)) {
    return null;
  }
  const sign = signOf(chips);
  return {
    chipsText: `Net ${sign}${formatChips(Math.abs(chips))}`,
    bigBlindsText: bigBlindsText(Math.abs(chips), bigBlind, sign),
  };
}

/**
 * The text of a net result, for example "Net +6,200 (+15.5BB)" or "Net Unknown".
 * @param {number | null} chips - the net result
 * @param {number | null} bigBlind - the BB of the hand
 * @returns {string} the text
 */
export function netText(chips, bigBlind) {
  const parts = netParts(chips, bigBlind);
  return parts ? `${parts.chipsText} ${parts.bigBlindsText}` : `Net ${DETAIL_TEXT.UNKNOWN}`;
}

/**
 * The text of a pot, for example "Pot 3,000 (7.5BB)" or "Pot Unknown" (M4-07-R8).
 * @param {number | null} chips - the pot
 * @param {number | null} bigBlind - the BB of the hand
 * @returns {string} the text
 */
export function potText(chips, bigBlind) {
  const parts = amountParts(chips, bigBlind);
  return parts ? `Pot ${parts.chipsText} ${parts.bigBlindsText}` : `Pot ${DETAIL_TEXT.UNKNOWN}`;
}

/**
 * The text of an action, for example "Raise to 1,000 (2.5BB)", "Check", or
 * "Raise by 3,000 (7.5BB) · total 4,000 (10BB)".
 * @param {{ type: string, chips?: number | null, totalChips?: number }} value - the action
 * @param {number | null} bigBlind - the BB of the hand
 * @returns {string} the text
 */
export function actionText(value, bigBlind) {
  const label = actionLabel(value.type);
  if (!('chips' in value)) {
    return label;
  }
  const parts = amountParts(value.chips, bigBlind);
  const amount = parts ? `${parts.chipsText} ${parts.bigBlindsText}` : DETAIL_TEXT.UNKNOWN;
  const total = Number.isFinite(value.totalChips) ? `${SEPARATOR}total ${formatAmount(value.totalChips, bigBlind)}` : '';
  return `${label} ${amount}${total}`;
}

/**
 * The second line of a reading (P08-E).
 * @param {{ type: string, chips: number, totalChips?: number }} reading - the reading
 * @param {number | null} bigBlind - the BB of the hand
 * @param {boolean} isShown - true for the reading that shows now
 * @returns {string} for example "Total bet 3,000 · the reading that shows now"
 */
export function readingDetailText(reading, bigBlind, isShown) {
  const detail =
    reading.type === ACTION_TYPE.RAISE_BY
      ? `Added amount${SEPARATOR}total bet ${formatAmount(reading.totalChips ?? reading.chips, bigBlind)}`
      : `Total bet ${formatChips(reading.chips)}`;
  return isShown ? `${detail}${SEPARATOR}${DETAIL_TEXT.SHOWN_READING}` : detail;
}

/**
 * The title of the panel of the readings (P08-E).
 * @param {string} actor - the player of the action
 * @param {string} sourceText - the words of the text, for example "raise 3k"
 * @returns {string} for example "BB · raise 3k"
 */
export function readingsTitleText(actor, sourceText) {
  return `${actor}${SEPARATOR}${sourceText}`;
}

/**
 * The title of the panel of an action (P08-F).
 * @param {string} street - a STREET value
 * @param {string} actor - the player of the action
 * @returns {string} for example "Flop · Hero"
 */
export function actionPanelTitleText(street, actor) {
  return `${streetLabel(street)}${SEPARATOR}${actor}`;
}

/**
 * The title of the panel of a card (P2-Q34).
 * @param {string} owner - "Hero", a position, or a street name
 * @param {number} index - the index of the card of the owner, from 0
 * @returns {string} for example "Hero · card 2"
 */
export function cardPanelTitleText(owner, index) {
  return `${owner}${SEPARATOR}card ${index + 1}`;
}

/**
 * The line below the amount of the panel of an action (P08-F), for example
 * "= 3.13BB (BB 400) · total bet" or "= 1,200 chips (BB 400) · total bet".
 * @param {number | null} amount - the typed number; null when the box is empty or not valid
 * @param {'chips' | 'bigBlinds'} unit - the unit of the typed number
 * @param {string} type - the kind of the action
 * @param {number | null} bigBlind - the BB of the hand
 * @returns {string} the text; only the meaning when no number is typed
 */
export function amountConversionText(amount, unit, type, bigBlind) {
  const semantic = amountSemanticText(type);
  if (!Number.isFinite(amount)) {
    return semantic;
  }
  const isBigBlindKnown = Number.isFinite(bigBlind) && bigBlind > 0;
  const bigBlindNote = isBigBlindKnown ? `(BB ${formatChips(bigBlind)})` : '(BB unknown)';
  let converted;
  if (unit === 'bigBlinds') {
    converted = isBigBlindKnown ? `${formatChips(amount * bigBlind)} chips` : '— chips';
  } else {
    converted = isBigBlindKnown ? `${formatBigBlinds(amount / bigBlind)}BB` : '— BB';
  }
  return `= ${converted} ${bigBlindNote}${SEPARATOR}${semantic}`;
}

/**
 * The title of the panel of the context (P08-O).
 * @param {number} handNumber - the number of the hand
 * @returns {string} for example "Hand 19: context"
 */
export function contextPanelTitleText(handNumber) {
  return `Hand ${handNumber}: context`;
}

/**
 * The note of the panel of the context (P08-O, M4-08-R7).
 * @param {number} handNumber - the number of the hand
 * @returns {string} for example "This change applies to hand 19 only."
 */
export function contextPanelNoteText(handNumber) {
  return `This change applies to hand ${handNumber} only.`;
}

/**
 * The title of the confirmation of a delete (P08-P, M4-10-R17).
 * @param {number} handNumber - the number of the hand
 * @returns {string} for example "Delete hand 26?"
 */
export function deleteTitleText(handNumber) {
  return `Delete hand ${handNumber}?`;
}

function formatAmount(chips, bigBlind) {
  return `${formatChips(chips)} ${bigBlindsText(chips, bigBlind, '')}`;
}

function bigBlindsText(chips, bigBlind, sign) {
  const isKnown = Number.isFinite(bigBlind) && bigBlind > 0;
  return isKnown ? `(${sign}${formatBigBlinds(chips / bigBlind)}BB)` : UNKNOWN_BB_TEXT;
}

function signOf(chips) {
  if (chips > 0) {
    return '+';
  }
  return chips < 0 ? MINUS_SIGN : '';
}
