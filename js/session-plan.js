/**
 * The test tasks and the test sets of the test mode.
 *
 * A test task is data: the ID of the test task, the task ID of the PRD (T01 to
 * T17), a name, the instruction for the player, a sample situation, a start
 * page, the start rule of the time, the end condition (the events that end
 * the task), an optional time limit, and an optional expected result.
 * A later card adds a test task with one more entry in TEST_TASKS. If its page
 * reports a new event, the card also adds the event in app-events.js.
 *
 * A test set is a list of PRD task IDs. Sources: section 9.2 of the main page
 * "Poker PRD" (the four paths) and the card POKER-13 (the four test tasks of
 * T08 and T09). All functions are pure.
 */
import { APP_EVENT } from './app-events.js';
import { deepFreeze } from './data-utils.js';
import { TIMER_START, TIME_LIMIT_SECONDS } from './measurement.js';
import { createRoute } from './navigation.js';
import { SITUATION_ID } from './situations.js';

const P06 = createRoute('P06');
const RECORD_EVENTS = [APP_EVENT.ONE_TAP_RECORDED, APP_EVENT.HAND_SAVED];
const T09_NAME = 'Quick record of a hand and save';
const T09_INSTRUCTION_END = 'Type the reference input with the poker keyboard, then save the hand.';

export const TEST_TASKS = deepFreeze([
  {
    id: 'T08-fold',
    taskId: 'T08',
    name: 'Record a fold or skip a hand',
    variant: 'Fold, hole cards unknown',
    instruction: 'In this hand you folded before the flop. You do not remember the hole cards. Record this hand.',
    reference: null,
    keySequence: [],
    situationId: SITUATION_ID.IN_PROGRESS,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.WHEN_SHOWN,
    endEvents: RECORD_EVENTS,
    stopEvents: [APP_EVENT.HAND_INPUT_LEFT],
    timeLimitSeconds: null,
    expected: { type: APP_EVENT.ONE_TAP_RECORDED, kind: 'fold' },
  },
  t09Task(
    'example-1',
    'Example hand 1',
    'Hole cards AKo. Hero raises to 2.5BB, and BB calls. You do not remember the rest.',
    'AKo r2.5bb BB c',
    ['A', 'K', 'o', 'r', '2', '.', '5', 'bb', 'BB', 'c'],
  ),
  t09Task(
    'example-2',
    'Example hand 2',
    'Hero raises with AQs (you do not remember the amount), and BB calls. Flop Q72: BB checks, Hero bets 1,200, and BB folds.',
    'AQs r BB c / Q72 BB x b1200 BB f',
    ['A', 'Q', 's', 'r', 'BB', 'c', '/', 'Q', '7', '2', 'BB', 'x', 'b', '1', '2', '0', '0', 'BB', 'f'],
  ),
  t09Task(
    'example-3',
    'Example hand 3',
    'Hero raises to 1,000 with A♠K♦, and BTN calls. Flop K♥7♠2♦: Hero bets 1,200, and BTN calls. ' +
      'Turn 5♣: Hero bets 3,000, and BTN calls. River 9♥: both players check. BTN shows K♣Q♣.',
    'A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣',
    [
      'A', '♠', 'K', '♦', 'r', '1', 'k', 'BTN', 'c',
      '/', 'K', '♥', '7', '♠', '2', '♦', 'b', '1', '2', '0', '0', 'BTN', 'c',
      '/', '5', '♣', 'b', '3', 'k', 'BTN', 'c',
      '/', '9', '♥', 'x', 'BTN', 'x',
      '/', 'BTN', 'K', '♣', 'Q', '♣',
    ],
  ),
]);

/** The test sets. A set without taskIds has all test tasks. */
export const TEST_SETS = deepFreeze([
  { id: 'all', name: 'All tasks', description: 'Each test task of the prototype.', taskIds: null },
  { id: 'path-1', name: 'Path 1', description: 'New tournament to the first hand.', taskIds: ['T01', 'T02', 'T05', 'T09'] },
  { id: 'path-2', name: 'Path 2', description: 'Record a hand again.', taskIds: ['T08', 'T09'] },
  { id: 'path-3', name: 'Path 3', description: 'Scan the clock to the automatic update.', taskIds: ['T02', 'T04'] },
  { id: 'path-4', name: 'Path 4', description: 'Record a hand, then share it with a friend.', taskIds: ['T14', 'T15'] },
]);

export const DEFAULT_TEST_SET_ID = 'all';

function t09Task(exampleId, variant, situation, reference, keySequence) {
  return {
    id: `T09-${exampleId}`,
    taskId: 'T09',
    name: T09_NAME,
    variant,
    instruction: `${situation} ${T09_INSTRUCTION_END}`,
    reference,
    keySequence,
    situationId: SITUATION_ID.IN_PROGRESS,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    endEvents: [APP_EVENT.HAND_SAVED, APP_EVENT.ONE_TAP_RECORDED],
    stopEvents: [APP_EVENT.HAND_INPUT_LEFT],
    timeLimitSeconds: TIME_LIMIT_SECONDS,
    expected: { type: APP_EVENT.HAND_SAVED, text: reference },
  };
}

/**
 * Finds a test task.
 * @param {string} testTaskId - the ID of the test task, for example "T09-example-1"
 * @param {object[]} [tasks] - the test tasks
 * @returns {object | null} the test task, or null
 */
export function findTestTask(testTaskId, tasks = TEST_TASKS) {
  return tasks.find((candidate) => candidate.id === testTaskId) ?? null;
}

/**
 * Finds a test set.
 * @param {string} setId - the ID of the set
 * @param {object[]} [sets] - the test sets
 * @returns {object | null} the test set, or null
 */
export function findTestSet(setId, sets = TEST_SETS) {
  return sets.find((candidate) => candidate.id === setId) ?? null;
}

/**
 * Gives the test tasks of a set: the tasks of each PRD task of the set, in
 * the order of the set. The set "All tasks" gives all test tasks, ordered by
 * the PRD task ID.
 * @param {object} set - the test set
 * @param {object[]} [tasks] - the test tasks
 * @returns {object[]} the test tasks that the prototype has
 */
export function testTasksOfSet(set, tasks = TEST_TASKS) {
  if (set.taskIds === null) {
    return [...tasks].sort((first, second) => taskNumber(first.taskId) - taskNumber(second.taskId));
  }
  return set.taskIds.flatMap((taskId) => tasks.filter((task) => task.taskId === taskId));
}

/**
 * Tells if a set shows on the home page. "All tasks" shows when a test task
 * exists. A path shows when the prototype has a test task for each of its PRD tasks.
 * @param {object} set - the test set
 * @param {object[]} [tasks] - the test tasks
 * @returns {boolean} true if the set shows
 */
export function isSetAvailable(set, tasks = TEST_TASKS) {
  if (set.taskIds === null) {
    return tasks.length > 0;
  }
  return set.taskIds.every((taskId) => tasks.some((task) => task.taskId === taskId));
}

/**
 * Gives the sets that show on the home page.
 * @param {object[]} [tasks] - the test tasks
 * @param {object[]} [sets] - the test sets
 * @returns {object[]} the available sets
 */
export function availableTestSets(tasks = TEST_TASKS, sets = TEST_SETS) {
  return sets.filter((set) => isSetAvailable(set, tasks));
}

/**
 * Tells if the event that ended a task agrees with the expected result.
 * @param {object} task - the test task
 * @param {object} event - the event that ended the task
 * @returns {boolean | null} null if the task has no expected result
 */
export function matchesExpected(task, event) {
  if (!task.expected) {
    return null;
  }
  return Object.entries(task.expected).every(([key, value]) => event[key] === value);
}

/**
 * Gives the timing note of a task for the player.
 * @param {object} task - the test task
 * @returns {string} the note
 */
export function timingNote(task) {
  return task.timerStart === TIMER_START.WHEN_SHOWN
    ? 'Timing: the time starts when the page shows. It stops at the end of the task.'
    : 'Timing: the time starts at your first tap on the page. It stops at the end of the task.';
}

function taskNumber(taskId) {
  return Number(taskId.slice(1));
}
