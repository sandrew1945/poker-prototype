/**
 * The state transitions of the page P10 (Chips) and of the notice after
 * "Save snapshot": the result strip (P10-C) and the question after a snapshot
 * of 0 (P10-G). All functions are pure: each takes the state of the prototype
 * and returns a new state. The page code counts each tap as a user action
 * before it calls them. A key of the number pad is a key press.
 *
 * Sources: "Poker PRD Part 2", M5-01-R3 to R10, R15, R16, M5-02-R7, M5-05-R6,
 * section 4.3 (T11 and its interruption), the drafts P10-chips-v2-1 to -5, and
 * "Poker PRD Part 3", M8-01-R7 (SF-2).
 */
import { formatChips } from './amount.js';
import { APP_EVENT, createAppEvent } from './app-events.js';
import { CHIPS_FIELD_ID, goBack, isStorageFull, navigateTo, registerKeyPress, reportEvent } from './app-state.js';
import {
  addSnapshot, applyChipsKey, changeSnapshot, readChipsText, reBuyAmount, reBuyPresetText, removeSnapshot, withReBuySnapshotDue,
} from './chips.js';
import { CHIP_NOTICE_REASON, chipsInputOf, leaveChipsInput, RE_BUY_SETUP } from './chips-view.js';
import { clockTimeText } from './labels.js';
import { createRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { closeZeroBalance } from './quick-input-state.js';
import { openSetupAfterReBuy } from './table-page-state.js';
import { openEndOfTournament } from './tournament-info-state.js';
import { addBuyIn } from './tournaments.js';

// ---- Input of a snapshot (P10-A, P10-E, P10-H, SF-2) -----------------------

/**
 * Applies one key of the number pad: to "Correct the balance", or to the box of the
 * edit panel when it shows (P10-D). The note "Not saved last time" goes at the
 * first key press.
 * @param {object} state - the state
 * @param {string} keyId - a digit, ".", "k", or the delete key
 * @param {number} nowMs - the time of the key press
 * @returns {object} the new state
 */
export function pressChipsKey(state, keyId, nowMs) {
  const input = chipsInputOf(state.chipsInput);
  if (input.edit) {
    const edit = { ...input.edit, text: applyChipsKey(input.edit.text, keyId) };
    return registerKeyPress({ ...state, chipsInput: { ...input, edit } }, CHIPS_FIELD_ID.SNAPSHOT_EDIT, nowMs);
  }
  const chipsInput = { ...input, text: applyChipsKey(input.text, keyId), isNotSavedLastTime: false };
  return registerKeyPress({ ...state, chipsInput }, CHIPS_FIELD_ID.CHIPS_NOW, nowMs);
}

/**
 * Saves the typed value as a snapshot ("Save snapshot", M5-01-R6). The App goes
 * back to the page before P10. That page shows the result strip (P10-C), and
 * after a snapshot of 0 the question "Re-buy" or "End tournament" (P10-G). After a Re-buy, the set-up of the table
 * shows next, with the result strip (Part 1, M1-01-R11).
 * A value that is not a number is not saved (M5-01-R8). With the condition
 * "Phone storage: Full", the save fails: the notice SF-2 shows, and the value stays.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the value is not a chip count
 */
export function saveSnapshot(state, nowMs) {
  const tournament = state.data ? state.data.tournament : null;
  const input = chipsInputOf(state.chipsInput);
  const { isValid, chips } = readChipsText(input.text);
  if (!tournament || !isValid) {
    return state;
  }
  if (isStorageFull(state)) {
    return { ...state, chipsInput: { ...input, hasSaveFailed: true } };
  }
  const saved = { ...state, data: { ...state.data, tournament: addSnapshot(tournament, { chips, time: clockTimeText(nowMs) }) } };
  const left = goBack({ ...saved, chipsInput: null });
  const next = chips === 0 ? left : withSetupAfterChips(left, input.setupNext);
  const shown = { ...next, chipNotice: { isDialogOpen: chips === 0 } };
  return reportEvent(shown, createAppEvent(APP_EVENT.SNAPSHOT_SAVED, { chips, text: formatChips(chips) }), nowMs);
}

/**
 * Leaves P10 with the back control. The App makes no snapshot. A typed value
 * stays, and P10 shows it again with the note "Not saved last time" (M5-01-R10, A6). After a Re-buy, the set-up of
 * the table shows next (Part 1, M1-01-R11).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveChips(state, nowMs) {
  const { text, setupNext } = chipsInputOf(state.chipsInput);
  const presetText = reBuyPresetText(state.data ? state.data.tournament : null);
  const left = { ...goBack(state), chipsInput: leaveChipsInput(state.chipsInput, presetText) };
  return reportEvent(withSetupAfterChips(left, setupNext), createAppEvent(APP_EVENT.CHIPS_INPUT_LEFT, { text }), nowMs);
}

/**
 * Shows the part below the input: the curve, the reconciliation, and the
 * snapshots ("Curve, reconciliation, snapshots", draft P10-M).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function showChipsReview(state) {
  return { ...state, chipsInput: { ...chipsInputOf(state.chipsInput), isReviewShown: true, edit: null } };
}

/**
 * "Open" next to a hand that waits: P08 shows the hand (M5-05-R6). The typed value stays for the back control.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function openPendingHand(state, recordId) {
  return navigateTo(state, createRoute(PAGE_ID.HAND_DETAIL, recordId));
}

/**
 * Goes back to the input of a snapshot ("Record chips").
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function showChipsInput(state) {
  return { ...state, chipsInput: { ...chipsInputOf(state.chipsInput), isReviewShown: false, edit: null } };
}

// ---- Edit and delete of a snapshot (P10-D) ---------------------------------

/**
 * Opens the edit panel of a snapshot ("Edit"). The box has the chips of the snapshot.
 * @param {object} state - the state
 * @param {number} index - the index of the snapshot
 * @returns {object} the new state; the same state if the snapshot does not exist
 */
export function openSnapshotEdit(state, index) {
  const snapshot = snapshotAt(state, index);
  if (!snapshot) {
    return state;
  }
  const edit = { index, text: String(snapshot.chips) };
  return { ...state, chipsInput: { ...chipsInputOf(state.chipsInput), isReviewShown: true, edit } };
}

/**
 * Closes the edit panel with no change (the close control, or a tap on the dark page).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeSnapshotEdit(state) {
  return { ...state, chipsInput: { ...chipsInputOf(state.chipsInput), edit: null } };
}

/**
 * Saves the new chips of the snapshot ("Save"). The curve, the BB depth, the
 * reconciliation, and the status bar change at once (M5-01-R9, A5).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap: the time of the change
 * @returns {object} the new state; the same state if the value is not a chip count
 */
export function saveSnapshotEdit(state, nowMs) {
  const input = chipsInputOf(state.chipsInput);
  const { isValid, chips } = input.edit ? readChipsText(input.edit.text) : { isValid: false, chips: null };
  if (!isValid || !snapshotAt(state, input.edit.index)) {
    return state;
  }
  const tournament = changeSnapshot(state.data.tournament, input.edit.index, { chips, time: clockTimeText(nowMs) });
  return { ...withTournament(state, tournament), chipsInput: { ...input, edit: null } };
}

/**
 * Deletes the snapshot of the edit panel ("Delete snapshot"). The delete has no
 * confirmation (draft P10-D, note). When the App then asks for the chips of a
 * Re-buy again, an empty input gets the preset value (M5-01-R16).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function deleteSnapshotInEdit(state) {
  const input = chipsInputOf(state.chipsInput);
  if (!input.edit || !snapshotAt(state, input.edit.index)) {
    return state;
  }
  const tournament = removeSnapshot(state.data.tournament, input.edit.index);
  const text = input.text || reBuyPresetText(tournament);
  return { ...withTournament(state, tournament), chipsInput: { ...input, text, edit: null } };
}

// ---- The question after a snapshot of 0 (P10-G) ----------------------------

/**
 * Closes the question. The snapshot stays (M5-01-R15).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeOutOfChips(state) {
  return state.chipNotice ? { ...state, chipNotice: { ...state.chipNotice, isDialogOpen: false } } : state;
}

/**
 * "Re-buy": adds a Buy-in with the amount of the last Buy-in (Part 1,
 * M1-01-R10, R11, M1-02-R6). The question closes. If the tournament has no
 * Buy-in, the question shows the box of the amount (P03-I).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function reBuy(state, nowMs) {
  const tournament = state.data ? state.data.tournament : null;
  const buyIn = tournament ? reBuyAmount(tournament) : null;
  if (!buyIn) {
    return tournament && state.chipNotice
      ? { ...state, chipNotice: { ...state.chipNotice, isAmountOpen: true, hasAmountError: false } }
      : closeOutOfChips(state);
  }
  return closeOutOfChips(withBuyIn(state, buyIn.amount, nowMs));
}

/**
 * "Re-buy" on the strip "Chips 0" of P06 (P06-C24, M1-01-R11): adds a Buy-in with the amount of the last Buy-in, and
 * opens P10 for the new chips. If the tournament has no Buy-in, the box of the amount shows first (P03-I). The input of
 * the current hand stays.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function reBuyFromStrip(state, nowMs) {
  const answered = closeZeroBalance(state);
  const buyIn = reBuyAmount(state.data.tournament);
  if (!buyIn) {
    const chipNotice = { isDialogOpen: true, reason: CHIP_NOTICE_REASON.BALANCE, isAmountOpen: true, hasAmountError: false };
    return { ...answered, chipNotice };
  }
  return openChipsAfterReBuy(withBuyIn(answered, buyIn.amount, nowMs), CHIP_NOTICE_REASON.BALANCE);
}

/**
 * Opens P10 after each Re-buy: the App does not know the new chips (M5-01-R16). The box has the start chips of the
 * tournament (draft P10-N). After P10, the set-up of the table shows (Part 1, M1-01-R11). The player can leave the two
 * pages with no snapshot and with "Set up later".
 * @param {object} state - the state after the answer "Re-buy", or after an answer of the box of the amount
 * @param {string} reason - the CHIP_NOTICE_REASON value of the Re-buy
 * @returns {object} the new state; the same state while the question shows, for example after a wrong amount
 */
export function openChipsAfterReBuy(state, reason) {
  if (state.chipNotice && state.chipNotice.isDialogOpen) {
    return state;
  }
  const opened = navigateTo(state, createRoute(PAGE_ID.CHIPS));
  const setupNext = reason === CHIP_NOTICE_REASON.BUST ? RE_BUY_SETUP.NEW_TABLE : RE_BUY_SETUP.SAME_TABLE;
  return { ...opened, chipsInput: { ...chipsInputOf(opened.chipsInput), setupNext } };
}

/**
 * "End tournament": opens P03 with the panel of the prize and the result
 * (P03-M; Part 1, M1-01-R12, M1-03-R2).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function endTournamentFromQuestion(state) {
  return openEndOfTournament(state);
}

/** The page after P10: the set-up of the table after a Re-buy, or the page before P10. */
function withSetupAfterChips(state, setupNext) {
  return setupNext ? openSetupAfterReBuy(state, { isTableKept: setupNext === RE_BUY_SETUP.SAME_TABLE }) : state;
}

function withBuyIn(state, amount, nowMs) {
  const { tournament } = state.data;
  return withTournament(state, withReBuySnapshotDue(addBuyIn(tournament, { amount, time: clockTimeText(nowMs) })));
}

function snapshotAt(state, index) {
  const tournament = state.data ? state.data.tournament : null;
  const snapshots = tournament && Array.isArray(tournament.chipSnapshots) ? tournament.chipSnapshots : [];
  return Number.isInteger(index) ? snapshots[index] ?? null : null;
}

function withTournament(state, tournament) {
  return { ...state, data: { ...state.data, tournament } };
}
