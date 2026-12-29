/**
 * The tags of a hand: four fixed stars with a color and a text. The player can select none, one, or more. They
 * replace the mark "Important": only the gold star has the functions of the old mark (the order of the queue and
 * the selection of the key hands). The other three stars are for the display and the filter.
 *
 * Sources: "Poker PRD Part 2", M4-09-R17, R18, M4-10-R2, R3, and the answer O5 of POKER-54. All functions are pure.
 */
import { deepFreeze } from './data-utils.js';

export const TAG_ID = Object.freeze({
  KEY_HAND: 'keyHand',
  TURNING_POINT: 'turningPoint',
  QUESTION: 'question',
  REVIEW_LATER: 'reviewLater',
});

/** The four tags in their fixed order (layout L3). */
export const TAGS = deepFreeze([
  { id: TAG_ID.KEY_HAND, color: 'gold', label: 'Key hand' },
  { id: TAG_ID.TURNING_POINT, color: 'orange', label: 'Turning point' },
  { id: TAG_ID.QUESTION, color: 'blue', label: 'Question' },
  { id: TAG_ID.REVIEW_LATER, color: 'purple', label: 'Review later' },
]);

/** The text of the gold star: it also names the reason of a key hand on P12 and P18. */
export const KEY_HAND_LABEL = TAGS[0].label;

/**
 * Gives the tags of a hand in their fixed order. A record of the old form has the mark "isImportant" and no tags:
 * its mark becomes the gold star (O5). A value that is not a tag is left out.
 * @param {{ tags?: unknown, isImportant?: boolean }} source - a record or an input
 * @returns {string[]} the TAG_ID values
 */
export function tagsOf(source) {
  if (!Array.isArray(source.tags)) {
    return source.isImportant ? [TAG_ID.KEY_HAND] : [];
  }
  return TAGS.map((tag) => tag.id).filter((id) => source.tags.includes(id));
}

/**
 * Selects a tag, or removes it when it is selected.
 * @param {string[]} tags - the tags of the hand
 * @param {string} tagId - a TAG_ID value
 * @returns {string[]} the new tags, in their fixed order
 * @throws {RangeError} if the tag is not one of the four tags
 */
export function toggleTag(tags, tagId) {
  if (!TAGS.some((tag) => tag.id === tagId)) {
    throw new RangeError(`"${tagId}" is not a tag.`);
  }
  return tagsOf({ tags: tags.includes(tagId) ? tags.filter((id) => id !== tagId) : [...tags, tagId] });
}

/**
 * Tells if a hand has the gold star "Key hand".
 * @param {object} source - a record or an input
 * @returns {boolean} true with the gold star
 */
export function hasGoldStar(source) {
  return tagsOf(source).includes(TAG_ID.KEY_HAND);
}

/**
 * Gives the texts of the tags of a hand.
 * @param {object} source - a record or an input
 * @returns {string[]} for example ["Key hand", "Question"]
 */
export function tagLabelsOf(source) {
  const selected = tagsOf(source);
  return TAGS.filter((tag) => selected.includes(tag.id)).map((tag) => tag.label);
}
