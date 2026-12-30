/**
 * The states of the page P04 (Clock and structure) for the tool "State list":
 * the 26 states of the drafts P04-clock-sync-v2-1 to -4 and P04-structure-v2-1
 * to -6 ("Poker PRD Part 1", section 7.3), and the entry "L5 with 5 seconds
 * left" of the prototype: the Human sees the automatic change of the Level.
 * P04-U, P04-V, and P04-Z replace P04-M, P04-D, and P04-N (card POKER-62).
 * Each state is data (see state-list.js). A state of P04 can have "clockView":
 * the page state of P04 (clock-view.js).
 *
 * A state of a reading (P04-F, P04-R) has no time of the result: it stays on
 * its page. A time of the photo that is null starts when the page shows.
 */
import { readTimeText, scanResult } from './clock-sync.js';
import { CLOCK_PANEL, CLOCK_SCREEN, CLOCK_SEGMENT, SCAN_PHASE } from './clock-view.js';
import { CLOCK_SCAN, CONDITION_ID, NETWORK } from './conditions.js';
import { deepFreeze } from './data-utils.js';
import { ANTE_TYPE } from './forced-bets.js';
import { createRoute } from './navigation.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { CLOCK_STATUS, createSessionData, SITUATION_ID } from './situations.js';
import { blindsOf, findLevel } from './structure.js';
import { changeAnteType, changeLevel, deleteLevel, SOURCE_KIND } from './structure-edit.js';
import { sheetImageRows } from './structure-sheet.js';

const P04 = createRoute('P04');
const P06 = createRoute('P06');
const STRUCTURE = SAMPLE_DATA.part1.structure;

/** The structure ended after L10 (SB-8, M2-08-R13): the Level and its blinds stay, and the time left is not known. */
export const STRUCTURE_ENDED_CHANGES = deepFreeze([
  { path: 'tournament.level', value: 'L10' },
  { path: 'tournament.blinds', value: { smallBlind: 800, bigBlind: 1600, ante: 1600 } },
  { path: 'tournament.clock.status', value: CLOCK_STATUS.STRUCTURE_ENDED },
  { path: 'tournament.clock.remainingMs', value: null },
]);

function clockState(stateId, name, { conditions = {}, changes = [], clockView = {} } = {}) {
  return { stateId, name, group: 'P04', route: P04, situationId: SITUATION_ID.IN_PROGRESS, conditions, changes, clockView };
}

function structureState(stateId, name, options = {}) {
  return clockState(stateId, name, { ...options, clockView: { segment: CLOCK_SEGMENT.STRUCTURE, ...(options.clockView ?? {}) } });
}

/** A scan of the clock in a phase, with the result of an outcome (drafts P04-F, P04-B, P04-K, P04-H). */
function clockScan(phase, outcome, details = {}) {
  const result = phase === SCAN_PHASE.READING ? { values: null, marks: null } : scanResult(outcome, STRUCTURE);
  return { phase, outcome, photoAtMs: null, readyAtMs: null, ...result, editingField: null, editingText: '', fieldError: null, ...details };
}

function panel(kind, fields) {
  return { kind, afterLevelId: null, minutesText: '', milestone: null, timeText: '', manual: null, error: null, ...fields };
}

function levelEditView(level, texts) {
  return { screen: CLOCK_SCREEN.LEVEL_EDIT, levelEdit: { ...level, texts } };
}

function sheet(phase, rows) {
  return { phase, readyAtMs: null, imageCount: 1, rows, editing: null, error: null };
}

/** The local time stamp of a clock time of the sample day, for the times of the change log. */
function sampleTime(hours, minutes) {
  return new Date(2026, 10, 28, hours, minutes).getTime();
}

/** The sample tournament of the drafts P04-U to P04-Z: at 16:02, the player changed the duration of L9 (P04-U). */
function customStructure() {
  const sample = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
  const { smallBlind, bigBlind, ante } = findLevel(STRUCTURE, 'L9');
  return changeLevel(sample, 'L9', { smallBlind, bigBlind, ante, minutes: 20 }, sampleTime(16, 2));
}

/** The structure of a tournament with its source and its change log, as changes of a listed state. */
function structureChanges({ structure, changeLog, isStructureChanged }) {
  return [
    { path: 'tournament.structure', value: structure },
    { path: 'tournament.changeLog', value: changeLog },
    { path: 'tournament.isStructureChanged', value: isStructureChanged },
  ];
}

const CUSTOM_CHANGES = structureChanges(customStructure());

/** 13 seconds after P04-V, the player deleted L7: the clock of L5 continued (drafts P04-X and P04-Z). */
const DELETED_LEVEL_CHANGES = [
  ...structureChanges(deleteLevel(customStructure(), 'L7', sampleTime(16, 17))),
  { path: 'tournament.clock.remainingMs', value: readTimeText('12:21') },
];

/** L6 after a manual input of the player: an older scan returns (draft P04-AA). */
const L6_CHANGES = [
  { path: 'tournament.level', value: 'L6' },
  { path: 'tournament.blinds', value: blindsOf(findLevel(STRUCTURE, 'L6')) },
  { path: 'tournament.clock.remainingMs', value: readTimeText('19:52') },
];

/** The type of the Ante "Each player" after the end of the structure (draft P04-AC): the preset Antes are not known. */
function eachPlayerChanges() {
  const { anteType, structure } = changeAnteType(createSessionData(SITUATION_ID.IN_PROGRESS).tournament, ANTE_TYPE.EACH_PLAYER);
  return [{ path: 'tournament.anteType', value: anteType }, { path: 'tournament.structure', value: structure }];
}

/** The manual input of L11 after "Next level" at the end of the structure, with the typed SB (draft P04-L). */
const L11_MANUAL = Object.freeze({
  levelNumber: 11,
  timeText: '',
  prefilledTimeText: '',
  smallBlindText: '1000',
  bigBlindText: '',
  anteText: '',
  isBigBlindSuggested: true,
  isAnteSuggested: true,
});

/** The same manual input with the type "Each player": the App does not suggest the Ante (draft P04-AC). */
const L11_EACH_PLAYER_MANUAL = Object.freeze({ ...L11_MANUAL, isAnteSuggested: false });

/** The values of L5 now in the panel "Confirm the Level now" (draft P04-W). */
const L5_NOW_MANUAL = Object.freeze({
  levelNumber: 5,
  timeText: '12:34',
  prefilledTimeText: '12:34',
  smallBlindText: '200',
  bigBlindText: '400',
  anteText: '400',
  isBigBlindSuggested: false,
  isAnteSuggested: false,
});

/** The manual input after a failed scan: the values that the App found, and no time left (draft P04-H). */
const FAILED_SCAN_MANUAL = Object.freeze({
  levelNumber: 5,
  timeText: '',
  prefilledTimeText: null,
  smallBlindText: '200',
  bigBlindText: '400',
  anteText: '400',
  isBigBlindSuggested: false,
  isAnteSuggested: false,
});

export const CLOCK_PAGE_STATES = deepFreeze([
  clockState('P04-A', 'Clock sync: scan or manual'),
  clockState('P04-F', 'Clock sync: recognition in progress', {
    clockView: { clockScan: clockScan(SCAN_PHASE.READING, CLOCK_SCAN.RESULT) },
  }),
  clockState('P04-B', 'Clock result: confirmation', {
    clockView: { clockScan: clockScan(SCAN_PHASE.RESULT, CLOCK_SCAN.RESULT) },
  }),
  clockState('P04-J', 'Clock result: edit of one field', {
    clockView: { clockScan: clockScan(SCAN_PHASE.RESULT, CLOCK_SCAN.RESULT, { editingField: 'smallBlind', editingText: '250' }) },
  }),
  clockState('P04-K', 'Clock result: unknown BB', {
    conditions: { [CONDITION_ID.CLOCK_SCAN]: CLOCK_SCAN.UNKNOWN_BB },
    clockView: { clockScan: clockScan(SCAN_PHASE.RESULT, CLOCK_SCAN.UNKNOWN_BB) },
  }),
  clockState('P04-L', 'Manual input with the preset values', {
    changes: STRUCTURE_ENDED_CHANGES,
    clockView: { manual: L11_MANUAL, focusField: 'smallBlind' },
  }),
  clockState('P04-G', 'No network', { conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF } }),
  clockState('P04-H', 'Recognition failed', {
    conditions: { [CONDITION_ID.CLOCK_SCAN]: CLOCK_SCAN.FAILED },
    clockView: { clockScan: clockScan(SCAN_PHASE.FAILED, CLOCK_SCAN.FAILED), manual: FAILED_SCAN_MANUAL },
  }),
  clockState('P04-I', 'No camera permission', { conditions: { [CONDITION_ID.CLOCK_SCAN]: CLOCK_SCAN.NO_CAMERA } }),
  clockState('P04-AA', 'The App did not use an old scan', { changes: L6_CHANGES, clockView: { showsOldScanNotice: true } }),
  clockState('P04-AB', 'Structure ended: manual input of the next Level', { changes: STRUCTURE_ENDED_CHANGES }),
  clockState('P04-AC', 'Manual input with the Ante type "Each player"', {
    changes: [...STRUCTURE_ENDED_CHANGES, ...eachPlayerChanges()],
    clockView: { manual: L11_EACH_PLAYER_MANUAL, focusField: 'smallBlind' },
  }),

  structureState('P04-C', 'Default structure and levels'),
  structureState('P04-U', 'Custom structure after a change', { changes: CUSTOM_CHANGES }),
  structureState('P04-V', 'Edit of a later Level, with the previews', {
    changes: CUSTOM_CHANGES,
    clockView: levelEditView({ levelId: 'L7', beforeLevelId: null }, { smallBlind: '400', bigBlind: '800', ante: '800', minutes: '30' }),
  }),
  structureState('P04-Q', 'Edit of a Level: error of a value', {
    clockView: levelEditView({ levelId: 'L7', beforeLevelId: null }, { smallBlind: '800', bigBlind: '600', ante: '800', minutes: '0' }),
  }),
  structureState('P04-Y', 'New Level before a Level', {
    changes: CUSTOM_CHANGES,
    clockView: levelEditView({ levelId: null, beforeLevelId: 'L7' }, { smallBlind: '350', bigBlind: '700', ante: '700', minutes: '30' }),
  }),
  structureState('P04-X', 'After the delete of a Level: new numbers', { changes: DELETED_LEVEL_CHANGES }),
  structureState('P04-Z', 'Change log after the delete of a Level', {
    changes: DELETED_LEVEL_CHANGES,
    clockView: { screen: CLOCK_SCREEN.CHANGE_LOG },
  }),
  structureState('P04-W', 'Confirm the Level now', {
    changes: CUSTOM_CHANGES,
    clockView: { panel: panel(CLOCK_PANEL.CURRENT_LEVEL, { manual: L5_NOW_MANUAL }) },
  }),
  structureState('P04-O', 'Add a break', { clockView: { panel: panel(CLOCK_PANEL.ADD_BREAK, { afterLevelId: 'L8', minutesText: '15' }) } }),
  structureState('P04-P', 'One duration for all Levels', { clockView: { panel: panel(CLOCK_PANEL.SAME_DURATION, { minutesText: '20' }) } }),
  structureState('P04-R', 'Structure sheet: recognition in progress', { clockView: { sheet: sheet(SCAN_PHASE.READING, []) } }),
  structureState('P04-E', 'Structure sheet: result', { clockView: { sheet: sheet(SCAN_PHASE.RESULT, sheetImageRows(0)) } }),
  structureState('P04-S', 'Structure: no network', {
    conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF },
    changes: [
      {
        path: 'tournament.structureSource',
        value: { kind: SOURCE_KIND.PAST, copiedFromName: 'Main Event Day 1', copiedFromDate: '2026-11-16' },
      },
    ],
  }),
  structureState('P04-T', 'Use a past structure', { clockView: { screen: CLOCK_SCREEN.PAST_LIST } }),
]);

/** The entry of the prototype for the automatic change of the Level (M2-08-R1): L5 with 5 seconds left. */
export const AUTOMATIC_CHANGE_STATE = deepFreeze({
  stateId: 'L5-5s',
  name: 'L5 with 5 seconds left (automatic change of the Level)',
  group: 'SB',
  route: P06,
  situationId: SITUATION_ID.IN_PROGRESS,
  conditions: {},
  changes: [{ path: 'tournament.clock.remainingMs', value: 5000 }],
});
