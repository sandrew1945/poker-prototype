/**
 * The references of the sample records that have their own sample values: the key hands of the drafts of P18 and
 * P19 (card POKER-36). A standard record (standard-records.js) or parse facts (records.js) with a reference apply
 * only to the sample record with the same reference and the same text (hand-record.js, standardRecordOf). A record
 * that the player types has no reference. Thus a typed text such as "JJ" never gets the values of a key hand.
 */
export const SAMPLE_REF = Object.freeze({
  ENDED_HAND_102: 'tournament-2026-11-28#102',
  ENDED_HAND_89: 'tournament-2026-11-28#89',
  ENDED_HAND_71: 'tournament-2026-11-28#71',
  ENDED_HAND_44: 'tournament-2026-11-28#44',
  MAIN_EVENT_HAND_81: 'main-event-day-1#81',
  MAIN_EVENT_HAND_77: 'main-event-day-1#77',
});
