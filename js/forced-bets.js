/**
 * The blind and the ante that Hero must pay in a hand. They come from the position, the blinds of the Level, and the
 * type of the Ante. The calculation needs no network and no parse.
 *
 * Sources: "Poker PRD Part 2", M5-05-R2, R3, R11, "Poker PRD Part 1", M1-01-R20, and the answer O16 of POKER-54.
 * All functions are pure.
 */

/** The type of the Ante, a setting of the tournament. */
export const ANTE_TYPE = Object.freeze({ BB_ANTE: 'bbAnte', EACH_PLAYER: 'eachPlayer' });

export const DEFAULT_ANTE_TYPE = ANTE_TYPE.BB_ANTE;

/** The data that the calculation can miss. */
export const MISSING_CONTEXT = Object.freeze({ POSITION: 'position', BLINDS: 'blinds', ANTE: 'ante' });

const POSITION = Object.freeze({ BTN: 'BTN', SB: 'SB', BB: 'BB' });
const HEADS_UP_PLAYER_COUNT = 2;

/**
 * Gives the type of the Ante of a tournament or of the context of a hand.
 * @param {{ anteType?: string }} source - the tournament or the context
 * @returns {string} an ANTE_TYPE value; the BB Ante when no type is set
 */
export function anteTypeOf(source) {
  return Object.values(ANTE_TYPE).includes(source.anteType) ? source.anteType : DEFAULT_ANTE_TYPE;
}

/**
 * Changes the type of the Ante. The new type applies to the hands that start after the change: each recorded hand
 * keeps the type of its own context (M5-05-R3).
 * @param {object} tournament - the tournament
 * @param {string} anteType - an ANTE_TYPE value
 * @returns {object} the new tournament
 * @throws {RangeError} if the type is not known
 */
export function withAnteType(tournament, anteType) {
  if (!Object.values(ANTE_TYPE).includes(anteType)) {
    throw new RangeError(`Unknown type of the Ante "${anteType}".`);
  }
  return { ...tournament, anteType };
}

/**
 * Gives the position that pays the small blind: the BTN with two players, else the SB.
 * @param {number | null | undefined} playerCount - the number of players of the hand
 * @returns {string} "BTN" or "SB"
 */
export function smallBlindPosition(playerCount) {
  return playerCount === HEADS_UP_PLAYER_COUNT ? POSITION.BTN : POSITION.SB;
}

/**
 * Calculates the blind and the ante of one position.
 * @param {{ blinds: { smallBlind: number, bigBlind: number, ante: number | null } | null, anteType?: string,
 *   heroPosition: string | null, playerCount?: number | null }} context - the context of the hand
 * @returns {{ blind: number, ante: number, total: number, missing: string | null }} the chips; "missing" is a
 *   MISSING_CONTEXT value when the App cannot calculate them (the chips are then 0)
 */
export function forcedBetsOf(context) {
  const { blinds, heroPosition } = context;
  if (!heroPosition) {
    return missingBets(MISSING_CONTEXT.POSITION);
  }
  const paysSmallBlind = heroPosition === smallBlindPosition(context.playerCount);
  const paysBigBlind = heroPosition === POSITION.BB;
  const paysAnte = paysBigBlind || anteTypeOf(context) === ANTE_TYPE.EACH_PLAYER;
  if (!paysSmallBlind && !paysBigBlind && !paysAnte) {
    return bets(0, 0);
  }
  if (!blinds) {
    return missingBets(MISSING_CONTEXT.BLINDS);
  }
  if (paysAnte && !Number.isFinite(blinds.ante)) {
    return missingBets(MISSING_CONTEXT.ANTE);
  }
  const blind = paysBigBlind ? blinds.bigBlind : paysSmallBlind ? blinds.smallBlind : 0;
  return bets(blind, paysAnte ? blinds.ante : 0);
}

/**
 * Gives the antes of all the players of a hand: one Ante of the BB, or one Ante of each player.
 * @param {object} context - the context of the hand, with known blinds and a known Ante
 * @returns {number | null} the chips, or null if the number of players is necessary and not known
 */
export function totalAntesOf(context) {
  const { ante } = context.blinds;
  if (anteTypeOf(context) === ANTE_TYPE.BB_ANTE || ante === 0) {
    return ante;
  }
  return Number.isInteger(context.playerCount) ? ante * context.playerCount : null;
}

function bets(blind, ante) {
  return { blind, ante, total: blind + ante, missing: null };
}

function missingBets(missing) {
  return { blind: 0, ante: 0, total: 0, missing };
}
