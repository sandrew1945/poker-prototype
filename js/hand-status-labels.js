/**
 * The texts of the status of a hand: "Win +3BB", "Lose -2BB", "Fold", and "Pending". The chip change gives the status
 * (settlement.js).
 *
 * Sources: "Poker PRD Part 2", M4-04-R6, M4-12-R16, and the layouts L4 and L8. All functions are pure.
 */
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

/**
 * Gives the text of a status with the number of BB of the hand.
 * @param {{ status: string, net: number | null }} settlement - the settlement of the hand
 * @param {number | null} bigBlind - the BB of the hand; null when it is not known
 * @returns {string} for example "Win +3BB", "Lose -0.6BB", "Fold", or "Pending"; no number when the BB is not known
 */
export function handStatusText({ status, net }, bigBlind) {
  const text = STATUS_TEXTS[status];
  const hasNumber = status === HAND_STATUS.WIN || status === HAND_STATUS.LOSE;
  return hasNumber && Number.isFinite(bigBlind) && bigBlind > 0 ? `${text} ${signedBigBlinds(net / bigBlind)}` : text;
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

/** The value is rounded away from 0 at one half, for a win and for a loss. */
function signedBigBlinds(value) {
  const rounded = Math.round(Math.abs(value) * BIG_BLIND_PRECISION) / BIG_BLIND_PRECISION;
  return `${value < 0 ? '-' : '+'}${rounded}BB`;
}
