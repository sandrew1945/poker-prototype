/**
 * Draws a playing card with HTML and CSS (M4-03-R17, M4-05-R9). A card has
 * three shapes (drafts P08-hand-detail-v2-1 to -5):
 * - rank and suit;
 * - rank only: the suit is not known, and a dashed line is below the rank;
 * - unknown card: a dashed frame with "?".
 * The page never adds a suit that the player did not give.
 */
import { CARD_SHAPE, parseCard } from '../cards.js';
import { buildElement } from './dom.js';

const UNKNOWN_CARD_LABEL = 'Unknown card';
const SUIT_UNKNOWN_LABEL = 'suit unknown';

/**
 * Makes the element of one card. A card that the player can change is a button with data-field.
 * @param {{ card: string, fieldId: string | null, isControl: boolean }} model - the card
 * @returns {HTMLElement} the card
 */
export function buildCard(model) {
  const { rank, suit, shape } = parseCard(model.card);
  const label = cardLabel(rank, suit, shape);
  const attributes = model.isControl ? { type: 'button', 'aria-label': label } : { role: 'img', 'aria-label': label };
  return buildElement(
    model.isControl ? 'button' : 'span',
    {
      className: `card card-${shape}`,
      attributes,
      data: model.isControl ? { field: model.fieldId } : {},
    },
    [
      buildElement('span', { className: 'card-rank', text: rank ?? '?', attributes: { 'aria-hidden': 'true' } }),
      shape === CARD_SHAPE.UNKNOWN ? null : buildSuitMark(suit),
    ],
  );
}

/**
 * Makes a row of cards with the mark "o" or "s" after them when the suits are not known (M4-05-R9).
 * @param {object[]} cards - the card models
 * @param {string | null} kind - "o", "s", or null
 * @returns {HTMLElement} the row
 */
export function buildCardRow(cards, kind = null) {
  return buildElement('span', { className: 'card-row' }, [
    ...cards.map(buildCard),
    kind ? buildElement('span', { className: 'card-kind', text: kind }) : null,
  ]);
}

function buildSuitMark(suit) {
  if (suit === null) {
    return buildElement('span', { className: 'card-no-suit', attributes: { 'aria-hidden': 'true' } });
  }
  return buildElement('span', { className: 'card-suit', text: suit, attributes: { 'aria-hidden': 'true' } });
}

function cardLabel(rank, suit, shape) {
  if (shape === CARD_SHAPE.UNKNOWN) {
    return UNKNOWN_CARD_LABEL;
  }
  return suit === null ? `${rank}, ${SUIT_UNKNOWN_LABEL}` : `${rank}${suit}`;
}
