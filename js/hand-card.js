/**
 * The hand card (M7-03, M7-04): the structured card of one hand that is
 * over, with the context of the tournament. The chat (P14) shows it, and the
 * cards for P15 (Hand card and share) and P17 (read-only share page) use it.
 *
 * A card is a copy of the hand at the time of the send (M7-03-R9): a later
 * change of the record does not change it. Shape of a card:
 * - handNumber: the number of the hand, or null (a card of a friend).
 * - source: { tournamentId, handNumber } of an own card, or null. "View full
 *   record" opens P08 of this record while it exists (M7-04-R8).
 * - tournamentName: the name of the tournament, or null when the player hid
 *   the field "Tournament name and date" (M7-04-R6, M7-07-R6).
 * - context: { level, blinds, heroPosition, playerCount, chips } of the hand.
 * - stage: { counts, milestones } (M7-03-R13), or null when no data are known.
 *   counts: the values of the last clock sync before the hand, or null.
 *   milestones: STAGE_MILESTONE values.
 * - isDraft: the hand was a Draft (M7-03-R5).
 * - isParsing: the hand waits for the parse; the card has only the context (M7-03-R11). After the parse, a card that waits
 *   in a chat gets the content of the hand (parsedHandCard).
 * - record: the standard record with the changes of the player (hand-record.js,
 *   resolveStandardRecord), or null while the hand waits for the parse. "status" is the HAND_STATUS of the settlement
 *   (M7-03-R2), or null for a hand that Hero did not play (M7-03-R17) and for a hidden result.
 * - notes: the notes of the player for the hand, or null (M7-03-R12).
 * - A card of a share (P15) also has shownFields, the shown fields of the share,
 *   and sharedBy, the nickname of the player or null (share-fields.js). A hidden
 *   field has no value in the card (M7-07-R6).
 *
 * All functions are pure.
 */
import { startChipsOf } from './chip-balance.js';
import { deepCopy, isObject } from './data-utils.js';
import { STAGE_MILESTONE } from './hand-card-labels.js';
import { isValidShownFields, withShownFields } from './share-fields.js';
import { resolveStandardRecord, standardRecordOf } from './hand-record.js';
import { milestonesOf } from './milestones.js';
import { parsedRecord } from './record-facts.js';
import { settledRecordOf } from './settled-record.js';
import { HAND_STATUS, isWaitingForParse, settleRecord, statusOfNet } from './settlement.js';
import { clockTimeText, minutesFromStart, minutesOf } from './structure.js';
import { findRecord } from './tournament.js';

/** The number of records in the list "Recent hands" (P14-D). */
export const RECENT_HANDS_COUNT = 10;

const CLOCK_TIME_PATTERN = /^\d{2}:\d{2}$/;

/**
 * Tells if the player can share a record (M7-03-R10): a record with content.
 * A hand that is not recorded cannot be shared.
 * @param {object} record - the record
 * @returns {boolean} true if the record has a text
 */
export function isShareableRecord(record) {
  return typeof record.text === 'string' && record.text.trim() !== '';
}

/**
 * Tells if Hero played a hand (O11). Before the parse, the App does not know it, and the hand counts as a hand of Hero.
 * @param {object} record - the record
 * @returns {boolean} false for a hand that the player recorded and that Hero did not play (M7-03-R17)
 */
export function isHeroInHand(record) {
  return isWaitingForParse(record) || standardRecordOf(record)?.isHeroIn !== false;
}

/**
 * Gives the records for the list "Recent hands" of P14-D (M7-04-R10): the
 * records that the player can share, the newest first.
 * @param {object | null} tournament - the tournament of the records
 * @param {number} [count] - the maximum number of records
 * @returns {object[]} the records
 */
export function recentShareableRecords(tournament, count = RECENT_HANDS_COUNT) {
  if (!tournament) {
    return [];
  }
  return tournament.records.filter(isShareableRecord).reverse().slice(0, count);
}

/**
 * Makes the card of a record: a copy of the hand now (M7-03-R1, R9). The card
 * gets all its content from the record and from the tournament (M7-03-R1, §22).
 * @param {object} record - the record of the tournament
 * @param {object} tournament - the tournament of the record
 * @param {{ isTournamentNameShown?: boolean, startChips?: number | null }} [options] - false hides the field
 *   "Tournament name and date"; the start chips of the hand (default: the balance before the hand)
 * @returns {object} the card
 * @throws {RangeError} if the record has no content (M7-03-R10)
 */
export function handCardFromRecord(record, tournament, { isTournamentNameShown = true, startChips = startChipsOf(tournament, record.id) } = {}) {
  if (!isShareableRecord(record)) {
    throw new RangeError(`The record ${record.handNumber} has no content to share.`);
  }
  const settlement = settleRecord(record, { startChips });
  const settled = settledRecordOf(record, settlement);
  const isHeroIn = settled === null || settled.isHeroIn;
  const { context } = record;
  return {
    // The card keeps the display number of the send. The internal number finds the record later (M4-10-R19).
    handNumber: record.handNumber,
    source: { tournamentId: tournament.id, recordId: record.id },
    tournamentName: isTournamentNameShown ? tournament.name : null,
    context: {
      level: context.level ?? null,
      blinds: context.blinds ? { ...context.blinds } : null,
      // A hand that Hero did not play has no position, no start chips, and no status of Hero (M7-03-R17).
      heroPosition: isHeroIn ? context.heroPosition ?? null : null,
      // The player can change the number of players of one hand on P08 (M4-08-R7).
      playerCount: context.playerCount ?? tournament.playerCount ?? null,
      chips: isHeroIn ? startChips : null,
    },
    stage: handCardStage(record, tournament),
    isDraft: Boolean(record.isDraft),
    isParsing: settled === null,
    record: settled ? withStatusOfDecision({ ...settled, status: isHeroIn ? settlement.status : null }) : null,
    notes: typeof record.notes === 'string' && record.notes.trim() !== '' ? record.notes : null,
  };
}

/**
 * Makes the card of a share (P15): a copy of the hand now with only the shown fields (M7-03-R9, M7-07-R6).
 * @param {object} record - the record of the tournament
 * @param {object} tournament - the tournament of the record
 * @param {string[]} fields - the shown fields (share-fields.js)
 * @param {{ nickname?: string | null }} [options] - the nickname of the player, for the field "My nickname"
 * @returns {object} the card
 * @throws {RangeError} if the record has no content (M7-03-R10)
 */
export function shareCardFromRecord(record, tournament, fields, options = {}) {
  return withShownFields(handCardFromRecord(record, tournament), fields, options);
}

/**
 * Gives a card that the player sent before the parse the content of its hand after the parse (M7-03-R11, A14). The text, the
 * number, the context, and the shown fields stay those of the send (M7-03-R9).
 * @param {object} card - the card of a share (P15) that waits for the parse
 * @param {string} text - the text of the hand at the send
 * @param {object | null} tournament - the tournament of the session
 * @returns {object} the card with its content; the same card while the hand has no parse, or if it has no record
 */
export function parsedHandCard(card, text, tournament) {
  const record = ownRecordOf(card, tournament);
  if (!record) {
    return card;
  }
  const parsed = shareCardFromRecord(recordOfSend(record, text), tournament, card.shownFields);
  if (parsed.isParsing) {
    return card;
  }
  // Before the parse, the App did not know that Hero did not play the hand (M7-03-R17).
  const context = parsed.record.isHeroIn ? card.context : { ...card.context, heroPosition: null, chips: null };
  return { ...card, context, isDraft: parsed.isDraft, isParsing: false, record: parsed.record };
}

/** The record with the text of the send. After a change of the text, the changes of the player are for the new text. */
function recordOfSend(record, text) {
  return record.text === text
    ? record
    : parsedRecord({ ...record, text, edits: null, isToParse: true, isParseFailed: false });
}

/**
 * Makes the card of a hand of a friend from the sample data (M7-04-R7). On this card, "Hero" is the friend.
 * @param {{ tournamentName: string, context: object, stage: object | null, standard: object }} sample - the sample hand
 * @returns {object} the card
 */
export function friendHandCard(sample) {
  return {
    handNumber: null,
    source: null,
    tournamentName: sample.tournamentName ?? null,
    context: deepCopy(sample.context),
    stage: sample.stage ? deepCopy(sample.stage) : null,
    isDraft: false,
    isParsing: false,
    record: friendRecord(sample.standard),
    notes: null,
  };
}

/** The record of a hand of a friend. The sample data give the net result, which gives the status. */
function friendRecord(standard) {
  const resolved = resolveStandardRecord(standard, { edits: null });
  const net = resolved.actual ? resolved.actual.net : null;
  return { ...resolved, status: net === null ? HAND_STATUS.PENDING : statusOfNet(net) };
}

/**
 * The stage of a hand (M7-03-R13): the values of the last clock sync before
 * the hand, and the hand before or after the close of the registration and
 * ITM, when their times are known. An item with no data does not show; the
 * card never shows "Unknown" for the stage and never guesses a value.
 * @param {object} record - the record
 * @param {object} tournament - the tournament
 * @returns {{ counts: object | null, milestones: string[] } | null} the stage, or null when no item is known
 */
export function handCardStage(record, tournament) {
  if (!isClockTime(record.context.time)) {
    return null;
  }
  const orderOf = timeOrder(tournament.startTime);
  const handOrder = orderOf(record.context.time);
  const counts = syncBefore(tournament.clockStats, handOrder, orderOf);
  const milestones = milestonesOf(tournament);
  const isBefore = (time) => (isClockTime(time) ? handOrder < orderOf(time) : null);
  const items = [
    milestoneItem(isBefore(milestones.registrationClosedAt), STAGE_MILESTONE.BEFORE_REGISTRATION, STAGE_MILESTONE.AFTER_REGISTRATION),
    milestoneItem(isBefore(milestones.inTheMoneyAt), STAGE_MILESTONE.BEFORE_ITM, STAGE_MILESTONE.AFTER_ITM),
  ].filter((item) => item !== null);
  return counts || items.length > 0 ? { counts, milestones: items } : null;
}

/**
 * Gives the record of an own card while it exists in the tournament (M7-04-R8, M7-03-R14).
 * @param {object} card - the card
 * @param {object | null} tournament - the tournament of the session
 * @returns {object | null} the record, or null for a card of a friend or a record that the player deleted
 */
export function ownRecordOf(card, tournament) {
  if (!card.source || !tournament || tournament.id !== card.source.tournamentId) {
    return null;
  }
  return findRecord(tournament, card.source.recordId);
}

/**
 * Makes sure that a card from the browser storage has the expected shape. The storage is not trusted.
 * @param {unknown} value - the value
 * @returns {boolean} true if the card can be used
 */
export function isValidHandCard(value) {
  if (!isObject(value) || !isObject(value.context) || typeof value.isParsing !== 'boolean') {
    return false;
  }
  if (value.handNumber !== null && !Number.isInteger(value.handNumber)) {
    return false;
  }
  if (value.tournamentName !== null && typeof value.tournamentName !== 'string') {
    return false;
  }
  if (value.source !== null && !(isObject(value.source) && Number.isInteger(value.source.recordId))) {
    return false;
  }
  if (!isOptionalText(value.notes) || !isOptionalText(value.sharedBy)) {
    return false;
  }
  if (value.shownFields !== undefined && !isValidShownFields(value.shownFields)) {
    return false;
  }
  const isRecordValid = value.record === null || isValidCardRecord(value.record);
  return isRecordValid && (value.isParsing ? value.record === null : value.record !== null);
}

/**
 * The card shows the system decision of a showdown (P15-D, P17-C). When the player gave a different result (M4-12-R10), the
 * status and the chip change of that result do not agree with the decision, so the card has none of them.
 */
function withStatusOfDecision(settled) {
  const decisionOutcome = settled.showdown ? settled.showdown.decision.outcome : null;
  const differs = Boolean(decisionOutcome && settled.playerResult && settled.playerResult !== decisionOutcome);
  return differs ? { ...settled, actual: null, status: null } : settled;
}

/** The item of a milestone: before it, after it, or null when its time is not known ("isBefore" is null). */
function milestoneItem(isBefore, before, after) {
  if (isBefore === null) {
    return null;
  }
  return isBefore ? before : after;
}

/**
 * Gives the function that puts a clock time in order. A clock time has no date: a time before the start of the tournament
 * is a time after midnight. With no known start, the order is the order of the day.
 */
function timeOrder(startTime) {
  return isClockTime(startTime) ? (time) => minutesFromStart(startTime, time) : minutesOf;
}

/** The last clock sync with players left at or before the hand. A live sync has a time stamp; a sample has a clock time. */
function syncBefore(stats, handOrder, orderOf) {
  if (!isObject(stats) || !Number.isInteger(stats.playersLeft)) {
    return null;
  }
  const syncedAt = isClockTime(stats.time) ? stats.time : Number.isFinite(stats.atMs) ? clockTimeText(stats.atMs) : null;
  if (syncedAt === null || orderOf(syncedAt) > handOrder) {
    return null;
  }
  return {
    playersLeft: stats.playersLeft,
    entries: Number.isInteger(stats.entries) ? stats.entries : null,
    averageStack: Number.isFinite(stats.averageStack) ? stats.averageStack : null,
    syncedAt,
  };
}

function isValidCardRecord(record) {
  const { streets, opponents, itemsNotInText, status } = isObject(record) ? record : {};
  const areListsValid = [streets, opponents, itemsNotInText].every((list) => Array.isArray(list));
  return areListsValid && (status === null || Object.values(HAND_STATUS).includes(status));
}

/** A text field that a card can leave out: no value, null, or a text. */
function isOptionalText(value) {
  return value === undefined || value === null || typeof value === 'string';
}

function isClockTime(value) {
  return typeof value === 'string' && CLOCK_TIME_PATTERN.test(value);
}
