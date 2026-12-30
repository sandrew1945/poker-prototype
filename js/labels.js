/**
 * The English text of the quick input page (P06), and the texts of a record and its context that other pages use. The
 * text of P06 comes from the tables of the texts below the drafts P06-quick-input-v2-1 to -6 ("Poker PRD Part 2",
 * section 4.4, card POKER-61). The text of the strips is in quick-strip.js. All functions are pure.
 */
import { formatBlinds, formatChipsWithBigBlinds } from './amount.js';
import { heroKeyId } from './keyboard.js';
import { shortPositionName } from './positions.js';
import { clockTimeText } from './structure.js';
import { handStatusText, notRecordedText } from './hand-status-labels.js';
import { isNotRecorded } from './tournament.js';

export const QUICK_INPUT_TEXT = Object.freeze({
  DRAFT: 'Draft',
  ADDED_LATER: 'Added later',
  PENDING: 'Pending',
  SAVED: 'Saved',
  NO_HANDS: 'No hands yet',
  TAGS: 'Tags',
  TAGS_NOTE: 'Your input stays. Nothing is saved yet.',
  FOLD_NOT_RECORDED: 'not recorded',
  FOLD_WITH_TEXT: 'save as a fold',
});

const SEPARATOR = ' · ';
/** The new drafts of P06 have a hyphen between the parts of a line (layouts L1 to L13). */
const PART_SEPARATOR = ' - ';
const TO_CALIBRATE_MARK = ' ?';
const DEFAULT_PLAYER_COUNT = 9;
const UNKNOWN = Object.freeze({
  LEVEL: 'Level unknown',
  BLINDS: 'Blinds unknown',
  POSITION: 'Position unknown',
  PLAYERS: 'Players unknown',
  CHIPS: 'Chips unknown',
});

/** The clock time of a time stamp, for example "14:41". It is in structure.js with the other clock times. */
export { clockTimeText };

/**
 * The parts of a context: Level, blinds, position, and chips. An unknown value
 * shows as "unknown" (M4-08-R4). The chips show the BB number (M5-02-R11).
 * @param {{ level: string | null, blinds: object | null, heroPosition: string | null,
 *   isPositionToCalibrate?: boolean }} context - the context
 * @param {number | null} chips - the start chips of the hand (chip-balance.js), or null if they are not known
 * @returns {string[]} for example ["L5", "200/400/400", "CO", "24,000 (60BB)"]
 */
export function contextParts(context, chips) {
  return [
    context.level ?? UNKNOWN.LEVEL,
    context.blinds ? formatBlinds(context.blinds) : UNKNOWN.BLINDS,
    positionText(context.heroPosition, Boolean(context.isPositionToCalibrate)),
    chipsText(chips, context.blinds ? context.blinds.bigBlind : null),
  ];
}

/**
 * The text of a record: its text, or the status of a hand that is not recorded (M4-04-R16).
 * @param {object} record - the record
 * @param {object} settlement - the settlement of the hand (settlement.js)
 * @returns {string} for example "Lose -2BB - not recorded", "72o f", or "AKo r2bb BB c"
 */
export function recordDescription(record, settlement) {
  return isNotRecorded(record) ? notRecordedText(settlement, bigBlindOf(record)) : record.text;
}

/**
 * The texts of one row of the list of the hands for a missed hand ("After hand" on P09-J).
 * @param {object} record - the record
 * @param {object} settlement - the settlement of the hand
 * @returns {{ head: string, main: string }} for example "#12 · 15:20 · L3" and "Fold - not recorded"
 */
export function pickerRecordText(record, settlement) {
  const level = record.context.level ?? UNKNOWN.LEVEL;
  return {
    head: `#${record.handNumber}${SEPARATOR}${record.context.time}${SEPARATOR}${level}`,
    main: recordDescription(record, settlement),
  };
}

/**
 * The title of the current hand and of a hand of the history (P07-C4).
 * @param {number} handNumber - the display number
 * @returns {string} for example "HAND 28"
 */
export function handTitleText(handNumber) {
  return `HAND ${handNumber}`;
}

/**
 * The title of a missed hand (P06-Y).
 * @param {number} handNumber - the display number that the hand gets
 * @returns {string} for example "New hand 13"
 */
export function newHandTitleText(handNumber) {
  return `New hand ${handNumber}`;
}

/**
 * The context line of the current hand (P07-C4, M4-08-R8). The Level and the blinds show only when they are not those
 * of the status bar. A position that is not known has no number of players (draft P06-R).
 * @param {object} context - the context of the hand
 * @param {{ chips: number | null, showsLevel: boolean }} options - the chips of Hero, and true to show the Level
 * @returns {string} for example "CO - 9 players - 24,400 (61BB)"
 */
export function currentContextText(context, { chips, showsLevel }) {
  const [level, blinds, position, chipsPart] = contextParts(context, chips);
  const levelParts = showsLevel ? [level, blinds] : [];
  const playerParts = context.heroPosition === null ? [] : [playersText(context.playerCount)];
  return [...levelParts, position, ...playerParts, chipsPart].join(PART_SEPARATOR);
}

/**
 * The parts of the context of a recorded hand (P06-X, P08-R).
 * @param {object} context - the context of the hand
 * @returns {{ time: string, level: string, blinds: string, position: string, players: string }} for example "16:05",
 *   "L5", "200/400/400", "MP2", and "9 players"
 */
export function recordContextParts(context) {
  const [level, blinds] = contextParts(context, null);
  const position = context.heroPosition === null
    ? UNKNOWN.POSITION
    : `${positionOptionName(context.heroPosition, context.playerCount)}${context.isPositionToCalibrate ? TO_CALIBRATE_MARK : ''}`;
  return { time: context.time, level, blinds, position, players: playersText(context.playerCount) };
}

/**
 * The context line of a hand of the history (P06-X). A completion does not change it (M4-10-R7).
 * @param {object} context - the context of the hand
 * @returns {string} for example "16:05 - L5 - 200/400/400 - MP2 - 9 players"
 */
export function recordContextText(context) {
  const { time, level, blinds, position, players } = recordContextParts(context);
  return [time, level, blinds, position, players].join(PART_SEPARATOR);
}

/**
 * The context line of a missed hand (P06-Y). The Level and the blinds come from the record before the hand, thus the
 * page highlights them (M4-10-R16).
 * @param {object} context - the context of the hand
 * @param {number} afterHandNumber - the display number of the record before the hand
 * @returns {{ text: string, unsureText: string }} for example "Past hand, after #12 -" and "L3 - 100/200/200"
 */
export function pastHandContextTexts(context, afterHandNumber) {
  const [level, blinds] = contextParts(context, null);
  return { text: `Past hand, after #${afterHandNumber} -`, unsureText: [level, blinds].join(PART_SEPARATOR) };
}

/**
 * The texts of the last-hand strip (P06-C10, M4-04-R6). A settled hand shows its status, and a hand that waits shows the
 * start of its text.
 * @param {object} record - the last hand
 * @param {object} settlement - the settlement of the hand (settlement.js)
 * @returns {{ title: string, detail: string }} for example "#26 Win +3BB" and "AKo r2bb BB c / K72 b1k BB f", or
 *   "#26 AKo r2bb BB c / K72 b1k BB f" and "Saved"
 */
export function lastHandTexts(record, settlement) {
  const number = `#${record.handNumber}`;
  if (isNotRecorded(record)) {
    return { title: `${number} ${recordDescription(record, settlement)}`, detail: '' };
  }
  if (settlement.net === null) {
    return { title: `${number} ${record.text}`, detail: QUICK_INPUT_TEXT.SAVED };
  }
  return { title: `${number} ${handStatusText(settlement, bigBlindOf(record))}`, detail: record.text };
}

/**
 * The title of the card keys (P06-C19).
 * @param {object} record - the last hand
 * @returns {string} for example "#27 cards: 72o", or "#27 cards:" before the first key
 */
export function cardKeysTitleText(record) {
  return `#${record.handNumber} cards: ${record.holeCards ?? ''}`.trimEnd();
}

/**
 * The entry of the history (P06-C12).
 * @param {number} handCount - the number of all the hands
 * @returns {string} for example "History 27"
 */
export function historyText(handCount) {
  return `History ${handCount}`;
}

/**
 * The control "Tags" (P06-C20).
 * @param {number} tagCount - the number of the selected tags
 * @returns {string} for example "Tags" or "Tags 2"
 */
export function tagsButtonText(tagCount) {
  return tagCount > 0 ? `${QUICK_INPUT_TEXT.TAGS} ${tagCount}` : QUICK_INPUT_TEXT.TAGS;
}

/**
 * The title of the tag panel (P06-C21).
 * @param {number} handNumber - the display number of the hand
 * @returns {string} for example "Tags - hand 28"
 */
export function tagPanelTitleText(handNumber) {
  return `${QUICK_INPUT_TEXT.TAGS}${PART_SEPARATOR}hand ${handNumber}`;
}

function bigBlindOf(record) {
  return record.context.blinds ? record.context.blinds.bigBlind : null;
}

/** The positions UTG+1 to UTG+3 show as "MP" (Part 1, section 4.3, P1-C17). */
function positionText(position, isToCalibrate) {
  if (position === null) {
    return UNKNOWN.POSITION;
  }
  return `${shortPositionName(position)}${isToCalibrate ? TO_CALIBRATE_MARK : ''}`;
}

/**
 * Gives the name of a position with MP1 to MP3, as the position keys show it (drafts P06-X, P15-R).
 * @param {string} heroPosition - the position of Hero, for example "UTG+2"
 * @param {number | null | undefined} playerCount - the number of players of the hand (default: 9)
 * @returns {string} for example "MP2"
 */
export function positionOptionName(heroPosition, playerCount) {
  return heroKeyId(heroPosition, playerCount ?? DEFAULT_PLAYER_COUNT) ?? shortPositionName(heroPosition);
}

function playersText(playerCount) {
  return playerCount === null || playerCount === undefined ? UNKNOWN.PLAYERS : `${playerCount} players`;
}

function chipsText(chips, bigBlind) {
  return chips === null ? UNKNOWN.CHIPS : formatChipsWithBigBlinds(chips, bigBlind);
}
