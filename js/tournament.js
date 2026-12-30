/**
 * The records of the tournament in progress: folds, the hole cards of a
 * fold, saved hands, Drafts, past hands, and the movement of the Button.
 * The sample tournament is in situations.js.
 *
 * Source: "Poker PRD Part 2", M4-04 (Fold, undo, and "+ Add cards"),
 * M4-08 (the context of a hand), M4-09 (save and Drafts), M4-10
 * (completion, past hands, and numbers), and M5-04 (the counts).
 * All functions are pure: each returns a new tournament.
 *
 * A record has a fixed internal number (id) and a display number (handNumber); see hand-numbers.js.
 * The input of the current hand is in quick-input.js.
 *
 * The prototype has no AI parse (POKER-24, B6). A hand that the player saves
 * thus gets the mark "To parse". It is not a Draft until a parse
 * finds a missing item (M4-09-R10).
 */
import { hasTwoRanks } from './card-keys.js';
import { anteTypeOf } from './forced-bets.js';
import { withHandNumbers } from './hand-numbers.js';
import { positionAfterButtonMove, positionBeforeButtonMove } from './positions.js';
import { stageReviewsWithoutRecord } from './stage-bounds.js';
import { withEventsMoved } from './table-events.js';
import { advanceHand, hasSeatRotation, undoAdvanceHand, withTablePositions } from './table-rules.js';
import { blindsOf, findLevel } from './structure.js';
import { hasGoldStar } from './tags.js';
import { CLOCK_STATUS } from './tournament-status.js';

/** The two kinds of a record. A fold with no text is "not recorded" (isNotRecorded). */
export const RECORD_KIND = Object.freeze({ FOLD: 'fold', HAND: 'hand' });

/** The text that a fold record with hole cards gets after the cards, for example "72o f". */
const FOLD_ACTION_TEXT = 'f';

/**
 * Tells if a hand is "not recorded": the player tapped "Fold" with no input (M4-04-R16).
 * @param {object} record - the record
 * @returns {boolean} true for a fold with no text and no hole cards
 */
export function isNotRecorded(record) {
  return record.kind === RECORD_KIND.FOLD && !record.text;
}

/**
 * Tells if Hero paid only the blind and the ante in a hand, as the App knows without a parse: a fold with no input,
 * also after "+ Add cards" wrote its hole cards.
 * @param {object} record - the record
 * @returns {boolean} true for a fold with no text of the player
 */
export function isPlainFold(record) {
  return record.kind === RECORD_KIND.FOLD && (record.text ?? '') === foldRecordText(record.holeCards ?? '');
}

/**
 * Counts the hands (M5-04-R2, R4, R5). A deleted record is not in the list, so it does not count (M4-10-R18).
 * @param {object[]} records - the records
 * @returns {{ all: number, recorded: number, notRecorded: number, complete: number, toComplete: number }} the counts:
 *   "toComplete" are the Drafts, and "complete" are the recorded hands with no missing item
 */
export function countHands(records) {
  const recorded = records.filter((record) => !isNotRecorded(record));
  return {
    all: records.length,
    recorded: recorded.length,
    notRecorded: records.length - recorded.length,
    complete: recorded.filter((record) => !record.isDraft && !record.isCompletionStopped).length,
    toComplete: records.filter((record) => record.isDraft).length,
  };
}

/**
 * Gives the Level and the blinds of the next hand. During a break, the next
 * hand is in the Level after the break (draft P06-P). When the clock is not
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
 * @returns {object} the context: time, level, blinds, anteType, playerCount, heroPosition, isPositionToCalibrate.
 *   The start chips are not in it: the App calculates them (chip-balance.js, startChipsOf)
 */
export function buildHandContext(tournament, time) {
  return {
    time,
    ...upcomingLevel(tournament),
    anteType: anteTypeOf(tournament),
    playerCount: tournament.playerCount,
    heroPosition: tournament.heroPosition,
    isPositionToCalibrate: Boolean(tournament.table && tournament.table.isPositionToCalibrate),
  };
}

/**
 * Records the current hand with "Fold" (M4-04-R2). With no input, the hand is "not recorded" and keeps its number.
 * With an input, it is a usual fold: the App keeps the text and the fold of Hero, and the text waits for the parse.
 * @param {object} tournament - the tournament
 * @param {{ time: string, text?: string, tags?: string[], context?: object }} fold - the time of the tap, and for a
 *   fold with an input its text, its tags, and the context at the start of the hand
 * @returns {object} the new tournament
 */
export function recordFold(tournament, { time, text = '', tags = [], context = buildHandContext(tournament, time) }) {
  const record = {
    ...createRecord(tournament, { kind: RECORD_KIND.FOLD, text, tags, isDraft: false, context }),
    isToParse: text !== '',
  };
  return { ...afterNewRecord(tournament, record), lastFold: { recordId: record.id, endedDraft: null } };
}

/**
 * Ends a Draft with "Fold" (M4-09-R15). The Button does not move: it moved when the App made the Draft. With no text,
 * the hand is "not recorded". The result and the net that the player gave on P08 do not apply to a fold.
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the Draft
 * @param {{ text: string, tags: string[] }} fold - the text and the tags of the input
 * @returns {object} the new tournament
 * @throws {RangeError} if no record has this internal number
 */
export function foldDraft(tournament, recordId, { text, tags }) {
  const draft = tournament.records[findRecordIndex(tournament, recordId)];
  const { edits, ...kept } = draft;
  const folded = {
    ...kept,
    ...(edits && text !== '' ? { edits: { ...edits, result: null, net: null } } : {}),
    kind: RECORD_KIND.FOLD,
    text,
    tags: [...tags],
    isDraft: false,
    isToParse: text !== '',
  };
  return { ...replaceRecord(tournament, folded), lastFold: { recordId, endedDraft: draft }, cardKeysRecordId: null };
}

/**
 * Tells if "Undo" is available: the last record is the last fold (M4-04-R7).
 * @param {object} tournament - the tournament
 * @returns {boolean} true from a fold until the next record
 */
export function canUndoLastFold(tournament) {
  const { lastFold } = tournament;
  return Boolean(lastFold) && tournament.records.at(-1)?.id === lastFold.recordId;
}

/**
 * Deletes the last fold and moves the Button back (M4-04-R7). The hand is the current hand again and keeps its
 * internal number. The undo is available until the next record. A snapshot or a stage review that ends after the fold
 * then ends after the hand before it. A fold that ended a Draft becomes that Draft again, and the Button does not move.
 * A fold with a text started: the table events after it then wait for the hand after the current hand (M3-02-R14).
 * @param {object} tournament - the tournament
 * @returns {object} the new tournament, or the same tournament if no undo is available
 */
export function undoLastFold(tournament) {
  if (!canUndoLastFold(tournament)) {
    return tournament;
  }
  const { endedDraft } = tournament.lastFold;
  if (endedDraft) {
    return { ...replaceRecord(tournament, endedDraft), lastFold: null, cardKeysRecordId: null };
  }
  const lastRecord = tournament.records.at(-1);
  const { currentRecordId, nextRecordId } = tournament;
  const eventsRecordId = isPlainFold(lastRecord) ? lastRecord.id : nextRecordId;
  const table = withEventsMoved(tournament.table, currentRecordId, eventsRecordId, nextRecordId);
  const moved = moveButton({ ...tournament, table }, undoAdvanceHand, positionBeforeButtonMove);
  const previousId = tournament.records.at(-2)?.id ?? null;
  return {
    ...moved,
    ...stageReviewsWithoutRecord(tournament, lastRecord.id, previousId),
    currentRecordId: lastRecord.id,
    records: tournament.records.slice(0, -1),
    chipSnapshots: withSnapshotsMoved(tournament.chipSnapshots, lastRecord.id, previousId),
    lastFold: null,
    cardKeysRecordId: null,
  };
}

/**
 * Tells if the App knows that a hand has no hole cards of Hero, so "+ Add cards" shows (P06-C18, M4-04-R13). A hand
 * with a text waits for the parse. In the sample data, each parsed text of a hand that Hero played has hole cards.
 * @param {object} record - the record
 * @returns {boolean} true for a fold with no input that does not have two ranks yet
 */
export function needsHoleCards(record) {
  return isPlainFold(record) && !hasTwoRanks(record.holeCards ?? '');
}

/**
 * Opens the card keys of a hand (P06-C19), or closes them.
 * @param {object} tournament - the tournament
 * @param {number | null} recordId - the internal number of the hand, or null to close the card keys
 * @returns {object} the new tournament; the same tournament if nothing changes
 */
export function withCardKeysOf(tournament, recordId) {
  return recordId === (tournament.cardKeysRecordId ?? null) ? tournament : { ...tournament, cardKeysRecordId: recordId };
}

/**
 * Saves the hole cards of a fold with no input at once, without a "Save" step (M4-04-R13).
 * The record then shows, for example, "72o f". The Button does not move again.
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the fold
 * @param {string} holeCards - the hole cards from the card keys, for example "72o"; "" for unknown cards
 * @returns {object} the new tournament, or the same tournament if the record is not a fold with no input
 */
export function setFoldCards(tournament, recordId, holeCards) {
  const record = findRecord(tournament, recordId);
  if (!record || !isPlainFold(record)) {
    return tournament;
  }
  return replaceRecord(tournament, { ...record, holeCards, text: foldRecordText(holeCards) });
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
 * Saves the current hand ("Save + next", M4-09-R4), or keeps the input that the player left as a Draft (M4-09-R8).
 * @param {object} tournament - the tournament
 * @param {{ text: string, tags: string[], context: object, isDraft: boolean }} hand - the hand
 * @returns {object} the new tournament
 */
export function saveNewHand(tournament, { text, tags, context, isDraft }) {
  const record = {
    ...createRecord(tournament, { kind: RECORD_KIND.HAND, text, tags, isDraft, context }),
    isToParse: !isDraft,
  };
  return { ...afterNewRecord(tournament, record), lastFold: null };
}

/**
 * Inserts a past hand: a hand that has no record (M4-10-R15, R16). It goes after the selected record, and the
 * display numbers of the later hands and of the current hand move up. The Button does not move. The Level and the
 * blinds come from the selected record; the position is not known.
 * @param {object} tournament - the tournament
 * @param {{ text: string, tags: string[], afterRecordId: number, isDraft: boolean, isToParse?: boolean,
 *   time: string }} hand - the hand; time is the time of the input; isToParse is true for a hand that
 *   waits for the parse (default: not a Draft)
 * @returns {object} the new tournament
 * @throws {RangeError} if no record has the internal number afterRecordId
 */
export function savePastHand(tournament, { text, tags, afterRecordId, isDraft, isToParse = !isDraft, time }) {
  const index = findRecordIndex(tournament, afterRecordId);
  const context = pastHandContext(tournament.records[index], time);
  const record = {
    ...createRecord(tournament, { kind: RECORD_KIND.HAND, text, tags, isDraft, context }),
    id: tournament.nextRecordId,
    isToParse,
    isPastHand: true,
    savedAt: time,
  };
  return {
    ...tournament,
    nextRecordId: tournament.nextRecordId + 1,
    // The past hand takes the number of the hand after the current hand. The events that wait for that hand move with it.
    table: withEventsMoved(tournament.table, tournament.nextRecordId, tournament.nextRecordId + 1),
    records: withHandNumbers([...tournament.records.slice(0, index + 1), record, ...tournament.records.slice(index + 1)]),
    cardKeysRecordId: null,
  };
}

/**
 * Gives the context of a past hand: the Level and the blinds of the record before it (M4-10-R16).
 * @param {object} recordBefore - the record that the past hand goes after
 * @param {string} time - the time of the input
 * @returns {object} the context; the position is not known
 */
export function pastHandContext(recordBefore, time) {
  return {
    time,
    level: recordBefore.context.level,
    blinds: recordBefore.context.blinds ? { ...recordBefore.context.blinds } : null,
    anteType: anteTypeOf(recordBefore.context),
    playerCount: recordBefore.context.playerCount ?? null,
    heroPosition: null,
    isPositionToCalibrate: false,
  };
}

/**
 * Changes the text of a saved hand. The Button does not move (Part 2, section 4.3; M4-10-R7).
 * With a save, a Draft stops being a Draft and gets the mark "To parse". An
 * auto-save keeps the Draft.
 *
 * A fold can also get a text from P08 ("Complete", M4-10-R14). It keeps its number, its time, and its context, and it
 * becomes a hand. With a save, it gets the mark "To parse". An auto-save makes it a Draft.
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the record
 * @param {{ text: string, tags: string[], isSave: boolean }} change - the change; isSave is true for "Save" and "Save + next"
 * @returns {object} the new tournament
 * @throws {RangeError} if no record has this internal number
 */
export function updateHand(tournament, recordId, { text, tags, isSave }) {
  const before = tournament.records[findRecordIndex(tournament, recordId)];
  return {
    ...replaceRecord(tournament, handAfterUpdate(before, { text, tags, isSave })),
    lastFold: lastFoldWithout(tournament, recordId),
  };
}

/**
 * Puts a changed record in the place of the record with the same internal number.
 * @param {object} tournament - the tournament
 * @param {object} record - the changed record
 * @returns {object} the new tournament
 * @throws {RangeError} if no record has the internal number of the record
 */
export function replaceRecord(tournament, record) {
  const index = findRecordIndex(tournament, record.id);
  return { ...tournament, records: tournament.records.map((candidate, position) => (position === index ? record : candidate)) };
}

/**
 * Deletes a record (M4-10-R17, R18). The display numbers of the later hands and of the current hand move down. The
 * internal number is not used again. The Button and Hero's position do not move. The snapshots and the bounds of the
 * stage reviews stay in their place: after the hand before the deleted hand. The table events before the deleted hand
 * are then before the next hand.
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the record
 * @returns {object} the new tournament
 * @throws {RangeError} if no record has this internal number
 */
export function deleteRecord(tournament, recordId) {
  const index = findRecordIndex(tournament, recordId);
  const { records } = tournament;
  const previousId = records[index - 1]?.id ?? null;
  const nextId = records[index + 1]?.id ?? tournament.currentRecordId;
  return {
    ...tournament,
    ...stageReviewsWithoutRecord(tournament, recordId, previousId),
    records: withHandNumbers(records.filter((record) => record.id !== recordId)),
    chipSnapshots: withSnapshotsMoved(tournament.chipSnapshots, recordId, previousId),
    table: withEventsMoved(tournament.table, recordId, nextId),
    lastFold: lastFoldWithout(tournament, recordId),
    cardKeysRecordId: tournament.cardKeysRecordId === recordId ? null : tournament.cardKeysRecordId,
  };
}

/**
 * Finds a record by its internal number.
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the record
 * @returns {object | null} the record, or null
 */
export function findRecord(tournament, recordId) {
  return tournament.records.find((record) => record.id === recordId) ?? null;
}

/**
 * Gives the queue of the Drafts (M4-10-R1, R2): the Drafts with the gold star first, then the newest first.
 * @param {object} tournament - the tournament
 * @returns {object[]} the Drafts
 */
export function draftQueue(tournament) {
  const drafts = tournament.records.filter((record) => record.isDraft).reverse();
  return [...drafts.filter(hasGoldStar), ...drafts.filter((record) => !hasGoldStar(record))];
}

/** Gives the snapshots after a deleted record their new place: after the record before it. */
function withSnapshotsMoved(snapshots, fromRecordId, toRecordId) {
  return (snapshots ?? []).map((snapshot) =>
    snapshot.afterRecordId === fromRecordId ? { ...snapshot, afterRecordId: toRecordId } : snapshot,
  );
}

/** A record of the current hand: it gets the internal number of the current hand. */
function createRecord(tournament, { kind, text, tags, isDraft, context }) {
  return {
    id: tournament.currentRecordId,
    handNumber: tournament.records.length + 1,
    kind,
    text,
    tags: [...tags],
    isDraft,
    isToParse: false,
    context,
  };
}

/** A new record of the current hand: the Button moves, and the card keys of the last hand close. */
function afterNewRecord(tournament, record) {
  return {
    ...moveButton(tournament, advanceHand, positionAfterButtonMove),
    currentRecordId: tournament.nextRecordId,
    nextRecordId: tournament.nextRecordId + 1,
    records: [...tournament.records, record],
    cardKeysRecordId: null,
  };
}

function handAfterUpdate(before, { text, tags, isSave }) {
  const wasFold = before.kind === RECORD_KIND.FOLD;
  const changed = { ...before, kind: RECORD_KIND.HAND, text, tags: [...tags] };
  if (isSave) {
    // The parse of the new text decides again if the hand has a missing item, also after "Stop completing".
    return { ...changed, isDraft: false, isToParse: true, isCompletionStopped: false };
  }
  return wasFold ? { ...changed, isDraft: true } : changed;
}

/** A fold that the player changed or deleted has no "Undo". */
function lastFoldWithout(tournament, recordId) {
  const { lastFold } = tournament;
  return lastFold && lastFold.recordId === recordId ? null : lastFold ?? null;
}

function findRecordIndex(tournament, recordId) {
  const index = tournament.records.findIndex((record) => record.id === recordId);
  if (index === -1) {
    throw new RangeError(`No record has the internal number ${recordId}.`);
  }
  return index;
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
