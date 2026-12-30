/**
 * The texts of the status and the chip change of a hand: "Win +3BB", "Lose -2BB", "Fold", "Pending", and "+1,200 (+3BB)".
 * The chip change gives the status (settlement.js).
 *
 * Sources: "Poker PRD Part 2", M4-04-R6, M4-12-R16, and the layouts L4 and L8. All functions are pure.
 */
import { formatChips } from './amount.js';
import { HAND_STATUS } from './settlement.js';

const STATUS_TEXTS = Object.freeze({
  [HAND_STATUS.WIN]: 'Win',
  [HAND_STATUS.LOSE]: 'Lose',
  [HAND_STATUS.FOLD]: 'Fold',
  [HAND_STATUS.PENDING]: 'Pending',
});
const NOT_RECORDED_TEXT = 'not recorded';
/** A number of BB has a maximum of one digit after the point. */
const BIG_BLIND_PRECISION = 10;
const UNKNOWN_BB_TEXT = '(—)';

/**
 * Gives the text of a status with the number of BB of the hand.
 * @param {{ status: string, net: number | null }} settlement - the settlement of the hand
 * @param {number | null} bigBlind - the BB of the hand; null when it is not known
 * @returns {string} for example "Win +3BB", "Lose -0.6BB", "Fold", or "Pending"; no number when the BB is not known
 */
export function handStatusText({ status, net }, bigBlind) {
  const text = STATUS_TEXTS[status];
  const hasNumber = status === HAND_STATUS.WIN || status === HAND_STATUS.LOSE;
  return hasNumber && Number.isFinite(bigBlind) && bigBlind > 0 ? `${text} ${signedBigBlindsText(net / bigBlind)}` : text;
}

/**
 * Gives the text of a hand that is not recorded: a fold with no input.
 * @param {{ status: string, net: number | null }} settlement - the settlement of the hand
 * @param {number | null} bigBlind - the BB of the hand; null when it is not known
 * @returns {string} for example "Fold - not recorded" or "Lose -2BB - not recorded"
 */
export function notRecordedText(settlement, bigBlind) {
  return `${handStatusText(settlement, bigBlind)} - ${NOT_RECORDED_TEXT}`;
}

/**
 * Gives a number of BB with its sign and a maximum of one digit after the point (M5-02-R12). The value is rounded away
 * from 0 at one half, for a win and for a loss.
 * @param {number} value - the number of BB
 * @returns {string} for example "+3BB", "-0.6BB", or "0BB"
 */
export function signedBigBlindsText(value) {
  const rounded = Math.round(Math.abs(value) * BIG_BLIND_PRECISION) / BIG_BLIND_PRECISION;
  return `${signText(value)}${rounded}BB`;
}

/**
 * Gives a number of chips with its sign.
 * @param {number} chips - the chips
 * @returns {string} for example "+1,200", "-800", or "0"
 */
export function signedChipsText(chips) {
  return `${signText(chips)}${formatChips(Math.abs(chips))}`;
}

/**
 * Gives a chip change in chips and in BB (M5-02-R12).
 * @param {number} chips - the chip change
 * @param {number | null} bigBlind - the BB of the hand; null when it is not known
 * @returns {{ chipsText: string, bigBlindsText: string }} for example "+1,200" and "(+3BB)"; "(—)" with an unknown BB
 */
export function chipChangeParts(chips, bigBlind) {
  const isKnown = Number.isFinite(bigBlind) && bigBlind > 0;
  return { chipsText: signedChipsText(chips), bigBlindsText: isKnown ? `(${signedBigBlindsText(chips / bigBlind)})` : UNKNOWN_BB_TEXT };
}

/**
 * Gives the status of a hand without its number of BB.
 * @param {string} status - a HAND_STATUS value
 * @returns {string} "Win", "Lose", "Fold", or "Pending"
 */
export function statusText(status) {
  return STATUS_TEXTS[status];
}

/**
 * Gives the status of a hand with its chip change (P11, M6-01-R10).
 * @param {{ status: string, net: number | null }} settlement - the settlement of the hand
 * @param {number | null} bigBlind - the BB of the hand
 * @returns {string} for example "Win +1,200 (+3BB)", "Fold 0 (0BB)", or "Pending"
 */
export function statusWithChangeText({ status, net }, bigBlind) {
  if (net === null) {
    return statusText(status);
  }
  const { chipsText, bigBlindsText } = chipChangeParts(net, bigBlind);
  return `${statusText(status)} ${chipsText} ${bigBlindsText}`;
}

function signText(value) {
  if (value > 0) {
    return '+';
  }
  return value < 0 ? '-' : '';
}
