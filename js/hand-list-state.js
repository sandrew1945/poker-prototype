/**
 * The state transitions of the page P09 (History): the filter, the panel "Add a past hand" with its two methods, and the
 * back control. All functions are pure: each takes the state of the prototype and returns a new state. The page code
 * counts each tap as a user action before it calls them.
 *
 * A panel changes only the page state. The numbers of the hands move after "Save" on P06 (M4-10-R15).
 *
 * Sources: "Poker PRD Part 2", M4-10-R14, R15, R20, R21, A11, A12, A16, A18, section 4.3 (T10), and the drafts
 * P09-hand-list-v2-3 and -4.
 */
import { goBack } from './app-state.js';
import { HAND_LIST_KIND, HAND_LIST_PANEL, HAND_LIST_SEGMENT, handListViewOf } from './hand-list-view.js';
import { lastHandOf } from './quick-input.js';
import { openPastHandInput, openRecordInput } from './quick-input-state.js';
import { toggleTag } from './tags.js';
import { findRecord, isNotRecorded } from './tournament.js';

/** The panel below a panel: the list of "After hand" goes back to "Add a past hand". */
const PANEL_BELOW = Object.freeze({ [HAND_LIST_PANEL.AFTER_HAND]: HAND_LIST_PANEL.ADD_PAST_HAND });

// ---- The filter (P09-I) ------------------------------------------------------------------

/**
 * Opens the filter.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openTagFilter(state) {
  return withView(state, { panel: HAND_LIST_PANEL.FILTER });
}

/**
 * Selects a tag of the filter, or removes it. The segment "All" shows, because the filter does not change the queue "To
 * complete" (M4-10-R21).
 * @param {object} state - the state
 * @param {string} tagId - a TAG_ID value
 * @returns {object} the new state
 */
export function toggleFilterTag(state, tagId) {
  const { tagFilter } = handListViewOf(state.handList);
  return withView(state, { tagFilter: toggleTag(tagFilter, tagId), segment: HAND_LIST_SEGMENT.ALL, focusRecordId: null });
}

/**
 * "All hands": removes the filter (M4-10-A18).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function showAllHands(state) {
  return withView(state, { tagFilter: [], focusRecordId: null });
}

// ---- "Add a past hand" (P09-J, P09-K) --------------------------------------------------------

/**
 * Opens the panel with the two methods. The preset place of a missed hand is after the last hand (M4-10-R15).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openAddPastHand(state) {
  const { tournament } = state.data;
  const lastHand = lastHandOf(tournament) ?? tournament.records.at(-1) ?? null;
  return withView(state, { panel: HAND_LIST_PANEL.ADD_PAST_HAND, afterRecordId: lastHand ? lastHand.id : null });
}

/**
 * Opens the list of the hands for the control "After hand".
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openAfterHandList(state) {
  return withView(state, { panel: HAND_LIST_PANEL.AFTER_HAND });
}

/**
 * Selects the hand before the missed hand. The panel shows the new preview.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the record
 * @returns {object} the new state; the same state if the record does not exist
 */
export function selectAfterHand(state, recordId) {
  return findRecord(state.data.tournament, recordId)
    ? withView(state, { panel: HAND_LIST_PANEL.ADD_PAST_HAND, afterRecordId: recordId })
    : state;
}

/**
 * "Insert and write": the quick input page shows the missed hand (P06-Y). The App inserts it at "Save".
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if no hand is selected
 */
export function insertAndWrite(state, nowMs) {
  const { afterRecordId } = handListViewOf(state.handList);
  return afterRecordId === null ? state : openPastHandInput(state, afterRecordId, nowMs);
}

/**
 * The first method: shows only the hands that are not recorded (P09-K).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function showNotRecordedHands(state) {
  return withView(state, { panel: null, list: HAND_LIST_KIND.NOT_RECORDED, focusRecordId: null });
}

/**
 * A tap on a hand of the list "Not recorded": the quick input page shows the hand with "Save" only (M4-10-R14, R20).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the record
 * @returns {object} the new state; the same state if the hand has a record
 */
export function completeNotRecordedHand(state, recordId) {
  const record = findRecord(state.data.tournament, recordId);
  return record && isNotRecorded(record) ? openRecordInput(state, recordId) : state;
}

// ---- Close and back ----------------------------------------------------------------------------

/**
 * Closes the panel with no change: "Cancel", "Done", the close control, or a tap on the dark page.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeHandListPanel(state) {
  const { panel } = handListViewOf(state.handList);
  return withView(state, { panel: PANEL_BELOW[panel] ?? null });
}

/**
 * The back control: closes the panel, then the list "Not recorded", then the page.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function leaveHandList(state) {
  const { panel, list } = handListViewOf(state.handList);
  if (panel) {
    return closeHandListPanel(state);
  }
  return list === HAND_LIST_KIND.NOT_RECORDED ? withView(state, { list: HAND_LIST_KIND.HISTORY }) : goBack(state);
}

function withView(state, changes) {
  return { ...state, handList: { ...handListViewOf(state.handList), ...changes } };
}
