/**
 * The records of the sample tournament "2026-11-28 MTT NLH".
 *
 * - Hands #1 to #27: the one set of sample data of the card POKER-61 (known point KP24 of POKER-55). 9 hands are
 *   recorded, 2 of them are Drafts, and 18 hands are not recorded (a "Fold" with no input).
 * - Hands #28 to #87 of the ended tournament: the counts of the card POKER-63 with the hands #1 to #27 are 32 recorded
 *   hands, 10 Drafts, and 55 hands that are not recorded. The hands #59, #68, #81, #85, and #87 use the values of
 *   Part 3 (part3.js). The Developer of POKER-65 chose the other recorded hands. Their texts are examples.
 *
 * "recordId" is the internal number of a sample record. In the sample data it is the same as the display number.
 * The positions follow the rotation of 9 seats.
 */
import { SAMPLE_REF } from './sample-refs.js';

/** The hands #1 to #27, the oldest first. The time is the time of the record. A row with no kind is not recorded. */
export const IN_PROGRESS_RECORDS = [
  { recordId: 1, time: '14:08', position: 'CO' },
  { recordId: 2, time: '14:16', position: 'HJ' },
  { recordId: 3, time: '14:25', position: 'LJ' },
  { recordId: 4, time: '14:33', position: 'MP2' },
  { recordId: 5, time: '14:40', position: 'MP1' },
  { recordId: 6, time: '14:48', position: 'UTG' },
  { recordId: 7, time: '14:55', position: 'BB', kind: 'hand', text: 'T7o f' },
  { recordId: 8, time: '15:05', position: 'SB' },
  { recordId: 9, time: '15:12', position: 'BTN' },
  { recordId: 10, time: '15:16', position: 'CO' },
  { recordId: 11, time: '15:18', position: 'HJ' },
  { recordId: 12, time: '15:20', position: 'LJ' },
  { recordId: 13, time: '15:22', position: 'MP2', kind: 'hand', text: 'JJ r500 BB c / T52 b900 BB f' },
  { recordId: 14, time: '15:24', position: 'MP1' },
  { recordId: 15, time: '15:25', position: 'UTG' },
  { recordId: 16, time: '15:27', position: 'BB' },
  { recordId: 17, time: '15:28', position: 'SB' },
  { recordId: 18, time: '15:29', position: 'BTN' },
  {
    recordId: 19,
    time: '16:01',
    position: 'CO',
    kind: 'hand',
    text: 'A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣',
    tags: ['turningPoint'],
  },
  { recordId: 20, time: '16:03', position: 'HJ', kind: 'hand', text: 'A? r BB c / K72', isDraft: true, tags: ['keyHand'] },
  { recordId: 21, time: '16:04', position: 'LJ', kind: 'hand', text: 'AQs r1k BB r3k f', tags: ['question'] },
  { recordId: 22, time: '16:05', position: 'MP2', kind: 'hand', text: 'QQ ai', isDraft: true },
  { recordId: 23, time: '16:07', position: 'MP1', kind: 'hand', text: 'KJs r1200 BB r4k f' },
  { recordId: 24, time: '16:09', position: 'UTG', kind: 'hand', text: '72o f' },
  { recordId: 25, time: '16:11', position: 'BB' },
  { recordId: 26, time: '16:13', position: 'SB', kind: 'hand', text: 'AKo r2bb BB c / K72 b1k BB f', tags: ['keyHand'] },
  { recordId: 27, time: '16:15', position: 'BTN' },
];

/** The kinds of the hands #28 to #87 of the ended tournament. A hand that is in no list is not recorded. */
export const LATE_RECORD_KINDS = {
  firstRecordId: 28,
  lastRecordId: 87,
  completeHands: [31, 36, 42, 48, 50, 54, 59, 63, 68, 72, 76, 79, 81, 85, 87],
  drafts: [33, 40, 45, 52, 61, 66, 74, 83],
};

/** Example texts for the hands of the ended tournament that have no text of Part 3. */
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
  { recordId: 27, time: '16:15' },
  // Part 3 gives #59 in L12. L12 is from 19:45 to 20:15.
  { recordId: 59, time: '20:05' },
  { recordId: 68, time: '21:02' },
  { recordId: 81, time: '22:36' },
  // Part 3 gives #85 in L18. L18 starts at 23:00.
  { recordId: 85, time: '23:01' },
  { recordId: 87, time: '23:18' },
];

/**
 * The values of two sample hands before the clarified requirements (POKER-21). The drafts of P07, P08, P11, and P15 that
 * still apply show them, and the test tasks of T10 use the Draft. The tool "State list" and the test tasks put them in
 * the place of the text and of the marks of the sample hands #21 and #26.
 */
export const EARLIER_SAMPLE_HANDS = {
  draft26: { recordId: 26, text: 'AKo r2.5bb BB c', isDraft: true, tags: [] },
  twoReadings21: { recordId: 21, text: 'AQs r1k BB raise 3k f', isDraft: false, tags: [] },
};

/** The text of hand 28 of the drafts P06-Q and SB-10: an all-in that Hero lost (M5-05-A11). */
export const LOST_ALL_IN_TEXT = 'QQ ai BB c lose';

/** The references of the sample records of Part 3 that have their own values. */
export const LATE_SAMPLE_REFS = {
  59: SAMPLE_REF.ENDED_HAND_59,
  68: SAMPLE_REF.ENDED_HAND_68,
  81: SAMPLE_REF.ENDED_HAND_81,
  85: SAMPLE_REF.ENDED_HAND_85,
  87: SAMPLE_REF.ENDED_HAND_87,
};
