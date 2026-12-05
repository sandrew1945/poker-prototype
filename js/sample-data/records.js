/**
 * Records that the page drafts do not give. The Developer of POKER-25 chose
 * them so that the counts of Part 2 and Part 3 agree:
 *
 * - Records #1 to #18: 13 one-tap folds, 3 skips, and 2 hands with no missing
 *   items (#7 and #10). With the records #19 to #27 of Part 2, the counts are
 *   23 recorded, 4 skipped, and 3 Drafts.
 * - Records #28 to #102 of the ended tournament: 40 one-tap folds, 11 skips,
 *   17 hands with no missing items, and 7 Drafts. With the records #1 to #27,
 *   the counts are those of Part 3: 87 recorded, 15 skipped, 55 one-tap folds,
 *   32 hands with content, 22 with no missing items, and 10 Drafts.
 *
 * The text of hand #10 comes from Part 3 ("Hand 10 as a card"). The other texts
 * are examples of the Developer.
 *
 * Part 3 names #7 and #12 as the hands of the AI summary in L1 to L3. But its
 * first stage review has only 2 hands with content in L1 to L3, and it gives
 * the full hand #10. Thus #10 has content, and #12 is a one-tap fold.
 *
 * The hands #28, #44, #58, #71, #89, #96, and #102 use the values of Part 3
 * (part3.js). The other records follow the rotation of 9 seats.
 */
import { SAMPLE_REF } from './sample-refs.js';

/** Records #1 to #18 of the sample tournament. The time is the time of the record. */
export const EARLY_RECORDS = [
  { handNumber: 1, time: '14:03', position: 'CO', kind: 'fold' },
  { handNumber: 2, time: '14:10', position: 'HJ', kind: 'fold' },
  { handNumber: 3, time: '14:17', position: 'LJ', kind: 'fold' },
  { handNumber: 4, time: '14:24', position: 'MP2', kind: 'skip' },
  { handNumber: 5, time: '14:31', position: 'MP1', kind: 'fold' },
  { handNumber: 6, time: '14:38', position: 'UTG', kind: 'fold' },
  { handNumber: 7, time: '14:45', position: 'BB', kind: 'hand', text: 'KQs BTN r375 c / Q83 b400 BTN f' },
  { handNumber: 8, time: '14:52', position: 'SB', kind: 'fold' },
  { handNumber: 9, time: '14:59', position: 'BTN', kind: 'fold' },
  {
    handNumber: 10,
    time: '15:06',
    position: 'CO',
    kind: 'hand',
    text: 'AKo r500 BTN c / K♠7♠2♠ x BTN x / 5♦ x BTN x / 9♥ b2000 BTN c / BTN JTs',
  },
  { handNumber: 11, time: '15:13', position: 'HJ', kind: 'skip' },
  { handNumber: 12, time: '15:20', position: 'LJ', kind: 'fold' },
  { handNumber: 13, time: '15:27', position: 'MP2', kind: 'fold' },
  { handNumber: 14, time: '15:33', position: 'MP1', kind: 'fold' },
  { handNumber: 15, time: '15:39', position: 'UTG', kind: 'fold' },
  { handNumber: 16, time: '15:45', position: 'BB', kind: 'skip' },
  { handNumber: 17, time: '15:51', position: 'SB', kind: 'fold' },
  { handNumber: 18, time: '15:57', position: 'BTN', kind: 'fold' },
];

/**
 * The kinds of the records #28 to #102 of the ended tournament. A hand number
 * that is in no list is a one-tap fold.
 */
export const LATE_RECORD_KINDS = {
  firstHandNumber: 28,
  lastHandNumber: 102,
  handsWithNoMissingItems: [31, 36, 44, 47, 49, 53, 58, 62, 66, 71, 76, 81, 85, 89, 96, 99, 102],
  drafts: [28, 40, 55, 69, 79, 92, 98],
  skips: [30, 38, 45, 51, 60, 64, 73, 83, 87, 94, 100],
};

/** Example texts for the hands of the ended tournament that have no key-hand text. */
export const LATE_HAND_TEXTS = [
  'TT r BB c / 852 x b BB f',
  'AJo r BTN c / J74 b BTN c / 2♣ x x / 9♦ b BTN f',
  // No all-in: the drafts of P18 and P19 give the key hands of the tournament (card POKER-36).
  'KK r BB c / Q84 b BB f',
  '99 BTN r c / A62 x x / 4♥ x b BTN f',
];

/** Example texts for the Drafts of the ended tournament. */
export const LATE_DRAFT_TEXTS = ['A? r BB c', 'QJs c / K95', '88 r'];

/** Times of some records of the ended tournament. The other times are between them. */
export const LATE_TIME_ANCHORS = [
  { handNumber: 27, time: '16:15' },
  { handNumber: 44, time: '18:32' },
  { handNumber: 71, time: '21:02' },
  { handNumber: 89, time: '22:36' },
  // Part 3 gives #96 in L18. L18 starts at 23:00.
  { handNumber: 96, time: '23:01' },
  { handNumber: 102, time: '23:18' },
];

/**
 * What the parse of the App gives for sample texts that have no standard
 * record (standard-records.js). The prototype has no parse (POKER-24, B6).
 * The pages P09 and P10 (card POKER-29) use these facts:
 *
 * - missingItemTexts: the missing items of a Draft in the queue "To complete"
 *   (draft P09-B: "Missing: actions after the all-in, result").
 * - net and isNetUnsure: the known net result of a hand, for the ledger of
 *   the reconciliation (M5-03). The values give the rows of the draft P10-B:
 *   the hand #7 gives the ledger +1,900 of the interval 14:00 → 14:58, and the
 *   hand #10 gives the ledger −2,400 of the interval 14:58 → 15:31. The result
 *   of #10 is not sure: the board has three spades and BTN shows "JTs", so a
 *   flush is possible (M4-12-R13). Thus the draft highlights that ledger
 *   (M5-03-R7). P08 does not show these nets, because the prototype has no
 *   standard record for these texts.
 */
export const SAMPLE_PARSE_FACTS = [
  { text: 'QQ ai', missingItemTexts: ['actions after the all-in', 'result'] },
  { text: 'A? r BB c / K72', missingItemTexts: ['hole cards', 'actions after the flop', 'result'] },
  { text: 'KQs BTN r375 c / Q83 b400 BTN f', net: 1900 },
  { text: 'AKo r500 BTN c / K♠7♠2♠ x BTN x / 5♦ x BTN x / 9♥ b2000 BTN c / BTN JTs', net: -2400, isNetUnsure: true },
  // The key hands of "Main Event Day 1" (draft P19-C, card POKER-36). The sample reference keeps these facts on the
  // sample records: a record that the player types with the same text does not get them (sample-refs.js).
  { sampleRef: SAMPLE_REF.MAIN_EVENT_HAND_81, text: 'K♠K♥ ai', net: -180000 },
  { sampleRef: SAMPLE_REF.MAIN_EVENT_HAND_77, text: 'A♦Q♦ ai', net: 325000 },
];
