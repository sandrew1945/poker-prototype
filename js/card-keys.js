/**
 * The card keys of the quick input page (P06-C19): the quick way to add the hole
 * cards of the last hand after "+ Add cards".
 *
 * Source: "Poker PRD Part 2", M4-04-R13 and M4-04-A9. The keys are the 13
 * ranks, "s", "o", and the delete key. The player presses two ranks, then "s"
 * or "o" if necessary, for example 7, 2, o. The App saves the cards at each key
 * press. The keys record only a hole-card class, not the suits (P2-Q24).
 * All functions are pure.
 */

export const CARD_KEY_ID = Object.freeze({ SUITED: 's', OFFSUIT: 'o', DELETE: 'delete' });

const RANKS = Object.freeze(['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']);
const CLASS_KEYS = Object.freeze([CARD_KEY_ID.SUITED, CARD_KEY_ID.OFFSUIT]);
const HOLE_CARD_COUNT = 2;

/** The keys in the order of the draft P06-O: two rows of eight keys. */
export const CARD_KEYS = Object.freeze([
  ...RANKS.map((rank) => Object.freeze({ id: rank, label: rank, hint: '' })),
  Object.freeze({ id: CARD_KEY_ID.SUITED, label: 's', hint: 'suited' }),
  Object.freeze({ id: CARD_KEY_ID.OFFSUIT, label: 'o', hint: 'offsuit' }),
  Object.freeze({ id: CARD_KEY_ID.DELETE, label: '⌫', hint: 'delete' }),
]);

/**
 * Tells if an ID is the ID of a card key.
 * @param {unknown} keyId - the ID
 * @returns {boolean} true for a rank, "s", "o", or the delete key
 */
export function isCardKeyId(keyId) {
  return CARD_KEYS.some((key) => key.id === keyId);
}

/**
 * Applies one card key to the hole cards.
 * - A rank adds the rank if fewer than two ranks are there.
 * - "s" or "o" adds the class after two different ranks. A second class key replaces the class.
 * - The delete key removes the last character.
 * A key that does not fit changes nothing. It is still one key press.
 * @param {string} holeCards - the hole cards before the key, for example "72"
 * @param {string} keyId - the ID of the key
 * @returns {string} the hole cards after the key, for example "72o"
 * @throws {RangeError} if the key is not a card key
 */
export function applyCardKey(holeCards, keyId) {
  if (!isCardKeyId(keyId)) {
    throw new RangeError(`Unknown card key "${keyId}".`);
  }
  if (keyId === CARD_KEY_ID.DELETE) {
    return holeCards.slice(0, -1);
  }
  const ranks = ranksOf(holeCards);
  if (RANKS.includes(keyId)) {
    return ranks.length < HOLE_CARD_COUNT ? `${holeCards}${keyId}` : holeCards;
  }
  const canHaveClass = ranks.length === HOLE_CARD_COUNT && ranks[0] !== ranks[1];
  return canHaveClass ? `${ranks.join('')}${keyId}` : holeCards;
}

/**
 * Tells if the hole cards are a complete class: a pair, or two ranks with "s" or "o".
 * @param {string} holeCards - the hole cards, for example "72o" or "QQ"
 * @returns {boolean} true if the class is complete
 */
export function isCompleteHoleCards(holeCards) {
  const ranks = ranksOf(holeCards);
  if (ranks.length !== HOLE_CARD_COUNT) {
    return false;
  }
  const isPair = ranks[0] === ranks[1];
  return isPair || CLASS_KEYS.includes(holeCards.slice(HOLE_CARD_COUNT));
}

/**
 * Tells if the hole cards have their two ranks, also with no class, for example "AK".
 * @param {string} holeCards - the hole cards
 * @returns {boolean} true for two ranks
 */
export function hasTwoRanks(holeCards) {
  return ranksOf(holeCards).length === HOLE_CARD_COUNT;
}

function ranksOf(holeCards) {
  return Array.from(holeCards).filter((character) => RANKS.includes(character));
}
