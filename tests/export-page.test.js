import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { currentPageRoute, isRouteAvailable, isValidAppState, navigateTo, openListedState, setCondition, startFreeSession } from '../js/app-state.js';
import { CONDITION_ID, STORAGE } from '../js/conditions.js';
import {
  EXPORT_RANGE, exportFileNames, exportSummaryOf, hasFieldsToCheck, hasMissingFields, recordStartText,
} from '../js/export-data.js';
import { buildExportModel } from '../js/export-model.js';
import {
  confirmSaveFiles, leaveExportPage, openFilesShare, openPreview, saveToFiles, selectAllHands, selectRange, toggleFormat,
  toggleHand,
} from '../js/export-state.js';
import { EXPORT_RESULT, EXPORT_SHEET, exportViewOf } from '../js/export-view.js';
import { createRoute } from '../js/navigation.js';
import { SITUATION_ID } from '../js/situations.js';
import { findListedState } from '../js/state-list.js';
import { findRecord } from '../js/tournament.js';

const NOW = new Date(2026, 10, 28, 23, 40, 0).getTime();

/**
 * Each suite of this file uses the route, the states, or the entries of P16. P16 is not in the product (card
 * POKER-47), so the suites are skipped with this reason (card POKER-53). The file stays for a later restore (O4).
 * The option "skip" with a text shows the reason; describe.skip does not show it.
 */
const P16_REMOVED = 'P16 is not in the product (POKER-47)';

function listed(stateId) {
  return openListedState(findListedState(stateId));
}

/** A free session on P16 of the tournament in progress, from P09 ("Export"). */
function onExport(situationId = SITUATION_ID.IN_PROGRESS) {
  const state = startFreeSession(situationId);
  return navigateTo(navigateTo(state, createRoute('P09')), createRoute('P16', state.data.tournament.id));
}

describe('the facts of an export (M8-02-R6, M8-03-R11)', { skip: P16_REMOVED }, () => {
  const { tournament } = listed('P16-A').data;

  test('the summary of the full tournament gives the numbers of the draft P16-A: 28, 19, and 2', () => {
    assert.deepEqual(exportSummaryOf(tournament.records), { recordCount: 28, missingCount: 19, checkCount: 2 });
  });

  test('a one-tap fold and a Draft have missing fields; a skip and a complete hand do not', () => {
    const facts = [27, 26, 25, 24, 19].map((handNumber) => hasMissingFields(findRecord(tournament, handNumber)));
    assert.deepEqual(facts, [true, true, false, false, false]);
  });

  test('two readings and the context of a past hand are fields to check (hands 21 and 28)', () => {
    assert.deepEqual(tournament.records.filter(hasFieldsToCheck).map((record) => record.handNumber), [28, 21]);
  });

  test('a row gives the start of the text, or the kind of a one-tap record (M8-02-R3)', () => {
    assert.deepEqual([19, 21, 27, 25].map((handNumber) => recordStartText(findRecord(tournament, handNumber))), [
      'A♠K♦ r1k BTN c / K♥7♠2♦ …', 'AQs r1k BB raise 3k f', 'Fold (cards unknown)', 'Skip',
    ]);
  });

  test('the name of a file has the date of the tournament and the range', () => {
    assert.deepEqual(exportFileNames(tournament, { range: EXPORT_RANGE.FULL, selectedHandNumbers: [], formats: ['csv', 'txt'] }), [
      '2026-11-28_full-tournament.txt', '2026-11-28_full-tournament.csv',
    ]);
    assert.deepEqual(exportFileNames(tournament, { range: EXPORT_RANGE.SELECTED, selectedHandNumbers: [21, 19, 28], formats: ['json'] }), [
      '2026-11-28_3-hands.json',
    ]);
    assert.deepEqual(exportFileNames(tournament, { range: EXPORT_RANGE.SELECTED, selectedHandNumbers: [19], formats: ['txt'] }), [
      '2026-11-28_hand-19.txt',
    ]);
  });
});

describe('P16 range and format (P16-A to P16-C, M8-02)', { skip: P16_REMOVED }, () => {
  test('"Export" on P09 opens the full tournament with TXT and JSON (P16-A, M8-02-A1)', () => {
    const model = buildExportModel(onExport());
    assert.equal(model.range, EXPORT_RANGE.FULL);
    assert.deepEqual(model.full.formats.map((format) => [format.title, format.isSelected]), [
      ['TXT Hand History', true], ['JSON', true], ['CSV', false],
    ]);
    assert.equal(model.full.countsText, '27 records · 4 chip snapshots');
    assert.equal(model.noGuarantee, 'The App does not guarantee that other software can import these files.');
    assert.equal(model.canExport, true);
  });

  test('the state P16-A has the numbers of its draft', () => {
    const { full } = buildExportModel(listed('P16-A'));
    assert.equal(full.countsText, '28 records · 4 chip snapshots');
    assert.equal(full.marksText, 'Missing fields: 19 records · Fields to check: 2 records');
  });

  test('"Selected hands" lists the records, the newest first, with the marks "Draft" and "Added later" (P16-B)', () => {
    const { selection } = buildExportModel(listed('P16-B'));
    assert.equal(selection.countText, '3 selected');
    assert.equal(selection.marksText, 'Missing fields: 1 record · Fields to check: 2 records');
    const hand28 = selection.rows.find((row) => row.handNumber === 28);
    assert.deepEqual(hand28.marks, ['Added later', 'Draft']);
    assert.equal(selection.rows[0].handNumber, 27);
    assert.equal(selection.formatsText, 'TXT, JSON');
  });

  test('with no selected hand or no format, the two controls are not available (P16-C, M8-02-R7)', () => {
    const noHand = buildExportModel(listed('P16-C'));
    assert.equal(noHand.canExport, false);
    assert.equal(noHand.blockedText, 'Select one hand or more.');
    const noFormat = toggleFormat(toggleFormat(onExport(), 'txt'), 'json');
    assert.equal(buildExportModel(noFormat).canExport, false);
    assert.equal(saveToFiles(noFormat), noFormat);
  });

  test('a tap on a row selects the hand; "Select all" selects all the records', () => {
    const selected = toggleHand(selectRange(onExport(), EXPORT_RANGE.SELECTED), 19);
    assert.equal(buildExportModel(selected).selection.countText, '1 selected');
    assert.equal(buildExportModel(toggleHand(selected, 19)).selection.countText, '0 selected');
    assert.equal(buildExportModel(selectAllHands(selected)).selection.countText, '27 selected');
  });

  test('P03 and P09 open P16 of their tournament; an ended tournament with no records also exports', () => {
    const state = startFreeSession(SITUATION_ID.ENDED);
    const past = state.data.pastTournaments[0];
    assert.equal(isRouteAvailable(state, createRoute('P16', past.id)), true);
    assert.equal(isRouteAvailable(state, createRoute('P16', 'no-such-tournament')), false);
    const model = buildExportModel(navigateTo(state, createRoute('P16', past.id)));
    assert.equal(model.full.countsText, '0 records · 0 chip snapshots');
  });
});

describe('P16 preview, save, and system share (P16-D to P16-H, M8-03 to M8-05)', { skip: P16_REMOVED }, () => {
  test('"Preview" shows the sample text of the draft with the name of the file of the range', () => {
    const txt = buildExportModel(listed('P16-D')).sheet;
    assert.equal(txt.fileName, '2026-11-28_3-hands.txt');
    assert.equal(txt.lines[0], '# Poker APP hand history · format 1.0');
    const json = buildExportModel(listed('P16-E')).sheet;
    assert.equal(json.lines[1], '  "format_version": "1.0",');
    const csv = buildExportModel(listed('P16-F')).sheet;
    assert.equal(csv.fileName, '2026-11-28_full-tournament.csv');
    assert.equal(csv.csv.columnsTitle, 'Columns (22)');
    assert.equal(buildExportModel(openPreview(onExport(), 'csv')).sheet.fileName, '2026-11-28_full-tournament.csv');
  });

  test('"Save to Files", then "Save" of the system page: the names and the place of the files (P16-G, M8-05-A1, A6)', () => {
    const files = saveToFiles(toggleFormat(onExport(), 'csv'));
    assert.equal(exportViewOf(files.exportView).sheet.kind, EXPORT_SHEET.FILES);
    const saved = confirmSaveFiles(files, NOW);
    const { result } = buildExportModel(saved);
    assert.equal(result.title, 'Saved 3 files');
    assert.deepEqual(result.fileNames, ['2026-11-28_full-tournament.txt', '2026-11-28_full-tournament.json', '2026-11-28_full-tournament.csv']);
    assert.equal(result.locationText, 'Location: On My iPhone › Poker APP');
    assert.equal(buildExportModel(saved).full.inTheFiles, null);
    assert.ok(isValidAppState(saved));
  });

  test('with the phone storage full, the save fails with the reason and "Retry" (P16-H, M8-05-R8)', () => {
    const full = setCondition(onExport(), CONDITION_ID.STORAGE, STORAGE.FULL);
    const failed = confirmSaveFiles(saveToFiles(full), NOW);
    const { result } = buildExportModel(failed);
    assert.equal(exportViewOf(failed.exportView).result.kind, EXPORT_RESULT.FAILED);
    assert.equal(result.title, 'Files not saved');
    assert.deepEqual(result.lines, ['Reason: the phone storage is full.', 'Make space on the phone. Then try again.']);
    assert.equal(buildExportModel(listed('P16-H')).result.retryText, 'Retry');
  });

  test('"System share" shows the example of the system share sheet; the export changes no data (M8-02-R8)', () => {
    const before = onExport();
    const shared = openFilesShare(before);
    assert.equal(buildExportModel(shared).sheet.title, '2 files');
    assert.equal(shared.data, before.data);
  });

  test('the back control closes a panel first, then leaves P16', () => {
    const preview = openPreview(onExport(), 'txt');
    const closed = leaveExportPage(preview, NOW);
    assert.equal(currentPageRoute(closed).page, 'P16');
    assert.equal(exportViewOf(closed.exportView).sheet, null);
    assert.equal(currentPageRoute(leaveExportPage(closed, NOW)).page, 'P09');
  });
});
