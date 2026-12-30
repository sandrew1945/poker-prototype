/**
 * The states of the pages P09 (History) and P10 (Chips), and of the
 * save-failed notice of M8-01, for the tool "State list": the states of the
 * drafts P09-hand-list-v2-2 to -5 and P10-chips-v2-2 to -5 ("Poker PRD Part
 * 2", section 4.4), and of M8-01-save-failed-v2-1 ("Poker PRD Part 3", section
 * 5.3). The new states P09-G, H, and L to N take the place of P09-A to P09-E,
 * and P10-J, L, and M take the place of P10-A, C, and B. Each state is data
 * (see state-list.js). A state can also have:
 * - handList: the page state of P09 (hand-list-view.js),
 * - chipsInput: the page state of P10 (chips-view.js),
 * - chipNotice: the notice after "Save snapshot" on the page before P10,
 * - input: the input of P06 (state-list-quick-input.js).
 */
import { CONDITION_ID, NETWORK, STORAGE } from './conditions.js';
import { deepFreeze } from './data-utils.js';
import { HAND_LIST_KIND, HAND_LIST_PANEL, HAND_LIST_SEGMENT } from './hand-list-view.js';
import { createRoute } from './navigation.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { CLOCK_STATUS, SITUATION_ID } from './situations.js';
import { LISTED_INPUT_KIND } from './state-list-quick-input.js';
import {
  SAMPLE_TIME_NOW, sampleTournament, timeLeft, tournamentAfterReBuy, tournamentBeforeHand, tournamentChange,
  tournamentWithPastHand, tournamentWithSnapshot, withRecordToParse,
} from './state-list-records.js';
import { TAG_ID } from './tags.js';
import { deleteRecord } from './tournament.js';

const P06 = createRoute('P06');
const P09 = createRoute('P09');
const P10 = createRoute('P10');
const NO_NETWORK = Object.freeze({ [CONDITION_ID.NETWORK]: NETWORK.OFF });
const STORAGE_FULL = Object.freeze({ [CONDITION_ID.STORAGE]: STORAGE.FULL });
const [STARTING_CHIPS] = SAMPLE_DATA.part2.chipSnapshots;
/** The past hand of P09-L and P08-I: a Draft after hand 12 (M4-10-R16, A12). */
const PAST_HAND = tournamentWithPastHand();

/** A new tournament with the starting chips and no record, at the start of L1 (draft P09-M). */
const EMPTY_LIST_CHANGES = Object.freeze([
  { path: 'tournament.clock.status', value: CLOCK_STATUS.RUNNING },
  { path: 'tournament.clock.remainingMs', value: (28 * 60 + 40) * 1000 },
  { path: 'tournament.table.isSet', value: true },
  { path: 'tournament.heroPosition', value: 'CO' },
  { path: 'tournament.chipSnapshots', value: [STARTING_CHIPS] },
]);

function handListState(stateId, name, { situationId = SITUATION_ID.IN_PROGRESS, changes = [], handList }) {
  return { stateId, name, group: 'P09', route: P09, situationId, conditions: {}, changes, handList };
}

function chipsState(stateId, name, { route = P10, conditions = {}, changes = [], chipsInput = null, chipNotice = null }) {
  return {
    stateId,
    name,
    group: 'P10',
    route,
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions,
    changes,
    chipsInput,
    chipNotice,
  };
}

const REVIEW = Object.freeze({ isReviewShown: true });
/** The snapshot 24,100 at 16:18, after hand 27: 11:34 of L5 is left (drafts P10-L and P10-M, M5-03-A1). */
const SNAPSHOT_24100_CHANGES = Object.freeze([tournamentChange(tournamentWithSnapshot(24100, '16:18')), timeLeft(11, 34)]);

export const HAND_LIST_AND_CHIPS_STATES = deepFreeze([
  handListState('P09-G', 'All hands', { handList: { segment: HAND_LIST_SEGMENT.ALL } }),
  handListState('P09-H', 'Hands to complete', { handList: { segment: HAND_LIST_SEGMENT.TO_COMPLETE } }),
  handListState('P09-I', 'Filter: tags', { handList: { tagFilter: [TAG_ID.KEY_HAND], panel: HAND_LIST_PANEL.FILTER } }),
  handListState('P09-J', 'Add a past hand', { handList: { panel: HAND_LIST_PANEL.ADD_PAST_HAND, afterRecordId: 12 } }),
  handListState('P09-K', 'Complete a hand that is not recorded', { handList: { list: HAND_LIST_KIND.NOT_RECORDED } }),
  handListState('P09-L', 'After the insert: the numbers moved', {
    changes: [tournamentChange(PAST_HAND.tournament)],
    handList: { focusRecordId: PAST_HAND.recordId },
  }),
  handListState('P09-M', 'No hands', { situationId: SITUATION_ID.BEFORE_START, changes: EMPTY_LIST_CHANGES, handList: {} }),
  handListState('P09-N', 'After the delete of hand 26', {
    changes: [tournamentChange(deleteRecord(sampleTournament(), 26))],
    handList: {},
  }),
  handListState('P09-F', 'Queue with no hands', {
    // The hands #20 and #22 are the two Drafts. The records #1 to #27 have the indexes 0 to 26.
    changes: [20, 22].map((recordId) => ({ path: `tournament.records.${recordId - 1}.isDraft`, value: false })),
    handList: { segment: HAND_LIST_SEGMENT.TO_COMPLETE },
  }),

  chipsState('P10-J', 'All hands are settled', { chipsInput: { text: '24.4k' } }),
  chipsState('P10-K', 'Hand 26 waits for the parse', {
    conditions: NO_NETWORK,
    changes: [tournamentChange(withRecordToParse(tournamentBeforeHand(27), 26)), timeLeft(15, 34)],
    chipsInput: { text: '24.4k' },
  }),
  chipsState('P10-L', 'Result strip after the save', { route: P06, changes: SNAPSHOT_24100_CHANGES, chipNotice: { isDialogOpen: false } }),
  chipsState('P10-M', 'Curve, reconciliation, and snapshots', { changes: SNAPSHOT_24100_CHANGES, chipsInput: REVIEW }),
  chipsState('P10-N', 'New snapshot after a Re-buy', {
    changes: [tournamentChange(tournamentAfterReBuy()), timeLeft(10, 34)],
    chipsInput: { text: '20000' },
  }),
  chipsState('P10-D', 'Edit and delete of a snapshot', {
    chipsInput: { isReviewShown: true, edit: { index: 3, text: '24300' } },
  }),
  chipsState('P10-E', 'Error of a value', { chipsInput: { text: '21..3' } }),
  chipsState('P10-H', 'Number that was not saved', { chipsInput: { text: '21', isNotSavedLastTime: true } }),
  chipsState('P10-F', 'No snapshot', {
    changes: [{ path: 'tournament.chipSnapshots', value: [] }],
    chipsInput: REVIEW,
  }),
  chipsState('P10-I', 'One snapshot: starting chips', {
    changes: [{ path: 'tournament.chipSnapshots', value: [STARTING_CHIPS] }],
    chipsInput: REVIEW,
  }),
  chipsState('P10-G', 'Snapshot of 0: Re-buy or end', {
    route: P06,
    changes: [tournamentChange(tournamentWithSnapshot(0))],
    chipNotice: { isDialogOpen: true },
  }),

  {
    stateId: 'SF-1',
    name: 'Save failed: quick input (P06)',
    group: 'SF',
    route: P06,
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions: STORAGE_FULL,
    changes: [],
    input: { kind: LISTED_INPUT_KIND.CURRENT, time: SAMPLE_TIME_NOW, text: 'AKo r2.5bb BB c', hasSaveFailed: true },
  },
  {
    stateId: 'SF-2',
    name: 'Save failed: chip snapshot (P10)',
    group: 'SF',
    route: P10,
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions: STORAGE_FULL,
    changes: [],
    chipsInput: { text: '21.3k', hasSaveFailed: true },
  },
]);
