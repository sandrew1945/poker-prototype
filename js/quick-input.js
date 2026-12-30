/**
 * The input of the quick input page (P06): the text, the tags, and the context of a hand before its save.
 *
 * The current hand has its input in the tournament ("currentInput"). Thus the number, the text, and the tags stay
 * while the player looks at a tool page (P04, P05, P09, P10) or closes the App (M4-09-R12). An exit to P03 with a text
 * makes a Draft. The Draft then stays the input of the page until "Save + next" or "Fold" ends it: it is the "current
 * Draft" that "Continue" opens (M4-09-R15). The record keeps each change of the current Draft at once, so the other
 * pages show the same text.
 *
 * A different hand (a hand of the history that the player completes, or a missed hand that the player inserts) has its
 * own input in the state of the prototype ("otherInput"). The two inputs do not change each other (M4-09-R16).
 *
 * Shape of an input:
 * - text, caret, history: the entry of the shorthand box (keyboard.js).
 * - tags: the selected stars (tags.js).
 * - context: the context of the hand (tournament.js). It is null for the current hand before its first key (M4-08-R2).
 * - continuesRecordId: the record that the input changes, or null for a hand with no record.
 * - recordText: the text of the current Draft when the input and the record were the same the last time.
 * - pastHand: { afterRecordId } for a hand that the player inserts, or null.
 * - usesSystemKeyboard, isTagPanelOpen, hasSaveFailed: what the page shows.
 *
 * Sources: "Poker PRD Part 2", M4-01, M4-04, M4-08-R2, M4-09, M4-10-R15, R20, and the answers O2 to O7 of POKER-54.
 * All functions are pure.
 */
import { isObject } from './data-utils.js';
import { createEntry, isBlankText, textForSave } from './keyboard.js';
import { tagsOf } from './tags.js';
import {
  buildHandContext, findRecord, isPlainFold, pastHandContext, saveNewHand, savePastHand, undoLastFold, updateHand,
  withCardKeysOf,
} from './tournament.js';

const EMPTY_INPUT = Object.freeze({
  ...createEntry(),
  tags: Object.freeze([]),
  context: null,
  continuesRecordId: null,
  recordText: null,
  pastHand: null,
  usesSystemKeyboard: false,
  isTagPanelOpen: false,
  hasSaveFailed: false,
});

/** The parameter of the route of P06 for a missed hand that the player inserts. */
export const PAST_HAND_PARAM = 'past-hand';

/**
 * Makes an input.
 * @param {object} [fields] - the fields that are not empty, for example { ...createEntry('AKo'), tags: ['question'] }
 * @returns {object} the input
 */
export function createInput(fields = {}) {
  return { ...EMPTY_INPUT, ...fields };
}

/**
 * Tells if an input has a text. The tags are not an input (P2-Q43).
 * @param {{ text: string }} input - the input
 * @returns {boolean} true if "Save + next" is available
 */
export function hasInputText(input) {
  return !isBlankText(input.text);
}

// ---- The current hand and the current Draft --------------------------------------------

/**
 * Gives the current Draft: the hand that the player left with an exit to P03 and that is not ended (M4-09-R10, R15).
 * @param {object} tournament - the tournament
 * @returns {object | null} the record, or null if there is no current Draft
 */
export function currentDraftOf(tournament) {
  const recordId = tournament.currentInput?.continuesRecordId ?? null;
  const record = recordId === null ? null : findRecord(tournament, recordId);
  return record && record.isDraft ? record : null;
}

/**
 * Gives the input that the quick input page shows: the input of the current Draft, or of the current hand. If the
 * player changed the Draft on P08, the input has the text and the tags of the record. If the Draft ended or went away
 * on P08, the input is the empty input of the next hand.
 * @param {object} tournament - the tournament
 * @returns {object} the input
 */
export function currentInputOf(tournament) {
  const input = createInput(tournament.currentInput ?? {});
  if (input.continuesRecordId === null) {
    return input;
  }
  const draft = currentDraftOf(tournament);
  if (!draft) {
    return createInput();
  }
  const kept = draft.text === input.recordText ? input : { ...input, ...createEntry(draft.text), recordText: draft.text };
  return { ...kept, tags: tagsOf(draft), context: draft.context };
}

/**
 * Keeps the input of the quick input page. The record of the current Draft gets its text and its tags at once. An
 * empty box does not remove the text of the record (M4-09-R14).
 * @param {object} tournament - the tournament
 * @param {object} input - the input
 * @returns {object} the new tournament
 */
export function withCurrentInput(tournament, input) {
  const draft = input.continuesRecordId === null ? null : findRecord(tournament, input.continuesRecordId);
  if (!draft) {
    return { ...tournament, currentInput: input };
  }
  const text = hasInputText(input) ? textForSave(input.text) : draft.text;
  const changed = updateHand(tournament, draft.id, { text, tags: input.tags, isSave: false });
  return { ...changed, currentInput: { ...input, recordText: text } };
}

/**
 * Makes the input of a Draft or of a saved hand: its text with the caret at the end, its tags, and its own context.
 * @param {object} record - the record
 * @returns {object} the input
 */
export function recordInput(record) {
  return createInput({
    ...createEntry(record.text), tags: tagsOf(record), context: record.context, continuesRecordId: record.id, recordText: record.text,
  });
}

/**
 * Opens an input: the page shows it with the poker keyboard and with the caret at the end of the text (M4-01-R2,
 * M4-09-R15). The text and the tags stay.
 * @param {object} input - the input
 * @returns {object} the new input
 */
export function openedInput(input) {
  return { ...input, caret: input.text.length, usesSystemKeyboard: false };
}

/**
 * Opens the input of the current hand or of the current Draft. If the player emptied the box of the current Draft, the
 * text of its record shows again (M4-09-R15). The back control from a tool page does not open the input: the page shows
 * it as the player left it.
 * @param {object} tournament - the tournament
 * @returns {object} the new tournament; the same tournament if the current hand has no input yet
 */
export function withCurrentInputOpened(tournament) {
  if (!tournament.currentInput) {
    return tournament;
  }
  const input = currentInputOf(tournament);
  const draft = currentDraftOf(tournament);
  return { ...tournament, currentInput: openedInput(draft && !hasInputText(input) ? recordInput(draft) : input) };
}

/**
 * Ends the current hand of a player who leaves the quick input page: an input with a text becomes the current Draft,
 * and the Button moves one time (M4-09-R8). An empty input makes no record (M4-09-R14).
 * @param {object} tournament - the tournament
 * @returns {object} the new tournament
 */
export function withInputAsDraft(tournament) {
  const input = currentInputOf(tournament);
  if (!hasInputText(input)) {
    const draft = currentDraftOf(tournament);
    return draft ? { ...tournament, currentInput: recordInput(draft) } : tournament;
  }
  if (input.continuesRecordId !== null) {
    return tournament;
  }
  const { text, tags, context } = input;
  const saved = saveNewHand(tournament, { text: textForSave(text), tags, context, isDraft: true });
  return { ...saved, currentInput: recordInput(saved.records.at(-1)) };
}

/**
 * Deletes the last fold and gives its text and its tags back to the input (M4-04-R7). If the player already writes the
 * next hand, that text stays and belongs to the hand after the undo, with the position of that hand (P2-Q42).
 * @param {object} tournament - the tournament, with an "Undo" that is available (canUndoFold)
 * @returns {object} the new tournament
 */
export function withFoldUndone(tournament) {
  const fold = tournament.records.at(-1);
  const input = currentInputOf(tournament);
  const undone = undoLastFold(tournament);
  if (tournament.lastFold.endedDraft) {
    return { ...undone, currentInput: recordInput(undone.records.at(-1)) };
  }
  if (hasInputText(input)) {
    return withPositionOfNow({ ...undone, currentInput: input });
  }
  const tags = tagsOf({ tags: [...tagsOf(fold), ...input.tags] });
  const hasText = !isPlainFold(fold);
  return {
    ...undone,
    currentInput: createInput({ ...createEntry(hasText ? fold.text : ''), tags, context: hasText ? fold.context : null }),
  };
}

/**
 * Tells if the last-hand strip shows "Undo" (M4-04-R7, P2-Q42). A fold with a text gives the text back, so its undo is
 * available only while the input is empty.
 * @param {object} tournament - the tournament
 * @returns {boolean} true if the undo is available
 */
export function canUndoFold(tournament) {
  const fold = lastHandOf(tournament);
  if (!fold || !tournament.lastFold || tournament.lastFold.recordId !== fold.id || currentDraftOf(tournament)) {
    return false;
  }
  const isPlain = isPlainFold(fold) && !tournament.lastFold.endedDraft;
  return tournament.records.at(-1).id === fold.id && (isPlain || !hasInputText(currentInputOf(tournament)));
}

/**
 * Gives the hand of the last-hand strip: the last record that is not the current Draft (M4-04-R6).
 * @param {object} tournament - the tournament
 * @returns {object | null} the record, or null before the first hand
 */
export function lastHandOf(tournament) {
  const draft = currentDraftOf(tournament);
  return tournament.records.findLast((record) => !draft || record.id !== draft.id) ?? null;
}

/**
 * Tells if the current hand of the quick input page has started: it has its first key (P2-Q38). After the App made a
 * Draft of a hand, the current hand is the hand after it, and that hand has not started.
 * @param {object} tournament - the tournament
 * @returns {boolean} true if a table change can start from this hand or from the next hand (Part 1, M3-02-R14)
 */
export function isCurrentHandStarted(tournament) {
  const input = currentInputOf(tournament);
  return Boolean(input.context) && input.continuesRecordId === null;
}

/**
 * Gives the position of now to the current hand. A calibration of the position, the set-up of the table, and a table
 * change that starts from this hand belong to the current hand, also after its first key (Part 1, M3-04-R5, P1-Q46). A Draft keeps its position: the Button moved
 * after it.
 * @param {object} tournament - the tournament with its new position
 * @returns {object} the new tournament; the same tournament if the current hand did not start
 */
export function withPositionOfNow(tournament) {
  if (!isCurrentHandStarted(tournament)) {
    return tournament;
  }
  const input = currentInputOf(tournament);
  const { heroPosition, playerCount, isPositionToCalibrate } = buildHandContext(tournament, input.context.time);
  return { ...tournament, currentInput: { ...input, context: { ...input.context, heroPosition, playerCount, isPositionToCalibrate } } };
}

/**
 * Closes the card keys, the tag panel, and the notice of a failed save. Each different page does this.
 * @param {object} tournament - the tournament
 * @returns {object} the new tournament; the same tournament if nothing was open
 */
export function withQuickInputClosed(tournament) {
  const closed = withCardKeysOf(tournament, null);
  const input = closed.currentInput;
  return input && (input.isTagPanelOpen || input.hasSaveFailed) ? { ...closed, currentInput: withPanelsClosed(input) } : closed;
}

/**
 * Closes the tag panel and the notice of a failed save of an input.
 * @param {object} input - the input
 * @returns {object} the new input
 */
export function withPanelsClosed(input) {
  return { ...input, isTagPanelOpen: false, hasSaveFailed: false };
}

// ---- Text, context, and number ------------------------------------------------------------

/**
 * Puts a changed entry into an input. The first key of the current hand takes the context of that moment. After the
 * player deleted the full text, the next key takes it again (M4-08-R2, P2-Q38). A hand with a record, and a hand that
 * the player inserts, keep their own context.
 * @param {object} tournament - the tournament
 * @param {object} input - the input
 * @param {{ text: string, caret: number, history: string[] }} entry - the changed entry
 * @param {string} time - the time of the key press, for example "16:17"
 * @returns {object} the new input
 */
export function withEntry(tournament, input, entry, time) {
  const next = { ...input, ...entry, hasSaveFailed: false };
  if (input.continuesRecordId !== null || input.pastHand) {
    return next;
  }
  if (!hasInputText(next)) {
    return { ...next, context: null };
  }
  return { ...next, context: input.context ?? buildHandContext(tournament, time) };
}

/**
 * Gives the context that the page shows: the context of the hand, or the context of now before the first key.
 * @param {object} tournament - the tournament
 * @param {object} input - the input
 * @returns {object} the context
 */
export function inputContextOf(tournament, input) {
  return input.context ?? buildHandContext(tournament, null);
}

/**
 * Gives the number of players of the position keys: the players of the hand (M4-02-R4).
 * @param {object} tournament - the tournament
 * @param {object} input - the input
 * @returns {number} the number of players
 */
export function inputPlayerCount(tournament, input) {
  return inputContextOf(tournament, input).playerCount ?? tournament.playerCount;
}

/**
 * Gives the internal number of the hand of an input: its record, or the number that the hand gets at its save.
 * @param {object} tournament - the tournament
 * @param {object} input - the input
 * @returns {number} the internal number
 */
export function inputRecordId(tournament, input) {
  if (input.continuesRecordId !== null) {
    return input.continuesRecordId;
  }
  return input.pastHand ? tournament.nextRecordId : tournament.currentRecordId;
}

// ---- A different hand ------------------------------------------------------------------------

/**
 * Makes the input of a missed hand that the player inserts (M4-10-R15).
 * @param {object} recordBefore - the record that the new hand goes after
 * @param {string} time - the time of the input
 * @returns {object} the input
 */
export function pastHandInput(recordBefore, time) {
  return createInput({ context: pastHandContext(recordBefore, time), pastHand: { afterRecordId: recordBefore.id } });
}

/**
 * Gives the parameter of the route of P06 for a different hand, for example "#/P06/22" or "#/P06/past-hand".
 * @param {object} input - the input of the different hand
 * @returns {string} the parameter
 */
export function otherInputParam(input) {
  return input.pastHand ? PAST_HAND_PARAM : String(input.continuesRecordId);
}

/**
 * Keeps the typed text of a different hand that the player leaves before "Save" (section 4.3, T10): a changed record
 * keeps its marks, and a missed hand becomes a Draft. With no text, nothing changes (M4-10-R15).
 * @param {object} tournament - the tournament
 * @param {object} input - the input of the different hand
 * @returns {object} the new tournament
 */
export function withOtherInputKept(tournament, input) {
  if (!hasInputText(input)) {
    return tournament;
  }
  const { tags, context, pastHand } = input;
  const text = textForSave(input.text);
  return pastHand
    ? savePastHand(tournament, { text, tags, afterRecordId: pastHand.afterRecordId, isDraft: true, time: context.time })
    : updateHand(tournament, input.continuesRecordId, { text, tags, isSave: false });
}

// ---- Check -------------------------------------------------------------------------------------

/**
 * Makes sure that an input from the browser storage has the expected shape. The storage is not trusted.
 * @param {unknown} value - the value
 * @returns {boolean} true if the input can be used
 */
export function isValidInput(value) {
  if (!isObject(value) || typeof value.text !== 'string' || !Number.isInteger(value.caret)) {
    return false;
  }
  if (!Array.isArray(value.history) || !Array.isArray(value.tags) || !(value.context === null || isObject(value.context))) {
    return false;
  }
  const hasRecord = value.continuesRecordId === null || Number.isInteger(value.continuesRecordId);
  const isPastHandValid = value.pastHand === null || (isObject(value.pastHand) && Number.isInteger(value.pastHand.afterRecordId));
  const flags = [value.usesSystemKeyboard, value.isTagPanelOpen, value.hasSaveFailed];
  return hasRecord && isPastHandValid && flags.every((flag) => typeof flag === 'boolean');
}
