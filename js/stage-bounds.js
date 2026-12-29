/**
 * The bounds of the stage reviews by the internal number of a hand (stage-data.js, "fromRecordId" and "toRecordId").
 *
 * When a hand goes away ("Delete" or "Undo"), a bound at this hand moves to the hand before it. Thus a stage keeps its
 * other hands, and the next stage has all the hands after the review.
 *
 * Sources: "Poker PRD Part 2", M4-04-R7, M4-10-R18, R19, and "Poker PRD Part 3", M6-02-R2, R12, R15.
 * All functions are pure.
 */
import { isObject } from './data-utils.js';

/** The bound before the first hand. No record has this internal number: the numbers start at 1. */
const BEFORE_FIRST_HAND = 0;

/**
 * Gives the position after a bound in the list of the records.
 * @param {object[]} records - the records, in the order of the hands
 * @param {number} recordId - the bound: the internal number of a record, or the bound before the first hand
 * @returns {number} the index of the first record after the bound; 0 for the bound before the first hand
 */
export function positionAfterBound(records, recordId) {
  return records.findIndex((record) => record.id === recordId) + 1;
}

/**
 * Moves the bounds at a hand that goes away to the hand before it, in the saved reviews and in the request that waits.
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the hand that goes away
 * @param {number | null} previousId - the internal number of the hand before it, or null for the first hand
 * @returns {{ stageReviews?: object[], stageRequest?: object | null }} the changed parts of the tournament; a part that
 *   the tournament does not have is not in the result
 */
export function stageReviewsWithoutRecord(tournament, recordId, previousId) {
  const { stageReviews, stageRequest } = tournament;
  const moved = (bound) => (bound === recordId ? previousId ?? BEFORE_FIRST_HAND : bound);
  const withStageMoved = (item) => ({
    ...item,
    stage: { ...item.stage, fromRecordId: moved(item.stage.fromRecordId), toRecordId: moved(item.stage.toRecordId) },
  });
  const withoutRecord = (review) => ({
    ...withStageMoved(review),
    basis: {
      ...review.basis,
      recordIds: review.basis.recordIds.filter((id) => id !== recordId),
      lastRecordId: moved(review.basis.lastRecordId),
    },
  });
  return {
    ...(Array.isArray(stageReviews) ? { stageReviews: stageReviews.map(withoutRecord) } : {}),
    ...(isObject(stageRequest) ? { stageRequest: withStageMoved(stageRequest) } : {}),
  };
}
