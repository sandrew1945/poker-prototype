/**
 * The English text of the page P08 (Hand detail). The texts come from the
 * tables of the texts below the drafts P08-hand-detail-v2-1 to -10 ("Poker PRD
 * Part 2", section 4.4). A few texts of the prototype are not in the drafts:
 * they are marked "prototype" below. All functions are pure.
 */
import { formatBigBlinds, formatChips } from './amount.js';
import { ACTION_TYPE, MISSING_ITEM, OUTCOME, STREET } from './hand-record.js';

const SEPARATOR = ' · ';
/** The new drafts of P08 have a hyphen between the parts of a line (layouts L5 to L7). */
const PART_SEPARATOR = ' - ';
/** The title of the pop-up shows the start of the text (M6-01-R23). */
const TITLE_TEXT_LENGTH = 16;
const MINUS_SIGN = '−';
const UNKNOWN_BB_TEXT = '(—)';

export const DETAIL_TEXT = Object.freeze({
  EDIT: 'Edit',
  EDIT_CONTEXT: 'Edit context',
  START_CHIPS: 'Start chips',
  NOT_KNOWN: '—',
  TAGS: 'Tags',
  /** Prototype: P06-K says "Nothing is saved yet". P08 saves each tag at once (M4-10-R3). */
  TAGS_NOTE: 'The App saves each change at once.',
  YOUR_TEXT: 'Your text',
  DRAFT: 'Draft',
  ADDED_LATER: 'Added later',
  CHECK_THIS: 'Check this',
  UNKNOWN: 'Unknown',
  HERO_FOLDED: 'Hero folded',
  SHOWDOWN: 'Showdown',
  SYSTEM_DECISION: 'System decision',
  /** The label of the net on the hand cards (P14, P15). P08 has the block "Chips". */
  ACTUAL_RESULT: 'Actual result',
  POT_WON: 'Pot won',
  BET_NOT_CALLED: 'Bet not called',
  TOTAL_PAID_IN: 'Total paid in',
  NET: 'Net',
  PENDING: 'Pending',
  SMALL_BLIND_PAID: 'Small blind paid',
  /** Prototype: the forced bets of the BB, and of each player with an Ante, while the hand is pending (P2-Q54). */
  BIG_BLIND_PAID: 'Big blind paid',
  ANTE_PAID: 'Ante paid',
  YOUR_RESULT: 'Your result',
  NEEDS_YOUR_CHECK: 'Needs your check',
  TYPE_NET_RESULT: 'Type your net result',
  SAVE: 'Save',
  DIFFERS: 'Differs from the system decision',
  RESULT: 'Result',
  MISSING_ITEMS: 'Missing items',
  STOP_COMPLETING: 'Stop completing',
  ADD: '+ Add',
  /** Prototype: the row of the players that the player added with "+ Add". */
  STILL_IN_THE_HAND: 'Still in the hand',
  AMOUNT_UNKNOWN: 'amount unknown',
  COMPLETE: 'Complete',
  EDIT_TEXT: 'Edit text',
  DELETE: 'Delete',
  AI_REVIEW: 'AI review',
  SEND_TO_FRIEND: 'Send to friend',
  SHARE_OUTSIDE: 'Share outside',
  NO_RECORD_TO_SHARE: 'No record to share',
  SAVE_HAND_FIRST: 'Save this hand first',
  HERO_NOT_IN: 'AI review needs a hand that you played.',
  AI_REVIEW_NEEDS_ITEMS: 'AI review needs these items.',
  CARD_SHOWS_UNKNOWN: 'The card shows these items as "Unknown".',
  ADD_NOW: 'Add now',
  SHARE_ANYWAY: 'Share anyway',
  NO_NETWORK: 'No network. The parse starts when the network is back.',
  WRITE_NEXT_HAND: 'You can write the next hand now.',
  PARSE_FAILED: 'Parse failed',
  TRIES_AGAIN: 'The App tries again later.',
  RETRY: 'Retry',
  /** Prototype: the line of a hand with network whose text has no standard record (card POKER-28). */
  NO_PARSE_IN_PROTOTYPE: 'The prototype has no parse for this text.',
  STREETS_AFTER_PARSE: 'The streets show after the parse',
  SELECT_READING: 'Select the correct reading',
  /** Prototype: the panel of an action whose player is not sure (P08-AC gives no draft of it). */
  SELECT_PLAYER: 'Select the correct player',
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
  PLAYERS: 'Players',
  EMPTY: 'Empty',
  CAN_BE_EMPTY: 'You can leave it empty.',
  THIS_HAND_ONLY: 'This hand only',
  LATER_HANDS_TOO: 'This hand and the start chips of later hands',
  NET_RESULT: 'Net result',
  /** Prototype: the source of start chips that the player typed, and of start chips with no balance before them. */
  START_CHIPS_TYPED: 'You typed this value.',
  START_CHIPS_LEFT_EMPTY: 'You left this value empty.',
  START_CHIPS_NO_BASIS: 'No chip count before this hand.',
  POSITION: 'Position',
  CANCEL: 'Cancel',
  CLOSE: 'Close',
  DELETE_LINES: Object.freeze([
    'You cannot get this record back.',
    'The share links of this hand stop.',
    'Hand cards in chats stay.',
  ]),
  /** Prototype: the messages of a value that is not valid. */
  AMOUNT_ERROR: 'Type an amount in numbers, for example 1250.',
  CONTEXT_ERROR: 'Type the Level as L and a number, for example L5, 2 to 10 players, and the other values in numbers.',
  NET_ERROR: 'Type the net result in whole chips, for example -1000.',
});

/** The values of the four states of the header (M4-11-R17). */
export const HAND_STATE_TEXT = Object.freeze({
  RECORD: 'Record',
  PARSE: 'Parse',
  HERO: 'Hero',
  CHIPS: 'Chips',
  SAVED: 'Saved',
  DRAFT: 'Draft',
  NOT_RECORDED: 'Not recorded',
  DONE: 'Done',
  PENDING: 'Pending',
  FAILED: 'Failed',
  NO_TEXT: '—',
  IN_TO_END: 'In to end',
  FOLDED: 'Folded',
  NOT_IN: 'Not in',
  UNKNOWN: 'Unknown',
  SETTLED: 'Settled',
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
  [MISSING_ITEM.OPPONENTS]: 'Opponents still in the hand',
  [MISSING_ITEM.RESULT]: 'Result: win / lose / split',
});

const OUTCOME_LABELS = Object.freeze({ [OUTCOME.WON]: 'Win', [OUTCOME.LOST]: 'Lose', [OUTCOME.SPLIT]: 'Split pot' });
const OUTCOME_TEXTS = Object.freeze({ [OUTCOME.WON]: 'Hero won', [OUTCOME.LOST]: 'Hero lost', [OUTCOME.SPLIT]: 'Split pot' });

const SHOWDOWN_MARKS = Object.freeze({ winner: 'Winner', tie: 'Tie', '1st': '1st', '2nd': '2nd', '3rd': '3rd' });

const SEMANTIC = Object.freeze({ TOTAL_BET: 'total bet', ADDED: 'added' });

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
 * @param {number} afterHandNumber - the display number of the record before the past hand
 * @returns {string} for example "Added 16:17 - after hand 12"
 */
export function pastHandAddedText(savedAt, afterHandNumber) {
  return `Added ${savedAt}${PART_SEPARATOR}after hand ${afterHandNumber}`;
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
 * @returns {string} for example "Result: win / lose / split"
 */
export function missingItemText(item) {
  return MISSING_ITEM_LABELS[item];
}

/**
 * The text of a value of the result (P08-W, P08-Z).
 * @param {string} outcome - an OUTCOME value
 * @returns {string} "Win", "Lose", or "Split pot"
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
 * The title of the panel of the result (P08-Z).
 * @param {number} handNumber - the number of the hand
 * @returns {string} for example "Hand 26: result"
 */
export function resultPanelTitleText(handNumber) {
  return `Hand ${handNumber}: result`;
}

/**
 * The title of the pop-up for the missing information (M6-01-R23, L6).
 * @param {number} handNumber - the number of the hand
 * @param {string} text - the text of the hand
 * @returns {string} for example "Missing information - hand 22 (QQ ai)"; a long text has only its start
 */
export function missingInformationTitleText(handNumber, text) {
  const start = text.length > TITLE_TEXT_LENGTH ? `${text.slice(0, TITLE_TEXT_LENGTH).trimEnd()}…` : text;
  return `Missing information - hand ${handNumber} (${start})`;
}

/**
 * The source of the start chips (M4-08-R11), when they come from the balance.
 * @param {number} handNumber - the last hand of the balance
 * @returns {string} for example "From: balance after hand 25"
 */
export function balanceSourceText(handNumber) {
  return `From: balance after hand ${handNumber}`;
}

/**
 * The source of the start chips, when a chip snapshot is directly before the hand. The text is of the prototype.
 * @param {{ time: string | null, isStartingChips?: boolean }} snapshot - the snapshot
 * @returns {string} for example "From: chip snapshot at 16:08" or "From: starting chips of the tournament"
 */
export function snapshotSourceText(snapshot) {
  if (snapshot.isStartingChips) {
    return 'From: starting chips of the tournament';
  }
  return snapshot.time ? `From: chip snapshot at ${snapshot.time}` : 'From: chip snapshot';
}

/**
 * The reason of empty start chips: earlier hands wait for their settlement (P08-Y).
 * @param {number[]} handNumbers - the numbers of these hands
 * @returns {string} for example "Hand 26 is pending." or "Hands 20 and 22 are pending."
 */
export function pendingHandsText(handNumbers) {
  if (handNumbers.length === 1) {
    return `Hand ${handNumbers[0]} is pending.`;
  }
  return `Hands ${handNumbers.slice(0, -1).join(', ')} and ${handNumbers.at(-1)} are pending.`;
}

/**
 * The state "Chips" of a hand that waits for its settlement (M4-11-R17, M5-05-R6).
 * @param {string[]} missing - the data that the settlement waits for (settlement.js)
 * @returns {string} for example "Pending: result" or "Pending: parse"
 */
export function pendingChipsText(missing) {
  const item = missing.includes(MISSING_ITEM.RESULT) ? MISSING_ITEM.RESULT : missing[0];
  return `${HAND_STATE_TEXT.PENDING}: ${item}`;
}

/**
 * The line of a pending hand with no missing item: the player can give the data or the net result (M4-12-R18).
 * @param {string[]} missing - the data that the settlement waits for
 * @returns {string} for example "The App needs: amount. You can also type the net result with \"Edit\"."
 */
export function neededDataText(missing) {
  return `The App needs: ${missing.join(', ')}. You can also type the net result with "Edit".`;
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
