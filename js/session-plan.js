/**
 * The test tasks and the test sets of the test mode.
 *
 * A test task is data: the ID of the test task, the task ID of the PRD (T01 to
 * T17) or an ID of the prototype, a name, the instruction for the player, a
 * sample situation, optional startChanges (data changes of the situation, as
 * in the tool "State list"), a start page, the start rule of the time, the start events
 * (for the start rule TIMER_START.START_EVENT), the end condition (the events
 * that end the task), the stop events, an optional time limit, an optional
 * expected result, isInPaths (false: the task is only in "All tasks"), and an
 * optional startHandList: the page state of P09 at the start of the task, for
 * example the segment that P09 showed last (Part 2, section 4.3, T10).
 * A later card adds a test task with one more entry in TEST_TASKS. If its page
 * reports a new event, the card also adds the event in app-events.js.
 *
 * A test task that is not a task of the PRD has an ID of the prototype that
 * starts with the PRD task that it extends, for example "T08-cards". The
 * structure sheet has no PRD task (Part 1, P1-Q22): its ID starts with its
 * function ID, "M2-10-sheet". Part 3 gives no task number for a friend request
 * and a text message: their IDs start with M7-01 and M7-02. The export task
 * "M8-02-export" of the card POKER-35 is not in the list: the export is not in
 * the product (card POKER-47).
 *
 * A test set is a list of PRD task IDs. Sources: section 9.2 of the main page
 * "Poker PRD" (the four paths), section 4.3 of "Poker PRD Part 2" (the paths 1
 * and 2 use T09 with example hand 1), the card POKER-13 (T08 and T09), the
 * card POKER-27 (T08 with cards), the card POKER-29 (T10 in place, with shorthand, and
 * for a past hand, and T11), the card POKER-30 (T01 with the default values,
 * and with a Buy-in and starting chips; "Poker PRD Part 1", section 7.2), and
 * the card POKER-31 (T02, T03, T04, and the structure sheet; Part 1, sections
 * 7.2 and 3.10), the card POKER-32 (T05, T06, and T07; Part 1, section 7.2,
 * with the values of M3-01-A1, M3-02-A1, M3-02-A9, M3-04-A1, and M3-04-A2),
 * the card POKER-33 (T12 and T13; Part 3, section 5.2, with the values of
 * M6-01-A1, M6-01-A15, and M6-02-A13), and the card POKER-34 (a friend request
 * by nickname and a text message; Part 3, M7-01-A1 and M7-02-A1), the card
 * POKER-35 (T14 and T15; Part 3, section 5.2, M7-04-A1 and M7-05-A1), and the
 * card POKER-66 (T10 from "Continue", and the new entries of the quick input
 * page), the card POKER-68 (T10 for a hand that is not recorded, and "Insert
 * and write" for a missed hand), and the card POKER-71 (T14 and T15 with the two
 * share pages, and the seven actions of path 4). The time of the simulated wait of an AI
 * result, and of the progress of a share link, is a part of the task time.
 * All functions are pure.
 */
import { APP_EVENT } from './app-events.js';
import { deepFreeze } from './data-utils.js';
import { HAND_LIST_SEGMENT } from './hand-list-view.js';
import { TIMER_START, TIME_LIMIT_SECONDS } from './measurement.js';
import { createRoute } from './navigation.js';
import { SHARE_RESULT } from './share-view.js';
import { CLOCK_STATUS, SITUATION_ID, TOURNAMENT_ID } from './situations.js';
import { DRAFT_26_CHANGES, MISSING_RESULT_28_CHANGES } from './state-list-records.js';
import { SEAT_7_EMPTY_CHANGES } from './state-list-table.js';
import { TABLE_EVENT_KIND } from './table-events.js';

const P02 = createRoute('P02');
const P06 = createRoute('P06');
const P13 = createRoute('P13');
/** T14 and T15 start on P08 of hand 19, a hand with no missing item, or on P06 (path 4). */
const P08_HAND_19 = createRoute('P08', 19);
const SHARE_EVENTS = [APP_EVENT.HAND_CARD_SENT, APP_EVENT.HAND_CARD_SHARED];
const T12_NAME = 'View the AI review of a hand';
const T14_NAME = 'Send a hand to a friend';
const T15_NAME = 'Share a hand outside the App';
/** The hand of path 4: example hand 1 of T09 (Part 3, section 5.2). */
const PATH_4_HAND_TEXT = 'AKo r2.5bb BB c';
/** The text of the test task of a text message (M7-02-A1 gives a question about the river). */
const CHAT_EXAMPLE_TEXT = 'I was afraid of a better king.';
/** The chips of the example of T11: "21.3k" (M5-01-A2). */
const T11_CHIPS = 21300;
const PAST_HAND_TEXT = 'QQ r1k BTN c';
const NOT_RECORDED_HAND_TEXT = '72o f';
const RECORD_EVENTS = [APP_EVENT.ONE_TAP_RECORDED, APP_EVENT.HAND_SAVED];
const T09_NAME = 'Quick record of a hand and save';
const T09_INSTRUCTION_END = 'Type the reference input with the poker keyboard. Then tap "Save + next".';
const T10_NAME = 'Complete a hand';
/** The timing note of the task card for each start rule of the time. */
const TIMING_NOTES = Object.freeze({
  [TIMER_START.WHEN_SHOWN]: 'Timing: the time starts when the page shows. It stops at the end of the task.',
  [TIMER_START.FIRST_ACTION]: 'Timing: the time starts at your first tap on the page. It stops at the end of the task.',
  [TIMER_START.START_EVENT]:
    'Timing: the preparation is not measured. The time starts at the tap that starts the measured part. ' +
    'It stops at the end of the task.',
});

/** The Draft #26 at the start of the tasks of T10 (DRAFT_26_CHANGES), and its completion (Part 2, M4-10-A5). */
const DRAFT_26_TEXT = 'AKo r2.5bb BB c';
const DRAFT_26_ADDED_TEXT = '/ K72 x BB b1200 f';

/** T01 with a Buy-in and starting chips (M1-02-A1, M1-01-A13). */
const T01_BUY_IN = 500;
const T01_START_CHIPS = 20000;
const T01_NAME = 'Make a tournament and open the quick input page';

/** The events that end a task of P04: a confirmed clock sync, or "Next level". A wrong one gives "not as expected". */
const CLOCK_EVENTS = [APP_EVENT.CLOCK_SYNCED, APP_EVENT.LEVEL_ADVANCED];
const T03_NAME = 'Enter or calibrate the current Level';
const T04_NAME = 'Change the Level';
const T06_NAME = 'Report a table event';
const T07_NAME = 'Calibrate the position';
/** The events that end a task of P05. A wrong one gives "not as expected". */
const TABLE_SET_EVENTS = [APP_EVENT.TABLE_SET];
const TABLE_EVENT_EVENTS = [APP_EVENT.TABLE_EVENT_RECORDED];
const CALIBRATION_EVENTS = [APP_EVENT.POSITION_CALIBRATED];
const MS_PER_MINUTE = 60 * 1000;
const PRD_TASK_ID_PATTERN = /^T\d{2}$/;
/** The start of T03 for a Level that is not in the structure: the App runs L11 with 20 minutes left. */
const L11_NOT_IN_STRUCTURE = Object.freeze([
  { path: 'tournament.level', value: 'L11' },
  { path: 'tournament.blinds', value: { smallBlind: 1000, bigBlind: 2000, ante: 2000 } },
  { path: 'tournament.clock.remainingMs', value: 20 * MS_PER_MINUTE },
]);
/** The start of T04 after the end of the structure: L10, the last Level, ended (drafts SB-8, P04-AB). */
const L10_STRUCTURE_ENDED = Object.freeze([
  { path: 'tournament.level', value: 'L10' },
  { path: 'tournament.blinds', value: { smallBlind: 800, bigBlind: 1600, ante: 1600 } },
  { path: 'tournament.clock.status', value: CLOCK_STATUS.STRUCTURE_ENDED },
  { path: 'tournament.clock.remainingMs', value: null },
]);

export const TEST_TASKS = deepFreeze([
  {
    id: 'T08-fold',
    taskId: 'T08',
    name: 'Record a fold',
    variant: 'Fold with no input',
    instruction: 'In this hand you folded before the flop. You have no time to write. Record this hand: tap "Fold".',
    reference: null,
    keySequence: [],
    situationId: SITUATION_ID.IN_PROGRESS,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.WHEN_SHOWN,
    startEvents: [],
    endEvents: RECORD_EVENTS,
    stopEvents: [APP_EVENT.HAND_INPUT_LEFT],
    timeLimitSeconds: null,
    expected: { type: APP_EVENT.ONE_TAP_RECORDED, kind: 'fold' },
    isInPaths: true,
  },
  t09Task(
    'example-1',
    'Example hand 1',
    'Hole cards AKo. Hero raises to 2.5BB, and BB calls. You do not remember the rest.',
    'AKo r2.5bb BB c',
    ['A', 'K', 'o', 'r', '2', '.', '5', 'bb', 'BB', 'c'],
    true,
  ),
  t09Task(
    'example-2',
    'Example hand 2',
    'Hero raises with AQs (you do not remember the amount), and BB calls. Flop Q72: BB checks, Hero bets 1,200, and BB folds.',
    'AQs r BB c / Q72 BB x b1200 BB f',
    ['A', 'Q', 's', 'r', 'BB', 'c', '/', 'Q', '7', '2', 'BB', 'x', 'b', '1', '2', '0', '0', 'BB', 'f'],
    false,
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
    false,
  ),
  {
    id: 'T08-cards',
    taskId: 'T08-cards',
    name: 'Record a fold and add the hole cards',
    variant: 'Fold, then "+ Add cards" 72o',
    instruction:
      'In this hand you folded 7♠2♦ before the flop. Record the fold. Then add the hole cards: ' +
      'tap "+ Add cards" and press 7, 2, o.',
    reference: null,
    keySequence: ['7', '2', 'o'],
    situationId: SITUATION_ID.IN_PROGRESS,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.WHEN_SHOWN,
    startEvents: [],
    endEvents: [APP_EVENT.FOLD_CARDS_ADDED],
    stopEvents: [APP_EVENT.HAND_INPUT_LEFT, APP_EVENT.HAND_SAVED],
    timeLimitSeconds: null,
    expected: { type: APP_EVENT.FOLD_CARDS_ADDED, text: '72o f' },
    isInPaths: false,
  },
  {
    id: 'T10-continue',
    taskId: 'T10',
    name: T10_NAME,
    variant: 'The current Draft from "Continue"',
    instruction:
      'Preparation, not measured: type AKo r2.5bb and tap the back control. The tournament information shows the Draft. ' +
      'Then the measured part: tap "Continue", type BB c, and tap "Save + next".',
    reference: null,
    keySequence: ['BB', 'c'],
    situationId: SITUATION_ID.IN_PROGRESS,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.START_EVENT,
    startEvents: [APP_EVENT.DRAFT_OPENED],
    endEvents: RECORD_EVENTS,
    stopEvents: [APP_EVENT.HAND_INPUT_LEFT],
    timeLimitSeconds: null,
    expected: { type: APP_EVENT.HAND_SAVED, recordId: 28, text: 'AKo r2.5bb BB c' },
    isInPaths: false,
  },
  {
    id: 'T10-in-place',
    taskId: 'T10',
    name: T10_NAME,
    variant: 'One item in place: the result of Draft #26',
    instruction:
      `Hand 26 is a Draft: "${DRAFT_26_TEXT}". You lost this hand. ` +
      'Tap "History 27". The page opens with "To complete", the segment that it showed last. ' +
      'Tap hand 26 in "To complete". Tap "+ Add" next to "Result: win / lose / split", then "Lose".',
    reference: null,
    keySequence: [],
    situationId: SITUATION_ID.IN_PROGRESS,
    startChanges: DRAFT_26_CHANGES,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: [APP_EVENT.RESULT_ADDED],
    stopEvents: [APP_EVENT.HAND_INPUT_LEFT],
    timeLimitSeconds: null,
    expected: { type: APP_EVENT.RESULT_ADDED, recordId: 26, outcome: 'lost' },
    isInPaths: false,
    // Part 2, section 4.3: the player taps a hand in "To complete", and P09 keeps the last segment.
    startHandList: { segment: HAND_LIST_SEGMENT.TO_COMPLETE },
  },
  {
    id: 'T10-shorthand',
    taskId: 'T10',
    name: T10_NAME,
    variant: 'With shorthand: Draft #26 from "History"',
    instruction:
      `Hand 26 is a Draft: "${DRAFT_26_TEXT}". Flop K72: you check, BB bets 1,200, and you fold. ` +
      'Tap "History 27", then hand 26, then "Complete". Type the reference input with the poker keyboard, then tap "Save".',
    reference: DRAFT_26_ADDED_TEXT,
    keySequence: ['/', 'K', '7', '2', 'x', 'BB', 'b', '1', '2', '0', '0', 'f'],
    situationId: SITUATION_ID.IN_PROGRESS,
    startChanges: DRAFT_26_CHANGES,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: [APP_EVENT.HAND_SAVED],
    stopEvents: [APP_EVENT.HAND_INPUT_LEFT],
    timeLimitSeconds: null,
    expected: { type: APP_EVENT.HAND_SAVED, recordId: 26, text: `${DRAFT_26_TEXT} ${DRAFT_26_ADDED_TEXT}` },
    isInPaths: false,
  },
  {
    id: 'T10-past-hand',
    taskId: 'T10',
    name: T10_NAME,
    variant: 'Insert a hand that you missed',
    instruction:
      'The App does not know a hand: you raised to 1,000 with QQ, and BTN called. It was after hand 27. ' +
      'Tap "History 27", then "Add a past hand", then "Insert and write". ' +
      'Type the reference input with the poker keyboard, then tap "Save".',
    reference: PAST_HAND_TEXT,
    keySequence: ['Q', 'Q', 'r', '1', 'k', 'BTN', 'c'],
    situationId: SITUATION_ID.IN_PROGRESS,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: [APP_EVENT.HAND_SAVED],
    stopEvents: [APP_EVENT.HAND_INPUT_LEFT],
    timeLimitSeconds: null,
    // The current hand has the internal number 28, so the past hand gets the next one.
    expected: { type: APP_EVENT.HAND_SAVED, recordId: 29, text: PAST_HAND_TEXT },
    isInPaths: false,
  },
  {
    id: 'T10-not-recorded',
    taskId: 'T10',
    name: T10_NAME,
    variant: 'A hand that is not recorded',
    instruction:
      'Hand 25 is not recorded. You had 72o, and you folded. ' +
      'Tap "History 27", then "Add a past hand", then "Complete a hand that is not recorded", then hand 25. ' +
      'Type the reference input with the poker keyboard, then tap "Save".',
    reference: NOT_RECORDED_HAND_TEXT,
    keySequence: ['7', '2', 'o', 'f'],
    situationId: SITUATION_ID.IN_PROGRESS,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: [APP_EVENT.HAND_SAVED],
    stopEvents: [APP_EVENT.HAND_INPUT_LEFT],
    timeLimitSeconds: null,
    expected: { type: APP_EVENT.HAND_SAVED, recordId: 25, text: NOT_RECORDED_HAND_TEXT },
    isInPaths: false,
  },
  {
    id: 'T11-snapshot',
    taskId: 'T11',
    name: 'Record a chip snapshot',
    variant: 'Snapshot 21.3k',
    instruction:
      'You counted your chips: 21,300. Tap the chip zone of the status bar. ' +
      'Type the reference input with the number pad, then tap "Save snapshot".',
    reference: '21.3k',
    keySequence: ['2', '1', '.', '3', 'k'],
    situationId: SITUATION_ID.IN_PROGRESS,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: [APP_EVENT.SNAPSHOT_SAVED],
    stopEvents: [APP_EVENT.CHIPS_INPUT_LEFT],
    timeLimitSeconds: TIME_LIMIT_SECONDS,
    expected: { type: APP_EVENT.SNAPSHOT_SAVED, chips: T11_CHIPS },
    isInPaths: true,
  },
  t01Task('default', 'Default values', 'Make a new tournament with the default values: tap "+ New tournament", then "Start tournament".', {
    reference: null,
    keySequence: [],
    expected: { type: APP_EVENT.TOURNAMENT_STARTED, buyIn: null, startChips: null },
    isInPaths: true,
  }),
  t01Task(
    'buy-in-chips',
    'With a Buy-in and starting chips',
    'Make a new tournament: tap "+ New tournament". Type the Buy-in 500 and the starting chips 20000. ' +
      'Then tap "Start tournament".',
    {
      reference: 'Buy-in 500 · Starting chips 20000',
      keySequence: ['5', '0', '0', '2', '0', '0', '0', '0'],
      expected: { type: APP_EVENT.TOURNAMENT_STARTED, buyIn: T01_BUY_IN, startChips: T01_START_CHIPS },
      isInPaths: false,
    },
  ),
  clockTask({
    id: 'T02-scan',
    taskId: 'T02',
    name: 'Sync the clock with a photo',
    variant: 'Scan of the tournament clock',
    instruction:
      'The tournament clock shows L5 with 12:34 left and the blinds 200/400. Tap the clock zone of the status bar ' +
      'or "Scan clock". Tap the shutter key. Look at the result, then tap "Confirm and start timer".',
    situationId: SITUATION_ID.BEFORE_START,
    expected: { type: APP_EVENT.CLOCK_SYNCED, method: 'scan', level: 'L5' },
    isInPaths: true,
  }),
  clockTask({
    id: 'T03-structure',
    taskId: 'T03',
    name: T03_NAME,
    variant: 'Level of the structure',
    instruction:
      'The tournament is in Level 2 now. Tap the clock zone of the status bar or "Enter manually". ' +
      'Tap "+" to select L2. Then tap "Confirm and start timer".',
    situationId: SITUATION_ID.BEFORE_START,
    expected: { type: APP_EVENT.CLOCK_SYNCED, method: 'manual', level: 'L2', smallBlind: 75, bigBlind: 150, ante: 150 },
  }),
  clockTask({
    id: 'T03-not-in-structure',
    taskId: 'T03',
    name: T03_NAME,
    variant: 'Level not in the structure',
    instruction:
      'L11 is not in the structure of the App. The App shows L11 with 1,000/2,000/2,000, but the tournament clock shows ' +
      'L11 with the blinds 1,200/2,400 and the Ante 2,400. Tap the clock zone of the status bar. Type the SB 1200. ' +
      'Then tap "Confirm and start timer".',
    situationId: SITUATION_ID.IN_PROGRESS,
    startChanges: L11_NOT_IN_STRUCTURE,
    keySequence: ['1', '2', '0', '0'],
    expected: { type: APP_EVENT.CLOCK_SYNCED, method: 'manual', level: 'L11', smallBlind: 1200, bigBlind: 2400, ante: 2400 },
  }),
  clockTask({
    id: 'T04-next-level',
    taskId: 'T04',
    name: T04_NAME,
    variant: 'With "Next level"',
    instruction: 'The tournament clock changed to L6, but the App still shows L5. Tap the clock zone of the status bar. Then tap "Next level".',
    situationId: SITUATION_ID.IN_PROGRESS,
    expected: { type: APP_EVENT.LEVEL_ADVANCED, level: 'L6' },
    isInPaths: true,
  }),
  clockTask({
    id: 'T04-after-end',
    taskId: 'T04',
    name: T04_NAME,
    variant: 'After the end of the structure',
    instruction:
      'The App shows L10 and "Structure ended". The tournament clock changed to L11 with the blinds 1,000/2,000 and ' +
      'the Ante 2,000. Tap the clock zone of the status bar. Type the SB 1000. ' +
      'Then tap "Confirm and start timer".',
    situationId: SITUATION_ID.IN_PROGRESS,
    startChanges: L10_STRUCTURE_ENDED,
    keySequence: ['1', '0', '0', '0'],
    expected: { type: APP_EVENT.CLOCK_SYNCED, method: 'manual', level: 'L11', smallBlind: 1000, bigBlind: 2000, ante: 2000 },
  }),
  clockTask({
    id: 'M2-10-sheet',
    taskId: 'M2-10-sheet',
    name: 'Use a structure sheet',
    variant: 'Scan of a structure sheet',
    instruction:
      'You have the official structure sheet of the tournament. Tap the clock zone of the status bar, then "Structure", ' +
      'then "Scan sheet". Tap the shutter key. Look at the result, then tap "Use this structure".',
    situationId: SITUATION_ID.BEFORE_START,
    endEvents: [APP_EVENT.STRUCTURE_REPLACED],
    expected: { type: APP_EVENT.STRUCTURE_REPLACED, source: 'sheet' },
  }),
  tableTask({
    id: 'T05-setup',
    taskId: 'T05',
    name: 'Set up the table',
    variant: '9 seats, all occupied',
    instruction:
      'The table has 9 seats, and all seats are occupied. You sit in seat 5. The Button is in seat 3. ' +
      'Tap the position zone of the status bar or "Set up table". Tap your seat, then the Button seat. Then tap "Done".',
    situationId: SITUATION_ID.BEFORE_START,
    endEvents: TABLE_SET_EVENTS,
    expected: { type: APP_EVENT.TABLE_SET, seatCount: 9, heroSeat: 5, buttonSeat: 3 },
    isInPaths: true,
  }),
  tableTask({
    id: 'T06-bust',
    taskId: 'T06',
    name: T06_NAME,
    variant: 'Bust of a player',
    instruction: 'The player in seat 4 busts. Tap the position zone of the status bar. Tap seat 4. Then tap "Bust".',
    situationId: SITUATION_ID.IN_PROGRESS,
    endEvents: TABLE_EVENT_EVENTS,
    expected: { type: APP_EVENT.TABLE_EVENT_RECORDED, kind: TABLE_EVENT_KIND.BUST, seat: 4 },
  }),
  tableTask({
    id: 'T06-seat-filled',
    taskId: 'T06',
    name: T06_NAME,
    variant: 'Seat filled',
    instruction:
      'Seat 7 is empty. A new player sits down in seat 7. Tap the position zone of the status bar. Tap seat 7. ' +
      'Then tap "Seat filled".',
    situationId: SITUATION_ID.IN_PROGRESS,
    startChanges: SEAT_7_EMPTY_CHANGES,
    endEvents: TABLE_EVENT_EVENTS,
    expected: { type: APP_EVENT.TABLE_EVENT_RECORDED, kind: TABLE_EVENT_KIND.SEAT_FILLED, seat: 7 },
  }),
  tableTask({
    id: 'T07-bar',
    taskId: 'T07',
    name: T07_NAME,
    variant: 'With the calibration bar',
    instruction: 'The App shows "CO ?" and the bar "Tap your position now:". Your position now is CO. Tap CO in the bar.',
    situationId: SITUATION_ID.IN_PROGRESS,
    startChanges: [{ path: 'tournament.table.isPositionToCalibrate', value: true }],
    endEvents: CALIBRATION_EVENTS,
    expected: { type: APP_EVENT.POSITION_CALIBRATED, position: 'CO' },
  }),
  aiReviewTask({
    id: 'T12-review',
    variant: 'Hand with no missing information',
    instruction: 'You won hand 19 at the showdown. Tap "AI review". The task ends when the review shows.',
    recordId: 19,
    isInPaths: true,
  }),
  aiReviewTask({
    id: 'T12-missing',
    variant: 'With missing information: the result',
    instruction:
      'You lost hand 28, but the record has no result. Tap "AI review". Tap "+ Add" next to "Result: win / lose / split", ' +
      'then "Lose". The task ends when the review shows.',
    recordId: 28,
    startChanges: MISSING_RESULT_28_CHANGES,
    isInPaths: false,
  }),
  {
    id: 'T13-generate',
    taskId: 'T13',
    name: 'View the stage review and the advice for the next stage',
    variant: 'New review at the break after L6',
    instruction:
      'It is the break after L6. Tap the back control of the quick input page, then "Stage review". ' +
      'Then tap "Generate review". The task ends when the AI summary shows.',
    reference: null,
    keySequence: [],
    situationId: SITUATION_ID.BREAK,
    startChanges: [],
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: [APP_EVENT.STAGE_REVIEW_SHOWN],
    stopEvents: [APP_EVENT.STAGE_REVIEW_LEFT],
    timeLimitSeconds: null,
    expected: { type: APP_EVENT.STAGE_REVIEW_SHOWN, stageKind: 'sinceLastReview' },
    isInPaths: true,
  },
  tableTask({
    id: 'T07-page',
    taskId: 'T07',
    name: T07_NAME,
    variant: 'Without the calibration bar',
    instruction: 'The App shows CO, but your position now is BTN. Tap the position zone of the status bar. Then tap BTN below "My position now".',
    situationId: SITUATION_ID.IN_PROGRESS,
    endEvents: CALIBRATION_EVENTS,
    expected: { type: APP_EVENT.POSITION_CALIBRATED, position: 'BTN' },
  }),
  {
    id: 'M7-01-nickname',
    taskId: 'M7-01-nickname',
    name: 'Add a friend by nickname',
    variant: 'Full nickname "Nina_P"',
    instruction:
      'Your friend has the nickname Nina_P. Tap the tab "Friends", then "+ Add friend". Type Nina_P, then tap "Find". ' +
      'Then tap "Send friend request".',
    reference: null,
    keySequence: [],
    situationId: SITUATION_ID.ENDED,
    startChanges: [],
    startRoute: P02,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: [APP_EVENT.FRIEND_REQUEST_SENT],
    stopEvents: [],
    timeLimitSeconds: null,
    expected: { type: APP_EVENT.FRIEND_REQUEST_SENT, nickname: 'Nina_P', method: 'nickname' },
    isInPaths: false,
  },
  {
    id: 'M7-02-message',
    taskId: 'M7-02-message',
    name: 'Send a text message',
    variant: 'To Mika',
    instruction: `Mika asks about the river of your hand. Tap Mika. Type: ${CHAT_EXAMPLE_TEXT} Then tap "Send".`,
    reference: null,
    keySequence: [],
    situationId: SITUATION_ID.IN_PROGRESS,
    startChanges: [],
    startRoute: P13,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: [APP_EVENT.CHAT_MESSAGE_SENT],
    stopEvents: [],
    timeLimitSeconds: null,
    expected: { type: APP_EVENT.CHAT_MESSAGE_SENT, nickname: 'Mika' },
    isInPaths: false,
  },
  shareTask({
    id: 'T14-send',
    taskId: 'T14',
    name: T14_NAME,
    variant: 'Hand 19 to Mika',
    instruction: 'You want to talk about hand 19 with Mika. Tap "Send to friend". Then tap "Send to Mika".',
    timeLimitSeconds: TIME_LIMIT_SECONDS,
    expected: { type: APP_EVENT.HAND_CARD_SENT, recordId: 19, nickname: 'Mika' },
  }),
  // Path 4 of Part 3, section 5.2: seven actions. The hand has no result, thus "Share anyway" is one of them (M7-03-R16).
  shareTask({
    id: 'T14-after-record',
    taskId: 'T14',
    name: T14_NAME,
    variant: 'Record a hand, then send it to Mika',
    instruction:
      'Record a hand and send it to Mika. You do not remember the result. Type the reference input with the poker keyboard, ' +
      'and tap "Save + next". Then tap "History 28" and hand 28. Tap "Send to friend", then "Share anyway", then "Send to Mika".',
    reference: PATH_4_HAND_TEXT,
    keySequence: ['A', 'K', 'o', 'r', '2', '.', '5', 'bb', 'BB', 'c'],
    startRoute: P06,
    stopEvents: [APP_EVENT.HAND_INPUT_LEFT, APP_EVENT.SHARE_PAGE_LEFT],
    expected: { type: APP_EVENT.HAND_CARD_SENT, recordId: 28, nickname: 'Mika' },
    isInPaths: true,
  }),
  shareTask({
    id: 'T15-system-share',
    taskId: 'T15',
    name: T15_NAME,
    variant: 'Hand 19, system share',
    instruction:
      'You want to send hand 19 to a friend in a different app. Tap "Share outside". Then tap "Open the system share". ' +
      'On the example of the system share sheet, tap a target. The task ends when the page shows "Handed to the system".',
    expected: { type: APP_EVENT.HAND_CARD_SHARED, recordId: 19, result: SHARE_RESULT.HANDED_TO_SYSTEM },
    isInPaths: true,
  }),
  shareTask({
    id: 'T15-copy-link',
    taskId: 'T15',
    name: T15_NAME,
    variant: 'Hand 19, link',
    instruction:
      'You want to put a link to hand 19 into a message of a different app. Tap "Share outside". Then tap "Copy link". ' +
      'The task ends when the page shows "Link copied".',
    expected: { type: APP_EVENT.HAND_CARD_SHARED, recordId: 19, result: SHARE_RESULT.LINK_COPIED },
  }),
  postTournamentTask({
    id: 'T16-generate',
    taskId: 'T16',
    name: 'View the tournament review',
    variant: 'New AI summary of the ended tournament',
    instruction:
      'The tournament "2026-11-28 MTT NLH" is over. Tap "Tournament review". Then tap "Generate review". ' +
      'The task ends when the AI summary shows.',
    endEvent: APP_EVENT.TOURNAMENT_REVIEW_SHOWN,
    stopEvent: APP_EVENT.TOURNAMENT_REVIEW_LEFT,
  }),
  postTournamentTask({
    id: 'T17-generate',
    taskId: 'T17',
    name: 'View the result card and the post-tournament message',
    variant: 'New message of the ended tournament',
    instruction:
      'The tournament "2026-11-28 MTT NLH" is over. Tap "Result card". Then tap "Generate message". ' +
      'The task ends when the message shows.',
    endEvent: APP_EVENT.POST_MESSAGE_SHOWN,
    stopEvent: APP_EVENT.RESULT_CARD_LEFT,
  }),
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

/**
 * A test task T01: from the list of the tournaments (P02) to the quick input page (P06) of the new
 * tournament (Part 1, section 7.2). It starts in the situation "Ended": no tournament is in progress.
 * T01 has no time limit.
 */
function t01Task(variantId, variant, steps, { reference, keySequence, expected, isInPaths }) {
  return {
    id: `T01-${variantId}`,
    taskId: 'T01',
    name: T01_NAME,
    variant,
    instruction: `You are at the venue before the start of a tournament. ${steps}`,
    reference,
    keySequence,
    situationId: SITUATION_ID.ENDED,
    startRoute: P02,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: [APP_EVENT.TOURNAMENT_STARTED],
    stopEvents: [APP_EVENT.NEW_TOURNAMENT_LEFT],
    timeLimitSeconds: null,
    expected,
    isInPaths,
  };
}

/**
 * A test task of P04 (Part 1, sections 7.2 and 3.10). It starts on P06 at the first user action, has no
 * time limit, and stops when the player leaves P04 with the back control.
 */
function clockTask({ id, taskId, name, variant, instruction, situationId, startChanges = [], keySequence = [], endEvents = CLOCK_EVENTS, expected, isInPaths = false }) {
  return {
    id,
    taskId,
    name,
    variant,
    instruction,
    reference: null,
    keySequence,
    situationId,
    startChanges,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents,
    stopEvents: [APP_EVENT.CLOCK_PAGE_LEFT],
    timeLimitSeconds: null,
    expected,
    isInPaths,
  };
}

/**
 * A test task T12 (Part 3, section 5.2): on P08 of a hand, "AI review" opens P11 and starts the review. The task
 * ends when the review shows, after the simulated wait. It stops when the player leaves P11 before, or taps "Cancel" in the
 * pop-up "Missing information" (abandon).
 * T12 has no time limit; the limit of the wait of the App is 60 seconds (M6-01-R22).
 */
function aiReviewTask({ id, variant, instruction, recordId, startChanges = [], isInPaths }) {
  return {
    id,
    taskId: 'T12',
    name: T12_NAME,
    variant,
    instruction,
    reference: null,
    keySequence: [],
    situationId: SITUATION_ID.IN_PROGRESS,
    startChanges,
    startRoute: createRoute('P08', recordId),
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: [APP_EVENT.AI_REVIEW_SHOWN],
    stopEvents: [APP_EVENT.AI_REVIEW_LEFT],
    timeLimitSeconds: null,
    expected: { type: APP_EVENT.AI_REVIEW_SHOWN, recordId },
    isInPaths,
  };
}

/**
 * A task after the tournament (T16, T17; Part 3, section 5.2): it starts on P03 of the ended tournament of the
 * situation "Ended", and the time starts at the first tap. The task ends when the AI result shows. The back
 * control of P18 or P19 while the result waits stops the task (G1, abandon). The tasks have no time limit.
 */
function postTournamentTask({ id, taskId, name, variant, instruction, endEvent, stopEvent }) {
  return {
    id,
    taskId,
    name,
    variant,
    instruction,
    reference: null,
    keySequence: [],
    situationId: SITUATION_ID.ENDED,
    startChanges: [],
    startRoute: createRoute('P03', TOURNAMENT_ID),
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: [endEvent],
    stopEvents: [stopEvent],
    timeLimitSeconds: null,
    expected: { type: endEvent },
    isInPaths: true,
  };
}

/**
 * A test task of T14 or T15 (Part 3, section 5.2). It starts at the first tap, on P08 of hand 19 if the task gives no page. It
 * stops when the player leaves P15 or the pop-up "Missing information" before a complete share.
 */
function shareTask({
  id, taskId, name, variant, instruction, reference = null, keySequence = [], startRoute = P08_HAND_19,
  stopEvents = [APP_EVENT.SHARE_PAGE_LEFT], timeLimitSeconds = null, expected, isInPaths = false,
}) {
  return {
    id,
    taskId,
    name,
    variant,
    instruction,
    reference,
    keySequence,
    situationId: SITUATION_ID.IN_PROGRESS,
    startChanges: [],
    startRoute,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents: SHARE_EVENTS,
    stopEvents,
    timeLimitSeconds,
    expected,
    isInPaths,
  };
}

/** A test task of P05 or of the calibration bar: it starts on P06, and the time starts at the first tap. */
function tableTask({ id, taskId, name, variant, instruction, situationId, startChanges = [], endEvents, expected, isInPaths = false }) {
  return {
    id,
    taskId,
    name,
    variant,
    instruction,
    reference: null,
    keySequence: [],
    situationId,
    startChanges,
    startRoute: P06,
    conditions: {},
    timerStart: TIMER_START.FIRST_ACTION,
    startEvents: [],
    endEvents,
    stopEvents: [APP_EVENT.TABLE_PAGE_LEFT],
    timeLimitSeconds: null,
    expected,
    isInPaths,
  };
}

function t09Task(exampleId, variant, situation, reference, keySequence, isInPaths) {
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
    startEvents: [],
    endEvents: [APP_EVENT.HAND_SAVED, APP_EVENT.ONE_TAP_RECORDED],
    stopEvents: [APP_EVENT.HAND_INPUT_LEFT],
    timeLimitSeconds: TIME_LIMIT_SECONDS,
    expected: { type: APP_EVENT.HAND_SAVED, text: reference },
    isInPaths,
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
 * Gives the test tasks of a set: the tasks of each PRD task of the set that
 * are in the paths, in the order of the set. The set "All tasks" gives all
 * test tasks, ordered by the number of the PRD task ID.
 * @param {object} set - the test set
 * @param {object[]} [tasks] - the test tasks
 * @returns {object[]} the test tasks that the prototype has
 */
export function testTasksOfSet(set, tasks = TEST_TASKS) {
  if (set.taskIds === null) {
    return [...tasks].sort((first, second) => sortRank(first.taskId) - sortRank(second.taskId) || taskNumber(first.taskId) - taskNumber(second.taskId));
  }
  return set.taskIds.flatMap((taskId) => tasks.filter((task) => isPathTaskOf(task, taskId)));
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
  return set.taskIds.every((taskId) => tasks.some((task) => isPathTaskOf(task, taskId)));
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
  return TIMING_NOTES[task.timerStart];
}

/** A task of a path has the PRD task ID of the path. A task with isInPaths = false is only in "All tasks". */
function isPathTaskOf(task, taskId) {
  return task.taskId === taskId && task.isInPaths !== false;
}

/**
 * The place of a group of tasks in "All tasks": the PRD tasks T01 to T17 first, then the tasks with an ID of the
 * prototype, for example "T08-cards" or "M2-10-sheet" (card POKER-36).
 */
function sortRank(taskId) {
  return PRD_TASK_ID_PATTERN.test(taskId) ? 0 : 1;
}

/**
 * The number of the PRD task, also for an ID of the prototype: "T08-cards" gives 8. A function ID of
 * the prototype gives the number of its module: "M2-10-sheet" gives 2, so it is the first task with an
 * ID of the prototype.
 */
function taskNumber(taskId) {
  return Number(/\d+/.exec(taskId)[0]);
}
