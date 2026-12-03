/**
 * The states of the pages P09 (Hand list and queue) and P10 (Chips), and of
 * the save-failed notice of M8-01, for the tool "State list": the 17 states of
 * the drafts P09-hand-list-v2-1 and -2, P10-chips-v2-1 to -3 ("Poker PRD
 * Part 2", section 4.4), and M8-01-save-failed-v2-1 ("Poker PRD Part 3",
 * section 5.3). Each state is data (see state-list.js). A state can also have:
 * - handList: the page state of P09 (hand-list-model.js),
 * - chipsInput: the page state of P10 (chips-view.js),
 * - chipNotice: the notice after "Save snapshot" on the page before P10,
 * - draft: the input of P07 (state-list.js).
 */
import { CONDITION_ID, STORAGE } from './conditions.js';
import { deepFreeze } from './data-utils.js';
import { HAND_LIST_SEGMENT } from './hand-list-model.js';
import { createRoute } from './navigation.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { CLOCK_STATUS, SITUATION_ID } from './situations.js';
import { blindsOf, findLevel } from './structure.js';
import { RECORD_KIND } from './tournament.js';

const P06 = createRoute('P06');
const P07 = createRoute('P07');
const P09 = createRoute('P09');
const P10 = createRoute('P10');
const STORAGE_FULL = Object.freeze({ [CONDITION_ID.STORAGE]: STORAGE.FULL });
/** The time of the input of hand 28 and of the new snapshot in the drafts of Part 2. */
const NEW_TIME = '16:17';
const PAST_HAND = SAMPLE_DATA.handDetailStateRecords.pastHand;
const [STARTING_CHIPS] = SAMPLE_DATA.part2.chipSnapshots;

/** The records #1 to #27 have the indexes 0 to 26. */
function recordIndex(handNumber) {
  return handNumber - 1;
}

function blindsOfLevel(levelId) {
  return blindsOf(findLevel(SAMPLE_DATA.part1.structure, levelId));
}

/** The past hand of P09-D and P08-I: hand 28 after hand 12, a Draft (M4-10-R16, A12). */
function pastHandRecord() {
  return {
    handNumber: PAST_HAND.handNumber,
    kind: RECORD_KIND.HAND,
    text: PAST_HAND.text,
    isImportant: false,
    isDraft: PAST_HAND.isDraft,
    isPositionToCalibrate: false,
    isToParse: false,
    isPastHand: true,
    afterHandNumber: PAST_HAND.afterHandNumber,
    savedAt: PAST_HAND.savedAt,
    context: {
      time: PAST_HAND.savedAt,
      level: PAST_HAND.level,
      blinds: blindsOfLevel(PAST_HAND.level),
      heroPosition: null,
      isPositionToCalibrate: false,
      chips: null,
    },
  };
}

/** A new snapshot after the last record #27, in L5 (drafts P10-C and P10-G). */
function newSnapshotChanges(chips) {
  const snapshot = {
    time: NEW_TIME,
    levelId: 'L5',
    blinds: blindsOfLevel('L5'),
    chips,
    isStartingChips: false,
    afterHandNumber: 27,
  };
  return [
    { path: 'tournament.chipSnapshots', insertAt: SAMPLE_DATA.part2.chipSnapshots.length, value: snapshot },
    { path: 'tournament.chips', value: chips },
  ];
}

/** A new tournament with the starting chips and no record, at the start of L1 (draft P09-C). */
const EMPTY_LIST_CHANGES = Object.freeze([
  { path: 'tournament.clock.status', value: CLOCK_STATUS.RUNNING },
  { path: 'tournament.clock.remainingMs', value: (28 * 60 + 40) * 1000 },
  { path: 'tournament.table.isSet', value: true },
  { path: 'tournament.heroPosition', value: 'CO' },
  { path: 'tournament.chips', value: STARTING_CHIPS.chips },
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

export const HAND_LIST_AND_CHIPS_STATES = deepFreeze([
  handListState('P09-A', 'All hands', { handList: { segment: HAND_LIST_SEGMENT.ALL } }),
  handListState('P09-B', 'Queue: hands to complete', { handList: { segment: HAND_LIST_SEGMENT.TO_COMPLETE } }),
  handListState('P09-C', 'Empty list', {
    situationId: SITUATION_ID.BEFORE_START,
    changes: EMPTY_LIST_CHANGES,
    handList: { segment: HAND_LIST_SEGMENT.ALL },
  }),
  handListState('P09-D', 'After the add of a past hand', {
    changes: [
      { path: 'tournament.records', insertAt: PAST_HAND.afterHandNumber, value: pastHandRecord() },
      { path: 'tournament.nextHandNumber', value: PAST_HAND.handNumber + 1 },
      { path: 'tournament.counts', value: { recorded: 24, skipped: 4, pending: 4 } },
    ],
    handList: { segment: HAND_LIST_SEGMENT.ALL, focusHandNumber: PAST_HAND.handNumber },
  }),
  handListState('P09-E', 'After the delete of hand 26', {
    changes: [
      { path: 'tournament.records', removeAt: recordIndex(26) },
      { path: 'tournament.counts', value: { recorded: 22, skipped: 4, pending: 2 } },
    ],
    handList: { segment: HAND_LIST_SEGMENT.ALL },
  }),
  handListState('P09-F', 'Queue with no hands', {
    changes: [
      ...[20, 22, 26].map((handNumber) => ({ path: `tournament.records.${recordIndex(handNumber)}.isDraft`, value: false })),
      { path: 'tournament.counts', value: { recorded: 23, skipped: 4, pending: 0 } },
    ],
    handList: { segment: HAND_LIST_SEGMENT.TO_COMPLETE },
  }),

  chipsState('P10-A', 'Input of a snapshot', { chipsInput: { text: '21.3k' } }),
  chipsState('P10-C', 'Result strip after the save', {
    route: P06,
    changes: newSnapshotChanges(21300),
    chipNotice: { isDialogOpen: false },
  }),
  chipsState('P10-B', 'Curve, reconciliation, and snapshots', { chipsInput: REVIEW }),
  chipsState('P10-D', 'Edit and delete of a snapshot', {
    chipsInput: { isReviewShown: true, edit: { index: 3, text: '24300' } },
  }),
  chipsState('P10-E', 'Error of a value', { chipsInput: { text: '21..3' } }),
  chipsState('P10-H', 'Number that was not saved', { chipsInput: { text: '21', isNotSavedLastTime: true } }),
  chipsState('P10-F', 'No snapshot', {
    changes: [
      { path: 'tournament.chipSnapshots', value: [] },
      { path: 'tournament.chips', value: null },
    ],
    chipsInput: REVIEW,
  }),
  chipsState('P10-I', 'One snapshot: starting chips', {
    changes: [
      { path: 'tournament.chipSnapshots', value: [STARTING_CHIPS] },
      { path: 'tournament.chips', value: STARTING_CHIPS.chips },
    ],
    chipsInput: REVIEW,
  }),
  chipsState('P10-G', 'Snapshot of 0: Re-buy or end', {
    route: P06,
    changes: newSnapshotChanges(0),
    chipNotice: { isDialogOpen: true },
  }),

  {
    stateId: 'SF-1',
    name: 'Save failed: hand input (P07)',
    group: 'SF',
    route: P07,
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions: STORAGE_FULL,
    changes: [],
    // The kind "new" is LISTED_DRAFT_KIND.NEW of state-list.js (that module imports this one).
    draft: { kind: 'new', time: NEW_TIME, text: 'AKo r2.5bb BB c', hasSaveFailed: true },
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
