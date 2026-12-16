/**
 * The tool "State list": the states of the page drafts that the Human can open
 * directly, in groups for each page.
 *
 * A state is data: the state ID, a short name, the group, the route of the
 * page, the sample situation, the conditions, and the data changes that the
 * state needs. A data change is { path, value }: the path of a field of the
 * session data, for example "tournament.clock.status". A path can name an
 * item of a list by its index, for example "tournament.records.26.text".
 * A change can also add an item to a list ({ path, insertAt, value }) or
 * remove one ({ path, removeAt }).
 * A state of P07 also has "draft": the input of the page (LISTED_DRAFT_KIND).
 * A state of P08 can have "detail": the panel or the dialog of the page
 * (state-list-hand-detail.js). A state of P09 or P10 can have "handList",
 * "chipsInput", and "chipNotice" (state-list-hands-chips.js). A state of P01,
 * P02, or P03 can have "accountView", "tournamentListView",
 * "tournamentInfoView", and "chipNotice" (state-list-tournaments.js). A state
 * of P04 can have "clockView" (state-list-clock.js). A state of P05 can have
 * "tableView" (state-list-table.js). A state of P12 can have "stageView"
 * (state-list-ai.js, with the states of P11). A state of P13 or P14 can have
 * "socialView" (state-list-social.js). A state of P15 can have "shareView"
 * (state-list-share.js, with the states of P17). A state of P18 can have
 * "postView" (state-list-post.js, with the states of P19). The list has no
 * state of P16: P16 is not in the product (card POKER-47).
 * All functions are pure.
 *
 * Sources: the drafts P01-account-v2-1 and -2, P02-tournament-list-v2-1 and
 * -2, P03-tournament-info-v2-1 to -3, SB-status-bar-v2-1 and -2 (Part 1), the drafts
 * P06-live-main-v2-1 to -4, P07-hand-input-v2-1 to -4, P08-hand-detail-v2-1
 * to -6, P09-hand-list-v2-1 and -2, and P10-chips-v2-1 to -3 (Part 2,
 * section 4.4; the draft P06-live-main-v2-4 of the card POKER-49 replaces the
 * frame P06-F of -2), the draft M8-01-save-failed-v2-1, and the drafts
 * P11-ai-hand-review-v2-1 to -4, P12-stage-review-v2-1 to -4, P13-friends-v2-1 to -6, P14-chat-v2-1 to -3,
 * P15-card-share-v2-1 to -5, P17-share-page-v2-1 and -2, P18-tournament-review-v2-1 to -4,
 * and P19-result-card-v2-1 to -3 (Part 3, section 5.3).
 */
import { MS_PER_MINUTE } from './clock.js';
import { deepCopy, deepFreeze, isObject } from './data-utils.js';
import { createRoute } from './navigation.js';
import { findAppPage, isAppPageId } from './page-map.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { CLOCK_STATUS, SITUATION_ID } from './situations.js';
import { AI_REVIEW_STATES } from './state-list-ai.js';
import { AUTOMATIC_CHANGE_STATE, CLOCK_PAGE_STATES, STRUCTURE_ENDED_CHANGES } from './state-list-clock.js';
import { HAND_DETAIL_STATES } from './state-list-hand-detail.js';
import { HAND_LIST_AND_CHIPS_STATES } from './state-list-hands-chips.js';
import { POST_TOURNAMENT_STATES } from './state-list-post.js';
import { SHARE_STATES } from './state-list-share.js';
import { SOCIAL_STATES } from './state-list-social.js';
import { SEAT_4_BUST_CHANGES, TABLE_PAGE_STATES, TEN_SEATS_CHANGES } from './state-list-table.js';
import { TOURNAMENT_PAGE_STATES } from './state-list-tournaments.js';
import { RECORD_KIND } from './tournament.js';

/** The kinds of the input of a listed state of P07. */
export const LISTED_DRAFT_KIND = Object.freeze({ NEW: 'new', RECORD: 'record', PAST_HAND: 'pastHand' });

/** Groups that are not App pages. A group of an App page uses the ID of the page, for example "P06". */
const GROUP_TITLES = Object.freeze({ SB: 'Status bar', SF: 'M8-01 Save failed (no page of its own)' });

const P06 = createRoute('P06');
const P07 = createRoute('P07');

/** The time of the input of hand 28 in the drafts of Part 2. */
const HAND_28_TIME = '16:17';
const L5_BLINDS = Object.freeze({ smallBlind: 200, bigBlind: 400, ante: 400 });
/**
 * After "Next level" at L5 · 12:34: L6 with its full duration and the undo bar (SB-7). In the state list,
 * the undo bar shows for one minute, so the Human can compare it with its draft. In the App, it shows for UNDO_BAR_MS.
 */
const UNDO_BAR_LISTED_MS = 60 * 1000;
const UNDO_LEVEL_CHANGES = Object.freeze([
  { path: 'tournament.level', value: 'L6' },
  { path: 'tournament.blinds', value: { smallBlind: 300, bigBlind: 600, ante: 600 } },
  { path: 'tournament.clock.remainingMs', value: 30 * MS_PER_MINUTE },
  {
    path: 'tournament.clock.undo',
    value: {
      previous: {
        level: 'L5',
        blinds: L5_BLINDS,
        status: CLOCK_STATUS.RUNNING,
        nextLevelId: null,
        endsAtMs: null,
        remainingMs: 754 * 1000,
        milestones: SAMPLE_DATA.part1.milestones,
      },
      untilMs: null,
      showMs: UNDO_BAR_LISTED_MS,
    },
  },
]);
/** The result strip of the one-tap fold of hand 27 (draft P06-A). */
const FOLD_27_RESULT = Object.freeze({ handNumber: 27, kind: RECORD_KIND.FOLD, text: '', canUndo: true, isUpdate: false });
/** The text of hand 28 that waits for the parse in P06-F (draft P06-live-main-v2-4 of the card POKER-49). */
const P06_F_HAND_28_TEXT = 'KQs r1k BB c';

/**
 * The record of hand 28 at 16:17 in L5, at CO, with 24,000 chips (drafts P06-B and P06-F).
 * @param {{ text: string, isDraft: boolean }} hand - the text, and true for a Draft
 * @returns {object} the record
 */
function hand28Record({ text, isDraft }) {
  return {
    handNumber: 28,
    kind: RECORD_KIND.HAND,
    text,
    isImportant: false,
    isDraft,
    isPositionToCalibrate: false,
    isToParse: !isDraft,
    context: { time: HAND_28_TIME, level: 'L5', blinds: L5_BLINDS, heroPosition: 'CO', isPositionToCalibrate: false, chips: 24000 },
  };
}

/** Hand 28 after the records #1 to #27: the Button moved, so the next hand is 29 and Hero is in HJ. */
function afterHand28(record, counts) {
  return [
    { path: 'tournament.records.27', value: record },
    { path: 'tournament.nextHandNumber', value: 29 },
    { path: 'tournament.heroPosition', value: 'HJ' },
    { path: 'tournament.counts', value: counts },
  ];
}

function newDraft(text, details = {}) {
  return { kind: LISTED_DRAFT_KIND.NEW, time: HAND_28_TIME, text, ...details };
}

function statusBarState(stateId, name, situationId, changes = []) {
  return { stateId, name, group: 'SB', route: P06, situationId, conditions: {}, changes };
}

function p06State(stateId, name, { situationId = SITUATION_ID.IN_PROGRESS, conditions = {}, changes = [] } = {}) {
  return { stateId, name, group: 'P06', route: P06, situationId, conditions, changes };
}

function p07State(stateId, name, draft, { changes = [] } = {}) {
  return { stateId, name, group: 'P07', route: P07, situationId: SITUATION_ID.IN_PROGRESS, conditions: {}, changes, draft };
}

export const STATE_LIST = deepFreeze([
  ...TOURNAMENT_PAGE_STATES,
  ...CLOCK_PAGE_STATES,
  ...TABLE_PAGE_STATES,

  statusBarState('SB-1', 'Normal', SITUATION_ID.IN_PROGRESS),
  statusBarState('SB-2', 'Before the start', SITUATION_ID.BEFORE_START),
  statusBarState('SB-5', 'Position to calibrate', SITUATION_ID.IN_PROGRESS, [
    { path: 'tournament.table.isPositionToCalibrate', value: true },
  ]),
  statusBarState('SB-6', 'Break', SITUATION_ID.BREAK),
  statusBarState('SB-7', 'Undo bar after "Next level"', SITUATION_ID.IN_PROGRESS, UNDO_LEVEL_CHANGES),
  statusBarState('SB-8', 'Structure ended', SITUATION_ID.IN_PROGRESS, STRUCTURE_ENDED_CHANGES),
  AUTOMATIC_CHANGE_STATE,

  p06State('P06-A', 'Usual state, after a one-tap fold', {
    changes: [{ path: 'tournament.lastResult', value: FOLD_27_RESULT }],
  }),
  p06State('P06-E', 'Card keys after "+ Add cards"', {
    changes: [
      { path: 'tournament.records.26.text', value: '72o f' },
      { path: 'tournament.records.26.holeCards', value: '72o' },
      { path: 'tournament.lastResult', value: { ...FOLD_27_RESULT, text: '72o f' } },
      { path: 'tournament.cardKeysHandNumber', value: 27 },
    ],
  }),
  p06State('P06-B', 'Continue bar and calibration bar', {
    changes: [
      ...afterHand28(hand28Record({ text: 'AKo r2.5bb', isDraft: true }), { recorded: 24, skipped: 4, pending: 4 }),
      { path: 'tournament.continuationHandNumber', value: 28 },
      { path: 'tournament.table.isPositionToCalibrate', value: true },
    ],
  }),
  p06State('P06-C', 'Break', { situationId: SITUATION_ID.BREAK }),
  p06State('P06-D', 'Before the start', { situationId: SITUATION_ID.BEFORE_START }),
  p06State('P06-F', 'No network, after a save', {
    conditions: { network: 'off' },
    changes: [
      ...afterHand28(hand28Record({ text: P06_F_HAND_28_TEXT, isDraft: false }), { recorded: 24, skipped: 4, pending: 3 }),
      {
        path: 'tournament.lastResult',
        value: { handNumber: 28, kind: RECORD_KIND.HAND, text: P06_F_HAND_28_TEXT, canUndo: false, isUpdate: false },
      },
    ],
  }),
  p06State('P06-G', 'Undo bar after "Next level"', { changes: UNDO_LEVEL_CHANGES }),
  p06State('P06-H', 'Structure ended', { changes: STRUCTURE_ENDED_CHANGES }),

  p07State('P07-A', 'Opened: full keyboard, "Save" not available', newDraft('')),
  p07State('P07-B', 'During the input: BB to chips', newDraft('AKo r2.5bb', { isImportant: true })),
  p07State('P07-C', 'Completion of a Draft that has text', {
    kind: LISTED_DRAFT_KIND.RECORD,
    handNumber: 26,
    text: 'AKo r2.5bb BB c / K72 x BB b1200 f',
  }),
  p07State('P07-D', 'System keyboard', newDraft('AKo r2.5bb BB c villain is tight', { usesSystemKeyboard: true })),
  p07State('P07-G', 'Total bet and added amount', newDraft('AKo b4000 BB r+8000')),
  p07State('P07-H', 'BB not known', newDraft('AKo b4000'), {
    changes: [{ path: 'tournament.clock.status', value: CLOCK_STATUS.NOT_SYNCED }],
  }),
  // The number of players comes from the table: seat 4 is empty (8 players), or the table has 10 seats (P07-E, P07-F).
  p07State('P07-E', 'Position keys for 8 players', newDraft('KQs r2.5bb MP c'), { changes: SEAT_4_BUST_CHANGES }),
  p07State('P07-F', 'Position keys for 10 players', newDraft('QQ r1k MP3 c'), { changes: TEN_SEATS_CHANGES }),
  p07State('P07-I', 'Past hand', { kind: LISTED_DRAFT_KIND.PAST_HAND, time: HAND_28_TIME, text: 'QQ r1k BTN c' }),
  p07State('P07-J', 'Past hand: selection of the record before it', {
    kind: LISTED_DRAFT_KIND.PAST_HAND,
    time: HAND_28_TIME,
    text: 'QQ r1k BTN c',
    isPickerOpen: true,
  }),

  ...HAND_DETAIL_STATES,
  ...HAND_LIST_AND_CHIPS_STATES,
  ...AI_REVIEW_STATES,
  ...SOCIAL_STATES,
  ...SHARE_STATES,
  ...POST_TOURNAMENT_STATES,
]);

/**
 * Finds a state of the list.
 * @param {string} stateId - for example "SB-5"
 * @param {object[]} [list] - the state list
 * @returns {object | null} the state, or null if the list has no such state
 */
export function findListedState(stateId, list = STATE_LIST) {
  return list.find((candidate) => candidate.stateId === stateId) ?? null;
}

/**
 * Puts the states in groups, in the order of their first state.
 * @param {object[]} [list] - the state list
 * @returns {{ group: string, title: string, states: object[] }[]} the groups
 */
export function groupStates(list = STATE_LIST) {
  const groups = [];
  for (const state of list) {
    let group = groups.find((candidate) => candidate.group === state.group);
    if (!group) {
      group = { group: state.group, title: groupTitle(state.group), states: [] };
      groups.push(group);
    }
    group.states.push(state);
  }
  return groups;
}

/**
 * Applies the data changes of a state to a copy of the session data.
 * @param {object} data - the session data
 * @param {{ path: string, value?: unknown, insertAt?: number, removeAt?: number }[]} changes - the changes:
 *   set the field at the path; with insertAt, add the value to the list at the path; with removeAt, remove one item
 * @returns {object} the changed copy; the input stays the same
 * @throws {RangeError} if a path does not lead to an existing object or list, or if an index is not in the list
 */
export function applyChanges(data, changes) {
  const copy = deepCopy(data);
  for (const change of changes) {
    if ('insertAt' in change || 'removeAt' in change) {
      changeList(copy, change);
      continue;
    }
    const keys = change.path.split('.');
    const fieldName = keys.pop();
    const target = objectAt(copy, keys);
    if (!isObject(target)) {
      throw new RangeError(`The session data have no object at "${keys.join('.')}".`);
    }
    target[fieldName] = deepCopy(change.value);
  }
  return copy;
}

function changeList(data, { path, insertAt, removeAt, value }) {
  const list = objectAt(data, path.split('.'));
  if (!Array.isArray(list)) {
    throw new RangeError(`The session data have no list at "${path}".`);
  }
  const isInsert = insertAt !== undefined;
  const index = isInsert ? insertAt : removeAt;
  const lastIndex = isInsert ? list.length : list.length - 1;
  if (!Number.isInteger(index) || index < 0 || index > lastIndex) {
    throw new RangeError(`The index ${index} is not in the list at "${path}".`);
  }
  if (isInsert) {
    list.splice(index, 0, deepCopy(value));
  } else {
    list.splice(index, 1);
  }
}

function objectAt(data, keys) {
  return keys.reduce((current, key) => (isObject(current) ? current[key] : undefined), data);
}

function groupTitle(group) {
  if (isAppPageId(group)) {
    return `${group} ${findAppPage(group).name}`;
  }
  return GROUP_TITLES[group] ?? group;
}
