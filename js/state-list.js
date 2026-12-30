/**
 * The tool "State list": the states of the page drafts that the Human can open
 * directly, in groups for each page.
 *
 * A state is data: the state ID, a short name, the group, the route of the
 * page, the sample situation, the conditions, and the data changes that the
 * state needs. A data change is { path, value }: the path of a field of the
 * session data, for example "tournament.clock.status". A path can name an
 * item of a list by its index, for example "tournament.records.26.text".
 * A change can also add an item to a list ({ path, insertAt, value }) or
 * remove one ({ path, removeAt }).
 * A state of P06 can have "input" or "otherInput": the input of the page
 * (state-list-quick-input.js, with the states of the status bar).
 * A state of P08 can have "detail": the panel or the dialog of the page
 * (state-list-hand-detail.js). A state of P09 or P10 can have "handList",
 * "chipsInput", and "chipNotice" (state-list-hands-chips.js). A state of P01,
 * P02, or P03 can have "accountView", "tournamentListView",
 * "tournamentInfoView", and "chipNotice" (state-list-tournaments.js). A state
 * of P04 can have "clockView" (state-list-clock.js). A state of P05 can have
 * "tableView" (state-list-table.js). A state of P12 can have "stageView"
 * (state-list-ai.js, with the states of P11). A state of P13 or P14 can have
 * "socialView" (state-list-social.js). A state of P15 can have "shareView"
 * (state-list-share.js, with the states of P17). A state of P18 can have
 * "postView" (state-list-post.js, with the states of P19). The list has no
 * state of P07: P06 has its input (card POKER-66). It has no state of P16: P16
 * is not in the product (card POKER-47).
 * All functions are pure.
 *
 * Sources: the drafts P01-account-v2-1 and -2, P02-tournament-list-v2-1 and
 * -2, P03-tournament-info-v2-1 to -3, SB-status-bar-v2-1 to -3 (Part 1), the drafts
 * P06-quick-input-v2-1 to -6, P08-hand-detail-v2-1
 * to -6, P09-hand-list-v2-1 and -2, and P10-chips-v2-1 to -3 (Part 2,
 * section 4.4), the draft M8-01-save-failed-v2-1, and the drafts
 * P11-ai-hand-review-v2-1 to -4, P12-stage-review-v2-1 to -4, P13-friends-v2-1 to -6, P14-chat-v2-1 to -3,
 * P15-card-share-v2-1 to -5, P17-share-page-v2-1 and -2, P18-tournament-review-v2-1 to -4,
 * and P19-result-card-v2-1 to -3 (Part 3, section 5.3).
 */
import { deepCopy, deepFreeze, isObject } from './data-utils.js';
import { findAppPage, isAppPageId } from './page-map.js';
import { AI_REVIEW_STATES } from './state-list-ai.js';
import { CLOCK_PAGE_STATES } from './state-list-clock.js';
import { HAND_DETAIL_STATES } from './state-list-hand-detail.js';
import { HAND_LIST_AND_CHIPS_STATES } from './state-list-hands-chips.js';
import { POST_TOURNAMENT_STATES } from './state-list-post.js';
import { QUICK_INPUT_STATES, STATUS_BAR_STATES } from './state-list-quick-input.js';
import { SHARE_STATES } from './state-list-share.js';
import { SOCIAL_STATES } from './state-list-social.js';
import { TABLE_PAGE_STATES } from './state-list-table.js';
import { TOURNAMENT_PAGE_STATES } from './state-list-tournaments.js';

/** Groups that are not App pages. A group of an App page uses the ID of the page, for example "P06". */
const GROUP_TITLES = Object.freeze({ SB: 'Status bar', SF: 'M8-01 Save failed (no page of its own)' });

export const STATE_LIST = deepFreeze([
  ...TOURNAMENT_PAGE_STATES,
  ...CLOCK_PAGE_STATES,
  ...TABLE_PAGE_STATES,
  ...STATUS_BAR_STATES,
  ...QUICK_INPUT_STATES,
  ...HAND_DETAIL_STATES,
  ...HAND_LIST_AND_CHIPS_STATES,
  ...AI_REVIEW_STATES,
  ...SOCIAL_STATES,
  ...SHARE_STATES,
  ...POST_TOURNAMENT_STATES,
]);

/**
 * Finds a state of the list.
 * @param {string} stateId - for example "SB-5"
 * @param {object[]} [list] - the state list
 * @returns {object | null} the state, or null if the list has no such state
 */
export function findListedState(stateId, list = STATE_LIST) {
  return list.find((candidate) => candidate.stateId === stateId) ?? null;
}

/**
 * Puts the states in groups, in the order of their first state.
 * @param {object[]} [list] - the state list
 * @returns {{ group: string, title: string, states: object[] }[]} the groups
 */
export function groupStates(list = STATE_LIST) {
  const groups = [];
  for (const state of list) {
    let group = groups.find((candidate) => candidate.group === state.group);
    if (!group) {
      group = { group: state.group, title: groupTitle(state.group), states: [] };
      groups.push(group);
    }
    group.states.push(state);
  }
  return groups;
}

/**
 * Applies the data changes of a state to a copy of the session data.
 * @param {object} data - the session data
 * @param {{ path: string, value?: unknown, insertAt?: number, removeAt?: number }[]} changes - the changes:
 *   set the field at the path; with insertAt, add the value to the list at the path; with removeAt, remove one item
 * @returns {object} the changed copy; the input stays the same
 * @throws {RangeError} if a path does not lead to an existing object or list, or if an index is not in the list
 */
export function applyChanges(data, changes) {
  const copy = deepCopy(data);
  for (const change of changes) {
    if ('insertAt' in change || 'removeAt' in change) {
      changeList(copy, change);
      continue;
    }
    const keys = change.path.split('.');
    const fieldName = keys.pop();
    const target = objectAt(copy, keys);
    if (!isObject(target)) {
      throw new RangeError(`The session data have no object at "${keys.join('.')}".`);
    }
    target[fieldName] = deepCopy(change.value);
  }
  return copy;
}

function changeList(data, { path, insertAt, removeAt, value }) {
  const list = objectAt(data, path.split('.'));
  if (!Array.isArray(list)) {
    throw new RangeError(`The session data have no list at "${path}".`);
  }
  const isInsert = insertAt !== undefined;
  const index = isInsert ? insertAt : removeAt;
  const lastIndex = isInsert ? list.length : list.length - 1;
  if (!Number.isInteger(index) || index < 0 || index > lastIndex) {
    throw new RangeError(`The index ${index} is not in the list at "${path}".`);
  }
  if (isInsert) {
    list.splice(index, 0, deepCopy(value));
  } else {
    list.splice(index, 1);
  }
}

function objectAt(data, keys) {
  return keys.reduce((current, key) => (isObject(current) ? current[key] : undefined), data);
}

function groupTitle(group) {
  if (isAppPageId(group)) {
    return `${group} ${findAppPage(group).name}`;
  }
  return GROUP_TITLES[group] ?? group;
}
