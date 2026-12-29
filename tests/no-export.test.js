import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, mock, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { APP_EVENT } from '../js/app-events.js';
import {
  createInitialAppState, isRouteAvailable, isValidAppState, navigateTo, openListedState, STATE_VERSION, startFreeSession,
} from '../js/app-state.js';
import { settlementOf } from '../js/chip-balance.js';
import { currentHandNumber } from '../js/hand-numbers.js';
import { HAND_LIST_TEXT, buildHandListModel } from '../js/hand-list-model.js';
import { LIVE_TEXT, recentRecordText, resultBarText } from '../js/labels.js';
import { createRoute, parseRoute } from '../js/navigation.js';
import { APP_PAGES, availableLinks, isAppPageId } from '../js/page-map.js';
import { allAppPages } from '../js/pages/index.js';
import { INFO_TEXT } from '../js/part1-labels.js';
import { findTestSet, TEST_TASKS, testTasksOfSet } from '../js/session-plan.js';
import { SITUATION_ID, TOURNAMENT_ID } from '../js/situations.js';
import { findListedState, STATE_LIST } from '../js/state-list.js';
import { loadAppState, loadSessions } from '../js/storage.js';
import { routeTournament } from '../js/tournament-info-state.js';
import { buildTournamentInfoModel } from '../js/tournament-info-model.js';
import { findRecord } from '../js/tournament.js';
import { collectModules } from '../tools/single-file-build.js';

/*
 * The card POKER-53: P16 (Data export) and the control "Export" are not in the product (card POKER-47, O2). The
 * 9 files of P16 stay in the repository (O4), but no module of the App imports them. The text with no network is
 * the text of P06-F in the draft P06-live-main-v2-4 (card POKER-49).
 */

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NEW_OFFLINE_TEXT = 'No network. Records are saved on this phone and sync later.';
const OLD_OFFLINE_TEXT = 'No network. Records stay on this phone.';
const P16_ROUTE = createRoute('P16', TOURNAMENT_ID);

/** The 9 files of P16 that stay in the repository (POKER-47, O4, answer b). */
const P16_FILES = Object.freeze([
  'js/export-data.js',
  'js/export-labels.js',
  'js/export-model.js',
  'js/export-state.js',
  'js/export-view.js',
  'js/pages/p16-data-export.js',
  'js/ui/export-page-view.js',
  'js/sample-data/export-files.js',
  'tests/export-page.test.js',
]);
const P16_MODULES = Object.freeze(P16_FILES.filter((file) => file.startsWith('js/')));

function readRepositoryFile(fileId) {
  return readFileSync(path.join(ROOT_DIR, ...fileId.split('/')), 'utf8');
}

function onTournamentInfo(situationId) {
  return navigateTo(startFreeSession(situationId), createRoute('P03', TOURNAMENT_ID));
}

function tournamentInfoModel(state) {
  return buildTournamentInfoModel({
    data: state.data,
    tournament: routeTournament(state),
    isNew: false,
    view: state.tournamentInfoView,
    today: '2026-12-02',
  });
}

function actionsOf(model) {
  return [...model.actions.main, ...model.actions.pairs.flat(), ...(model.actions.link ? [model.actions.link] : [])];
}

describe('no route, no link, and no state opens P16 (POKER-47, O2)', () => {
  test('the page map has no P16 and no link to P16', () => {
    assert.equal(isAppPageId('P16'), false);
    assert.equal(APP_PAGES.some((page) => page.links.some((link) => link.to === 'P16')), false);
    const allFacts = [
      { hasTournament: true, isTournamentInProgress: true },
      { hasTournament: true, isTournamentInProgress: false },
    ];
    for (const facts of allFacts) {
      assert.deepEqual(availableLinks('P03', facts).filter((link) => link.to === 'P16'), []);
      assert.deepEqual(availableLinks('P09', facts).filter((link) => link.to === 'P16'), []);
    }
  });

  test('the App has no page P16, and the address "#/P16/<tournament ID>" is not a route', () => {
    assert.equal(allAppPages().some((page) => page.id === 'P16' || page.sectionId === 'screen-export'), false);
    assert.equal(parseRoute(`#/P16/${TOURNAMENT_ID}`), null);
  });

  test('a route of P16 is not available in any situation', () => {
    for (const situationId of Object.values(SITUATION_ID)) {
      assert.equal(isRouteAvailable(startFreeSession(situationId), P16_ROUTE), false, situationId);
    }
  });

  test('the tool "State list" has no state of P16', () => {
    assert.equal(STATE_LIST.some((state) => state.group === 'P16' || state.route.page === 'P16'), false);
    assert.equal(findListedState('P16-A'), null);
    assert.equal(findListedState('P16-H'), null);
  });

  test('a state has no page state "exportView"', () => {
    assert.equal('exportView' in createInitialAppState(), false);
    assert.equal('exportView' in startFreeSession(SITUATION_ID.IN_PROGRESS), false);
  });
});

describe('P03 and P09 have no control "Export" (POKER-47, O2)', () => {
  test('P03 of a tournament in progress: "End tournament" and "Delete tournament" (P03-B)', () => {
    const actions = actionsOf(tournamentInfoModel(onTournamentInfo(SITUATION_ID.IN_PROGRESS)));
    assert.deepEqual(actions.map((action) => action.control), ['end', 'delete']);
    assert.deepEqual(actions.map((action) => action.label), ['End tournament', 'Delete tournament']);
  });

  test('P03 of an ended tournament: P18, P19, "Open again", and the delete (P03-C)', () => {
    const actions = actionsOf(tournamentInfoModel(onTournamentInfo(SITUATION_ID.ENDED)));
    assert.deepEqual(actions.map((action) => action.control), ['review', 'result-card', 'open-again', 'delete']);
    assert.equal(actions.some((action) => action.label === 'Export'), false);
  });

  test('P09 has no "Export" in its model and in its texts', () => {
    const model = buildHandListModel(startFreeSession(SITUATION_ID.IN_PROGRESS).data.tournament, null);
    assert.equal('exportText' in model, false);
    assert.equal(JSON.stringify(model).includes('Export'), false);
    assert.equal('EXPORT' in HAND_LIST_TEXT, false);
    assert.equal('EXPORT' in INFO_TEXT, false);
  });
});

describe('the test sets have no export task (POKER-47)', () => {
  test('no test task is the export, and "All tasks" has 33 test tasks', () => {
    assert.equal(TEST_TASKS.some((task) => task.id === 'M8-02-export'), false);
    const allTasks = testTasksOfSet(findTestSet('all'));
    assert.equal(allTasks.length, 33);
    assert.equal(allTasks.some((task) => task.taskId.startsWith('M8-')), false);
  });

  test('the events of P16 are not events of the App', () => {
    assert.equal('EXPORT_SAVED' in APP_EVENT, false);
    assert.equal('EXPORT_LEFT' in APP_EVENT, false);
    assert.equal(Object.values(APP_EVENT).some((type) => type.startsWith('export')), false);
  });
});

describe('the text with no network is the new text of P06-F (POKER-49, draft P06-live-main-v2-4)', () => {
  test('the constant and the page shell have the new text', () => {
    assert.equal(LIVE_TEXT.OFFLINE, NEW_OFFLINE_TEXT);
    const shell = readRepositoryFile('index.html');
    assert.ok(shell.includes(`>${NEW_OFFLINE_TEXT}</p>`));
    assert.equal(shell.includes(OLD_OFFLINE_TEXT), false);
  });

  test('the one HTML file has the new text and not the old text', () => {
    const built = readRepositoryFile('package/poker-prototype.html');
    assert.ok(built.includes(NEW_OFFLINE_TEXT));
    assert.equal(built.includes(OLD_OFFLINE_TEXT), false);
  });

  test('P06-F: no network, "Next: hand 29", hand 28 "To parse", and the result strip with no "Undo"', () => {
    const state = openListedState(findListedState('P06-F'));
    const { tournament } = state.data;
    assert.equal(state.conditions.network, 'off');
    assert.equal(currentHandNumber(tournament), 29);
    const record = findRecord(tournament, 28);
    const settlement = settlementOf(tournament, 28);
    assert.deepEqual(recentRecordText(record, settlement), { head: '#28 · 16:17', main: 'KQs r1k BB c', tag: 'To parse' });
    assert.equal(resultBarText(tournament.lastResult, { record, settlement, isNetworkOn: false }), 'Hand 28 saved. Parse waits for the network.');
    assert.equal(tournament.lastResult.canUndo, false);
  });
});

describe('the 9 files of P16 stay, and the App does not use them (POKER-47, O4)', () => {
  test('each of the 9 files is in the repository', () => {
    for (const file of P16_FILES) {
      assert.ok(existsSync(path.join(ROOT_DIR, ...file.split('/'))), file);
    }
  });

  test('each module of P16 still loads in Node.js', async () => {
    for (const moduleId of P16_MODULES) {
      const loaded = await import(pathToFileURL(path.join(ROOT_DIR, ...moduleId.split('/'))).href);
      assert.ok(Object.keys(loaded).length > 0, moduleId);
    }
  });

  test('the build does not include a module of P16', () => {
    const modules = collectModules((moduleId) => readRepositoryFile(moduleId), 'js/app.js');
    const moduleIds = modules.map((module) => module.id);
    assert.ok(moduleIds.includes('js/pages/p15-hand-card-share.js'));
    assert.deepEqual(moduleIds.filter((moduleId) => P16_MODULES.includes(moduleId)), []);
  });

  test('the one HTML file has no text of P16, for example "Save to Files"', () => {
    const built = readRepositoryFile('package/poker-prototype.html');
    for (const text of ['Save to Files', 'TXT Hand History', 'The App does not guarantee that other software', 'buildExportModel']) {
      assert.equal(built.includes(text), false, text);
    }
  });
});

describe('a stored state of the version before POKER-53 does not stop the prototype', () => {
  afterEach(() => {
    mock.restoreAll();
    delete globalThis.window;
  });

  /** A state of version 12 on P16 with its page state, as the card POKER-35 kept it in the browser. */
  function storedStateOnP16() {
    const state = startFreeSession(SITUATION_ID.IN_PROGRESS);
    return {
      ...state,
      version: 12,
      exportView: { range: 'full', selected: [], formats: ['txt', 'json'], sheet: null, result: null },
      trail: [...state.trail, createRoute('P09'), P16_ROUTE],
    };
  }

  test('the state of version 12 is not used: the prototype starts at its home page', () => {
    assert.ok(STATE_VERSION > 12);
    assert.equal(isValidAppState(storedStateOnP16()), false);
    assert.equal(isValidAppState({ ...storedStateOnP16(), version: STATE_VERSION }), false);
    const stored = new Map([['pokerPrototype.appState.v2', JSON.stringify(storedStateOnP16())]]);
    globalThis.window = { localStorage: { getItem: (key) => stored.get(key) ?? null, setItem() {}, removeItem() {} } };
    assert.deepEqual(loadAppState(), createInitialAppState());
  });

  test('the results of an earlier session with the export task stay readable', () => {
    const row = { testTaskId: 'M8-02-export', taskId: 'M8-02-export', resultText: '2026-11-28_full-tournament.txt' };
    const session = { id: 'earlier', label: 'Player A measured', startedAtMs: 1000, rows: [row] };
    const stored = new Map([['pokerPrototype.results.v2', JSON.stringify([session])]]);
    globalThis.window = { localStorage: { getItem: (key) => stored.get(key) ?? null, setItem() {}, removeItem() {} } };
    assert.deepEqual(loadSessions().map((item) => item.rows[0].testTaskId), ['M8-02-export']);
  });
});
