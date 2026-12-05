/**
 * The states of the page P08 (Hand detail) for the tool "State list": the 17
 * states of the drafts P08-hand-detail-v2-1 to -6 ("Poker PRD Part 2",
 * section 4.4). Each state is data (see state-list.js). A state of P08 can
 * also have "detail": the panel, the dialog, or the part of the page to show
 * first (hand-detail-view.js).
 *
 * The drafts P08-J to P08-N use the hands #15, #9, #17, #10, and #7 with
 * showdowns (POKER-21, D12). In the sample data these hands have different
 * records. Each of these states puts the record of its draft in the place of
 * the sample record, with the context values of the draft.
 */
import { CONDITION_ID, NETWORK } from './conditions.js';
import { deepFreeze } from './data-utils.js';
import { OPEN_ITEM, PANEL_KIND, REVIEW_TARGET, SCROLL_TARGET } from './hand-detail-view.js';
import { createRoute } from './navigation.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { SITUATION_ID } from './situations.js';
import { blindsOf, findLevel } from './structure.js';
import { RECORD_KIND } from './tournament.js';

const STATE_RECORDS = SAMPLE_DATA.handDetailStateRecords;
const SHOWS_RIVER = Object.freeze({ scrollTo: SCROLL_TARGET.RIVER });

/** The records #1 to #27 have the indexes 0 to 26. */
function recordIndex(handNumber) {
  return handNumber - 1;
}

function blindsOfLevel(levelId) {
  return blindsOf(findLevel(SAMPLE_DATA.part1.structure, levelId));
}

/**
 * A hand of a showdown draft, with the context of the draft. The states of P15 and P17 use the hand of P08-M too.
 * @param {{ handNumber: number, time: string, level: string, position: string, chips: number, text: string,
 *   isDraft?: boolean }} row - a record of HAND_DETAIL_STATE_RECORDS
 * @returns {object} the record
 */
export function showdownRecord({ handNumber, time, level, position, chips, text, isDraft = false }) {
  return {
    handNumber,
    kind: RECORD_KIND.HAND,
    text,
    isImportant: false,
    isDraft,
    isPositionToCalibrate: false,
    isToParse: false,
    context: { time, level, blinds: blindsOfLevel(level), heroPosition: position, isPositionToCalibrate: false, chips },
  };
}

/** The past hand of P08-I: hand 28 after hand 12 (M4-10-R16). */
function pastHandRecord({ handNumber, afterHandNumber, savedAt, level, text, isDraft }) {
  return {
    handNumber,
    kind: RECORD_KIND.HAND,
    text,
    isImportant: false,
    isDraft,
    isPositionToCalibrate: false,
    isToParse: false,
    isPastHand: true,
    afterHandNumber,
    savedAt,
    context: { time: savedAt, level, blinds: blindsOfLevel(level), heroPosition: null, isPositionToCalibrate: false, chips: null },
  };
}

function replaceWith(row) {
  return { path: `tournament.records.${recordIndex(row.handNumber)}`, value: showdownRecord(row) };
}

function p08State(stateId, name, handNumber, { conditions = {}, changes = [], detail = null } = {}) {
  return {
    stateId,
    name,
    group: 'P08',
    route: createRoute('P08', handNumber),
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions,
    changes,
    detail,
  };
}

const PAST_HAND = STATE_RECORDS.pastHand;

export const HAND_DETAIL_STATES = deepFreeze([
  p08State('P08-A', 'Complete hand with a showdown', 19),
  p08State('P08-B', 'Draft with unknown items', 26),
  p08State('P08-C', 'Selection of a missing item', 26, { detail: { openItem: OPEN_ITEM.RESULT } }),
  p08State('P08-D', 'Fields that are not sure', 21),
  p08State('P08-E', 'Readings of one field', 21, { detail: { panel: { kind: PANEL_KIND.READINGS, fieldId: 'preflop-1' } } }),
  p08State('P08-F', 'Edit of one field', 19, {
    detail: {
      panel: {
        kind: PANEL_KIND.ACTION,
        fieldId: 'flop-0',
        actionType: 'bet',
        amountText: '1,250',
        unit: 'chips',
        hasError: false,
      },
    },
  }),
  p08State('P08-G', 'Hand that waits for the parse, no network', 20, {
    conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF },
  }),
  p08State('P08-H', 'Parse failed, with retry', 20, {
    changes: [{ path: `tournament.records.${recordIndex(20)}.isParseFailed`, value: true }],
  }),
  p08State('P08-I', 'Past hand with the mark "Added later"', PAST_HAND.handNumber, {
    changes: [
      { path: 'tournament.records', insertAt: PAST_HAND.afterHandNumber, value: pastHandRecord(PAST_HAND) },
      { path: 'tournament.nextHandNumber', value: PAST_HAND.handNumber + 1 },
      { path: 'tournament.counts', value: { recorded: 24, skipped: 4, pending: 4 } },
    ],
  }),
  p08State('P08-J', 'Showdown: 3 players and a side pot', 15, {
    changes: [replaceWith(STATE_RECORDS.hand15)],
    detail: SHOWS_RIVER,
  }),
  p08State('P08-K', 'Showdown: tie', 9, { changes: [replaceWith(STATE_RECORDS.hand9)], detail: SHOWS_RIVER }),
  p08State('P08-L', 'Showdown: fuzzy hole cards, ranks only', 17, {
    changes: [replaceWith(STATE_RECORDS.hand17)],
    detail: SHOWS_RIVER,
  }),
  p08State('P08-M', 'Showdown: flush possible, result differs', 10, {
    changes: [replaceWith(STATE_RECORDS.hand10)],
    detail: SHOWS_RIVER,
  }),
  p08State('P08-N', 'Showdown: one card unknown', 7, {
    changes: [replaceWith(STATE_RECORDS.hand7), { path: 'tournament.counts', value: { recorded: 23, skipped: 4, pending: 4 } }],
    detail: SHOWS_RIVER,
  }),
  p08State('P08-O', 'Edit of the context of one hand', 19, {
    detail: {
      panel: {
        kind: PANEL_KIND.CONTEXT,
        levelText: 'L5',
        smallBlindText: '200',
        bigBlindText: '400',
        anteText: '400',
        position: 'CO',
        hasError: false,
      },
    },
  }),
  p08State('P08-P', 'Delete of a hand: confirmation', 26, { detail: { panel: { kind: PANEL_KIND.DELETE } } }),
  // P08-Q: the App asks only when it cannot know that the hand is over (M6-01-R20). Hand 26 is then the
  // newest record: this state deletes the record #27 first. The number 27 is not used again.
  p08State('P08-Q', 'Question before AI review or share', 26, {
    changes: [
      { path: 'tournament.records', removeAt: recordIndex(27) },
      { path: 'tournament.counts', value: { recorded: 22, skipped: 4, pending: 3 } },
    ],
    detail: { panel: { kind: PANEL_KIND.HAND_OVER, target: REVIEW_TARGET.AI_REVIEW } },
  }),
]);
