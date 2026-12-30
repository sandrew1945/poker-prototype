/**
 * The one place of the sample data of the prototype. Each page gets its sample
 * data from this module, through a session copy (see situations.js).
 *
 * The data are frozen: they do not change. A session of the prototype works on
 * a copy. The numbers and the names are examples, not target values.
 *
 * Where the sample values are:
 * - The records are in records.js. The hands #1 to #27 are the sample data of the card POKER-61.
 * - The standard records of the sample hands (P08) are in standard-records.js.
 * - The chats of the friends (P13, P14) are in social.js.
 * - The sample texts of the export files of P16 stay in export-files.js, but this
 *   module does not import them: P16 is not in the product (card POKER-47).
 */
import { deepFreeze } from '../data-utils.js';
import { PART1 } from './part1.js';
import { PART2 } from './part2.js';
import { PART3 } from './part3.js';
import {
  EARLIER_SAMPLE_HANDS, IN_PROGRESS_RECORDS, LATE_DRAFT_TEXTS, LATE_HAND_TEXTS, LATE_RECORD_KINDS, LATE_SAMPLE_REFS,
  LATE_TIME_ANCHORS, LOST_ALL_IN_TEXT,
} from './records.js';
import { SOCIAL } from './social.js';
import { HAND_DETAIL_STATE_RECORDS, STANDARD_RECORDS } from './standard-records.js';

export const SAMPLE_DATA = deepFreeze({
  part1: PART1,
  part2: PART2,
  part3: PART3,
  social: SOCIAL,
  records: {
    inProgress: IN_PROGRESS_RECORDS,
    earlierHands: EARLIER_SAMPLE_HANDS,
    lostAllInText: LOST_ALL_IN_TEXT,
    lateKinds: LATE_RECORD_KINDS,
    lateHandTexts: LATE_HAND_TEXTS,
    lateDraftTexts: LATE_DRAFT_TEXTS,
    lateTimeAnchors: LATE_TIME_ANCHORS,
    lateSampleRefs: LATE_SAMPLE_REFS,
  },
  standardRecords: STANDARD_RECORDS,
  handDetailStateRecords: HAND_DETAIL_STATE_RECORDS,
});
