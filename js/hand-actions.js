/**
 * The actions of a hand: the kinds of an action, the amounts that the App calculates, and the folds that decide a hand.
 *
 * A calculated amount depends on the bet before it. The App calculates it each time from the actions, thus a change of
 * a bet also changes each call after it (M4-03-R16).
 *
 * Sources: "Poker PRD Part 2", M4-03-R13, R15, R16, M4-07-R1 to R6, R10, M4-10-R1, and M4-12-R15. All functions are pure.
 */

/** The kinds of an action (M4-07-R1, R10). */
export const ACTION_TYPE = Object.freeze({
  FOLD: 'fold',
  CHECK: 'check',
  CALL: 'call',
  BET: 'bet',
  RAISE_TO: 'raiseTo',
  RAISE_BY: 'raiseBy',
  ALL_IN: 'allIn',
});

/** The folds that decide a hand with no showdown (M4-12-R15). */
export const FOLD_DECISION = Object.freeze({ HERO_FOLDED: 'heroFolded', OPPONENTS_FOLDED: 'opponentsFolded' });

const HERO = 'Hero';

/**
 * Adds the calculated amounts to the actions of one street:
 * - A call with no amount gets the bet that it calls (M4-07-R5). An amount that the text or the player gives stays.
 * - A "Raise by" gets its total bet: the bet before it and the added amount (M4-07-R4).
 * An amount that comes from an unknown amount is unknown. A call of a bet that is not sure is also not sure (M4-03-R15).
 * @param {object[]} actions - the actions of the street, in order: { actor, type, chips?, isUnsure, readings }
 * @param {number | null} openingBet - the bet before the first action: the BB before the flop, 0 on a later street, or
 *   null if the BB is not known
 * @returns {object[]} new actions; a calculated call has "isAmountCalculated"
 */
export function withCalculatedAmounts(actions, openingBet) {
  let bet = { chips: openingBet, isUnsure: false };
  return actions.map((action) => {
    const calculated = calculatedAction(action, bet);
    bet = betAfter(calculated, bet);
    return calculated;
  });
}

/**
 * Tells which folds decide the hand (M4-12-R15).
 * @param {object[]} streets - the streets with their actions
 * @returns {string | null} a FOLD_DECISION value: Hero folded, or each opponent of the record folded; else null
 */
export function foldDecisionOf(streets) {
  const folded = foldedActorsOf(streets);
  if (folded.has(HERO)) {
    return FOLD_DECISION.HERO_FOLDED;
  }
  const opponents = [...actorsOf(streets)].filter((actor) => actor !== HERO);
  const isOpponentsFolded = opponents.length > 0 && opponents.every((actor) => folded.has(actor));
  return isOpponentsFolded ? FOLD_DECISION.OPPONENTS_FOLDED : null;
}

/**
 * Gives the players that have an action in the record.
 * @param {object[]} streets - the streets with their actions
 * @returns {Set<string>} the names, for example "Hero" and "BB"
 */
export function actorsOf(streets) {
  return new Set(streets.flatMap((street) => street.actions.map((action) => action.actor)));
}

/**
 * Gives the players that folded.
 * @param {object[]} streets - the streets with their actions
 * @returns {Set<string>} the names
 */
export function foldedActorsOf(streets) {
  const folds = streets.flatMap((street) => street.actions).filter((action) => action.type === ACTION_TYPE.FOLD);
  return new Set(folds.map((action) => action.actor));
}

function calculatedAction(action, bet) {
  const withReadings = action.readings ? { ...action, readings: action.readings.map((reading) => withTotalBet(reading, bet)) } : action;
  if (action.type === ACTION_TYPE.CALL && !Number.isFinite(action.chips)) {
    const chips = bet.chips > 0 ? bet.chips : null;
    return { ...withReadings, chips, isAmountCalculated: true, isUnsure: action.isUnsure || bet.isUnsure };
  }
  return withTotalBet(withReadings, bet);
}

/** The total bet of a "Raise by"; an action or a reading of a different kind does not change. */
function withTotalBet(value, bet) {
  const isKnown = value.type === ACTION_TYPE.RAISE_BY && Number.isFinite(value.chips) && Number.isFinite(bet.chips);
  return isKnown ? { ...value, totalChips: bet.chips + value.chips } : value;
}

/** The bet that the next player must call. */
function betAfter(action, bet) {
  switch (action.type) {
    case ACTION_TYPE.BET:
    case ACTION_TYPE.RAISE_TO:
      // A call follows this amount, also when the amount is below the BB: the Level of a past hand can be incorrect.
      return { chips: Number.isFinite(action.chips) ? action.chips : null, isUnsure: action.isUnsure };
    case ACTION_TYPE.RAISE_BY:
      return { chips: action.totalChips ?? null, isUnsure: action.isUnsure || bet.isUnsure };
    case ACTION_TYPE.ALL_IN: {
      // An all-in can be less than the bet before it.
      const isKnown = Number.isFinite(action.chips) && Number.isFinite(bet.chips);
      return { chips: isKnown ? Math.max(action.chips, bet.chips) : null, isUnsure: action.isUnsure || bet.isUnsure };
    }
    default:
      return bet;
  }
}
