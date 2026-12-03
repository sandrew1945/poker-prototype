/**
 * The states of the page P04 (Clock and structure) for the tool "State list":
 * the 20 states of the drafts P04-clock-sync-v2-1 to -3 and P04-structure-v2-1
 * to -4 ("Poker PRD Part 1", section 7.3), and the entry "L5 with 5 seconds
 * left" of the prototype: the Human sees the automatic change of the Level.
 * Each state is data (see state-list.js). A state of P04 can have "clockView":
 * the page state of P04 (clock-view.js).
 *
 * A state of a reading (P04-F, P04-R) has no time of the result: it stays on
 * its page. A time of the photo that is null starts when the page shows.
 */
import { scanResult } from './clock-sync.js';
import { CLOCK_PANEL, CLOCK_SCREEN, CLOCK_SEGMENT, SCAN_PHASE, SCROLL_TARGET } from './clock-view.js';
import { CLOCK_SCAN, CONDITION_ID, NETWORK } from './conditions.js';
import { deepFreeze } from './data-utils.js';
import { createRoute } from './navigation.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { CLOCK_STATUS, createSessionData, SITUATION_ID } from './situations.js';
import { changeLevel, deleteLevel, skipLevel, SOURCE_KIND } from './structure-edit.js';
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
  return { kind, afterLevelId: null, minutesText: '', milestone: null, timeText: '', error: null, ...fields };
}

function sheet(phase, rows) {
  return { phase, readyAtMs: null, imageCount: 1, rows, editing: null, error: null };
}

/** The local time stamp of a clock time of the sample day, for the times of the change log. */
function sampleTime(hours, minutes) {
  return new Date(2026, 10, 28, hours, minutes).getTime();
}

/**
 * The change log of draft P04-N: L7 changed, L8 deleted, and L9 skipped. The times agree with the clock of
 * the sample situation "In progress" (L5 with 12:34 left at 16:17).
 */
function changeLogChanges() {
  const sample = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
  const changedL7 = changeLevel(sample, 'L7', { smallBlind: 500, bigBlind: 1000, ante: 1000, minutes: 30 }, sampleTime(16, 8));
  const edited = skipLevel(deleteLevel(changedL7, 'L8', sampleTime(16, 10)), 'L9', sampleTime(16, 12));
  return [
    { path: 'tournament.structure', value: edited.structure },
    { path: 'tournament.changeLog', value: edited.changeLog },
    { path: 'tournament.isStructureChanged', value: true },
  ];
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

  structureState('P04-C', 'Default structure and levels'),
  structureState('P04-M', 'Milestones and change log', { clockView: { scrollTarget: SCROLL_TARGET.MILESTONES } }),
  structureState('P04-D', 'Edit of a Level', {
    clockView: { screen: CLOCK_SCREEN.LEVEL_EDIT, levelEdit: { levelId: 'L7', texts: { smallBlind: '500', bigBlind: '1000', ante: '1000', minutes: '30' } } },
  }),
  structureState('P04-Q', 'Edit of a Level: error of a value', {
    clockView: { screen: CLOCK_SCREEN.LEVEL_EDIT, levelEdit: { levelId: 'L7', texts: { smallBlind: '800', bigBlind: '600', ante: '800', minutes: '0' } } },
  }),
  structureState('P04-N', 'Change log after the delete of a Level', {
    changes: changeLogChanges(),
    clockView: { screen: CLOCK_SCREEN.CHANGE_LOG },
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
