/**
 * The state of the page P09 (History) in the state of the prototype. The browser keeps it, so it is not trusted: it has
 * a check.
 *
 * Shape of the page state "handList": { segment, focusRecordId, tagFilter, list, panel, afterRecordId }
 * - segment: "all" or "toComplete". P09 keeps the last segment (Part 2, section 4.3, T10).
 * - focusRecordId: the record that shows first after the insert of a missed hand (draft P09-L), or null.
 * - tagFilter: the selected tags of the filter; an empty list shows all the hands (M4-10-R21).
 * - list: the history, or the list of the hands that are not recorded (draft P09-K).
 * - panel: the panel over the page, or null: the filter (P09-I), "Add a past hand" (P09-J), or the list of the hands for
 *   the control "After hand".
 * - afterRecordId: the record before the missed hand in the panel "Add a past hand", or null.
 * All functions are pure.
 */
import { isObject } from './data-utils.js';
import { TAGS, tagsOf } from './tags.js';

export const HAND_LIST_SEGMENT = Object.freeze({ ALL: 'all', TO_COMPLETE: 'toComplete' });

/** The two lists of the page. */
export const HAND_LIST_KIND = Object.freeze({ HISTORY: 'history', NOT_RECORDED: 'notRecorded' });

export const HAND_LIST_PANEL = Object.freeze({ FILTER: 'filter', ADD_PAST_HAND: 'addPastHand', AFTER_HAND: 'afterHand' });

const DEFAULT_VIEW = Object.freeze({
  segment: HAND_LIST_SEGMENT.ALL,
  focusRecordId: null,
  tagFilter: Object.freeze([]),
  list: HAND_LIST_KIND.HISTORY,
  panel: null,
  afterRecordId: null,
});

/**
 * Gives the page state of P09, with a value for each field.
 * @param {object | null} handList - the page state, or null
 * @returns {object} the page state
 */
export function handListViewOf(handList) {
  return isObject(handList) ? { ...DEFAULT_VIEW, ...handList } : { ...DEFAULT_VIEW };
}

/**
 * The page state when the player opens P09: the last segment, with all the hands (M4-10-R21).
 * @param {object | null} handList - the page state
 * @returns {object} the page state
 */
export function enterHandList(handList) {
  return { ...DEFAULT_VIEW, segment: handListViewOf(handList).segment };
}

/**
 * Closes the panel, because a different page shows. The filter and the list stay for the back control.
 * @param {object | null} handList - the page state, or null
 * @returns {object | null} the page state
 */
export function withHandListPanelClosed(handList) {
  return handList && handList.panel ? { ...handList, panel: null } : handList;
}

/**
 * Makes sure that a page state of P09 from the browser storage has the expected shape.
 * @param {unknown} value - the value
 * @returns {boolean} true if the page state can be used
 */
export function isValidHandListView(value) {
  return (
    isObject(value) &&
    Object.values(HAND_LIST_SEGMENT).includes(value.segment) &&
    Object.values(HAND_LIST_KIND).includes(value.list) &&
    (value.panel === null || Object.values(HAND_LIST_PANEL).includes(value.panel)) &&
    [value.focusRecordId, value.afterRecordId].every((id) => id === null || Number.isInteger(id)) &&
    isValidTagFilter(value.tagFilter)
  );
}

function isValidTagFilter(tagFilter) {
  return Array.isArray(tagFilter) && tagFilter.length <= TAGS.length && tagsOf({ tags: tagFilter }).length === tagFilter.length;
}
