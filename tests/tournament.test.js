import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { ANTE_TYPE } from '../js/forced-bets.js';
import { currentHandNumber } from '../js/hand-numbers.js';
import { displayPositionNames, positionAfterButtonMove, positionsFor, shortPositionName } from '../js/positions.js';
import { CLOCK_STATUS, createSessionData, SITUATION_ID } from '../js/situations.js';
import {
  buildHandContext, canUndoLastFold, countHands, deleteRecord, draftQueue, findRecord, foldDraft, foldRecordText,
  isNotRecorded, isPlainFold, needsHoleCards, RECORD_KIND, recordFold, replaceRecord, saveNewHand, savePastHand,
  setFoldCards, undoLastFold, upcomingLevel, updateHand, withCardKeysOf,
} from '../js/tournament.js';

const L5_BLINDS = { smallBlind: 200, bigBlind: 400, ante: 400 };
const HAND_CONTEXT = { time: '14:41', level: 'L5', blinds: L5_BLINDS, heroPosition: 'CO' };
const SAMPLE_COUNTS = { all: 27, recorded: 9, notRecorded: 18, complete: 7, toComplete: 2 };

/** The tournament of the sample situation "In progress". */
function sampleTournament() {
  return createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
}

describe('sample tournament (situation "In progress")', () => {
  test('starts at hand 28 with Hero in CO and the counts of the layout L8', () => {
    const tournament = sampleTournament();
    assert.equal(currentHandNumber(tournament), 28);
    assert.equal(tournament.heroPosition, 'CO');
    assert.deepEqual(countHands(tournament.records), SAMPLE_COUNTS);
  });

  test('the last hand is the "Fold" of hand 27, and its undo moves the Button back to Hero (draft P06-I)', () => {
    const tournament = sampleTournament();
    assert.deepEqual(tournament.lastFold, { recordId: 27, endedDraft: null });
    const undone = undoLastFold(tournament);
    assert.deepEqual([currentHandNumber(undone), undone.currentRecordId, undone.heroPosition], [27, 27, 'BTN']);
    assert.equal(recordFold(undone, { time: '16:15' }).heroPosition, 'CO');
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

describe('the key "Fold" (M4-04, O7)', () => {
  test('with no input, the hand is "not recorded": it keeps its number, and the position moves', () => {
    const tournament = recordFold(sampleTournament(), { time: '14:41' });
    const record = tournament.records.at(-1);
    assert.deepEqual([record.id, record.handNumber, record.context.heroPosition], [28, 28, 'CO']);
    assert.equal(isNotRecorded(record), true);
    assert.equal(record.isDraft, false);
    assert.equal(tournament.heroPosition, 'HJ');
    assert.equal(currentHandNumber(tournament), 29);
    assert.deepEqual(countHands(tournament.records), { ...SAMPLE_COUNTS, all: 28, notRecorded: 19 });
    assert.deepEqual(tournament.lastFold, { recordId: 28, endedDraft: null });
  });

  test('with an input, it is a usual fold: the text stays, it waits for the parse, and it is not a Draft (M4-04-R17)', () => {
    const tournament = recordFold(sampleTournament(), { time: '14:41', text: '72o', tags: ['question'], context: HAND_CONTEXT });
    const record = tournament.records.at(-1);
    assert.deepEqual([record.text, record.tags, record.isToParse, record.isDraft], ['72o', ['question'], true, false]);
    assert.deepEqual([isNotRecorded(record), isPlainFold(record)], [false, false]);
    assert.equal(record.context.time, '14:41');
    assert.deepEqual(countHands(tournament.records), { ...SAMPLE_COUNTS, all: 28, recorded: 10, complete: 8 });
  });

  test('the record kinds are fold and hand: there is no "Skip" (O7)', () => {
    assert.deepEqual(Object.values(RECORD_KIND), ['fold', 'hand']);
  });

  test('the undo deletes the record and moves the position and the number back (M4-04-A5)', () => {
    const sample = sampleTournament();
    for (const text of ['', '72o']) {
      const undone = undoLastFold(recordFold(sample, { time: '14:41', text }));
      assert.equal(undone.heroPosition, 'CO');
      assert.deepEqual([undone.currentRecordId, currentHandNumber(undone)], [28, 28]);
      assert.deepEqual(undone.records, sample.records);
      assert.equal(undone.lastFold, null);
    }
  });

  test('after the undo, the same hand keeps its internal number, and the next hand gets a new one', () => {
    const undone = undoLastFold(recordFold(sampleTournament(), { time: '14:41' }));
    const again = recordFold(recordFold(undone, { time: '14:42' }), { time: '14:44' });
    assert.deepEqual(again.records.slice(-2).map((record) => [record.id, record.handNumber]), [[28, 28], [30, 29]]);
  });

  test('the undo is not available after a saved hand', () => {
    const folded = recordFold(sampleTournament(), { time: '14:41' });
    const saved = saveNewHand(folded, { text: 'AKo', tags: [], context: HAND_CONTEXT, isDraft: false });
    assert.equal(canUndoLastFold(folded), true);
    assert.equal(undoLastFold(saved), saved);
  });

  test('an unknown position stays unknown when the table is not set', () => {
    const sample = sampleTournament();
    const tournament = { ...sample, table: { ...sample.table, isSet: false }, heroPosition: null };
    const folded = recordFold(tournament, { time: '14:41' });
    assert.equal(folded.heroPosition, null);
    assert.equal(undoLastFold(folded).heroPosition, null);
  });
});

describe('"Fold" of a Draft (M4-09-R15, M4-04-R7)', () => {
  function tournamentWithDraft() {
    return saveNewHand(sampleTournament(), { text: 'AKo r2.5bb', tags: ['question'], context: HAND_CONTEXT, isDraft: true });
  }

  test('with a text, the Draft becomes a usual fold; the Button does not move again', () => {
    const before = tournamentWithDraft();
    const folded = foldDraft(before, 28, { text: 'AKo r2.5bb BB r8bb', tags: ['question'] });
    const record = findRecord(folded, 28);
    assert.deepEqual([record.kind, record.text, record.isDraft, record.isToParse], [RECORD_KIND.FOLD, 'AKo r2.5bb BB r8bb', false, true]);
    assert.deepEqual([folded.heroPosition, currentHandNumber(folded)], [before.heroPosition, 29]);
  });

  test('with no text, the hand is not recorded; a result that the player gave on P08 does not stay', () => {
    const before = tournamentWithDraft();
    const withEdit = replaceRecord(before, { ...findRecord(before, 28), edits: { result: 'won' } });
    const empty = findRecord(foldDraft(withEdit, 28, { text: '', tags: [] }), 28);
    assert.deepEqual([isNotRecorded(empty), 'edits' in empty], [true, false]);
    const usual = findRecord(foldDraft(withEdit, 28, { text: 'AKo', tags: [] }), 28);
    assert.equal(usual.edits.result, null);
  });

  test('the undo gives the Draft back, and the Button does not move', () => {
    const before = tournamentWithDraft();
    const undone = undoLastFold(foldDraft(before, 28, { text: '', tags: [] }));
    assert.deepEqual(findRecord(undone, 28), findRecord(before, 28));
    assert.deepEqual([undone.heroPosition, undone.records.length, undone.lastFold], [before.heroPosition, 28, null]);
  });
});

describe('saved hands (M4-09)', () => {
  test('a save adds a record "To parse" and moves the position (M4-09-R4; prototype without a parse)', () => {
    const tournament = saveNewHand(sampleTournament(), {
      text: 'AKo r2.5bb BB c', tags: ['keyHand'], context: HAND_CONTEXT, isDraft: false,
    });
    assert.equal(tournament.records.at(-1).isToParse, true);
    assert.equal(tournament.records.at(-1).isDraft, false);
    assert.equal(tournament.heroPosition, 'HJ');
    assert.deepEqual(countHands(tournament.records), { ...SAMPLE_COUNTS, all: 28, recorded: 10, complete: 8 });
    assert.equal(tournament.records.at(-1).text, 'AKo r2.5bb BB c');
    assert.deepEqual(tournament.records.at(-1).tags, ['keyHand']);
    assert.equal(tournament.lastFold, null);
  });

  test('an exit to P03 adds a Draft (M4-09-R8, R10)', () => {
    const tournament = saveNewHand(sampleTournament(), {
      text: 'AKo r2.5bb', tags: [], context: HAND_CONTEXT, isDraft: true,
    });
    assert.equal(tournament.records.at(-1).isDraft, true);
    assert.deepEqual(countHands(tournament.records), { ...SAMPLE_COUNTS, all: 28, recorded: 10, toComplete: 3 });
    assert.equal(tournament.lastFold, null);
  });

  test('the save of a Draft does not move the position; the hand is "To parse" and leaves the queue (M4-10-R7, R8)', () => {
    const autoSaved = saveNewHand(sampleTournament(), {
      text: 'AKo r2.5bb', tags: [], context: HAND_CONTEXT, isDraft: true,
    });
    const updated = updateHand(autoSaved, 28, {
      text: 'AKo r2.5bb BB c', tags: [], isSave: true,
    });
    assert.equal(updated.heroPosition, autoSaved.heroPosition);
    assert.equal(updated.records.at(-1).text, 'AKo r2.5bb BB c');
    assert.equal(updated.records.at(-1).isDraft, false);
    assert.equal(updated.records.at(-1).isToParse, true);
    assert.deepEqual(countHands(updated.records), { ...SAMPLE_COUNTS, all: 28, recorded: 10, complete: 8 });
  });

  test('an auto-save of a Draft keeps the Draft and the counts (Part 2, section 4.3)', () => {
    const updated = updateHand(sampleTournament(), 22, { text: 'QQ ai BB c', tags: [], isSave: false });
    assert.equal(findRecord(updated, 22).isDraft, true);
    assert.deepEqual(countHands(updated.records), SAMPLE_COUNTS);
    // The fold of hand 27 is still the last fold. A change of hand 27 removes its undo.
    assert.equal(canUndoLastFold(updated), true);
    assert.equal(canUndoLastFold(updateHand(updated, 27, { text: '72o f', tags: [], isSave: true })), false);
  });

  test('rejects a change of a hand that does not exist', () => {
    assert.throws(
      () => updateHand(sampleTournament(), 99, { text: 'x', tags: [], isSave: true }),
      RangeError,
    );
  });
});

describe('hole cards of a fold (M4-04-R13, M4-04-A9)', () => {
  test('a fold with no input needs hole cards; a hand with a text waits for its parse (O8)', () => {
    const needsCards = (fold) => needsHoleCards(recordFold(sampleTournament(), { time: '16:17', ...fold }).records.at(-1));
    assert.deepEqual([needsCards({}), needsCards({ text: '72o' })], [true, false]);
    assert.equal(needsHoleCards(findRecord(sampleTournament(), 26)), false);
  });

  test('two ranks are hole cards, also with no "s" or "o"; one rank is not', () => {
    const cardsOf = (holeCards) => needsHoleCards(findRecord(setFoldCards(sampleTournament(), 27, holeCards), 27));
    assert.deepEqual(['7', '72', '72o', '77'].map(cardsOf), [true, false, false, false]);
  });

  test('the cards are saved at once, the record shows "72o f", and the position does not move again', () => {
    const folded = withCardKeysOf(recordFold(sampleTournament(), { time: '16:17' }), 28);
    assert.equal(folded.cardKeysRecordId, 28);
    const withCards = setFoldCards(folded, 28, '72o');
    assert.equal(findRecord(withCards, 28).text, '72o f');
    assert.equal(withCards.heroPosition, folded.heroPosition);
    // The hand is then a usual fold and no longer "not recorded" (M4-04-A9).
    assert.deepEqual(countHands(withCards.records), { ...SAMPLE_COUNTS, all: 28, recorded: 10, complete: 8 });
    assert.equal(foldRecordText(''), '');
  });

  test('the next record and the undo close the card keys', () => {
    const open = withCardKeysOf(recordFold(sampleTournament(), { time: '16:17' }), 28);
    assert.equal(recordFold(open, { time: '16:19' }).cardKeysRecordId, null);
    assert.equal(undoLastFold(open).cardKeysRecordId, null);
    assert.equal(setFoldCards(open, 26, '72o'), open, 'hand 26 is not a fold with no input');
  });
});

describe('past hands (M4-10-R15, R16, M4-10-A12)', () => {
  const pastHand = { text: 'QQ r1k BTN c', tags: [], isDraft: false, time: '16:20' };

  test('the past hand is #13 after hand 12, and the later display numbers move up', () => {
    const sample = sampleTournament();
    const saved = savePastHand(sample, { ...pastHand, afterRecordId: 12 });
    const inserted = saved.records[12];
    assert.deepEqual([inserted.id, inserted.handNumber, inserted.text], [29, 13, 'QQ r1k BTN c']);
    assert.deepEqual(saved.records.map((record) => record.handNumber), Array.from({ length: 28 }, (_, index) => index + 1));
    assert.deepEqual([findRecord(saved, 12).handNumber, findRecord(saved, 13).handNumber, findRecord(saved, 27).handNumber], [12, 14, 28]);
    assert.deepEqual([currentHandNumber(sample), currentHandNumber(saved)], [28, 29]);
    // The current hand keeps its internal number.
    assert.equal(saved.currentRecordId, 28);
  });

  test('a record keeps its content after an insert: only its display number changes', () => {
    const sample = sampleTournament();
    const saved = savePastHand(sample, { ...pastHand, afterRecordId: 12 });
    assert.deepEqual(findRecord(saved, 20), { ...findRecord(sample, 20), handNumber: 21 });
  });

  test('the Level and the blinds come from the selected record; the position is not known', () => {
    const record = findRecord(savePastHand(sampleTournament(), { ...pastHand, afterRecordId: 12 }), 29);
    assert.deepEqual([record.context.level, record.context.heroPosition], ['L3', null]);
    assert.equal(record.isPastHand, true);
  });

  test('the Button does not move', () => {
    const sample = sampleTournament();
    const saved = savePastHand(sample, { ...pastHand, afterRecordId: 27 });
    assert.equal(saved.heroPosition, sample.heroPosition);
    assert.equal(saved.records.at(-1).handNumber, 28);
  });

  test('two past hands and the current hand get different internal numbers', () => {
    const first = savePastHand(sampleTournament(), { ...pastHand, afterRecordId: 12 });
    const second = recordFold(savePastHand(first, { ...pastHand, afterRecordId: 5 }), { time: '16:21' });
    const ids = second.records.map((record) => record.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(ids.at(-1), 28);
  });

  test('rejects a record that does not exist', () => {
    assert.throws(() => savePastHand(sampleTournament(), { ...pastHand, afterRecordId: 99 }), RangeError);
  });
});

describe('context of the next hand (M4-08)', () => {
  test('in a running Level, the context is the Level, the blinds, the type of the Ante, the players, and the position', () => {
    const context = buildHandContext(sampleTournament(), '16:17');
    assert.deepEqual(context, {
      time: '16:17', level: 'L5', blinds: L5_BLINDS, anteType: ANTE_TYPE.BB_ANTE, playerCount: 9, heroPosition: 'CO',
      isPositionToCalibrate: false,
    });
  });

  test('during a break, the next hand is in the Level after the break (draft P06-P)', () => {
    const tournament = createSessionData(SITUATION_ID.BREAK).tournament;
    assert.deepEqual(upcomingLevel(tournament), { level: 'L7', blinds: { smallBlind: 400, bigBlind: 800, ante: 800 } });
  });

  test('when the clock is not synced, the Level and the blinds are not known (M4-08-R4)', () => {
    const tournament = { ...sampleTournament(), clock: { status: CLOCK_STATUS.NOT_SYNCED } };
    assert.deepEqual(upcomingLevel(tournament), { level: null, blinds: null });
  });
});

describe('the queue', () => {
  test('the queue has the Drafts: the gold star first, then the newest (M4-10-R2, A2)', () => {
    const tournament = sampleTournament();
    assert.deepEqual(draftQueue(tournament).map((record) => record.id), [20, 22]);
    // A star of a different color does not change the order.
    const blue = replaceRecord(tournament, { ...findRecord(tournament, 20), tags: ['question'] });
    assert.deepEqual(draftQueue(blue).map((record) => record.id), [22, 20]);
  });
});

describe('P08: the change and the delete of a record (M4-10-R10, R14, R17, R18)', () => {
  test('a changed record replaces the record with the same internal number; the count "To complete" follows the Draft', () => {
    const tournament = sampleTournament();
    const draft = findRecord(tournament, 22);
    const changed = replaceRecord(tournament, { ...draft, isDraft: false });
    assert.equal(findRecord(changed, 22).isDraft, false);
    assert.deepEqual(countHands(changed.records), { ...SAMPLE_COUNTS, complete: 8, toComplete: 1 });
    assert.throws(() => replaceRecord(tournament, { ...draft, id: 99 }), RangeError);
  });

  test('the delete moves the later display numbers down; the position of Hero does not change (M4-10-A13)', () => {
    const tournament = sampleTournament();
    const deleted = deleteRecord(tournament, 26);
    assert.deepEqual(deleted.records.slice(-2).map((record) => [record.id, record.handNumber]), [[25, 25], [27, 26]]);
    assert.deepEqual(countHands(deleted.records), { all: 26, recorded: 8, notRecorded: 18, complete: 6, toComplete: 2 });
    assert.equal(currentHandNumber(deleted), 27);
    assert.equal(deleted.heroPosition, tournament.heroPosition);
    assert.throws(() => deleteRecord(tournament, 99), RangeError);
  });

  test('no later record gets the internal number of a deleted record', () => {
    const next = recordFold(recordFold(deleteRecord(sampleTournament(), 27), { time: '16:17' }), { time: '16:19' });
    assert.deepEqual(next.records.slice(-2).map((record) => [record.id, record.handNumber]), [[28, 27], [29, 28]]);
  });

  test('a snapshot after a deleted hand stays after the hand before it', () => {
    const deleted = deleteRecord(sampleTournament(), 23);
    assert.deepEqual(deleted.chipSnapshots.map((snapshot) => snapshot.afterRecordId), [null, 7, 18, 22]);
    const first = { ...sampleTournament(), chipSnapshots: [{ time: '14:10', levelId: 'L1', chips: 20000, afterRecordId: 1 }] };
    assert.equal(deleteRecord(first, 1).chipSnapshots[0].afterRecordId, null);
  });

  test('a table event before a deleted hand is then before the next hand; a different event stays with its hand (O12)', () => {
    const sample = sampleTournament();
    const placesOf = (tournament) => tournament.table.events.map((event) => event.beforeRecordId);
    assert.deepEqual(placesOf(sample), [5, 8]);
    assert.deepEqual(placesOf(deleteRecord(sample, 8)), [5, 9]);
    assert.deepEqual(placesOf(deleteRecord(sample, 3)), [5, 8]);
    const beforeLast = { ...sample, table: { ...sample.table, events: [{ id: 1, beforeRecordId: 27 }] } };
    assert.deepEqual(placesOf(deleteRecord(beforeLast, 27)), [28]);
  });

  test('the delete of the last fold removes its undo', () => {
    const folded = recordFold(sampleTournament(), { time: '16:17' });
    const deleted = deleteRecord(folded, 28);
    assert.equal(deleted.lastFold, null);
    assert.equal(undoLastFold(deleted), deleted);
  });

  test('a hand that is not recorded with a saved text is a hand "To parse"; with an auto-save it is a Draft (M4-10-R14)', () => {
    const tournament = sampleTournament();
    const before = findRecord(tournament, 25);
    const saved = findRecord(updateHand(tournament, 25, { text: 'AKo', tags: [], isSave: true }), 25);
    assert.deepEqual([saved.kind, saved.isToParse, saved.isDraft], ['hand', true, false]);
    assert.deepEqual([saved.handNumber, saved.context], [before.handNumber, before.context]);
    const drafted = updateHand(tournament, 25, { text: 'AKo', tags: [], isSave: false });
    assert.equal(findRecord(drafted, 25).isDraft, true);
    assert.deepEqual(countHands(drafted.records), { all: 27, recorded: 10, notRecorded: 17, complete: 7, toComplete: 3 });
  });
});
