/**
 * The English text of the pages P01 (Account), P02 (Tournament list), and P03
 * (Tournament information), and the formats of their values. The text comes
 * from the tables of the texts below the new drafts P01-account-v2-1 and -2,
 * P02-tournament-list-v2-1 and -2, and P03-tournament-info-v2-1 to -5
 * ("Poker PRD Part 1", section 7.3). The messages that the drafts do not give
 * are the choice of the card POKER-30. All functions are pure.
 */
import { formatChipsWithBigBlinds } from './amount.js';
import { ANTE_TYPE } from './forced-bets.js';

export const ACCOUNT_TEXT = Object.freeze({
  TITLE: 'Account',
  APP_NAME: 'Poker APP',
  SIGN_UP: 'Sign up',
  SIGN_IN: 'Sign in',
  SIGN_IN_METHOD: 'Sign-in method',
  NICKNAME: 'Nickname',
  NICKNAME_PLACEHOLDER: 'Your name for friends',
  NICKNAME_RULE: '2 to 16 characters. Letters and digits.',
  PRIVACY_NOTICE: 'Privacy notice',
  HAVE_ACCOUNT: 'I have an account. Sign in',
  NO_ACCOUNT: 'No account? Sign up',
  SIGN_IN_FAILED: 'Sign-in failed',
  SIGN_IN_FAILED_LINE: 'Examine your sign-in details. Then try again.',
  NO_NETWORK: 'No network',
  NO_NETWORK_LINE: 'Sign-up and sign-in need a network.',
  PROFILE: 'Profile',
  EDIT: 'Edit',
  ABOUT: 'About',
  EDIT_NICKNAME: 'Edit nickname',
  NEW_NICKNAME: 'New nickname',
  CANCEL: 'Cancel',
  SAVE: 'Save',
  NICKNAME_TAKEN: 'This nickname is taken. Use a different one.',
  NICKNAME_NOT_VALID: 'This nickname does not obey the rule below.',
  NICKNAME_NO_NETWORK: 'No network. Your nickname did not change.',
  PRIVACY_PROTOTYPE: 'Prototype: the PRD gives no text for the privacy notice yet.',
});

export const LIST_TEXT = Object.freeze({
  TITLE: 'Tournaments',
  IN_PROGRESS: 'In progress',
  CONTINUE: 'Continue',
  SUMMARY: 'Summary',
  TOURNAMENTS: 'Tournaments',
  CASHES: 'Cashes',
  ITM: 'ITM%',
  FINAL_TABLE: 'FT%',
  WINNER: 'Winner%',
  BUY_IN_TOTAL: 'Buy-in total',
  PRIZE_TOTAL: 'Prize total',
  NET_RESULT: 'Net result',
  ROI: 'ROI',
  ALL_TOURNAMENTS: 'All tournaments',
  ENDED: 'Ended',
  UNKNOWN: 'Unknown',
  NEW_TOURNAMENT: '+ New tournament',
  NO_TOURNAMENTS: 'No tournaments',
  NO_TOURNAMENTS_LINE: 'Make a tournament when you are at the venue.',
  PERIOD: 'Period',
  DATE_RANGE: 'Date range',
  FROM: 'From',
  TO: 'To',
  APPLY: 'Apply',
  CLOSE: 'Close',
  NO_TOURNAMENTS_IN_PERIOD: 'No tournaments in this period',
  PERIOD_NOT_VALID: 'Examine the dates. The date in From must not be after the date in To.',
  SECOND_TITLE: 'A tournament is in progress',
  SECOND_LINE: 'Only one tournament can be in progress.',
  END_AND_NEW: 'End it and start a new one',
  CANCEL: 'Cancel',
  NOT_SYNCED: 'Not synced',
});

export const INFO_TEXT = Object.freeze({
  NEW_TOURNAMENT: 'New tournament',
  NAME: 'Name',
  DATE: 'Date',
  GAME: 'Game',
  CURRENCY: 'Currency',
  BUY_IN_OPTIONAL: 'Buy-in (optional)',
  STARTING_CHIPS_OPTIONAL: 'Starting chips (optional)',
  AMOUNT: 'Amount',
  START_CHIPS_PLACEHOLDER: 'For example 20,000',
  START_TOURNAMENT: 'Start tournament',
  EDIT: 'Edit',
  REVIEW: 'Review',
  AFTER_THE_END: 'after the end',
  HISTORY: 'History',
  BASIC_RECORD: 'Basic record',
  DATE_GAME: 'Date - Game',
  STATUS: 'Status',
  IN_PROGRESS: 'In progress',
  ENDED: 'Ended',
  START_TIME: 'Start time',
  ENTRIES: 'Entries',
  STARTING_CHIPS: 'Starting chips',
  ANTE_TYPE: 'Ante type',
  RESULT: 'Result',
  BUY_INS: 'Buy-ins',
  BUY_INS_AND_PRIZE: 'Buy-ins and prize',
  ADD_BUY_IN: '+ Add a Buy-in',
  PRIZE: 'Prize',
  FINANCIAL_SUMMARY: 'Financial summary',
  BUY_IN_TOTAL: 'Buy-in total',
  NET_RESULT: 'Net result',
  NOT_RECORDED: 'Not recorded',
  UNKNOWN: 'Unknown',
  END_TOURNAMENT: 'End tournament',
  DELETE_TOURNAMENT: 'Delete tournament',
  TOURNAMENT_REVIEW: 'Tournament review',
  RESULT_CARD: 'Result card',
  STAGE_REVIEW: 'Stage review',
  CONTINUE: 'Continue',
  OPEN_AGAIN: 'Open again',
  EDIT_TOURNAMENT: 'Edit tournament',
  CURRENCY_NOTE: 'A change of the currency does not convert the amounts.',
  BB_ANTE_NOTE: 'BB Ante: only the BB pays one Ante.',
  EACH_PLAYER_NOTE: 'Each player: each player at the table pays an Ante.',
  ANTE_CHANGE_NOTE: 'A change applies to the hands that start after it.',
  CANCEL: 'Cancel',
  SAVE: 'Save',
  CLOSE: 'Close',
  DELETE_THIS_BUY_IN: 'Delete this Buy-in',
  PRIZE_HINT: 'Type 0 if you got no prize.',
  END_NOTE: 'The clock and the quick input stop.',
  SKIP: 'Skip',
  PRIZE_AND_RESULT: 'Prize and result',
  DELETE_QUESTION: 'Delete this tournament?',
  CANNOT_RESTORE: 'You cannot restore them.',
  SHARE_LINKS_STOP: 'Share links of these hands will stop.',
  HAND_CARDS_STAY: 'Hand cards that you sent in chats will stay.',
  DELETE: 'Delete',
  RE_BUY: 'Re-buy',
  AMOUNT_NOT_VALID: 'Type an amount of 0 or more. The App did not save it.',
  DATE_NOT_VALID: 'Type a date, for example 2026-11-28.',
  START_CHIPS_NOT_VALID: 'Type a whole number of chips, for example 20000.',
  ONLY_ONE_IN_PROGRESS: 'Only one tournament can be in progress.',
});

/** The names of the two types of the Ante (M1-01-R20). */
const ANTE_TYPE_TEXT = Object.freeze({
  [ANTE_TYPE.BB_ANTE]: 'BB Ante',
  [ANTE_TYPE.EACH_PLAYER]: 'Each player',
});

const SEPARATOR = ' · ';
/** The separator of the drafts P03-J to P03-O. */
const PART_SEPARATOR = ' - ';
const RANGE_DASH = ' – ';
const UNKNOWN_VALUE = '—';

/**
 * Formats an amount of money with its currency (M1-02-R8).
 * @param {string} currency - the currency, for example "USD"
 * @param {number} amount - the amount
 * @returns {string} for example "USD 1,000"
 */
export function moneyText(currency, amount) {
  return `${currency} ${numberText(amount)}`;
}

/**
 * Formats a net result with its currency and its sign.
 * @param {string} currency - the currency
 * @param {number} net - the net result
 * @returns {string} for example "USD +1,400", "EUR -300", or "USD 0"
 */
export function netText(currency, net) {
  return `${currency} ${signOf(net)}${numberText(Math.abs(net))}`;
}

/**
 * Formats a whole percent (ITM%, FT%, Winner%). A value that is not known shows "—".
 * @param {number | null} percent - the percent
 * @returns {string} for example "23%"
 */
export function percentText(percent) {
  return percent === null ? UNKNOWN_VALUE : `${percent}%`;
}

/**
 * Formats a ROI with its sign and one decimal (M1-04-R5: "—" when it is not known).
 * @param {number | null} percent - the ROI in percent
 * @returns {string} for example "+18.5%" or "-100%"
 */
export function roiText(percent) {
  return percent === null ? UNKNOWN_VALUE : `${signOf(percent)}${String(Math.abs(percent))}%`;
}

/**
 * The header of the amounts of one currency.
 * @param {string} currency - the currency
 * @param {number} count - the number of tournaments
 * @returns {string} for example "USD · 12 tournaments"
 */
export function currencyHeaderText(currency, count) {
  return `${currency}${SEPARATOR}${countText(count, 'tournament')}`;
}

/**
 * The number of ended tournaments that the summary does not count (M1-04-R4).
 * @param {number} count - the number
 * @returns {string} for example "1 tournament not counted"
 */
export function notCountedText(count) {
  return `${countText(count, 'tournament')} not counted`;
}

/**
 * The number of hands on the card "In progress". It includes the hands that are not recorded (P2-Q48).
 * @param {number} count - the number
 * @returns {string} for example "27 hands"
 */
export function handCountText(count) {
  return countText(count, 'hand');
}

/**
 * The text of the selector of the period.
 * @param {{ from: string, to: string } | null} period - the period, or null for all tournaments
 * @returns {string} for example "All tournaments" or "2026-11-01 – 2026-11-30"
 */
export function periodText(period) {
  return period === null ? LIST_TEXT.ALL_TOURNAMENTS : `${period.from}${RANGE_DASH}${period.to}`;
}

/**
 * The line below the name of an ended tournament in the list of P02.
 * @param {string} currency - the currency
 * @param {number | null} buyInTotal - the Buy-in total, or null if no Buy-in is recorded
 * @param {number | null} prize - the prize, or null if it is not recorded
 * @returns {string} for example "Buy-in USD 500 · Prize not recorded"
 */
export function endedRowDetailText(currency, buyInTotal, prize) {
  const buyIn = buyInTotal === null ? 'Buy-in not recorded' : `Buy-in ${moneyText(currency, buyInTotal)}`;
  const prizeText = prize === null ? 'Prize not recorded' : `Prize ${moneyText(currency, prize)}`;
  return `${buyIn}${SEPARATOR}${prizeText}`;
}

/**
 * The line of the card "In progress": the game, the Level, and the blinds.
 * @param {string} game - the game
 * @param {string | null} level - the Level, or null if the clock is not synced
 * @param {string | null} blinds - the blinds text, or null
 * @returns {string} for example "NLH MTT · L5 · 200/400/400"
 */
export function inProgressDetailText(game, level, blinds) {
  return level === null ? `${game}${SEPARATOR}${LIST_TEXT.NOT_SYNCED}` : [game, level, blinds].join(SEPARATOR);
}

/**
 * The question of P02-F for the tournament in progress.
 * @param {string} name - the name of the tournament in progress
 * @returns {string} for example "End “2026-11-28 MTT NLH”?"
 */
export function endQuestionText(name) {
  return `End “${name}”?`;
}

/**
 * The label of a Buy-in row (P03-L).
 * @param {number} index - the index of the Buy-in
 * @param {string} time - the time of the record
 * @returns {string} for example "Buy-in 1 - 14:02"
 */
export function buyInRowText(index, time) {
  return `${buyInTitleText(index)}${PART_SEPARATOR}${time}`;
}

/**
 * The title of the panel of a Buy-in (P03-D).
 * @param {number} index - the index of the Buy-in
 * @returns {string} for example "Buy-in 2"
 */
export function buyInTitleText(index) {
  return `Buy-in ${index + 1}`;
}

/**
 * The time of the record of a Buy-in (P03-D).
 * @param {string} time - the time
 * @returns {string} for example "Recorded at 16:10"
 */
export function recordedAtText(time) {
  return `Recorded at ${time}`;
}

/**
 * A label of an amount with the currency of the tournament (P03-D, P03-F, P03-I).
 * @param {string} label - "Amount" or "Prize"
 * @param {string} currency - the currency
 * @returns {string} for example "Amount (USD)"
 */
export function withCurrencyText(label, currency) {
  return `${label} (${currency})`;
}

/**
 * The date and the game of the basic record.
 * @param {string} date - the date
 * @param {string} game - the game
 * @returns {string} for example "2026-11-28 - NLH MTT"
 */
export function dateGameText(date, game) {
  return `${date}${PART_SEPARATOR}${game}`;
}

/**
 * The name of a type of the Ante.
 * @param {string} anteType - an ANTE_TYPE value
 * @returns {string} "BB Ante" or "Each player"
 */
export function anteTypeText(anteType) {
  return ANTE_TYPE_TEXT[anteType];
}

/**
 * The default stage of the stage review on the row "Stage review" of P03 (M1-01-R18).
 * @param {string | null} levelId - the first Level of the stage, or null if it is not known
 * @returns {string} for example "L4 to now", or "" with no Level
 */
export function stageToNowText(levelId) {
  return levelId === null ? '' : `${levelId} to now`;
}

/**
 * The starting chips with the number of BB of the first Level (main page, section 9.5).
 * @param {number | null} chips - the starting chips, or null if not recorded
 * @param {number | null} bigBlind - the BB of the first Level
 * @returns {string} for example "20,000 (200BB)" or "Not recorded"
 */
export function startChipsText(chips, bigBlind) {
  return chips === null ? INFO_TEXT.NOT_RECORDED : formatChipsWithBigBlinds(chips, bigBlind);
}

/**
 * The first line of the confirmation of the delete (M1-01-R14).
 * @param {number} hands - the number of hands
 * @returns {string} for example "This deletes the tournament and its 87 hands."
 */
export function deleteHandsText(hands) {
  return `This deletes the tournament and its ${countText(hands, 'hand')}.`;
}

/**
 * Formats a typed number again for a box, with thousands separators.
 * @param {number | null} value - the number, or null
 * @returns {string} for example "20,000", or "" for null
 */
export function numberInputText(value) {
  return value === null ? '' : numberText(value);
}

function numberText(value) {
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function countText(count, noun) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function signOf(value) {
  if (value > 0) {
    return '+';
  }
  return value < 0 ? '-' : '';
}
