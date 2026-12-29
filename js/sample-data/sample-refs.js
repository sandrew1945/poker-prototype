/**
 * The references of the sample records that have their own sample values: the hands of the drafts of P18 and P19
 * (cards POKER-36 and POKER-63). A standard record (standard-records.js) with a reference applies only to the sample
 * record with the same reference and the same text (hand-record.js, standardRecordOf). A record that the player types
 * has no reference. Thus a typed text such as "JJ" never gets the values of a key hand.
 */
export const SAMPLE_REF = Object.freeze({
  ENDED_HAND_87: 'tournament-2026-11-28#87',
  ENDED_HAND_85: 'tournament-2026-11-28#85',
  ENDED_HAND_81: 'tournament-2026-11-28#81',
  ENDED_HAND_68: 'tournament-2026-11-28#68',
  ENDED_HAND_59: 'tournament-2026-11-28#59',
  MAIN_EVENT_HAND_81: 'main-event-day-1#81',
  MAIN_EVENT_HAND_77: 'main-event-day-1#77',
});
