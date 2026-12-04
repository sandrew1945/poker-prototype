import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { displayPositionNames, positionAfterButtonMove, positionsFor, shortPositionName } from '../js/positions.js';
import { CLOCK_STATUS, createSessionData, SITUATION_ID } from '../js/situations.js';
import {
  buildHandContext, canAddFoldCards, clearContinuation, deleteRecord, draftQueue, findRecord, foldRecordText,
  lastChipSnapshot, recentRecords, RECORD_KIND, recordOneTap, replaceRecord, saveNewHand, savePastHand,
  setCardKeysOpen, setFoldCards, undoLastOneTap, upcomingLevel, updateHand,
} from '../js/tournament.js';

const L5_BLINDS = { smallBlind: 200, bigBlind: 400, ante: 400 };
const HAND_CONTEXT = { time: '14:41', level: 'L5', blinds: L5_BLINDS, heroPosition: 'CO', chips: 24000 };

/** The tournament of the sample situation "In progress". */
function sampleTournament() {
  return createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
}

describe('sample tournament (situation "In progress")', () => {
  test('starts at hand 28 with Hero in CO and the counts 23, 4, and 3', () => {
    const tournament = sampleTournament();
    assert.equal(tournament.nextHandNumber, 28);
    assert.equal(tournament.heroPosition, 'CO');
    assert.deepEqual(tournament.counts, { recorded: 23, skipped: 4, pending: 3 });
    assert.equal(tournament.lastResult, null);
  });

  test('has the three recent records #27, #26, and #25 of Part 2', () => {
    const records = recentRecords(sampleTournament());
    assert.deepEqual(
      records.map((record) => [record.handNumber, record.kind, record.context.time, record.isDraft]),
      [[27, RECORD_KIND.FOLD, '16:15', false], [26, RECORD_KIND.HAND, '16:13', true], [25, RECORD_KIND.SKIP, '16:11', false]],
    );
  });
});

describe('positions (M3-03, M4-04-A2)', () => {
  test('CO becomes HJ after one hand at a table of nine players', () => {
    assert.equal(positionAfterButtonMove('CO', 9), 'HJ');
  });

  test('BB becomes SB and then BTN', () => {
    assert.equal(positionAfterButtonMove('BB', 9), 'SB');
    assert.equal(positionAfterButtonMove('SB', 9), 'BTN');
  });

  test('nine hands bring Hero back to the start position', () => {
    let position = 'CO';
    for (let hand = 0; hand < 9; hand += 1) {
      position = positionAfterButtonMove(position, 9);
    }
    assert.equal(position, 'CO');
  });

  test('the drafts name UTG+1 and UTG+2 as MP1 and MP2, and UTG+1 at 8 players as MP', () => {
    assert.deepEqual(displayPositionNames(9), ['UTG', 'MP1', 'MP2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    assert.deepEqual(displayPositionNames(8), ['UTG', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
    assert.deepEqual(displayPositionNames(10).slice(0, 4), ['UTG', 'MP1', 'MP2', 'MP3']);
  });

  test('the short name of UTG+1, UTG+2, UTG+3, and MP1 to MP3 is MP (P1-C17)', () => {
    for (const position of ['UTG+1', 'UTG+2', 'UTG+3', 'MP', 'MP1', 'MP2', 'MP3']) {
      assert.equal(shortPositionName(position), 'MP', position);
    }
    for (const position of ['UTG', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']) {
      assert.equal(shortPositionName(position), position);
    }
  });

  test('rejects an unknown number of players or position', () => {
    assert.throws(() => positionsFor(11), RangeError);
    assert.throws(() => positionAfterButtonMove('MP', 9), RangeError);
  });
});

describe('one-tap records (M4-04)', () => {
  test('a fold adds a record, moves the position, and shows the result bar', () => {
    const tournament = recordOneTap(sampleTournament(), RECORD_KIND.FOLD, '14:41');
    assert.equal(tournament.heroPosition, 'HJ');
    assert.equal(tournament.nextHandNumber, 29);
    assert.deepEqual(tournament.counts, { recorded: 24, skipped: 4, pending: 3 });
    assert.deepEqual(tournament.lastResult, {
      handNumber: 28, kind: RECORD_KIND.FOLD, text: '', canUndo: true, isUpdate: false,
    });
    assert.equal(tournament.records.at(-1).context.heroPosition, 'CO');
  });

  test('a skip adds 1 to the skipped hands (M4-04-A3)', () => {
    const tournament = recordOneTap(sampleTournament(), RECORD_KIND.SKIP, '14:41');
    assert.deepEqual(tournament.counts, { recorded: 23, skipped: 5, pending: 3 });
    assert.equal(tournament.heroPosition, 'HJ');
  });

  test('the record kinds are fold, skip, and hand: the mark "played" is removed (M4-04-R1, P2-C1)', () => {
    assert.deepEqual(Object.values(RECORD_KIND), ['fold', 'skip', 'hand']);
    assert.throws(() => recordOneTap(sampleTournament(), 'played', '14:41'), RangeError);
  });

  test('the undo deletes the record and moves the position back to CO (M4-04-A5)', () => {
    const sample = sampleTournament();
    const undone = undoLastOneTap(recordOneTap(sample, RECORD_KIND.FOLD, '14:41'));
    assert.equal(undone.heroPosition, 'CO');
    assert.equal(undone.nextHandNumber, 28);
    assert.deepEqual(undone.counts, sample.counts);
    assert.equal(undone.records.length, sample.records.length);
    assert.equal(undone.lastResult, null);
  });

  test('the undo is not available after a saved hand', () => {
    const folded = recordOneTap(sampleTournament(), RECORD_KIND.FOLD, '14:41');
    const saved = saveNewHand(folded, { text: 'AKo', isImportant: false, context: HAND_CONTEXT, isDraft: false });
    assert.equal(undoLastOneTap(saved), saved);
  });

  test('an unknown position stays unknown when the table is not set', () => {
    const sample = sampleTournament();
    const tournament = { ...sample, table: { ...sample.table, isSet: false }, heroPosition: null };
    const folded = recordOneTap(tournament, RECORD_KIND.FOLD, '14:41');
    assert.equal(folded.heroPosition, null);
    assert.equal(undoLastOneTap(folded).heroPosition, null);
  });

  test('rejects a kind that is not a one-tap record', () => {
    assert.throws(() => recordOneTap(sampleTournament(), RECORD_KIND.HAND, '14:41'), RangeError);
  });
});

describe('saved hands (M4-09)', () => {
  test('a save adds a record "To parse" and moves the position (M4-09-R4; prototype without a parse)', () => {
    const tournament = saveNewHand(sampleTournament(), {
      text: 'AKo r2.5bb BB c', isImportant: true, context: HAND_CONTEXT, isDraft: false,
    });
    assert.equal(tournament.records.at(-1).isToParse, true);
    assert.equal(tournament.records.at(-1).isDraft, false);
    assert.equal(tournament.heroPosition, 'HJ');
    assert.deepEqual(tournament.counts, { recorded: 24, skipped: 4, pending: 3 });
    assert.equal(tournament.records.at(-1).text, 'AKo r2.5bb BB c');
    assert.equal(tournament.records.at(-1).isImportant, true);
    assert.equal(tournament.lastResult.text, 'AKo r2.5bb BB c');
    assert.equal(tournament.continuationHandNumber, null);
  });

  test('an auto-save adds a Draft and shows the continuation bar (M4-09-R8, R10)', () => {
    const tournament = saveNewHand(sampleTournament(), {
      text: 'AKo r2.5bb', isImportant: false, context: HAND_CONTEXT, isDraft: true,
    });
    assert.equal(tournament.records.at(-1).isDraft, true);
    assert.deepEqual(tournament.counts, { recorded: 24, skipped: 4, pending: 4 });
    assert.equal(tournament.continuationHandNumber, 28);
    assert.equal(tournament.lastResult, null);
  });

  test('"Save" of a Draft does not move the position; the hand is "To parse" and leaves the queue (M4-10-R7, R8)', () => {
    const autoSaved = saveNewHand(sampleTournament(), {
      text: 'AKo r2.5bb', isImportant: false, context: HAND_CONTEXT, isDraft: true,
    });
    const updated = updateHand(clearContinuation(autoSaved), 28, {
      text: 'AKo r2.5bb BB c', isImportant: false, isSave: true,
    });
    assert.equal(updated.heroPosition, autoSaved.heroPosition);
    assert.equal(updated.records.at(-1).text, 'AKo r2.5bb BB c');
    assert.equal(updated.records.at(-1).isDraft, false);
    assert.equal(updated.records.at(-1).isToParse, true);
    assert.deepEqual(updated.counts, { recorded: 24, skipped: 4, pending: 3 });
    assert.equal(updated.continuationHandNumber, null);
    assert.equal(updated.lastResult.isUpdate, true);
  });

  test('an auto-save of a Draft keeps the Draft and the counts (Part 2, section 4.3)', () => {
    const updated = updateHand(sampleTournament(), 26, { text: 'AKo r2.5bb BB c / K72', isImportant: false, isSave: false });
    assert.equal(findRecord(updated, 26).isDraft, true);
    assert.deepEqual(updated.counts, sampleTournament().counts);
    assert.equal(updated.lastResult, null);
  });

  test('rejects a change of a hand that does not exist', () => {
    assert.throws(
      () => updateHand(sampleTournament(), 99, { text: 'x', isImportant: false, isSave: true }),
      RangeError,
    );
  });
});

describe('hole cards of a fold (M4-04-R13, M4-04-A9)', () => {
  test('"+ Add cards" is available only after a one-tap fold', () => {
    assert.equal(canAddFoldCards(sampleTournament()), false);
    assert.equal(canAddFoldCards(recordOneTap(sampleTournament(), RECORD_KIND.FOLD, '16:17')), true);
    assert.equal(canAddFoldCards(recordOneTap(sampleTournament(), RECORD_KIND.SKIP, '16:17')), false);
  });

  test('the cards are saved at once, the record shows "72o f", and the position does not move again', () => {
    const folded = setCardKeysOpen(recordOneTap(sampleTournament(), RECORD_KIND.FOLD, '16:17'), true);
    assert.equal(folded.cardKeysHandNumber, 28);
    const withCards = setFoldCards(folded, '72o');
    assert.equal(findRecord(withCards, 28).text, '72o f');
    assert.equal(withCards.lastResult.text, '72o f');
    assert.equal(withCards.heroPosition, folded.heroPosition);
    assert.deepEqual(withCards.counts, folded.counts);
    assert.equal(foldRecordText(''), '');
  });

  test('the next record and the undo close the card keys', () => {
    const open = setCardKeysOpen(recordOneTap(sampleTournament(), RECORD_KIND.FOLD, '16:17'), true);
    assert.equal(recordOneTap(open, RECORD_KIND.FOLD, '16:19').cardKeysHandNumber, null);
    assert.equal(undoLastOneTap(open).cardKeysHandNumber, null);
    assert.equal(setCardKeysOpen(sampleTournament(), true).cardKeysHandNumber, null);
  });
});

describe('past hands (M4-10-R15, R16, M4-10-A12)', () => {
  const pastHand = { text: 'QQ r1k BTN c', isImportant: false, isDraft: false, time: '16:20' };

  test('a past hand gets the next free number and goes after the selected record', () => {
    const saved = savePastHand(sampleTournament(), { ...pastHand, afterHandNumber: 12 });
    const index = saved.records.findIndex((record) => record.handNumber === 28);
    assert.equal(saved.records[index - 1].handNumber, 12);
    assert.equal(saved.records[index + 1].handNumber, 13);
    assert.equal(saved.nextHandNumber, 29);
  });

  test('the Level and the blinds come from the selected record; the position and the chips are not known', () => {
    const saved = savePastHand(sampleTournament(), { ...pastHand, afterHandNumber: 12 });
    const record = findRecord(saved, 28);
    assert.deepEqual([record.context.level, record.context.heroPosition, record.context.chips], ['L3', null, null]);
    assert.equal(record.isPastHand, true);
  });

  test('the Button does not move', () => {
    const sample = sampleTournament();
    const saved = savePastHand(sample, { ...pastHand, afterHandNumber: 27 });
    assert.equal(saved.heroPosition, sample.heroPosition);
    assert.equal(recentRecords(saved)[0].handNumber, 28);
  });

  test('rejects a record that does not exist', () => {
    assert.throws(() => savePastHand(sampleTournament(), { ...pastHand, afterHandNumber: 99 }), RangeError);
  });
});

describe('context of the next hand (M4-08)', () => {
  test('in a running Level, the context is the Level, the blinds, the position, and the chips', () => {
    const context = buildHandContext(sampleTournament(), '16:17');
    assert.deepEqual(context, {
      time: '16:17', level: 'L5', blinds: L5_BLINDS, heroPosition: 'CO', isPositionToCalibrate: false, chips: 24000,
    });
  });

  test('during a break, the next hand is in the Level after the break (draft P06-C)', () => {
    const tournament = createSessionData(SITUATION_ID.BREAK).tournament;
    assert.deepEqual(upcomingLevel(tournament), { level: 'L7', blinds: { smallBlind: 400, bigBlind: 800, ante: 800 } });
  });

  test('when the clock is not synced, the Level and the blinds are not known (M4-08-R4)', () => {
    const tournament = { ...sampleTournament(), clock: { status: CLOCK_STATUS.NOT_SYNCED } };
    assert.deepEqual(upcomingLevel(tournament), { level: null, blinds: null });
  });
});

describe('queue and snapshots', () => {
  test('the queue has the Drafts: the important Draft first, then the newest (M4-10-R2)', () => {
    assert.deepEqual(draftQueue(sampleTournament()).map((record) => record.handNumber), [22, 26, 20]);
  });

  test('the last chip snapshot is the snapshot of 16:02 (24,000)', () => {
    assert.deepEqual(lastChipSnapshot(sampleTournament()), { time: '16:02', levelId: 'L5', chips: 24000 });
  });
});

describe('P08: the change and the delete of a record (M4-10-R10, R14, R17, R18)', () => {
  test('a changed record replaces the record with the same number; the count "To complete" follows the Draft', () => {
    const tournament = sampleTournament();
    const draft = tournament.records[25];
    const changed = replaceRecord(tournament, { ...draft, isDraft: false });
    assert.equal(changed.records[25].isDraft, false);
    assert.deepEqual(changed.counts, { ...tournament.counts, pending: tournament.counts.pending - 1 });
    assert.throws(() => replaceRecord(tournament, { ...draft, handNumber: 99 }), RangeError);
  });

  test('the delete keeps the other numbers, the next number, and the position of Hero', () => {
    const tournament = sampleTournament();
    const deleted = deleteRecord(tournament, 25);
    assert.deepEqual(deleted.records.slice(-2).map((record) => record.handNumber), [26, 27]);
    assert.deepEqual(deleted.counts, { recorded: 23, skipped: 3, pending: 3 });
    assert.equal(deleted.nextHandNumber, tournament.nextHandNumber);
    assert.equal(deleted.heroPosition, tournament.heroPosition);
    assert.throws(() => deleteRecord(tournament, 99), RangeError);
  });

  test('the delete of the record of the result strip removes the strip and its undo', () => {
    const folded = recordOneTap(sampleTournament(), 'fold', '16:17');
    const deleted = deleteRecord(folded, 28);
    assert.equal(deleted.lastResult, null);
    assert.equal(undoLastOneTap(deleted), deleted);
  });

  test('a one-tap skip with a saved text is a hand "To parse"; with an auto-save it is a Draft', () => {
    const tournament = sampleTournament();
    const saved = updateHand(tournament, 25, { text: 'AKo', isImportant: false, isSave: true });
    assert.deepEqual([saved.records[24].kind, saved.records[24].isToParse, saved.records[24].isDraft], ['hand', true, false]);
    assert.deepEqual(saved.counts, { recorded: 24, skipped: 3, pending: 3 });
    const drafted = updateHand(tournament, 25, { text: 'AKo', isImportant: false, isSave: false });
    assert.equal(drafted.records[24].isDraft, true);
    assert.deepEqual(drafted.counts, { recorded: 24, skipped: 3, pending: 4 });
  });
});
