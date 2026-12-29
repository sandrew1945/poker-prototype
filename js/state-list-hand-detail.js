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
import {
  DRAFT_26_CHANGES, sampleTournament, tournamentChange, tournamentWithPastHand, tournamentWithShowdownHand,
  TWO_READINGS_21_CHANGES,
} from './state-list-records.js';
import { deleteRecord } from './tournament.js';

const STATE_RECORDS = SAMPLE_DATA.handDetailStateRecords;
const SHOWS_RIVER = Object.freeze({ scrollTo: SCROLL_TARGET.RIVER });

function withShowdownHand(row) {
  return [tournamentChange(tournamentWithShowdownHand(row))];
}

function p08State(stateId, name, recordId, { conditions = {}, changes = [], detail = null } = {}) {
  return {
    stateId,
    name,
    group: 'P08',
    route: createRoute('P08', recordId),
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions,
    changes,
    detail,
  };
}

const PAST_HAND = tournamentWithPastHand();
/** The path of hand #20 in the session data. */
const HAND_20_PATH = 'tournament.records.19';

export const HAND_DETAIL_STATES = deepFreeze([
  p08State('P08-A', 'Complete hand with a showdown', 19),
  p08State('P08-B', 'Draft with unknown items', 26, { changes: DRAFT_26_CHANGES }),
  p08State('P08-C', 'Selection of a missing item', 26, {
    changes: DRAFT_26_CHANGES,
    detail: { openItem: OPEN_ITEM.RESULT },
  }),
  p08State('P08-D', 'Fields that are not sure', 21, { changes: TWO_READINGS_21_CHANGES }),
  p08State('P08-E', 'Readings of one field', 21, {
    changes: TWO_READINGS_21_CHANGES,
    detail: { panel: { kind: PANEL_KIND.READINGS, fieldId: 'preflop-1' } },
  }),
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
    changes: [{ path: `${HAND_20_PATH}.isToParse`, value: true }],
  }),
  p08State('P08-H', 'Parse failed, with retry', 20, {
    changes: [{ path: `${HAND_20_PATH}.isParseFailed`, value: true }],
  }),
  p08State('P08-I', 'Past hand with the mark "Added later"', PAST_HAND.recordId, {
    changes: [tournamentChange(PAST_HAND.tournament)],
  }),
  p08State('P08-J', 'Showdown: 3 players and a side pot', 15, {
    changes: withShowdownHand(STATE_RECORDS.hand15),
    detail: SHOWS_RIVER,
  }),
  p08State('P08-K', 'Showdown: tie', 9, { changes: withShowdownHand(STATE_RECORDS.hand9), detail: SHOWS_RIVER }),
  p08State('P08-L', 'Showdown: fuzzy hole cards, ranks only', 17, {
    changes: withShowdownHand(STATE_RECORDS.hand17),
    detail: SHOWS_RIVER,
  }),
  p08State('P08-M', 'Showdown: flush possible, result differs', 10, {
    changes: withShowdownHand(STATE_RECORDS.hand10),
    detail: SHOWS_RIVER,
  }),
  p08State('P08-N', 'Showdown: one card unknown', 7, {
    changes: withShowdownHand(STATE_RECORDS.hand7),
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
  // newest record: this state deletes the record #27 first.
  p08State('P08-Q', 'Question before AI review or share', 26, {
    changes: [tournamentChange(deleteRecord(sampleTournament(), 27)), ...DRAFT_26_CHANGES],
    detail: { panel: { kind: PANEL_KIND.HAND_OVER, target: REVIEW_TARGET.AI_REVIEW } },
  }),
]);
