/**
 * The notation of one playing card in the standard records of the prototype.
 *
 * A card is a short text with the precision that the player gave (M4-05-R1, R9):
 * - "A♠": rank and suit.
 * - "A": rank only. The suit is not known.
 * - "?": an unknown card.
 *
 * The App never adds a suit that the player did not give (M4-05-R2). All
 * functions are pure.
 */

export const RANKS = Object.freeze(['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']);
export const SUITS = Object.freeze(['♠', '♥', '♦', '♣']);
export const UNKNOWN_CARD = '?';

/** The three shapes of a card on P08 (M4-05-R9; drafts P08-hand-detail-v2-1 to -5). */
export const CARD_SHAPE = Object.freeze({
  FULL: 'full',
  RANK_ONLY: 'rankOnly',
  UNKNOWN: 'unknown',
});

/**
 * Reads a card text.
 * @param {string} card - for example "A♠", "A", or "?"
 * @returns {{ rank: string | null, suit: string | null, shape: string }} the parts; null for a part that is not known
 * @throws {RangeError} if the text is not a card
 */
export function parseCard(card) {
  if (card === UNKNOWN_CARD) {
    return { rank: null, suit: null, shape: CARD_SHAPE.UNKNOWN };
  }
  const [rank, suit = null, ...rest] = Array.from(String(card));
  if (!RANKS.includes(rank) || rest.length > 0 || (suit !== null && !SUITS.includes(suit))) {
    throw new RangeError(`"${card}" is not a card.`);
  }
  return { rank, suit, shape: suit === null ? CARD_SHAPE.RANK_ONLY : CARD_SHAPE.FULL };
}

/**
 * Tells if a text is a card of the notation.
 * @param {unknown} card - the text
 * @returns {boolean} true for "A♠", "A", or "?"
 */
export function isCard(card) {
  if (typeof card !== 'string') {
    return false;
  }
  try {
    parseCard(card);
    return true;
  } catch {
    return false;
  }
}

/**
 * Makes a card text from its parts.
 * @param {string | null} rank - the rank, or null for an unknown card
 * @param {string | null} suit - the suit, or null when it is not known
 * @returns {string} for example "A♠", "A", or "?"
 * @throws {RangeError} if a part is not valid, or if a suit has no rank
 */
export function formatCard(rank, suit) {
  if (rank === null) {
    if (suit !== null) {
      throw new RangeError('A card with a suit must have a rank.');
    }
    return UNKNOWN_CARD;
  }
  const card = suit === null ? rank : `${rank}${suit}`;
  parseCard(card);
  return card;
}

/**
 * Tells if the rank of a card is known.
 * @param {string} card - the card
 * @returns {boolean} false for "?"
 */
export function hasRank(card) {
  return parseCard(card).rank !== null;
}
