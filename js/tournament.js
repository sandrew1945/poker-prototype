/**
 * The records of the tournament in progress: one-tap records, the hole cards
 * of a fold, saved hands, Drafts, past hands, and the movement of the Button.
 * The sample tournament is in situations.js.
 *
 * Source: "Poker PRD Part 2", M4-04 (one-tap records, undo, and "+ Add cards"),
 * M4-08 (the context of a hand), M4-09 (save, auto-save, and Drafts), M4-10
 * (completion and past hands), and section 4.3 (the continuation bar).
 * All functions are pure: each returns a new tournament.
 *
 * The prototype has no AI parse (POKER-24, B6). A hand that the player saves
 * with "Save" thus gets the mark "To parse". It is not a Draft until a parse
 * finds a missing item (M4-09-R10).
 */
import { positionAfterButtonMove, positionBeforeButtonMove } from './positions.js';
import { advanceHand, hasSeatRotation, undoAdvanceHand, withTablePositions } from './table-rules.js';
import { blindsOf, findLevel } from './structure.js';
import { CLOCK_STATUS } from './tournament-status.js';

/** The three kinds of a record (Part 2, section 1.3). */
export const RECORD_KIND = Object.freeze({
  FOLD: 'fold',
  SKIP: 'skip',
  HAND: 'hand',
});

/** The change of the counts on P06 for each one-tap record (M5-04-R2). */
const ONE_TAP_COUNT_CHANGES = Object.freeze({
  [RECORD_KIND.FOLD]: Object.freeze({ recorded: 1, skipped: 0, pending: 0 }),
  [RECORD_KIND.SKIP]: Object.freeze({ recorded: 0, skipped: 1, pending: 0 }),
});

const SAVED_HAND_COUNT_CHANGE = Object.freeze({ recorded: 1, skipped: 0, pending: 0 });
const DRAFT_COUNT_CHANGE = Object.freeze({ recorded: 1, skipped: 0, pending: 1 });

/** The text that a fold record with hole cards gets after the cards, for example "72o f". */
const FOLD_ACTION_TEXT = 'f';

/**
 * Gives the Level and the blinds of the next hand. During a break, the next
 * hand is in the Level after the break (draft P06-C). When the clock is not
 * synced, they are not known (M4-08-R4).
 * @param {object} tournament - the tournament
 * @returns {{ level: string | null, blinds: object | null }} the Level ID and the blinds, or null if not known
 */
export function upcomingLevel(tournament) {
  const { clock } = tournament;
  if (clock.status === CLOCK_STATUS.NOT_SYNCED) {
    return { level: null, blinds: null };
  }
  if (clock.status === CLOCK_STATUS.BREAK && clock.nextLevelId) {
    const next = findLevel(tournament.structure, clock.nextLevelId);
    return { level: next.id, blinds: blindsOf(next) };
  }
  return { level: tournament.level, blinds: { ...tournament.blinds } };
}

/**
 * Gives the context that the App adds to a hand (M4-08-R1). An unknown value is null.
 * @param {object} tournament - the tournament
 * @param {string} time - the time of the record, for example "16:17"
 * @returns {object} the context: time, level, blinds, heroPosition, isPositionToCalibrate, chips
 */
export function buildHandContext(tournament, time) {
  return {
    time,
    ...upcomingLevel(tournament),
    heroPosition: tournament.heroPosition,
    isPositionToCalibrate: Boolean(tournament.table && tournament.table.isPositionToCalibrate),
    chips: tournament.chips,
  };
}

/**
 * Records a fold or a skip with one tap (M4-04-R1 to R3).
 * @param {object} tournament - the tournament
 * @param {string} kind - RECORD_KIND.FOLD or RECORD_KIND.SKIP
 * @param {string} time - the time of the record
 * @returns {object} the new tournament
 * @throws {RangeError} if the kind is not a one-tap kind
 */
export function recordOneTap(tournament, kind, time) {
  const countChange = ONE_TAP_COUNT_CHANGES[kind];
  if (!countChange) {
    throw new RangeError(`"${kind}" is not a one-tap record.`);
  }
  const record = createRecord(tournament, { kind, text: '', isImportant: false, isDraft: false, time });
  return {
    ...afterNewRecord(tournament, record, countChange),
    lastResult: { handNumber: record.handNumber, kind, text: '', canUndo: true, isUpdate: false },
  };
}

/**
 * Deletes the last one-tap record and moves the Button back (M4-04-R7).
 * The undo is available until the next record.
 * @param {object} tournament - the tournament
 * @returns {object} the new tournament, or the same tournament if no undo is available
 */
export function undoLastOneTap(tournament) {
  const result = tournament.lastResult;
  const lastRecord = tournament.records[tournament.records.length - 1];
  if (!result || !result.canUndo || !lastRecord || lastRecord.handNumber !== result.handNumber) {
    return tournament;
  }
  return {
    ...moveButton(tournament, undoAdvanceHand, positionBeforeButtonMove),
    nextHandNumber: tournament.nextHandNumber - 1,
    records: tournament.records.slice(0, -1),
    counts: subtractCounts(tournament.counts, ONE_TAP_COUNT_CHANGES[lastRecord.kind]),
    lastResult: null,
    cardKeysHandNumber: null,
  };
}

/**
 * Tells if the result strip can show "+ Add cards": the last record is a one-tap fold (P06-C18).
 * @param {object} tournament - the tournament
 * @returns {boolean} true after a one-tap fold, until the next record or the undo
 */
export function canAddFoldCards(tournament) {
  const result = tournament.lastResult;
  const lastRecord = tournament.records[tournament.records.length - 1];
  return Boolean(
    result && result.kind === RECORD_KIND.FOLD && result.canUndo && lastRecord && lastRecord.handNumber === result.handNumber,
  );
}

/**
 * Opens or closes the card keys of the last fold (P06-C19). They open only after a one-tap fold.
 * @param {object} tournament - the tournament
 * @param {boolean} isOpen - true to open the card keys
 * @returns {object} the new tournament
 */
export function setCardKeysOpen(tournament, isOpen) {
  const handNumber = isOpen && canAddFoldCards(tournament) ? tournament.lastResult.handNumber : null;
  return handNumber === tournament.cardKeysHandNumber ? tournament : { ...tournament, cardKeysHandNumber: handNumber };
}

/**
 * Saves the hole cards of the last fold at once, without a "Save" step (M4-04-R13).
 * The record then shows, for example, "72o f". The Button does not move again.
 * @param {object} tournament - the tournament
 * @param {string} holeCards - the hole cards from the card keys, for example "72o"; "" for unknown cards
 * @returns {object} the new tournament, or the same tournament if the last record is not a one-tap fold
 */
export function setFoldCards(tournament, holeCards) {
  if (!canAddFoldCards(tournament)) {
    return tournament;
  }
  const { handNumber } = tournament.lastResult;
  const text = foldRecordText(holeCards);
  const records = tournament.records.map((record) =>
    record.handNumber === handNumber ? { ...record, holeCards, text } : record,
  );
  return { ...tournament, records, lastResult: { ...tournament.lastResult, text } };
}

/**
 * Gives the text of a fold record with hole cards (M4-04-A9).
 * @param {string} holeCards - for example "72o"; "" when the hole cards are not known
 * @returns {string} for example "72o f", or "" for a fold with unknown hole cards
 */
export function foldRecordText(holeCards) {
  return holeCards ? `${holeCards} ${FOLD_ACTION_TEXT}` : '';
}

/**
 * Saves a new hand from P07 (M4-09-R4), or auto-saves an input that the player left as a Draft (M4-09-R8).
 * @param {object} tournament - the tournament
 * @param {{ text: string, isImportant: boolean, context: object, isDraft: boolean }} hand - the hand
 * @returns {object} the new tournament
 */
export function saveNewHand(tournament, { text, isImportant, context, isDraft }) {
  const record = {
    ...createRecord(tournament, { kind: RECORD_KIND.HAND, text, isImportant, isDraft }),
    isToParse: !isDraft,
    context,
  };
  const saved = afterNewRecord(tournament, record, isDraft ? DRAFT_COUNT_CHANGE : SAVED_HAND_COUNT_CHANGE);
  return {
    ...saved,
    lastResult: isDraft ? null : savedHandResult(record.handNumber, text, false),
    continuationHandNumber: isDraft ? record.handNumber : null,
  };
}

/**
 * Saves a past hand: a hand that has no record (M4-10-R15, R16). It gets the
 * next free hand number and goes after the selected record. The Button does
 * not move. The Level and the blinds come from the selected record; the
 * position and the chips are not known.
 * @param {object} tournament - the tournament
 * @param {{ text: string, isImportant: boolean, afterHandNumber: number, isDraft: boolean, isToParse?: boolean,
 *   time: string }} hand - the hand; time is the time of the input; isToParse is true for a hand that
 *   waits for the parse (default: not a Draft)
 * @returns {object} the new tournament
 * @throws {RangeError} if no record has the number afterHandNumber
 */
export function savePastHand(tournament, { text, isImportant, afterHandNumber, isDraft, isToParse = !isDraft, time }) {
  const index = findRecordIndex(tournament, afterHandNumber);
  const record = {
    ...createRecord(tournament, { kind: RECORD_KIND.HAND, text, isImportant, isDraft }),
    isToParse,
    isPastHand: true,
    afterHandNumber,
    savedAt: time,
    context: pastHandContext(tournament.records[index], time),
  };
  const records = [...tournament.records.slice(0, index + 1), record, ...tournament.records.slice(index + 1)];
  return {
    ...tournament,
    nextHandNumber: tournament.nextHandNumber + 1,
    records,
    counts: addCounts(tournament.counts, isDraft ? DRAFT_COUNT_CHANGE : SAVED_HAND_COUNT_CHANGE),
    lastResult: null,
    continuationHandNumber: null,
    cardKeysHandNumber: null,
  };
}

/**
 * Gives the context of a past hand: the Level and the blinds of the record before it (M4-10-R16).
 * @param {object} recordBefore - the record that the past hand goes after
 * @param {string} time - the time of the input
 * @returns {object} the context; the position and the chips are not known
 */
export function pastHandContext(recordBefore, time) {
  return {
    time,
    level: recordBefore.context.level,
    blinds: recordBefore.context.blinds ? { ...recordBefore.context.blinds } : null,
    heroPosition: null,
    isPositionToCalibrate: false,
    chips: null,
  };
}

/**
 * Changes the text of a saved hand. The Button does not move (Part 2, section 4.3; M4-10-R7).
 * With "Save", a Draft stops being a Draft and gets the mark "To parse". An
 * auto-save keeps the Draft.
 *
 * A one-tap fold or skip can also get a text from P08 ("Complete", M4-10-R14).
 * It keeps its number, its time, and its context, and it becomes a hand. With
 * "Save", it gets the mark "To parse". An auto-save makes it a Draft.
 * @param {object} tournament - the tournament
 * @param {number} handNumber - the number of the hand
 * @param {{ text: string, isImportant: boolean, isSave: boolean }} change - the change; isSave is true for "Save"
 * @returns {object} the new tournament
 * @throws {RangeError} if no record has this number
 */
export function updateHand(tournament, handNumber, { text, isImportant, isSave }) {
  const index = findRecordIndex(tournament, handNumber);
  const before = tournament.records[index];
  const after = handAfterUpdate(before, { text, isImportant, isSave });
  const records = tournament.records.map((record, position) => (position === index ? after : record));
  return {
    ...tournament,
    records,
    counts: addCounts(tournament.counts, countChangeOf(before, after)),
    lastResult: isSave ? savedHandResult(handNumber, text, true) : tournament.lastResult,
  };
}

/**
 * Puts a changed record in the place of the record with the same number. The
 * count "To complete" follows the change of the mark "Draft" (M4-10-R8, R10).
 * @param {object} tournament - the tournament
 * @param {object} record - the changed record
 * @returns {object} the new tournament
 * @throws {RangeError} if no record has the number of the record
 */
export function replaceRecord(tournament, record) {
  const index = findRecordIndex(tournament, record.handNumber);
  const before = tournament.records[index];
  const records = tournament.records.map((candidate, position) => (position === index ? record : candidate));
  return { ...tournament, records, counts: addCounts(tournament.counts, countChangeOf(before, record)) };
}

/**
 * Deletes a record (M4-10-R17, R18). The numbers of the other records do not
 * change, and the deleted number is not used again. The Button and Hero's
 * position do not move. The counts no longer include the record.
 * @param {object} tournament - the tournament
 * @param {number} handNumber - the number of the record
 * @returns {object} the new tournament
 * @throws {RangeError} if no record has this number
 */
export function deleteRecord(tournament, handNumber) {
  const index = findRecordIndex(tournament, handNumber);
  const removed = tournament.records[index];
  const isLastResult = tournament.lastResult && tournament.lastResult.handNumber === handNumber;
  return {
    ...tournament,
    records: tournament.records.filter((record) => record.handNumber !== handNumber),
    counts: subtractCounts(tournament.counts, recordCounts(removed)),
    lastResult: isLastResult ? null : tournament.lastResult,
    continuationHandNumber: tournament.continuationHandNumber === handNumber ? null : tournament.continuationHandNumber,
    cardKeysHandNumber: tournament.cardKeysHandNumber === handNumber ? null : tournament.cardKeysHandNumber,
  };
}

/**
 * Removes the continuation bar. The bar goes when the player opens the Draft (Part 2, section 4.3).
 * @param {object} tournament - the tournament
 * @returns {object} the new tournament
 */
export function clearContinuation(tournament) {
  return { ...tournament, continuationHandNumber: null };
}

/**
 * Finds a record by the number of its hand.
 * @param {object} tournament - the tournament
 * @param {number} handNumber - the number of the hand
 * @returns {object | null} the record, or null
 */
export function findRecord(tournament, handNumber) {
  return tournament.records.find((record) => record.handNumber === handNumber) ?? null;
}

/**
 * Gives the most recent records, the newest first (P06-C9).
 * @param {object} tournament - the tournament
 * @param {number} [count] - the number of records
 * @returns {object[]} the records
 */
export function recentRecords(tournament, count = 3) {
  return tournament.records.slice(-count).reverse();
}

/**
 * Gives the queue of the Drafts (M4-10-R1, R2): the important Drafts first, then the newest first.
 * @param {object} tournament - the tournament
 * @returns {object[]} the Drafts
 */
export function draftQueue(tournament) {
  const drafts = tournament.records.filter((record) => record.isDraft).reverse();
  return [...drafts.filter((record) => record.isImportant), ...drafts.filter((record) => !record.isImportant)];
}

/**
 * Gives the last chip snapshot (M5-01).
 * @param {object} tournament - the tournament
 * @returns {object | null} the snapshot { time, levelId, chips }, or null if there is none
 */
export function lastChipSnapshot(tournament) {
  const snapshots = tournament.chipSnapshots ?? [];
  return snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;
}

function createRecord(tournament, { kind, text, isImportant, isDraft, time }) {
  return {
    handNumber: tournament.nextHandNumber,
    kind,
    text,
    isImportant,
    isDraft,
    isToParse: false,
    context: buildHandContext(tournament, time),
  };
}

/** A new record of the current hand: the Button moves, and the bars of the last record close. */
function afterNewRecord(tournament, record, countChange) {
  return {
    ...moveButton(tournament, advanceHand, positionAfterButtonMove),
    nextHandNumber: tournament.nextHandNumber + 1,
    records: [...tournament.records, record],
    counts: addCounts(tournament.counts, countChange),
    continuationHandNumber: null,
    cardKeysHandNumber: null,
  };
}

function handAfterUpdate(before, { text, isImportant, isSave }) {
  const isOneTap = before.kind !== RECORD_KIND.HAND;
  const changed = { ...before, kind: RECORD_KIND.HAND, text, isImportant };
  if (isSave) {
    return { ...changed, isDraft: false, isToParse: true };
  }
  return isOneTap ? { ...changed, isDraft: true } : changed;
}

/** The counts of one record (M5-04-R2): a skip is skipped, each other record is recorded, a Draft is to complete. */
function recordCounts(record) {
  return {
    recorded: record.kind === RECORD_KIND.SKIP ? 0 : 1,
    skipped: record.kind === RECORD_KIND.SKIP ? 1 : 0,
    pending: record.isDraft ? 1 : 0,
  };
}

function countChangeOf(before, after) {
  return subtractCounts(recordCounts(after), recordCounts(before));
}

function savedHandResult(handNumber, text, isUpdate) {
  return { handNumber, kind: RECORD_KIND.HAND, text, canUndo: false, isUpdate };
}

function findRecordIndex(tournament, handNumber) {
  const index = tournament.records.findIndex((record) => record.handNumber === handNumber);
  if (index === -1) {
    throw new RangeError(`No record has the number ${handNumber}.`);
  }
  return index;
}

function addCounts(counts, change) {
  return {
    recorded: counts.recorded + change.recorded,
    skipped: counts.skipped + change.skipped,
    pending: counts.pending + change.pending,
  };
}

function subtractCounts(counts, change) {
  return addCounts(counts, {
    recorded: -change.recorded,
    skipped: -change.skipped,
    pending: -change.pending,
  });
}

/**
 * Moves the Button (M3-03-R2). A table with seats moves its Button seat and
 * gives Hero's position (table-rules.js). A tournament with no seats moves
 * Hero's position by its name.
 */
function moveButton(tournament, moveTable, movePosition) {
  if (hasSeatRotation(tournament.table)) {
    return withTablePositions({ ...tournament, table: moveTable(tournament.table) });
  }
  return { ...tournament, heroPosition: moveHero(tournament, movePosition) };
}

/** Hero's position stays unknown (null) until the player sets up the table. */
function moveHero(tournament, move) {
  return tournament.heroPosition === null ? null : move(tournament.heroPosition, tournament.playerCount);
}
