/**
 * The sample data of "Poker PRD Part 3 - AI Review, Friends, and Export".
 *
 * Source: the section "Sample data of Part 3" of the card POKER-22 and its file
 * "POKER-22-draft-details.txt". These data add to the data of Part 1 and Part 2.
 * The cards for the pages P11 to P19 add the other data of their pages.
 *
 * The AI results (cards POKER-33 and POKER-65) are the texts of the drafts of
 * P11, P12, P18, and P19 (POKER-22 and POKER-63). They are examples, not
 * output of an AI model. The prototype has no AI service.
 *
 * A text names a hand by its internal number, for example "#19". The pages
 * write the display number of now in its place (hand-numbers.js).
 */
import { SAMPLE_REF } from './sample-refs.js';

/** The blinds of a Level of the sample structure (Ante = BB). */
function blinds(smallBlind, bigBlind) {
  return { smallBlind, bigBlind, ante: bigBlind };
}

/**
 * The AI summary of the full tournament (P18-M) and the post-tournament message (P19-K) of the ended tournament
 * "2026-11-28 MTT NLH" (drafts P18-tournament-review-v2-5 and P19-result-card-v2-4). The texts are examples of the
 * drafts with no change. The conditions of a result come from the data (M6-04-R7, M6-07-R7).
 */
const POST_TOURNAMENT_TEXTS = {
  summary: {
    generatedAt: '23:41',
    stages: [
      {
        title: 'Before registration closed',
        line: 'L1 to L4 - 20,000 (200BB) to 18,400 (61BB)',
        text: '2 recorded hands: #7 and #13. No clear problem. The depth went down, because the blinds went up.',
      },
      {
        title: 'After registration closed, before ITM',
        line: 'L5 to L14 - 18,400 (61BB) to 150,000 (25BB)',
        text:
          '#19 (L5, CO): two bets with top pair got calls, and you won. #59 (L12, BB) and #68 (L14, SB): you called large ' +
          'river bets with one pair and lost 7BB and 6.3BB.',
      },
      {
        title: 'After ITM',
        line: 'L14 to L18 - 150,000 (25BB) to 0, highest 612,000 (51BB)',
        text:
          '#81 (L17, CO): all-in with A♣K♣, and you won. #85 (L18, BB): a third call of a large river bet lost 3BB. ' +
          '#87 (L18, HJ): all-in with A♦J♦ and 19BB. This is a usual all-in at this depth.',
      },
    ],
    repeatedProblem: 'Calls of large river bets with one pair: #59, #68, and #85. These calls usually lose.',
    nextTournament: 'Before you call a large river bet, think about the hands that usually make this bet.',
    limits: ['Hands with no record are not in the analysis.', 'Coverage 37%. 10 hands have missing items.'],
  },
  message: {
    generatedAt: '23:44',
    /** The sentences after the result: the App writes the result only if it is known (post-message.js). */
    sentences: [
      '412 entries, 9 h 20 min of play.',
      'The stack went from 20,000 (200BB) to a peak of 612,000 (51BB).',
      '#81: an all-in with A♣K♣ won 24.8BB.',
      'To improve: #68, a call of a large river bet with JJ, lost 6.3BB.',
    ],
    /** The message of P19-M after the changes of the player: a sentence is gone, and "Thanks to all." is new. */
    editedText:
      'Final table today. 412 entries, 9 h 20 min of play. The stack went from 20,000 (200BB) to a peak of 612,000 (51BB). ' +
      '#81: an all-in with A♣K♣ won 24.8BB. Thanks to all.',
  },
};

/**
 * Two ended tournaments of the list of P02 with the values of the drafts (POKER-22, "Sample data of Part 3"). The
 * prototype has no records for them (sample-data/part1.js). The tool "State list" gives them these records for the
 * states of their drafts (state-list-post.js).
 * - "2026-11-20 MTT NLH" (P18-O, P19-H): 17 hands that are not recorded, no chip snapshot, no clock sync.
 * - "Main Event Day 1" (P19-C): entries unknown, registration close unknown, ITM at 20:15. The Levels after L10, the
 *   records, and the snapshots are examples that give the values of the draft.
 */
const OTHER_ENDED_TOURNAMENTS = {
  noHands: {
    name: '2026-11-20 MTT NLH',
    startTime: '13:00',
    endTime: '15:05',
    handCount: 17,
  },
  mainEvent: {
    name: 'Main Event Day 1',
    startTime: '12:00',
    endTime: '22:40',
    startChips: 30000,
    /**
     * L1 to L19 of 30 minutes, with a break of 15 minutes after L6 and after L12 (examples). L14 has 70 minutes, so
     * that the times of the snapshots and of the key hands agree with their Levels.
     */
    levels: [
      blinds(50, 100), blinds(100, 200), blinds(150, 300), blinds(200, 400), blinds(300, 600), blinds(400, 800),
      blinds(500, 1000), blinds(600, 1200), blinds(800, 1600), blinds(1000, 2000), blinds(1500, 3000), blinds(2000, 4000),
      blinds(3000, 6000), blinds(4000, 8000), blinds(5000, 10000), blinds(6000, 12000), blinds(7000, 14000),
      blinds(7500, 15000), blinds(10000, 20000),
    ],
    longLevel: { levelId: 'L14', minutes: 70 },
    breakAfterLevelIds: ['L6', 'L12'],
    itmAt: '20:15',
    itmLevelId: 'L15',
    handCount: 90,
    recorded: 21,
    chipSnapshots: [
      { time: '12:00', levelId: 'L1', chips: 30000, isStartingChips: true },
      { time: '15:40', levelId: 'L7', chips: 62000 },
      { time: '18:10', levelId: 'L12', chips: 150000 },
      { time: '20:05', levelId: 'L14', chips: 264000 },
      { time: '21:55', levelId: 'L18', chips: 845000 },
      { time: '22:30', levelId: 'L19', chips: 180000 },
    ],
    keyHands: [
      { recordId: 81, time: '22:35', position: 'BTN', text: 'K♠K♥ ai', net: -180000, sampleRef: SAMPLE_REF.MAIN_EVENT_HAND_81 },
      { recordId: 77, time: '22:05', position: 'CO', text: 'A♦Q♦ ai', net: 325000, sampleRef: SAMPLE_REF.MAIN_EVENT_HAND_77 },
      { recordId: 52, time: '18:45', position: 'BB', text: '99', tags: ['keyHand'] },
    ],
  },
};

/** The line of a stage review that each sample has (M6-02-R8). */
const NO_RECORD_LIMIT = 'Hands with no record are not in the analysis.';

/**
 * The AI hand reviews of the drafts (M6-01). A sample applies to the record with the same internal number and text.
 * Each item of "Problems and directions" has the street and the action (label) and the text.
 */
const HAND_REVIEWS = [
  {
    recordId: 19,
    text: 'A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣',
    generatedAt: '16:20',
    conclusion: 'A sound hand. The river check is the one spot to think about again.',
    items: [
      {
        label: 'River - Check',
        text:
          'BTN called on the flop and on the turn. That line usually shows a king or a draw. With top pair and an ace ' +
          'kicker, a small bet usually gets a call from a weaker king.',
      },
      {
        label: 'Pre-flop - Raise to 1,000',
        text: 'CO with 46BB at 200/400/400: AKo is usually an open raise. 2.5BB is a usual size at this depth.',
      },
      { label: 'Flop - Bet 1,200', text: '1,200 into a pot of 3,000 is a usual size on a dry K-7-2 board.' },
    ],
    conditions: ['L5 - 200/400/400 - CO - 9 players - Hero 18,400 (46BB)', 'From the record: BTN called 3 times and showed K♣Q♣.'],
    limits: ['The stack and the playing style of BTN are not in the record.', 'The review uses this hand only.'],
  },
  {
    recordId: 26,
    text: 'AKo r2bb BB c / K72 b1k BB f',
    generatedAt: '16:17',
    conclusion: 'A sound hand. You won it with one bet on the flop.',
    items: [
      {
        label: 'Pre-flop - Raise to 800',
        text:
          'SB with 58BB at 200/400/400: AKo is usually a raise against the BB. From the SB, a size larger than 2BB is ' +
          'usual, because you act first on each later street.',
      },
      {
        label: 'Flop - Bet 1,000',
        text: '1,000 into a pot of 2,000 with top pair is a usual size on K-7-2. The BB folded.',
      },
    ],
    conditions: ['L5 - 200/400/400 - SB - 9 players - Hero 23,200 (58BB)', 'From the record: BB called 800 and folded on the flop.'],
    limits: ['The suits are unknown (AKo, K72).', 'The stack of the BB is not in the record.', 'The review uses this hand only.'],
  },
  // Hand 28 of the test task "T12 with missing information" (M6-01-A3, A17), after the player added the result.
  {
    recordId: 28,
    text: 'AKo r2.5bb BB c',
    generatedAt: '16:18',
    conclusion: 'No clear problem in the part that you recorded.',
    items: [
      {
        label: 'Pre-flop - Raise to 1,000',
        text: 'CO with 61BB at 200/400/400: AKo is usually an open raise. 2.5BB is a usual size at this depth.',
      },
    ],
    conditions: ['L5 - 200/400/400 - CO - 9 players - Hero 24,400 (61BB)', 'From the record: BB called 1,000.'],
    limits: [
      'The suits are unknown (AKo).',
      'No record after the pre-flop.',
      'The stack of the BB is not in the record.',
      'The review uses this hand only.',
    ],
  },
];

/**
 * The AI parts of the stage reviews of the drafts (M6-02, M6-03): the summary, the advice with its basis, and the
 * limits. A sample applies to the stage with the same start time and the same Levels ("key": "from|Levels").
 */
const STAGE_REVIEW_TEXTS = [
  {
    key: '14:00|L1 to L3',
    summary: [
      'Chips went from 20,000 (200BB) to 21,500 (143BB) at the snapshot of 14:58.',
      '2 recorded hands: #7 (BB, fold) and #13 (JJ, you won 4BB). No clear problem in these hands.',
    ],
    advice: [
      {
        text: 'At 72BB there is no pressure from the blinds. Usually you can wait for good positions.',
        basis: 'Basis: balance 21,700 - L4 150/300/300',
      },
    ],
    limits: [NO_RECORD_LIMIT, 'Small sample: 2 hands.'],
  },
  {
    key: '15:30|L4 to L5',
    summary: [
      'Chips went from 18,400 (61BB) to 24,400 (61BB). The depth in BB stayed the same, because the blinds went up.',
      '#19: top pair, two bets got calls, and you won 15.5BB.',
      '#21, #23: two opens folded to a re-raise of the BB.',
      '#20 and #22 are Drafts. Their results are not known.',
    ],
    advice: [
      {
        text: 'At 41BB in L6, plan your answer to a re-raise before you open.',
        basis: 'Basis: #21 and #23 (folds to a re-raise) - 24,400 = 41BB',
      },
      {
        text: 'The ante of 600 makes each pot larger. Opens from late position are usually worth more.',
        basis: 'Basis: L6 300/600/600 - #19 (open from CO)',
      },
    ],
    limits: [
      NO_RECORD_LIMIT,
      'Small sample: 7 hands. #20 and #22 have missing items.',
      'The stacks of the opponents are not in the record.',
    ],
  },
  // The review of 16:14, when hand 26 waits for its parse (P12-Q): the balance is the last confirmed balance.
  {
    key: '15:30|L4 to L5|pending',
    summary: [
      'Chips went from 18,400 (61BB) to 23,200 (58BB) after #25.',
      '#19: top pair, two bets got calls, and you won 15.5BB.',
      '#21, #23: two opens folded to a re-raise of the BB.',
      '#20 and #22 are Drafts. Their results are not known.',
    ],
    advice: [
      {
        text: 'At 39BB in L6, plan your answer to a re-raise before you open.',
        basis: 'Basis: #21 and #23 (folds to a re-raise) - 23,200 = 39BB',
      },
      {
        text: 'The ante of 600 makes each pot larger. Opens from late position are usually worth more.',
        basis: 'Basis: L6 300/600/600 - #19 (open from CO)',
      },
    ],
    limits: [
      NO_RECORD_LIMIT,
      'Small sample: 7 hands. #20 and #22 have missing items.',
      'The stacks of the opponents are not in the record.',
    ],
  },
  // The review at the break after L6 (the test task T13). The drafts of POKER-63 have no break: the Developer of
  // POKER-65 changed the numbers of the text above for L6 and L7.
  {
    key: '15:30|L4 to L6',
    summary: [
      'Chips went from 18,400 (61BB) to 24,400 (41BB). The depth in BB went down, because the blinds went up.',
      '#19: top pair, two bets got calls, and you won 15.5BB.',
      '#21, #23: two opens folded to a re-raise of the BB.',
      '#20 and #22 are Drafts. Their results are not known.',
    ],
    advice: [
      {
        text: 'At 31BB in L7, decide before you open if you can call an all-in.',
        basis: 'Basis: #21 and #23 (folds to a re-raise) - 24,400 = 31BB at L7',
      },
      {
        text: 'The ante of 800 makes each pot larger. Opens from late position are usually worth more.',
        basis: 'Basis: L7 400/800/800 - #19 (open from CO)',
      },
    ],
    limits: [
      NO_RECORD_LIMIT,
      'Small sample: 7 hands. The last snapshot is from 16:08.',
      'The stacks of the opponents are not in the record.',
    ],
  },
  {
    key: '18:45|L10',
    summary: [
      'No chip snapshot in L10. The last count is 41,000 (26BB) from 18:20.',
      '2 recorded hands in L10: #48 and #50. No clear problem in these hands.',
    ],
    advice: [
      {
        text: 'At about 26BB, a re-raise usually commits a large part of the stack. Plan the hand before you open.',
        basis: 'Basis: snapshot 18:20 (before this stage) - #50',
      },
    ],
    limits: [NO_RECORD_LIMIT, 'Small sample: 2 hands. The chip count is from 18:20.', 'The next Level is unknown.'],
  },
];

/** The internal numbers of the sample records from #1 to a hand: the records that a saved review used. */
function recordIdsTo(lastRecordId) {
  return Array.from({ length: lastRecordId }, (_, index) => index + 1);
}

/**
 * A stage of a saved review (stage-data.js): the kind, the Level, the clock times, and the bounds by the order of
 * the records and of the snapshots. A bound that the drafts do not need is null.
 */
function stage({ kind, levelId = null, from, to, fromRecordId = null, toRecordId = null, fromSnapshot = null, toSnapshot = null }) {
  return { kind, levelId, from, to, fromRecordId, toRecordId, fromSnapshot, toSnapshot };
}

/** The balance of a saved review (stageBalanceOf in stage-data.js). A pending balance has the hands that wait. */
function balance(chips, bigBlind, confirmedAfterId, pendingIds = []) {
  return { chips, bigBlind, isPending: pendingIds.length > 0, confirmedAfterId, pendingIds };
}

/** The content of a saved stage review: the AI part of its sample. */
function sampleContent(key) {
  const { summary, advice, limits } = STAGE_REVIEW_TEXTS.find((candidate) => candidate.key === key);
  return { summary, advice, limits };
}

/**
 * The saved stage reviews of the drafts (M6-02-R15): the first review at 15:30 for L1 to L3 (P18-P), the second
 * review at 16:17 for L4 to L5 (P12-O), the same review at 16:14 with the pending hand 26 (P12-Q), and the review of
 * L10 at 19:17 (P12-L). A saved review keeps the values of the time of its generation: the balance (M6-02-R3), the next
 * Level (M6-03-R3), the last snapshot (M6-03-R9), the conditions (M6-02-R8), and the records and snapshots that it used
 * ("basis", for "New data", M6-02-R12).
 */
const SAVED_STAGE_REVIEWS = {
  first: {
    id: 'review-1',
    stage: stage({ kind: 'sinceLastReview', from: '14:00', to: '15:30', toRecordId: 18, toSnapshot: 2 }),
    levelsText: 'L1 to L3',
    generatedAt: '15:30',
    itemKey: 'L3',
    basis: { recordIds: recordIdsTo(18), lastRecordId: 18, pendingIds: [], snapshotCount: 2 },
    balance: balance(21700, 200, 18),
    nextLevel: { levelId: 'L4', blinds: blinds(150, 300) },
    lastSnapshot: { time: '14:58', chips: 21500, bigBlind: 150 },
    stageSnapshotCount: 2,
    conditions: ['18 hands - 2 recorded - 0 Drafts - 2 chip snapshots', 'Balance 21,700 (109BB)'],
    content: sampleContent('14:00|L1 to L3'),
    rating: 'useful',
  },
  second: {
    id: 'review-2',
    stage: stage({ kind: 'sinceLastReview', from: '15:30', to: '16:17', fromRecordId: 18, toRecordId: 27, fromSnapshot: 2, toSnapshot: 4 }),
    levelsText: 'L4 to L5',
    generatedAt: '16:17',
    itemKey: 'L5',
    basis: { recordIds: recordIdsTo(27), lastRecordId: 27, pendingIds: [], snapshotCount: 4 },
    balance: balance(24400, 400, 27),
    nextLevel: { levelId: 'L6', blinds: blinds(300, 600) },
    lastSnapshot: { time: '16:08', chips: 24000, bigBlind: 400 },
    stageSnapshotCount: 2,
    conditions: ['9 hands - 7 recorded - 2 Drafts - 2 chip snapshots', 'Balance 24,400 (61BB) - 148 players left (synced 15:58)'],
    content: sampleContent('15:30|L4 to L5'),
    rating: null,
  },
  secondWithPendingHand: {
    id: 'review-2',
    stage: stage({ kind: 'sinceLastReview', from: '15:30', to: '16:14', fromRecordId: 18, toRecordId: 26, fromSnapshot: 2, toSnapshot: 4 }),
    levelsText: 'L4 to L5',
    generatedAt: '16:14',
    itemKey: 'L5',
    basis: { recordIds: recordIdsTo(26), lastRecordId: 26, pendingIds: [26], snapshotCount: 4 },
    balance: balance(23200, 400, 25, [26]),
    nextLevel: { levelId: 'L6', blinds: blinds(300, 600) },
    lastSnapshot: { time: '16:08', chips: 24000, bigBlind: 400 },
    stageSnapshotCount: 2,
    conditions: ['8 hands - 7 recorded - 2 Drafts - 2 chip snapshots', 'Last confirmed 23,200 (58BB), after #25 - 1 hand pending'],
    content: sampleContent('15:30|L4 to L5|pending'),
    rating: null,
  },
  levelTen: {
    id: 'review-3',
    stage: stage({ kind: 'level', levelId: 'L10', from: '18:45', to: '19:15' }),
    levelsText: 'L10',
    generatedAt: '19:17',
    itemKey: 'L10',
    basis: { recordIds: recordIdsTo(52), lastRecordId: 52, pendingIds: [45, 48, 50, 52], snapshotCount: 6 },
    balance: balance(41000, 1600, 44, [45, 48, 50, 52]),
    nextLevel: null,
    lastSnapshot: { time: '18:20', chips: 41000, bigBlind: 1600 },
    stageSnapshotCount: 0,
    conditions: ['4 hands - 2 recorded - 0 Drafts - 0 chip snapshots in this stage', 'Last confirmed 41,000 (26BB), after #44 - 4 hands pending'],
    content: sampleContent('18:45|L10'),
    rating: null,
  },
};

export const PART3 = {
  /**
   * The friends of the player, the newest chat first (P13-A, M7-01-R9). The last message of each friend comes from
   * the chat (sample-data/social.js). "unread" is the number of unread messages, and "isMuted" is "Mute messages".
   */
  friends: [
    { nickname: 'Mika', unread: 2, isMuted: false },
    { nickname: 'Leo88', unread: 0, isMuted: false },
    { nickname: 'Ana_R', unread: 0, isMuted: true },
    { nickname: 'TomK', unread: 0, isMuted: false },
  ],
  friendRequests: ['RiverKid'],
  blockedPlayers: ['Dan77'],
  friendSearch: { notFriend: 'Nina_P', noResult: 'Nina', ownNickname: 'Jay', alreadyFriend: 'Leo88' },
  handCardStage: { syncedAt: '15:58', playersLeft: 148, entries: 412, placesPaid: 54, averageStack: 31200 },
  milestones: {
    registrationClosedAt: '16:00',
    registrationClosedAfterLevelId: 'L4',
    breakEndsAt: '17:15',
    itmAt: '21:10',
    itmLevelId: 'L14',
  },
  /** The newest record of the test task "T12 with missing information": only the result is missing (M6-01-A17). */
  handWithMissingResult: { recordId: 28, time: '16:17', levelId: 'L5', position: 'CO', text: 'AKo r2.5bb BB c', isDraft: true },
  stageReviews: [
    { time: '15:30', fromLevelId: 'L1', toLevelId: 'L3' },
    { time: '16:17', fromLevelId: 'L4', toLevelId: 'L5' },
  ],
  /** The AI results of P11 and P12 (card POKER-33). */
  aiReviews: {
    hands: HAND_REVIEWS,
    stageTexts: STAGE_REVIEW_TEXTS,
    savedStageReviews: SAVED_STAGE_REVIEWS,
  },
  /**
   * The clock syncs of the samples (M2-02-R12): 15:58 before hand 19 (P12-C), and 21:12 after ITM (P12-E).
   * "time" is the clock time of the sync, and "bigBlind" is the BB of its Level.
   */
  clockSyncs: {
    beforeHand19: { time: '15:58', playersLeft: 148, entries: 412, placesPaid: 54, averageStack: 31200, bigBlind: 300 },
    afterItm: { time: '21:12', playersLeft: 52, entries: 412, placesPaid: 54, averageStack: 158500, bigBlind: 6000 },
  },
  /** The player added these Levels after the structure ended at L10. Ante = BB. */
  levelsAfterL10: [
    { id: 'L11', smallBlind: 1000, bigBlind: 2000, ante: 2000 },
    { id: 'L12', smallBlind: 1500, bigBlind: 3000, ante: 3000 },
    { id: 'L13', smallBlind: 2000, bigBlind: 4000, ante: 4000 },
    { id: 'L14', smallBlind: 3000, bigBlind: 6000, ante: 6000 },
    { id: 'L15', smallBlind: 4000, bigBlind: 8000, ante: 8000 },
    { id: 'L16', smallBlind: 5000, bigBlind: 10000, ante: 10000 },
    { id: 'L17', smallBlind: 6000, bigBlind: 12000, ante: 12000 },
    { id: 'L18', smallBlind: 8000, bigBlind: 16000, ante: 16000 },
  ],
  endedTournament: {
    startTime: '14:00',
    endTime: '23:20',
    durationText: '9 h 20 min',
    breakAfterLevelIds: ['L6', 'L12'],
    result: 'Final table',
    lastClockSync: { time: '23:02', playersLeft: 9, averageStack: 915556, bigBlind: 16000 },
    /** The counts of the card POKER-63. The App calculates them; the tests compare. */
    records: {
      all: 87,
      recorded: 32,
      notRecorded: 55,
      toComplete: 10,
      complete: 22,
      coveragePercent: 37,
      completenessPercent: 69,
    },
    unexplained: { total: -38400, intervals: 11, largest: { from: '22:40', to: '23:05', chips: -22000 } },
    chipSnapshots: [
      { time: '14:00', levelId: 'L1', chips: 20000, isStartingChips: true },
      { time: '14:58', levelId: 'L2', chips: 21500 },
      { time: '15:31', levelId: 'L4', chips: 18400 },
      { time: '16:08', levelId: 'L5', chips: 24000 },
      { time: '17:20', levelId: 'L7', chips: 26400 },
      { time: '18:20', levelId: 'L9', chips: 41000 },
      { time: '19:20', levelId: 'L11', chips: 78000 },
      { time: '20:35', levelId: 'L13', chips: 180000 },
      { time: '21:05', levelId: 'L14', chips: 150000 },
      { time: '22:10', levelId: 'L16', chips: 380000 },
      { time: '22:40', levelId: 'L17', chips: 612000 },
      { time: '23:05', levelId: 'L18', chips: 310000 },
    ],
    /**
     * The hands #28 to #87 that Part 3 names: the notable hands and the other hands of the AI summary. Their values
     * replace the values that the prototype makes. The texts of #59 and #85 are examples of the Developer. The nets are
     * in standard-records.js.
     */
    namedHands: [
      { recordId: 59, levelId: 'L12', position: 'BB', text: 'AJo BTN r c / J72 x BTN b c / 5♦ x x / K♠ x BTN b c / BTN AK' },
      { recordId: 68, time: '21:02', levelId: 'L14', position: 'SB', text: 'JJ', tags: ['keyHand'] },
      { recordId: 81, time: '22:36', levelId: 'L17', position: 'CO', text: 'A♣K♣ ai', tags: ['turningPoint'] },
      // The AI summary says: "a third call of a large river bet" (card POKER-63). Thus the text has no all-in.
      { recordId: 85, levelId: 'L18', position: 'BB', text: 'Q9o BTN r c / 9♣5♦2♥ x BTN b c / K♠ x x / 3♦ x BTN b c / BTN AK' },
      { recordId: 87, time: '23:18', levelId: 'L18', position: 'HJ', text: 'A♦J♦ ai' },
    ],
    aiResults: { tournamentSummaryAt: '23:41', messageAt: '23:44' },
  },
  /** The AI results of P18 and P19 (card POKER-36): the texts of the drafts with no change. */
  postTournament: POST_TOURNAMENT_TEXTS,
  /** The other ended tournaments of the drafts P18-O, P19-H, and P19-C (card POKER-36). */
  otherEndedTournaments: OTHER_ENDED_TOURNAMENTS,
};
