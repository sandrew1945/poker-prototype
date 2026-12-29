/**
 * The state transitions of the quick input page (P06). All functions are pure: each takes the state of the prototype
 * and returns a new state. The page code counts each tap as a user action before it calls them. A key of the poker
 * keyboard, of the system keyboard, or of the card keys is a key press.
 *
 * The page shows one input: the input of the current hand (route "#/P06"), or the input of a different hand (route
 * "#/P06/22" or "#/P06/past-hand"). The keys and the tags change the input that shows (quick-input.js).
 *
 * A hand ends with "Save + next", with "Fold", or with an exit to P03 that has a text (M4-09-R12). A save that fails
 * does not end the hand: the number, the text, and the tags stay, and a retry makes one record (M4-09-R13).
 *
 * Sources: "Poker PRD Part 2", M4-01, M4-02, M4-04, M4-08-R2, M4-09, M4-10-R6, R14, R15, R20, section 4.3 (the
 * interruption rules), and "Poker PRD Part 3", M8-01-R7.
 */
import { APP_EVENT, createAppEvent, FOLD_RESULT_TEXT, HAND_END_KEY } from './app-events.js';
import {
  goBack, isStorageFull, navigateTo, openLiveMain, registerKeyPress, reportEvent, showTournamentInfo,
} from './app-state.js';
import { applyCardKey, isCompleteHoleCards } from './card-keys.js';
import { zeroBalanceHandOf } from './chip-balance.js';
import { handListViewOf } from './hand-list-model.js';
import { findStandardRecord, missingItemsOf } from './hand-record.js';
import { findKey, pressKey, removeSelection, replaceEntryText, textForSave } from './keyboard.js';
import { clockTimeText } from './labels.js';
import { createRoute, currentRoute, popRoute, pushRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import {
  canUndoFold, currentDraftOf, currentInputOf, hasInputText, inputPlayerCount, inputRecordId, lastHandOf, otherInputParam,
  pastHandInput, recordInput, withCurrentInput, withEntry, withFoldUndone, withInputAsDraft,
} from './quick-input.js';
import { activeTournament } from './situations.js';
import { toggleTag } from './tags.js';
import {
  findRecord, foldDraft, foldRecordText, isPlainFold, needsHoleCards, pastHandContext, RECORD_KIND, recordFold,
  saveNewHand, savePastHand, setFoldCards, updateHand, withCardKeysOf,
} from './tournament.js';
import { openEndOfTournament } from './tournament-info-state.js';

/** The ID of the typed field of the shorthand box in the measurement. */
export const SHORTHAND_FIELD_ID = 'shorthand';

/** The ID of the typed field of the card keys in the measurement (M4-04-R13). */
export const FOLD_CARDS_FIELD_ID = 'foldCards';

const HAND_LIST_ROUTE = createRoute(PAGE_ID.HAND_LIST);

// ---- The input that the page shows -------------------------------------------------------

/**
 * Tells if the page shows a different hand: a hand of the history, or a missed hand (M4-10-R20).
 * @param {object} state - the state
 * @returns {boolean} true for a route of P06 with a parameter
 */
export function isOtherHandShown(state) {
  const route = currentRoute(state.trail);
  return route.page === PAGE_ID.LIVE_MAIN && route.param !== null;
}

/**
 * Gives the input that the page shows.
 * @param {object} state - the state, with P06 as the current page
 * @returns {object} the input
 */
export function shownInputOf(state) {
  return isOtherHandShown(state) ? state.otherInput : currentInputOf(state.data.tournament);
}

function withShownInput(state, input) {
  return isOtherHandShown(state)
    ? { ...state, otherInput: input }
    : withTournament(state, withCurrentInput(state.data.tournament, input));
}

// ---- Keys --------------------------------------------------------------------------------

/**
 * Applies one key of the poker keyboard to the shorthand box. The first key of a hand starts the hand (M4-08-R2). The
 * card keys and the strip of a snapshot close.
 * @param {object} state - the state
 * @param {string} keyId - the ID of the key
 * @param {{ start: number, end: number } | null} selection - the selection of the box, or null
 * @param {number} nowMs - the time of the key press
 * @returns {object} the new state
 */
export function pressInputKey(state, keyId, selection, nowMs) {
  const input = shownInputOf(state);
  const key = findKey(keyId, inputPlayerCount(state.data.tournament, input));
  const entry = pressKey(placeCaret(input, selection), key);
  return registerKeyPress(withTypedEntry(state, entry, nowMs), SHORTHAND_FIELD_ID, nowMs);
}

/**
 * Counts one key press of the system keyboard in the shorthand box.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the key press
 * @returns {object} the new state
 */
export function countSystemKeyPress(state, nowMs) {
  return registerKeyPress(state, SHORTHAND_FIELD_ID, nowMs);
}

/**
 * Keeps the text that the system keyboard changed (M4-01-R8: each key press is stored).
 * @param {object} state - the state
 * @param {string} text - the text of the box
 * @param {number} caret - the caret position
 * @param {number} nowMs - the time of the change
 * @returns {object} the new state
 */
export function syncInputText(state, text, caret, nowMs) {
  return withTypedEntry(state, replaceEntryText(entryOf(shownInputOf(state)), text, caret), nowMs);
}

/**
 * Changes between the poker keyboard and the system keyboard ("ABC" and "Poker keys"; M4-02-R6, P2-Q32). The text stays.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function toggleSystemKeyboard(state) {
  const input = shownInputOf(state);
  return closeCardKeys(withShownInput(state, { ...input, usesSystemKeyboard: !input.usesSystemKeyboard }));
}

// ---- Tags (P06-C20, P06-C21) ---------------------------------------------------------------

/**
 * Opens or closes the tag panel ("Tags" and "Done"). The input stays, and nothing is saved (M4-09-R18).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function toggleTagPanel(state) {
  const input = shownInputOf(state);
  return closeCardKeys(withShownInput(state, { ...input, isTagPanelOpen: !input.isTagPanelOpen }));
}

/**
 * Selects a tag of the hand, or removes it (M4-09-R17).
 * @param {object} state - the state
 * @param {string} tagId - a TAG_ID value
 * @returns {object} the new state
 */
export function toggleInputTag(state, tagId) {
  const input = shownInputOf(state);
  return withShownInput(state, { ...input, tags: toggleTag(input.tags, tagId) });
}

// ---- The end of the current hand -------------------------------------------------------------

/**
 * "Save + next" (P06-C23): saves the current hand and prepares the next one. The page stays, with an empty input, no
 * tags, and the poker keyboard (M4-09-R4). The Button moves one time for each hand: a current Draft moved it before
 * (M4-09-R15).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the box is empty
 */
export function saveAndNext(state, nowMs) {
  const { tournament } = state.data;
  const input = currentInputOf(tournament);
  if (!hasInputText(input)) {
    return state;
  }
  if (isStorageFull(state)) {
    return withSaveFailed(state);
  }
  const text = textForSave(input.text);
  const saved = input.continuesRecordId === null
    ? saveNewHand(tournament, { text, tags: input.tags, context: input.context, isDraft: false })
    : updateHand(tournament, input.continuesRecordId, { text, tags: input.tags, isSave: true });
  const details = { recordId: inputRecordId(tournament, input), text, endKey: HAND_END_KEY.SAVE };
  return reportEvent(withNextHand(state, saved), createAppEvent(APP_EVENT.HAND_SAVED, details), nowMs);
}

/**
 * "Fold" (P06-C14): ends the current hand with one tap. With no text, the hand is "not recorded" and keeps its tags
 * (M4-04-R16, P2-Q43). With a text, it is a usual fold (M4-04-R17).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function tapFold(state, nowMs) {
  if (isStorageFull(state)) {
    return withSaveFailed(state);
  }
  const { tournament } = state.data;
  const input = currentInputOf(tournament);
  const text = hasInputText(input) ? textForSave(input.text) : '';
  const folded = input.continuesRecordId === null
    ? recordFold(tournament, { time: clockTimeText(nowMs), text, tags: input.tags, ...(text ? { context: input.context } : {}) })
    : foldDraft(tournament, input.continuesRecordId, { text, tags: input.tags });
  const event = text
    ? createAppEvent(APP_EVENT.HAND_SAVED, { recordId: inputRecordId(tournament, input), text, endKey: HAND_END_KEY.FOLD })
    : createAppEvent(APP_EVENT.ONE_TAP_RECORDED, { kind: RECORD_KIND.FOLD, text: FOLD_RESULT_TEXT });
  return reportEvent(withNextHand(state, folded), event, nowMs);
}

/**
 * "Undo" on the last-hand strip: cancels the last "Fold" (M4-04-R7).
 * @param {object} state - the state
 * @returns {object} the new state; the same state if no undo is available
 */
export function undoFold(state) {
  const { tournament } = state.data;
  return canUndoFold(tournament) ? withTournament(state, withFoldUndone(tournament)) : state;
}

/**
 * The back control of the page (P06-C5). The current hand: P03 shows. An input with a text becomes the current Draft; an
 * empty input makes no record (M4-09-R8, R14). A different hand: the page before shows, and a typed text stays in its
 * record (section 4.3).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; if the save fails, the page stays and shows the notice
 */
export function leaveQuickInput(state, nowMs) {
  const input = shownInputOf(state);
  if (hasInputText(input) && isStorageFull(state)) {
    return withSaveFailed(state);
  }
  if (isOtherHandShown(state)) {
    return leaveOtherHand(state, nowMs);
  }
  const left = showTournamentInfo(withTournament(state, withInputAsDraft(state.data.tournament)));
  if (!hasInputText(input)) {
    // An exit with an empty input is not an abandoned hand (section 4.3, the table of the usage data).
    return left;
  }
  return reportEvent(left, createAppEvent(APP_EVENT.HAND_INPUT_LEFT, { text: textForSave(input.text) }), nowMs);
}

/** The next hand: the input and the tags are empty, and the strip of a snapshot goes. */
function withNextHand(state, tournament) {
  return { ...withTournament(state, { ...tournament, currentInput: null }), chipNotice: null };
}

/** The hand does not end: the number, the text, and the tags stay (M4-09-R13, M8-01-R7). */
function withSaveFailed(state) {
  return withShownInput(state, { ...shownInputOf(state), hasSaveFailed: true });
}

// ---- The entries of the current hand -----------------------------------------------------------

/**
 * "Continue" on P02 and P03: the page shows the current Draft with its text and its tags, or the current hand
 * (M4-09-R15). The event DRAFT_OPENED starts the test task "T10 from Continue".
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if no tournament is in progress
 */
export function continueHand(state, nowMs) {
  const tournament = activeTournament(state.data);
  if (!tournament) {
    return state;
  }
  const draft = currentDraftOf(tournament);
  const opened = openLiveMain(state);
  return draft ? reportEvent(opened, createAppEvent(APP_EVENT.DRAFT_OPENED, { recordId: draft.id }), nowMs) : opened;
}

// ---- The last hand: card keys (P06-C18, P06-C19) -------------------------------------------------

/**
 * "+ Add cards" opens the card keys of the last hand in the place of its strip.
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the last hand does not need hole cards
 */
export function openCardKeys(state) {
  const { tournament } = state.data;
  const lastHand = lastHandOf(tournament);
  return lastHand && needsHoleCards(lastHand) ? withTournament(state, withCardKeysOf(tournament, lastHand.id)) : state;
}

/**
 * Closes the card keys: "Done", or a tap on a different control (M4-04-R13).
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the card keys are not open
 */
export function closeCardKeys(state) {
  const closed = withCardKeysOf(state.data.tournament, null);
  return closed === state.data.tournament ? state : withTournament(state, closed);
}

/**
 * Applies one card key to the last hand and saves the hole cards at once (P06-C19, M4-04-R13). The input of the current
 * hand does not change. The key press counts in the typed field of the card keys. When the hole cards are complete, for
 * example "72o", the page reports the event FOLD_CARDS_ADDED.
 * @param {object} state - the state
 * @param {string} keyId - the ID of the card key
 * @param {number} nowMs - the time of the key press
 * @returns {object} the new state; the same state if the card keys are not open
 */
export function pressCardKey(state, keyId, nowMs) {
  const { tournament } = state.data;
  const recordId = tournament.cardKeysRecordId;
  const record = recordId === null ? null : findRecord(tournament, recordId);
  if (!record || !isPlainFold(record)) {
    return state;
  }
  const holeCards = applyCardKey(record.holeCards ?? '', keyId);
  const pressed = registerKeyPress(withTournament(state, setFoldCards(tournament, recordId, holeCards)), FOLD_CARDS_FIELD_ID, nowMs);
  if (!isCompleteHoleCards(holeCards)) {
    return pressed;
  }
  const event = createAppEvent(APP_EVENT.FOLD_CARDS_ADDED, { recordId, text: foldRecordText(holeCards) });
  return reportEvent(pressed, event, nowMs);
}

// ---- The strip for a settled balance of 0 (P06-C24) ------------------------------------------------

/**
 * "Not now": the strip goes, and the balance does not change (M4-01-R13). The App asks one time for the same hand.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeZeroBalance(state) {
  const { tournament } = state.data;
  return withTournament(state, { ...tournament, closedZeroBalanceId: zeroBalanceHandOf(tournament) });
}

/**
 * "End tournament" on the strip: P03 with the panel of the prize and the result (M1-03). The exit to P03 keeps a typed
 * text as the current Draft.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; if the save of the Draft fails, the page stays and shows the notice
 */
export function endTournamentFromStrip(state, nowMs) {
  const left = leaveQuickInput(state, nowMs);
  // After a failed save, and after the end of a test task, a different page shows.
  return currentRoute(left.trail).page === PAGE_ID.TOURNAMENT_INFO ? openEndOfTournament(left) : left;
}

// ---- A different hand: complete, edit, and insert (M4-10-R20) ----------------------------------------

/**
 * Opens the page with the text of a record: "Complete" or "Edit text" of P08, or "Complete" of P11 (M4-10-R6,
 * M4-03-R10). The caret is at the end. A hand that is not recorded opens with an empty box (M4-10-R14). The current
 * Draft opens as with "Continue": it keeps the keys "Fold" and "Save + next".
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the record
 * @returns {object} the new state; the same state if P06 cannot show, for example after the end of the tournament
 */
export function openRecordInput(state, recordId) {
  const tournament = activeTournament(state.data);
  const record = tournament ? findRecord(tournament, recordId) : null;
  if (!record) {
    return state;
  }
  return currentDraftOf(tournament)?.id === recordId ? openLiveMain(state) : openOtherInput(state, recordInput(record));
}

/**
 * Opens the page for a missed hand ("Add a past hand" on P09, M4-10-R15). The hand goes after the newest record. The
 * player can select a different record.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the tournament has no record
 */
export function openPastHandInput(state, nowMs) {
  const lastRecord = state.data.tournament.records.at(-1);
  return lastRecord ? openOtherInput(state, pastHandInput(lastRecord, clockTimeText(nowMs))) : state;
}

/**
 * Opens or closes the record list of a missed hand: a tap on its context line.
 * @param {object} state - the state
 * @returns {object} the new state; the same state if the input is not a missed hand
 */
export function togglePastHandPicker(state) {
  const input = state.otherInput;
  if (!input || !input.pastHand) {
    return state;
  }
  return { ...state, otherInput: { ...input, pastHand: { ...input.pastHand, isPickerOpen: !input.pastHand.isPickerOpen } } };
}

/**
 * Puts the missed hand after a different record (M4-10-R15). One tap completes the selection. The Level and the blinds
 * come from that record (M4-10-R16).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the selected record
 * @returns {object} the new state; the same state if the input is not a missed hand
 */
export function selectPastHandAnchor(state, recordId) {
  const input = state.otherInput;
  const record = input && input.pastHand ? findRecord(state.data.tournament, recordId) : null;
  if (!record) {
    return state;
  }
  const pastHand = { afterRecordId: recordId, isPickerOpen: false };
  return { ...state, otherInput: { ...input, pastHand, context: pastHandContext(record, input.context.time) } };
}

/**
 * "Save" of a different hand (P06-C25): saves only that hand. The Button does not move, and the current hand does not
 * change. The page before shows, for example P08. After a missed hand, P09 shows (M4-10-R20).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the box is empty
 */
export function saveOtherHand(state, nowMs) {
  const input = state.otherInput;
  if (!input || !hasInputText(input)) {
    return state;
  }
  if (isStorageFull(state)) {
    return withSaveFailed(state);
  }
  const { tournament } = state.data;
  const recordId = inputRecordId(tournament, input);
  const saved = withTournament({ ...state, otherInput: null }, storeOtherHand(tournament, input, true));
  const shown = input.pastHand ? showHandListAfterPastHand(saved, recordId) : goBack(saved);
  const details = { recordId, text: textForSave(input.text), endKey: HAND_END_KEY.SAVE };
  return reportEvent(shown, createAppEvent(APP_EVENT.HAND_SAVED, details), nowMs);
}

function openOtherInput(state, input) {
  return navigateTo({ ...state, otherInput: input }, createRoute(PAGE_ID.LIVE_MAIN, otherInputParam(input)));
}

/** The App keeps a typed text: a changed record keeps its marks, and a missed hand becomes a Draft (section 4.3, T10). */
function leaveOtherHand(state, nowMs) {
  const input = state.otherInput;
  const { tournament } = state.data;
  const stored = hasInputText(input) ? storeOtherHand(tournament, input, false) : tournament;
  const left = goBack(withTournament({ ...state, otherInput: null }, stored));
  return reportEvent(left, createAppEvent(APP_EVENT.HAND_INPUT_LEFT, { text: textForSave(input.text) }), nowMs);
}

function storeOtherHand(tournament, input, isSave) {
  const { tags, context, pastHand } = input;
  const text = textForSave(input.text);
  if (!pastHand) {
    return updateHand(tournament, input.continuesRecordId, { text, tags, isSave });
  }
  const marks = isSave ? pastHandMarks(text) : { isDraft: true, isToParse: false };
  return savePastHand(tournament, { text, tags, afterRecordId: pastHand.afterRecordId, ...marks, time: context.time });
}

/**
 * The marks of a missed hand after "Save" (M4-10-R16, P2-Q22): it is a Draft when
 * it has missing items. The prototype finds them in the standard record of the
 * text. A text with no standard record waits for the parse: it is a Draft with
 * the mark "To parse", as the drafts P09-D and P08-I show "Added later" and "Draft".
 */
function pastHandMarks(text) {
  const standard = findStandardRecord(text);
  if (!standard) {
    return { isDraft: true, isToParse: true };
  }
  return { isDraft: missingItemsOf(standard, { text }).length > 0, isToParse: false };
}

/**
 * After the save of a missed hand, the App shows P09 in the place of P06 (M4-10-R15).
 * The list shows the new row (draft P09-D).
 */
function showHandListAfterPastHand(state, recordId) {
  const handList = { ...handListViewOf(state.handList), focusRecordId: recordId };
  return { ...state, handList, trail: pushRoute(popRoute(state.trail), HAND_LIST_ROUTE) };
}

// ---- Helpers ------------------------------------------------------------------------------------------

/** A typed key starts the hand, and it closes the card keys and the strip of a snapshot (P2-Q57). */
function withTypedEntry(state, entry, nowMs) {
  const input = withEntry(state.data.tournament, shownInputOf(state), entry, clockTimeText(nowMs));
  return { ...closeCardKeys(withShownInput(state, input)), chipNotice: null };
}

function withTournament(state, tournament) {
  return { ...state, data: { ...state.data, tournament } };
}

function entryOf(input) {
  return { text: input.text, caret: input.caret, history: input.history };
}

function placeCaret(input, selection) {
  const entry = entryOf(input);
  if (!selection) {
    return entry;
  }
  if (selection.start !== selection.end) {
    return removeSelection(entry, selection.start, selection.end);
  }
  return replaceEntryText(entry, entry.text, selection.start);
}
