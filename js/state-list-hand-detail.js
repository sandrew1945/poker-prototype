/**
 * The states of the page P08 (Hand detail) for the tool "State list": the 24
 * states of the drafts P08-hand-detail-v2-1 to -10 ("Poker PRD Part 2",
 * section 4.4) that apply. The drafts v2-7 to -10 replace P08-B, P08-C, P08-G,
 * P08-O, and P08-Q (card POKER-61). Each state is data (see state-list.js). A
 * state of P08 can also have "detail": the panel, the pop-up, the open missing
 * item, or the part of the page to show first (hand-detail-view.js).
 *
 * The drafts P08-J to P08-N use the hands #15, #9, #17, #10, and #7 with
 * showdowns (POKER-21, D12). In the sample data these hands have different
 * records. Each of these states puts the record of its draft in the place of
 * the sample record, with the context values of the draft.
 */
import { CONDITION_ID, NETWORK } from './conditions.js';
import { deepFreeze } from './data-utils.js';
import { createContextPanel, PANEL_KIND, REVIEW_TARGET, SCROLL_TARGET } from './hand-detail-view.js';
import { MISSING_ITEM, OUTCOME, withOpponentToggled } from './hand-record.js';
import { createRoute } from './navigation.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { SITUATION_ID } from './situations.js';
import {
  sampleTournament, timeLeft, tournamentBeforeHand, tournamentChange, tournamentWithHand28, tournamentWithPastHand,
  tournamentWithRecordEdit,
  tournamentWithShowdownHand, TWO_READINGS_21_CHANGES, withRecordToParse,
} from './state-list-records.js';
import { findRecord } from './tournament.js';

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

function contextPanel(recordId, { position, startChips }) {
  const { context } = findRecord(sampleTournament(), recordId);
  return createContextPanel(context, { position, startChips, appliesToLater: false });
}

export const HAND_DETAIL_STATES = deepFreeze([
  p08State('P08-A', 'Complete hand with a showdown', 19),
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
  p08State('P08-P', 'Delete of a hand: confirmation', 26, { detail: { panel: { kind: PANEL_KIND.DELETE } } }),
  p08State('P08-R', 'Win and settled (L5)', 26),
  p08State('P08-S', 'Draft with missing items', 22),
  p08State('P08-T', 'Not recorded, blind and Ante paid', 25),
  p08State('P08-U', 'Missing information: AI review (L6 a)', 22, {
    detail: { panel: { kind: PANEL_KIND.MISSING, target: REVIEW_TARGET.AI_REVIEW } },
  }),
  p08State('P08-V', 'Missing information: share (L6 b)', 22, {
    detail: { panel: { kind: PANEL_KIND.MISSING, target: REVIEW_TARGET.SEND_TO_FRIEND } },
  }),
  p08State('P08-W', 'Missing information: add the result', 22, {
    changes: [tournamentChange(tournamentWithRecordEdit(22, (record) => withOpponentToggled(record, 'BB')))],
    detail: { panel: { kind: PANEL_KIND.MISSING, target: REVIEW_TARGET.AI_REVIEW }, openItem: MISSING_ITEM.RESULT },
  }),
  p08State('P08-X', 'Edit context with the start chips (L7)', 26, {
    detail: { panel: contextPanel(26, { position: 'SB', startChips: 23200 }) },
  }),
  p08State('P08-Y', 'Edit context: start chips not known', 27, {
    conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF },
    changes: [tournamentChange(withRecordToParse(sampleTournament(), 26))],
    detail: { panel: contextPanel(27, { position: 'BTN', startChips: null }) },
  }),
  p08State('P08-Z', 'Edit the result', 26, {
    detail: { panel: { kind: PANEL_KIND.RESULT, outcome: OUTCOME.WON, netText: '+1,000', isNetTyped: true, hasError: false } },
  }),
  p08State('P08-AA', 'Hand that waits for the parse, no network', 26, {
    conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF },
    changes: [tournamentChange(withRecordToParse(tournamentBeforeHand(27), 26)), timeLeft(15, 34)],
  }),
  p08State('P08-AB', 'Hero folded after a raise', 23),
  p08State('P08-AC', 'The App is not sure who V is', 28, {
    changes: [tournamentChange(tournamentWithHand28({ text: STATE_RECORDS.unsureOpponent28.text, isDraft: true })), timeLeft(10, 34)],
  }),
]);
