/**
 * The header of the page P08 (Hand detail): the result with the four states Record, Parse, Hero, and Chips, and the block
 * "Chips" with the calculation of the chip change. The drafts are P08-R to P08-T, P08-AA, and P08-AB (layout L5).
 *
 * The four states tell how far the hand is. They are not a verification state (P2-C13).
 *
 * Sources: "Poker PRD Part 2", M4-11-R17, M4-12-R7, R8, R15, R16, R18, M5-05-R2, R6. All functions are pure.
 */
import { forcedBetsOf } from './forced-bets.js';
import { foldedActorsOf } from './hand-actions.js';
import { DETAIL_TEXT, HAND_STATE_TEXT, neededDataText, pendingChipsText } from './hand-detail-labels.js';
import { editsOf, withNet, withResult } from './hand-record.js';
import { chipChangeParts, signedChipsText, statusText } from './hand-status-labels.js';
import { MISSING_DATA, settleRecord } from './settlement.js';
import { isNotRecorded } from './tournament.js';

const HERO = 'Hero';
const BIG_BLIND_POSITION = 'BB';

/**
 * Builds the result and the four states.
 * @param {{ record: object, resolved: object | null, settlement: object, bigBlind: number | null }} input - the record,
 *   its standard record (null while it waits for the parse), its settlement, and the BB of the hand
 * @returns {{ status: string, title: string, changeText: string | null, isUnsure: boolean,
 *   states: { label: string, value: string }[] }} the header
 */
export function buildHeader({ record, resolved, settlement, bigBlind }) {
  return {
    status: settlement.status,
    title: statusText(settlement.status).toUpperCase(),
    changeText: settlement.net === null ? null : chipChangeText(settlement.net, bigBlind),
    isUnsure: settlement.isUnsure,
    states: [
      { label: HAND_STATE_TEXT.RECORD, value: recordState(record) },
      { label: HAND_STATE_TEXT.PARSE, value: parseState(record, resolved) },
      { label: HAND_STATE_TEXT.HERO, value: heroState(record, resolved) },
      { label: HAND_STATE_TEXT.CHIPS, value: settlement.net === null ? pendingChipsText(settlement.missing) : HAND_STATE_TEXT.SETTLED },
    ],
  };
}

/**
 * Builds the block "Chips" (M4-12-R18): the pot won, the bet that no player called, the total paid in, and the net. A
 * pending hand shows the blind and the ante that Hero paid, and the data that the App needs.
 * @param {{ record: object, resolved: object | null, settlement: object, bigBlind: number | null,
 *   startChips: number | null }} input - as for buildHeader(), with the start chips of the hand
 * @returns {object | null} the block, or null for a hand that Hero did not play and for a hand whose missing items show
 */
export function buildChipsBlock({ record, resolved, settlement, bigBlind, startChips }) {
  if (resolved && !resolved.isHeroIn) {
    return null;
  }
  return settlement.net === null
    ? pendingBlock(record, resolved, settlement)
    : settledBlock({ record, resolved, settlement, bigBlind, startChips });
}

/**
 * Gives the net that the App calculates, without the net that the player typed (P08-Z).
 * @param {object} record - the record
 * @param {number | null} startChips - the start chips of the hand
 * @param {string | null} [outcome] - the OUTCOME value that the player selected, or null for the result of the record
 * @returns {number | null} the net, or null if the App cannot calculate it
 */
export function calculatedNetOf(record, startChips, outcome = null) {
  const withOutcome = outcome === null ? record : withResult(record, outcome);
  return settleRecord(withNet(withOutcome, null), { startChips }).net;
}

/**
 * Gives the line "Calculated: +1,200 (+3BB)" (P08-Z).
 * @param {number | null} net - the net that the App calculates
 * @param {number | null} bigBlind - the BB of the hand
 * @returns {string | null} the line, or null if the App cannot calculate the net
 */
export function calculatedText(net, bigBlind) {
  return net === null ? null : `Calculated: ${chipChangeText(net, bigBlind)}`;
}

function chipChangeText(net, bigBlind) {
  const { chipsText, bigBlindsText } = chipChangeParts(net, bigBlind);
  return `${chipsText} ${bigBlindsText}`;
}

// ---- The four states -------------------------------------------------------

function recordState(record) {
  if (isNotRecorded(record)) {
    return HAND_STATE_TEXT.NOT_RECORDED;
  }
  return record.isDraft ? HAND_STATE_TEXT.DRAFT : HAND_STATE_TEXT.SAVED;
}

function parseState(record, resolved) {
  if (isNotRecorded(record)) {
    return HAND_STATE_TEXT.NO_TEXT;
  }
  if (record.isParseFailed) {
    return HAND_STATE_TEXT.FAILED;
  }
  return resolved ? HAND_STATE_TEXT.DONE : HAND_STATE_TEXT.PENDING;
}

/**
 * A hand with no fold of Hero is "In to end", as P08-S and P11-P show it. While the App is not sure who did an action, it
 * does not know who is in the hand (P08-AC).
 */
function heroState(record, resolved) {
  if (isNotRecorded(record)) {
    return HAND_STATE_TEXT.FOLDED;
  }
  if (!resolved) {
    return HAND_STATE_TEXT.UNKNOWN;
  }
  if (!resolved.isHeroIn) {
    return HAND_STATE_TEXT.NOT_IN;
  }
  if (foldedActorsOf(resolved.streets).has(HERO)) {
    return HAND_STATE_TEXT.FOLDED;
  }
  const isActorUnsure = resolved.streets.some((street) => street.actions.some((action) => action.isActorUnsure));
  return isActorUnsure ? HAND_STATE_TEXT.UNKNOWN : HAND_STATE_TEXT.IN_TO_END;
}

// ---- The block "Chips" -----------------------------------------------------

function settledBlock({ record, resolved, settlement, bigBlind, startChips }) {
  const { detail, net, isUnsure } = settlement;
  const rows = detail
    ? [
        { label: DETAIL_TEXT.POT_WON, text: signedChipsText(detail.potWon) },
        { label: DETAIL_TEXT.BET_NOT_CALLED, text: signedChipsText(detail.betNotCalled) },
        { label: DETAIL_TEXT.TOTAL_PAID_IN, text: signedChipsText(-detail.totalPaidIn) },
      ]
    : [];
  const isTyped = editsOf(record).net !== null;
  return {
    rows,
    net: { text: chipChangeText(net, bigBlind), isUnsure },
    note: isTyped ? calculatedText(calculatedNetOf(record, startChips), bigBlind) : resolved?.actual?.note ?? null,
    needsCheck: null,
  };
}

function pendingBlock(record, resolved, settlement) {
  const rows = forcedBetRows(record.context);
  const hasMissingItems = Boolean(resolved && resolved.missingItems.length > 0);
  if (hasMissingItems && rows.length === 0) {
    return null;
  }
  const needsCheck = settlement.missing.includes(MISSING_DATA.CHECK) ? resolved?.actual?.needsCheck ?? null : null;
  const isDataNeeded = !hasMissingItems && needsCheck === null && !settlement.missing.includes(MISSING_DATA.PARSE);
  return {
    rows,
    net: { text: DETAIL_TEXT.PENDING, isUnsure: false },
    note: isDataNeeded ? neededDataText(settlement.missing) : null,
    needsCheck,
  };
}

/** The blind and the ante of Hero need no parse: the page shows them at once (M5-05-R2, P2-Q54). */
function forcedBetRows(context) {
  const { blind, ante } = forcedBetsOf(context);
  const blindLabel = context.heroPosition === BIG_BLIND_POSITION ? DETAIL_TEXT.BIG_BLIND_PAID : DETAIL_TEXT.SMALL_BLIND_PAID;
  return [{ label: blindLabel, chips: blind }, { label: DETAIL_TEXT.ANTE_PAID, chips: ante }]
    .filter((row) => row.chips > 0)
    .map((row) => ({ label: row.label, text: signedChipsText(-row.chips) }));
}
