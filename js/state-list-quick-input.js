/**
 * The states of the quick input page (P06) and of the status bar for the tool "State list": the 18 states of the
 * drafts P06-quick-input-v2-1 to -6 ("Poker PRD Part 2", section 4.4, card POKER-61), and the states SB-1 to SB-11
 * of the drafts SB-status-bar-v2-1 to -3 ("Poker PRD Part 1", section 7.3). Each state is data (see state-list.js).
 *
 * A state of P06 can have "input" (the input of the current hand) or "otherInput" (the input of a different hand): a
 * kind of LISTED_INPUT_KIND with its text, its tags, and what the page shows (app-state.js, openListedState).
 *
 * The hands use the one set of sample data of the card POKER-61. A state of an earlier or a later moment has the
 * records and the time left of that moment.
 */
import { MS_PER_MINUTE } from './clock.js';
import { CONDITION_ID, NETWORK, STORAGE } from './conditions.js';
import { deepFreeze } from './data-utils.js';
import { createRoute } from './navigation.js';
import { PAST_HAND_PARAM } from './quick-input.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { CLOCK_STATUS, SITUATION_ID } from './situations.js';
import { AUTOMATIC_CHANGE_STATE, STRUCTURE_ENDED_CHANGES } from './state-list-clock.js';
import {
  SAMPLE_TIME_NOW, sampleTournament, tournamentBeforeHand, tournamentChange, tournamentWithLostAllIn, withRecordToParse,
} from './state-list-records.js';
import { SEAT_4_BUST_CHANGES, TEN_SEATS_CHANGES } from './state-list-table.js';
import { TAG_ID } from './tags.js';
import { setFoldCards } from './tournament.js';

/** The kinds of the input of a listed state of P06. */
export const LISTED_INPUT_KIND = Object.freeze({ CURRENT: 'current', RECORD: 'record', PAST_HAND: 'pastHand' });

const P06 = createRoute('P06');
const MS_PER_SECOND = 1000;
const L5_BLINDS = Object.freeze({ smallBlind: 200, bigBlind: 400, ante: 400 });
const NO_NETWORK = Object.freeze({ [CONDITION_ID.NETWORK]: NETWORK.OFF });
const STORAGE_FULL = Object.freeze({ [CONDITION_ID.STORAGE]: STORAGE.FULL });
const TWO_TAGS = Object.freeze([TAG_ID.KEY_HAND, TAG_ID.QUESTION]);
/** The text of the layout L2. */
const L2_TEXT = 'AKo r2.5bb V c / K72 b1200';
const POSITION_TO_CALIBRATE = Object.freeze([{ path: 'tournament.table.isPositionToCalibrate', value: true }]);

/**
 * After "Next level" at L5 · 12:34: L6 with its full duration and the undo strip (SB-11). In the state list,
 * the strip shows for one minute, so the Human can compare it with its draft. In the App, it shows for UNDO_BAR_MS.
 */
const UNDO_STRIP_LISTED_MS = 60 * MS_PER_SECOND;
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
        remainingMs: 754 * MS_PER_SECOND,
        milestones: SAMPLE_DATA.part1.milestones,
      },
      untilMs: null,
      showMs: UNDO_STRIP_LISTED_MS,
    },
  },
]);

/** After #28: Hero lost all the chips, and 10:34 of L5 is left (P06-Q and SB-10). */
const LOST_ALL_IN_CHANGES = Object.freeze([tournamentChange(tournamentWithLostAllIn()), timeLeft(10, 34)]);

function timeLeft(minutes, seconds) {
  return { path: 'tournament.clock.remainingMs', value: minutes * MS_PER_MINUTE + seconds * MS_PER_SECOND };
}

function currentInput(text, details = {}) {
  return { kind: LISTED_INPUT_KIND.CURRENT, time: SAMPLE_TIME_NOW, text, ...details };
}

function statusBarState(stateId, name, situationId, changes = []) {
  return { stateId, name, group: 'SB', route: P06, situationId, conditions: {}, changes };
}

function quickInputState(stateId, name, { situationId = SITUATION_ID.IN_PROGRESS, conditions = {}, changes = [], input = null } = {}) {
  return { stateId, name, group: 'P06', route: P06, situationId, conditions, changes, input };
}

function otherHandState(stateId, name, param, otherInput) {
  return {
    stateId, name, group: 'P06', route: createRoute('P06', param), situationId: SITUATION_ID.IN_PROGRESS, conditions: {}, changes: [], otherInput,
  };
}

export const STATUS_BAR_STATES = deepFreeze([
  statusBarState('SB-1', 'Normal', SITUATION_ID.IN_PROGRESS),
  statusBarState('SB-2', 'Before the start', SITUATION_ID.BEFORE_START),
  statusBarState('SB-5', 'Position to calibrate', SITUATION_ID.IN_PROGRESS, POSITION_TO_CALIBRATE),
  statusBarState('SB-8', 'Structure ended', SITUATION_ID.IN_PROGRESS, STRUCTURE_ENDED_CHANGES),
  statusBarState('SB-9', 'Break, with "To complete"', SITUATION_ID.BREAK),
  statusBarState('SB-10', 'The settled balance is 0', SITUATION_ID.IN_PROGRESS, LOST_ALL_IN_CHANGES),
  statusBarState('SB-11', 'Undo strip after "Next level"', SITUATION_ID.IN_PROGRESS, UNDO_LEVEL_CHANGES),
  AUTOMATIC_CHANGE_STATE,
]);

export const QUICK_INPUT_STATES = deepFreeze([
  quickInputState('P06-I', 'Empty input'),
  quickInputState('P06-J', 'With an input', { input: currentInput(L2_TEXT, { tags: TWO_TAGS }) }),
  quickInputState('P06-K', 'Tag panel', { input: currentInput(L2_TEXT, { tags: TWO_TAGS, isTagPanelOpen: true }) }),
  quickInputState('P06-L', 'No network; the last hand waits for the parse', {
    conditions: NO_NETWORK,
    changes: [tournamentChange(withRecordToParse(tournamentBeforeHand(27), 26)), timeLeft(15, 34)],
  }),
  quickInputState('P06-M', 'The last hand is settled: "Check"', {
    changes: [tournamentChange(tournamentBeforeHand(27)), timeLeft(15, 4)],
  }),
  quickInputState('P06-N', 'Hero in the BB: "Fold" with no input', {
    changes: [tournamentChange(tournamentBeforeHand(26)), timeLeft(17, 34)],
  }),
  quickInputState('P06-O', 'Hole-card keys after "+ Add cards"', {
    changes: [tournamentChange({ ...setFoldCards(sampleTournament(), 27, '72o'), cardKeysRecordId: 27 })],
    input: currentInput('AKo r2.5bb'),
  }),
  quickInputState('P06-P', 'Break', { situationId: SITUATION_ID.BREAK }),
  quickInputState('P06-Q', 'The settled balance is 0', { changes: LOST_ALL_IN_CHANGES, input: currentInput('KQs') }),
  quickInputState('P06-R', 'Before the first hand', { situationId: SITUATION_ID.BEFORE_START }),
  quickInputState('P06-S', 'Position to calibrate', { changes: POSITION_TO_CALIBRATE }),
  quickInputState('P06-T', 'Structure ended', { changes: STRUCTURE_ENDED_CHANGES }),
  quickInputState('P06-U', 'System keyboard, after "ABC"', {
    input: currentInput('AKo r2.5bb V c V is very tight', { usesSystemKeyboard: true }),
  }),
  // The number of players comes from the table: seat 4 is empty (8 players), or the table has 10 seats.
  quickInputState('P06-V', 'Position keys for 8 players', { changes: SEAT_4_BUST_CHANGES, input: currentInput('KQs MP r1k H c') }),
  quickInputState('P06-W', 'Position keys for 10 players', { changes: TEN_SEATS_CHANGES, input: currentInput('KQs MP3 r1k H r+2000') }),
  otherHandState('P06-X', 'Complete an old hand', 22, {
    kind: LISTED_INPUT_KIND.RECORD, time: SAMPLE_TIME_NOW, recordId: 22, text: 'QQ ai BB f',
  }),
  otherHandState('P06-Y', 'Insert a missed hand', PAST_HAND_PARAM, {
    kind: LISTED_INPUT_KIND.PAST_HAND, time: SAMPLE_TIME_NOW, afterRecordId: 12, text: 'QQ r1k BTN c',
  }),
  quickInputState('P06-Z', 'Save failed', {
    conditions: STORAGE_FULL,
    input: currentInput(L2_TEXT, { tags: TWO_TAGS, hasSaveFailed: true }),
  }),
]);
