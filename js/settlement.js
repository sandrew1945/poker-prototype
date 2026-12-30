/**
 * The settlement of one hand: the chip change of Hero, and the status that it gives (Win, Lose, Fold, or Pending).
 *
 * Net = pot won + bet not called − total paid in. The total paid in includes the blind and the ante of Hero, thus a
 * blind or an ante counts one time only. The settlement is a calculation: the same record always gives the same value.
 * The prototype has no parse. The actions come from the standard record of the text (sample data); a text with no
 * standard record stays "Pending".
 *
 * Sources: "Poker PRD Part 2", M4-12-R7, R8, R10, R15 to R18, M5-05-R2 to R6, R11, R12, and the answers O8, O10, and
 * O16 of POKER-54. All functions are pure.
 */
import { forcedBetsOf, smallBlindPosition, totalAntesOf } from './forced-bets.js';
import { ACTION_TYPE, actorsOf, FOLD_DECISION, foldDecisionOf, foldedActorsOf } from './hand-actions.js';
import { editsOf, OUTCOME, resolveStandardRecord, standardRecordOf, STREET } from './hand-record.js';
import { isPlainFold } from './tournament.js';

/** The status of a hand (M4-12-R16). */
export const HAND_STATUS = Object.freeze({ WIN: 'win', LOSE: 'lose', FOLD: 'fold', PENDING: 'pending' });

/** The data that a pending hand waits for. forced-bets.js adds "position", "blinds", and "ante". */
export const MISSING_DATA = Object.freeze({
  PARSE: 'parse',
  AMOUNT: 'amount',
  RESULT: 'result',
  CHECK: 'your check',
  SNAPSHOT: 'chip snapshot',
  OPPONENT_POSITION: 'position of V',
});

const HERO = 'Hero';
/** The main opponent, when the text does not give the position (M4-03-R18). */
const MAIN_OPPONENT = 'V';
const BIG_BLIND_POSITION = 'BB';
/** With an all-in, three or more players in the hand can have a side pot: the player settles the hand (M4-12-R8). */
const SIDE_POT_PLAYER_COUNT = 3;
const DEFAULT_WINNER_COUNT = 2;

/**
 * Settles one hand.
 * @param {object} record - the record
 * @param {{ startChips?: number | null, standard?: object | null }} [options] - the chips of Hero before the hand, null
 *   if they are not known, and the standard record of the text (default: the standard record of the sample data)
 * @returns {{ status: string, net: number | null, isUnsure: boolean, missing: string[], forcedBets: number,
 *   detail: { potWon: number, betNotCalled: number, totalPaidIn: number } | null }} the settlement: "net" is null
 *   while the hand is pending, "missing" names the data that it waits for, and "forcedBets" are the blind and the ante
 */
export function settleRecord(record, { startChips = null, standard = standardRecordOf(record) } = {}) {
  const forced = forcedBetsOf(record.context);
  const { net: typedNet, result: playerResult } = editsOf(record);
  if (isPlainFold(record)) {
    return settlePlainFold(record, { forced, typedNet, playerResult, startChips });
  }
  if (!standard || isWaitingForParse(record)) {
    return typedNet === null
      ? pending([MISSING_DATA.PARSE], forced)
      : settled(typedNet, { forced, isSplit: playerResult === OUTCOME.SPLIT });
  }
  const resolved = resolveStandardRecord(standard, record);
  const outcome = outcomeOf(resolved);
  if (typedNet !== null) {
    return settled(typedNet, { forced, isSplit: outcome === OUTCOME.SPLIT });
  }
  if (resolved.missingItems.length > 0) {
    return pending(resolved.missingItems, forced);
  }
  if (!resolved.isHeroIn) {
    return settleForcedBets(record, forced, startChips);
  }
  if (resolved.actual && Number.isFinite(resolved.actual.net)) {
    return settleSampleNet(resolved.actual.net, { forced, playerResult });
  }
  return settleActions(record, resolved, { forced, outcome, startChips });
}

/**
 * Tells if a hand has no parse at this time: it waits for the parse, or the parse failed. The App then knows only the text
 * and the context of the hand (M4-03-R9, P3-Q50).
 * @param {object} record - the record
 * @returns {boolean} true before the parse
 */
export function isWaitingForParse(record) {
  return Boolean(record.isToParse) || Boolean(record.isParseFailed);
}

/**
 * Gives the result of Hero (M4-12-R7, R10, R15): the result of the player, a fold of Hero, a win when each opponent
 * of the record folded, or the system decision of the showdown.
 * @param {object} resolved - the standard record with the changes of the player (resolveStandardRecord)
 * @returns {string | null} an OUTCOME value, or null if the result is not known
 */
export function outcomeOf(resolved) {
  if (resolved.playerResult) {
    return resolved.playerResult;
  }
  const foldDecision = foldDecisionOf(resolved.streets);
  if (foldDecision) {
    return foldDecision === FOLD_DECISION.HERO_FOLDED ? OUTCOME.LOST : OUTCOME.WON;
  }
  return resolved.showdown ? resolved.showdown.decision.outcome ?? null : null;
}

/**
 * Gives the amount of an all-in of Hero for which the text gives no amount: the start chips minus the Ante and the chips
 * of the earlier streets (M4-07-R6).
 * @param {object} record - the record
 * @param {object} resolved - the standard record with the changes of the player (resolveStandardRecord)
 * @param {number | null} startChips - the chips of Hero before the hand, or null if they are not known
 * @returns {number | null} the total bet of Hero on the street of the all-in, or null if it is not known or not necessary
 */
export function heroAllInChips(record, resolved, startChips) {
  const forced = forcedBetsOf(record.context);
  if (!Number.isFinite(startChips) || !record.context.blinds || forced.missing) {
    return null;
  }
  const streetIndex = resolved.streets.findIndex((street) => street.actions.some(isHeroAllInWithNoAmount));
  if (streetIndex === -1) {
    return null;
  }
  const chips = paidByStreet(resolved, record.context, { forced, startChips })[streetIndex].get(HERO);
  return Number.isFinite(chips) && chips > 0 ? chips : null;
}

/**
 * Tells if an action is an all-in of Hero with no amount.
 * @param {object} action - the action of the record
 * @returns {boolean} true if the App must calculate the amount
 */
export function isHeroAllInWithNoAmount(action) {
  return action.actor === HERO && action.type === ACTION_TYPE.ALL_IN && !Number.isFinite(action.chips);
}

/**
 * A fold with no actions. If the player selects a win or a split pot, the App does not know the pot: the hand waits for the
 * net of the player (M4-12-R8, R10).
 */
function settlePlainFold(record, { forced, typedNet, playerResult, startChips }) {
  if (typedNet !== null) {
    return settled(typedNet, { forced, isSplit: playerResult === OUTCOME.SPLIT });
  }
  const isFold = playerResult === null || playerResult === OUTCOME.LOST;
  return isFold ? settleForcedBets(record, forced, startChips) : pending([MISSING_DATA.AMOUNT], forced);
}

/**
 * The net of the sample data is for a hand that the App cannot calculate from its actions. It belongs to the result of the
 * text: after the player selects a different result, the hand waits for the net of the player (M4-12-R8, R10).
 */
function settleSampleNet(net, { forced, playerResult }) {
  const isResultOfNet = playerResult === null || playerResult === (net > 0 ? OUTCOME.WON : OUTCOME.LOST);
  return isResultOfNet ? settled(net, { forced }) : pending([MISSING_DATA.AMOUNT], forced);
}

/** A hand with no other bet: Hero pays the blind and the ante, but not more than the chips that Hero has (M5-05-R12). */
function settleForcedBets(record, forced, startChips) {
  if (forced.missing) {
    return pending([forced.missing], forced);
  }
  const paid = Number.isFinite(startChips) ? Math.min(forced.total, startChips) : forced.total;
  const isUnsure = paid > 0 && isContextUnsure(record);
  return settled(-paid, { forced, isUnsure, detail: { potWon: 0, betNotCalled: 0, totalPaidIn: paid } });
}

function settleActions(record, resolved, { forced, outcome, startChips }) {
  const { context } = record;
  const antes = context.blinds ? totalAntesOf(context) : null;
  if (forced.missing || antes === null) {
    return pending([forced.missing ?? 'blinds'], forced);
  }
  const streets = paidByStreet(resolved, context, { forced, startChips });
  const heroPaid = sumOf(streets.map((paid) => paid.get(HERO) ?? 0)) + forced.ante;
  const isUnsure = isContextUnsure(record);
  if (foldedActorsOf(resolved.streets).has(HERO) && outcome === OUTCOME.LOST) {
    // The amounts of the opponents are not necessary when Hero folds (M4-12-R7).
    return Number.isFinite(heroPaid)
      ? settled(-heroPaid, { forced, isUnsure: isUnsure || hasUnsureAction(resolved, HERO), detail: detailOf(0, 0, heroPaid) })
      : pending([MISSING_DATA.AMOUNT], forced);
  }
  if ((resolved.actual && resolved.actual.needsCheck) || canHaveSidePot(resolved)) {
    return pending([MISSING_DATA.CHECK], forced);
  }
  if (outcome === null) {
    return pending([MISSING_DATA.RESULT], forced);
  }
  if (actorsOf(resolved.streets).has(MAIN_OPPONENT)) {
    // V can be the player of a blind: the App does not know which chips of the pot are the blinds.
    return pending([MISSING_DATA.OPPONENT_POSITION], forced);
  }
  if (resolved.opponents.length > 0) {
    // The text has no action of these opponents, thus the App does not know what they paid.
    return pending([MISSING_DATA.AMOUNT], forced);
  }
  if (!streets.every((paid) => [...paid.values()].every(Number.isFinite))) {
    return pending([MISSING_DATA.AMOUNT], forced);
  }
  const notCalled = streets.map(notCalledOf);
  const pot = sumOf(streets.map((paid) => sumOf([...paid.values()]))) + antes - sumOf(notCalled.map((bet) => bet.chips));
  const betNotCalled = sumOf(notCalled.filter((bet) => bet.actor === HERO).map((bet) => bet.chips));
  const potWon = potShare(pot, outcome, resolved);
  return settled(potWon + betNotCalled - heroPaid, {
    forced,
    isSplit: outcome === OUTCOME.SPLIT,
    isUnsure: isUnsure || hasUnsureAction(resolved) || hasUnsureDecision(resolved),
    detail: detailOf(potWon, betNotCalled, heroPaid),
  });
}

/** The chips that Hero gets from the pot. The odd chip of a split pot goes to a different player. */
function potShare(pot, outcome, resolved) {
  if (outcome === OUTCOME.SPLIT) {
    const tied = resolved.showdown ? resolved.showdown.players.filter((player) => player.mark === 'tie').length : 0;
    return Math.floor(pot / Math.max(tied, DEFAULT_WINNER_COUNT));
  }
  return outcome === OUTCOME.WON ? pot : 0;
}

/**
 * The chips that each player paid on each street, without the antes. An amount that is not known is NaN.
 * An amount of an action is the total bet of the player on the street (M4-07).
 */
function paidByStreet(resolved, context, { forced, startChips }) {
  let heroPaidBefore = forced.ante;
  return resolved.streets.map((street) => {
    const paid = street.street === STREET.PREFLOP ? blindsPaid(context) : new Map();
    for (const action of street.actions) {
      const allInChips = action.actor === HERO && Number.isFinite(startChips) ? startChips - heroPaidBefore : NaN;
      const total = totalBetOf(action, highestOf(paid), allInChips);
      if (total !== null) {
        paid.set(action.actor, total);
      }
    }
    heroPaidBefore += paid.get(HERO) ?? 0;
    return paid;
  });
}

/** The blinds before the first action. The player of a blind has the name "Hero" or the name of the position. */
function blindsPaid(context) {
  const nameOf = (position) => (position === context.heroPosition ? HERO : position);
  return new Map([
    [nameOf(smallBlindPosition(context.playerCount)), context.blinds.smallBlind],
    [nameOf(BIG_BLIND_POSITION), context.blinds.bigBlind],
  ]);
}

/**
 * The total bet of a player on the street after an action; null for a check or a fold, which pays nothing. The highest
 * bet applies when the record does not know the amount, because an all-in of Hero before it uses the start chips.
 */
function totalBetOf(action, highest, allInChips) {
  switch (action.type) {
    case ACTION_TYPE.CHECK:
    case ACTION_TYPE.FOLD:
      return null;
    case ACTION_TYPE.CALL:
      return action.chips ?? highest;
    case ACTION_TYPE.RAISE_BY:
      return action.totalChips ?? highest + (action.chips ?? NaN);
    case ACTION_TYPE.ALL_IN:
      return action.chips ?? allInChips;
    default:
      return action.chips ?? NaN;
  }
}

function highestOf(paid) {
  return Math.max(0, ...paid.values());
}

/** The part of the highest bet of a street that no other player called. It goes back to its player. */
function notCalledOf(paid) {
  const sorted = [...paid].sort((first, second) => second[1] - first[1]);
  if (sorted.length === 0) {
    return { actor: null, chips: 0 };
  }
  const [actor, highest] = sorted[0];
  return { actor, chips: highest - (sorted[1]?.[1] ?? 0) };
}

function canHaveSidePot(resolved) {
  const actions = resolved.streets.flatMap((street) => street.actions);
  const folded = foldedActorsOf(resolved.streets);
  const playersLeft = [...actorsOf(resolved.streets)].filter((actor) => !folded.has(actor)).length;
  return actions.some((action) => action.type === ACTION_TYPE.ALL_IN) && playersLeft >= SIDE_POT_PLAYER_COUNT;
}

function hasUnsureAction(resolved, actor = null) {
  const actions = resolved.streets.flatMap((street) => street.actions);
  return actions.some((action) => (action.isUnsure || action.isActorUnsure) && (actor === null || action.actor === actor));
}

/** The decision of the showdown gives the net only when the player did not give a result. */
function hasUnsureDecision(resolved) {
  return !resolved.playerResult && Boolean(resolved.showdown && resolved.showdown.decision.isUnsure);
}

/** The position to calibrate, and the Level of a past hand, are values that are not sure (M4-11-R15, M5-05-R11). */
function isContextUnsure(record) {
  return Boolean(record.context.isPositionToCalibrate) || Boolean(record.isPastHand && !record.isContextConfirmed);
}

function settled(net, { forced, isSplit = false, isUnsure = false, detail = null }) {
  // "+ 0" changes −0 to 0.
  return { status: statusOfNet(net, isSplit), net: net + 0, isUnsure, missing: [], forcedBets: forced.total, detail };
}

/**
 * Gives the status of a chip change (M4-12-R16).
 * @param {number} net - the chip change of Hero in chips
 * @param {boolean} [isSplit] - true for a split pot, which is a win
 * @returns {string} a HAND_STATUS value
 */
export function statusOfNet(net, isSplit = false) {
  if (isSplit || net > 0) {
    return HAND_STATUS.WIN;
  }
  return net < 0 ? HAND_STATUS.LOSE : HAND_STATUS.FOLD;
}

function pending(missing, forced) {
  return { status: HAND_STATUS.PENDING, net: null, isUnsure: false, missing: [...missing], forcedBets: forced.total, detail: null };
}

function detailOf(potWon, betNotCalled, totalPaidIn) {
  return { potWon, betNotCalled, totalPaidIn };
}

function sumOf(values) {
  return values.reduce((sum, value) => sum + value, 0);
}
