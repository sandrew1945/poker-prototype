/**
 * The tool "State list": the states of the page drafts that the Human can open
 * directly, in groups for each page.
 *
 * A state is data: the state ID, a short name, the group, the route of the
 * page, the sample situation, the conditions, and the data changes that the
 * state needs. A data change is { path, value }: the path of a field of the
 * session data, for example "tournament.clock.status". A later card adds the
 * states of its pages with data only. All functions are pure.
 */
import { deepCopy, deepFreeze, isObject } from './data-utils.js';
import { createRoute } from './navigation.js';
import { findAppPage, isAppPageId } from './page-map.js';
import { CLOCK_STATUS, SITUATION_ID } from './situations.js';

/** Groups that are not App pages. A group of an App page uses the ID of the page, for example "P06". */
const GROUP_TITLES = Object.freeze({ SB: 'Status bar' });

const P06 = createRoute('P06');

export const STATE_LIST = deepFreeze([
  {
    stateId: 'SB-1',
    name: 'Normal',
    group: 'SB',
    route: P06,
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions: {},
    changes: [],
  },
  {
    stateId: 'SB-2',
    name: 'Before the start',
    group: 'SB',
    route: P06,
    situationId: SITUATION_ID.BEFORE_START,
    conditions: {},
    changes: [],
  },
  {
    stateId: 'SB-5',
    name: 'Position to calibrate',
    group: 'SB',
    route: P06,
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions: {},
    changes: [{ path: 'tournament.table.isPositionToCalibrate', value: true }],
  },
  {
    stateId: 'SB-6',
    name: 'Break',
    group: 'SB',
    route: P06,
    situationId: SITUATION_ID.BREAK,
    conditions: {},
    changes: [],
  },
  {
    stateId: 'SB-7',
    name: 'Undo bar after "Next level"',
    group: 'SB',
    route: P06,
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions: {},
    changes: [
      { path: 'tournament.level', value: 'L6' },
      { path: 'tournament.countdown', value: '30:00' },
      { path: 'tournament.blinds', value: { smallBlind: 300, bigBlind: 600, ante: 600 } },
      { path: 'tournament.clock.undoLevelId', value: 'L5' },
    ],
  },
  {
    stateId: 'SB-8',
    name: 'Structure ended',
    group: 'SB',
    route: P06,
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions: {},
    changes: [
      { path: 'tournament.level', value: 'L10' },
      { path: 'tournament.countdown', value: '--:--' },
      { path: 'tournament.blinds', value: { smallBlind: 800, bigBlind: 1600, ante: 1600 } },
      { path: 'tournament.clock.status', value: CLOCK_STATUS.STRUCTURE_ENDED },
    ],
  },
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
 * @param {{ path: string, value: unknown }[]} changes - the changes
 * @returns {object} the changed copy; the input stays the same
 * @throws {RangeError} if a path does not lead to an existing object
 */
export function applyChanges(data, changes) {
  const copy = deepCopy(data);
  for (const { path, value } of changes) {
    const keys = path.split('.');
    const fieldName = keys.pop();
    const target = keys.reduce((current, key) => (isObject(current) ? current[key] : undefined), copy);
    if (!isObject(target)) {
      throw new RangeError(`The session data have no object at "${keys.join('.')}".`);
    }
    target[fieldName] = deepCopy(value);
  }
  return copy;
}

function groupTitle(group) {
  if (isAppPageId(group)) {
    return `${group} ${findAppPage(group).name}`;
  }
  return GROUP_TITLES[group] ?? group;
}
