/**
 * The parts of the chip balance on P10: which hands give the balance of now, and which hands wait. The balance and the
 * chip change of each hand come from chip-balance.js and settlement.js: this module only selects and groups them.
 *
 * The parts always give the balance: the base (the last snapshot) plus each change is the balance of now. Start chips
 * that the player typed on P08 for a hand and the later hands (M4-08-R12) replace the balance before that hand. They are
 * one more part, with the difference to the sum of the parts before. With no snapshot, they are the base.
 *
 * While a hand is pending, the base is the last confirmed balance. The parts are then the hands after it: a pending hand
 * gives the blind and the ante that Hero already paid. They are not a part of the last confirmed balance (P2-Q54).
 *
 * Sources: "Poker PRD Part 2", M5-05-R6, R9, A1, A3, P2-Q52, P2-Q54, and the layout L13. All functions are pure.
 */
import { typedBaseOf } from './chip-balance.js';
import { HAND_STATUS } from './settlement.js';

/** The kinds of a part. FORCED is a hand in which Hero paid only the blind and the ante. */
export const BALANCE_PART = Object.freeze({
  TYPED_START_CHIPS: 'typedStartChips', FORCED: 'forced', WIN: 'win', LOSE: 'lose', PENDING: 'pending', FOLD: 'fold',
});

/**
 * Gives the base of a settled balance: the last snapshot. With no snapshot, only typed start chips can give a balance:
 * then the first hand of the balance has them, and they are the base.
 * @param {object} balance - the balance (chip-balance.js, balanceOf), with chips that are not null
 * @returns {{ chips: number, snapshot: object | null, record: object | null }} the chips, and the snapshot or the record
 *   that gives them
 */
export function balanceBaseOf({ snapshot, entries }) {
  if (snapshot) {
    return { chips: snapshot.chips, snapshot, record: null };
  }
  const [{ record }] = entries;
  return { chips: typedBaseOf(record), snapshot: null, record };
}

/**
 * Gives the parts of the balance, in the order of the hands. The hands with no chip change are one part at the end.
 * @param {object} balance - the balance (chip-balance.js, balanceOf), with chips that are not null
 * @returns {{ kind: string, records: object[], change: number | null, isUnsure: boolean }[]} the parts; "change" is null
 *   for a pending hand before typed start chips, because the typed start chips contain its chip change
 */
export function balancePartsOf(balance) {
  const entries = balance.isPending ? unconfirmedEntries(balance) : balance.entries;
  const parts = [];
  const folds = [];
  let sum = balance.isPending ? balance.chips : balanceBaseOf(balance).chips;
  for (const { record, startChips, settlement } of entries) {
    const typedBase = typedBaseOf(record);
    if (typedBase !== null && typedBase !== sum) {
      parts.push(createPart(BALANCE_PART.TYPED_START_CHIPS, record, typedBase - sum));
      sum = typedBase;
    }
    if (settlement.net === null) {
      parts.push(...(balance.isPending ? paidForcedBets(record, settlement, startChips) : [createPart(BALANCE_PART.PENDING, record, null)]));
    } else if (settlement.status === HAND_STATUS.FOLD) {
      folds.push(record);
    } else {
      parts.push(createPart(settledKind(settlement), record, settlement.net, settlement.isUnsure));
      sum += settlement.net;
    }
  }
  return folds.length > 0 ? [...parts, { kind: BALANCE_PART.FOLD, records: folds, change: 0, isUnsure: false }] : parts;
}

/** The hands after the last confirmed balance. */
function unconfirmedEntries({ entries, confirmedAfterId }) {
  return entries.slice(entries.findIndex(({ record }) => record.id === confirmedAfterId) + 1);
}

/** Hero does not pay more than the start chips (M5-05-R12). A hand with no blind and no ante of Hero gives no part. */
function paidForcedBets(record, { forcedBets }, startChips) {
  const paid = Math.min(forcedBets, startChips ?? forcedBets);
  return paid > 0 ? [createPart(BALANCE_PART.FORCED, record, -paid)] : [];
}

/** With fewer chips than the blind and the ante, Hero pays only the chips that Hero has. */
function settledKind({ status, net, forcedBets, detail }) {
  if (status === HAND_STATUS.WIN) {
    return BALANCE_PART.WIN;
  }
  const paidForcedBetsOnly = net === -forcedBets || (detail !== null && -net < forcedBets);
  return paidForcedBetsOnly ? BALANCE_PART.FORCED : BALANCE_PART.LOSE;
}

function createPart(kind, record, change, isUnsure = false) {
  return { kind, records: [record], change, isUnsure };
}
