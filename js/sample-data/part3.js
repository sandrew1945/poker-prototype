/**
 * The sample data of "Poker PRD Part 3 - AI Review, Friends, and Export".
 *
 * Source: the section "Sample data of Part 3" of the card POKER-22 and its file
 * "POKER-22-draft-details.txt". These data add to the data of Part 1 and Part 2.
 * The cards for the pages P11 to P19 add the other data of their pages.
 *
 * The AI results (card POKER-33) are the texts of the drafts P11-ai-hand-review-v2-1
 * to -4 and P12-stage-review-v2-1 to -4 with no change. They are examples, not
 * output of an AI model. The prototype has no AI service.
 */

/** The blinds of a Level of the sample structure (Ante = BB). */
function blinds(smallBlind, bigBlind) {
  return { smallBlind, bigBlind, ante: bigBlind };
}

/** The line of a stage review that each sample has (M6-02-R8). */
const NO_RECORD_LIMIT = 'Hands with no record are not in the analysis.';

/**
 * The AI hand reviews of the drafts (M6-01). A sample applies to the record with the same hand number and text.
 * Each item of "Problems and directions" has the street and the action (label) and the text.
 */
const HAND_REVIEWS = [
  {
    handNumber: 19,
    text: 'A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣',
    generatedAt: '16:20',
    conclusion: 'A sound hand. The river check is the one spot to think about again.',
    items: [
      {
        label: 'River · Check',
        text:
          'BTN called on the flop and on the turn. That line usually shows a king or a draw. With top pair and an ace ' +
          'kicker, a small bet usually gets a call from a weaker king.',
      },
      {
        label: 'Pre-flop · Raise to 1,000',
        text: 'CO with 46BB at 200/400/400: AKo is usually an open raise. 2.5BB is a usual size at this depth.',
      },
      { label: 'Flop · Bet 1,200', text: '1,200 into a pot of 3,000 is a usual size on a dry K-7-2 board.' },
    ],
    conditions: ['L5 · 200/400/400 · CO · 9 players · Hero 18,400 (46BB)', 'From the record: BTN called 3 times and showed K♣Q♣.'],
    limits: ['The stack and the playing style of BTN are not in the record.', 'The review uses this hand only.'],
  },
  {
    handNumber: 26,
    text: 'AKo r2.5bb BB c',
    generatedAt: '16:21',
    conclusion: 'No clear problem in the part that you recorded.',
    items: [
      {
        label: 'Pre-flop · Raise to 1,000',
        text:
          'SB with 60BB at 200/400/400: AKo is usually a raise against the BB. From the SB, a size larger than 2.5BB ' +
          'is usual, because the BB acts after you on each street.',
      },
    ],
    conditions: ['L5 · 200/400/400 · SB · 9 players · Hero 24,000 (60BB)', 'From the record: BB called 1,000.'],
    limits: [
      'The suits are unknown (AKo).',
      'No record after the flop. The result is unknown.',
      'This hand is a Draft.',
      'The stack of BB is not in the record.',
    ],
  },
];

/**
 * The AI parts of the stage reviews of the drafts (M6-02, M6-03): the summary, the advice with its basis, and the
 * limits. A sample applies to the stage with the same start time and the same Levels ("key": "from|Levels").
 */
const STAGE_REVIEW_TEXTS = [
  {
    key: '14:00|L1–L3',
    summary: [
      'Chips went from 20,000 (200BB) to 21,500 (143BB).',
      '2 hands with content: #7 (BB, checked to the river) and #12. No clear problem in these hands.',
    ],
    advice: [
      {
        text: 'At 72BB there is no pressure from the blinds. Usually you can wait for good positions.',
        basis: 'Basis: snapshot 14:58 · L4 150/300/300',
      },
    ],
    limits: [NO_RECORD_LIMIT, 'Small sample: 2 hands.'],
  },
  {
    key: '15:30|L4–L6',
    summary: [
      'Chips went from 18,400 (61BB) to 24,000 (60BB). The depth in BB stayed the same, because the blinds went up.',
      '#19: top pair, two bets got calls, and you won the pot.',
      '#21: the open from LJ folded to a re-raise of the BB.',
      '#22 (QQ all-in) and 2 more hands are Drafts.',
    ],
    advice: [
      {
        text: 'At 30BB in L7, decide before you open if you can call an all-in.',
        basis: 'Basis: #21 (fold to a re-raise) · 24,000 = 30BB at L7',
      },
      {
        text: 'The ante of 800 makes each pot larger. Opens from late position are usually worth more.',
        basis: 'Basis: L7 400/800/800 · #19 (open from CO)',
      },
    ],
    limits: [
      NO_RECORD_LIMIT,
      'Small sample: 6 hands. The last snapshot is from 16:02.',
      'The stacks of the opponents are not in the record.',
    ],
  },
  {
    key: '18:45|L10',
    summary: [
      'No chip snapshot in L10. The last count is 41,000 (26BB) from 18:20.',
      '2 hands with content in L10: #47 (fold on the BTN) and #49 (open from CO, all fold).',
    ],
    advice: [
      {
        text: 'At about 26BB, a re-raise usually commits a large part of the stack. Plan the hand before you open.',
        basis: 'Basis: snapshot 18:20 (before this stage) · #49',
      },
    ],
    limits: [NO_RECORD_LIMIT, 'Small sample: 2 hands. The chip count is from 18:20.', 'The next Level is unknown.'],
  },
];

/**
 * A stage of a saved review (stage-data.js): the kind, the Level, the clock times, and the bounds by the order of
 * the records and of the snapshots. A bound that the drafts do not need is null.
 */
function stage({ kind, levelId = null, from, to, fromHand = null, toHand = null, fromSnapshot = null, toSnapshot = null }) {
  return { kind, levelId, from, to, fromHand, toHand, fromSnapshot, toSnapshot };
}

/** The content of a saved stage review: the AI part of its sample. */
function sampleContent(key) {
  const { summary, advice, limits } = STAGE_REVIEW_TEXTS.find((candidate) => candidate.key === key);
  return { summary, advice, limits };
}

/**
 * The saved stage reviews of the drafts (M6-02-R15): the first review at 15:30 for L1 to L3 (P12-K), the second
 * review at 17:06 for L4 to L6 (P12-B, P12-J), and the review of L10 at 19:17 (P12-L). A saved review keeps the
 * values of the time of its generation: the next Level and the chips (M6-03-R3), the last snapshot (M6-03-R9),
 * the conditions (M6-02-R8), and the records and snapshots that it used ("basis", for "New data", M6-02-R12).
 */
const SAVED_STAGE_REVIEWS = {
  first: {
    id: 'review-1',
    stage: stage({ kind: 'sinceLastReview', from: '14:00', to: '15:30', toHand: 13, toSnapshot: 2 }),
    levelsText: 'L1–L3',
    generatedAt: '15:30',
    itemKey: 'L3',
    basis: { lastHandNumber: 13, lastRecordHandNumber: 13, snapshotCount: 2 },
    nextLevel: { levelId: 'L4', blinds: blinds(150, 300), chips: 21500 },
    lastSnapshot: { time: '14:58', chips: 21500, bigBlind: 150 },
    stageSnapshotCount: 2,
    conditions: ['13 records · 2 hands with content · 0 Drafts', '2 chip snapshots'],
    content: sampleContent('14:00|L1–L3'),
    rating: 'useful',
  },
  second: {
    id: 'review-2',
    stage: stage({ kind: 'sinceLastReview', from: '15:30', to: '17:06', fromHand: 13, toHand: 27, fromSnapshot: 2, toSnapshot: 4 }),
    levelsText: 'L4–L6',
    generatedAt: '17:06',
    itemKey: 'break:L6',
    basis: { lastHandNumber: 27, lastRecordHandNumber: 27, snapshotCount: 4 },
    nextLevel: { levelId: 'L7', blinds: blinds(400, 800), chips: 24000 },
    lastSnapshot: { time: '16:02', chips: 24000, bigBlind: 400 },
    stageSnapshotCount: 2,
    conditions: ['14 records · 6 hands with content · 3 Drafts', '2 chip snapshots · 148 players left (synced 15:58)'],
    content: sampleContent('15:30|L4–L6'),
    rating: null,
  },
  levelTen: {
    id: 'review-3',
    stage: stage({ kind: 'level', levelId: 'L10', from: '18:45', to: '19:15' }),
    levelsText: 'L10',
    generatedAt: '19:17',
    itemKey: 'L10',
    basis: { lastHandNumber: 52, lastRecordHandNumber: 52, snapshotCount: 6 },
    nextLevel: null,
    lastSnapshot: { time: '18:20', chips: 41000, bigBlind: 1600 },
    stageSnapshotCount: 0,
    conditions: ['6 records · 2 hands with content · 0 Drafts', '0 chip snapshots in this stage'],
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
  /** The newest record for the question "Is this hand over?" (P11-C, M6-01-A15). */
  handOverQuestion: { handNumber: 28, time: '16:17', levelId: 'L5', position: 'CO', text: 'AKo r2.5bb BB c', isDraft: true },
  stageReviews: [
    { time: '15:30', fromLevelId: 'L1', toLevelId: 'L3' },
    { time: '17:06', fromLevelId: 'L4', toLevelId: 'L6' },
  ],
  /** The AI results of P11 and P12 (card POKER-33). */
  aiReviews: {
    hands: HAND_REVIEWS,
    stageTexts: STAGE_REVIEW_TEXTS,
    savedStageReviews: SAVED_STAGE_REVIEWS,
  },
  /**
   * The clock syncs of the samples (M2-02-R12): 15:58 before hand 19 (P12-C), and 21:12 after ITM (P12-E).
   * "time" is the clock time of the sync.
   */
  clockSyncs: {
    beforeHand19: { time: '15:58', playersLeft: 148, entries: 412, placesPaid: 54, averageStack: 31200 },
    afterItm: { time: '21:12', playersLeft: 52, entries: 412, placesPaid: 54, averageStack: 158500 },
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
    lastClockSync: { time: '23:02', playersLeft: 9, averageStack: 915556 },
    records: {
      lastHandNumber: 102,
      recorded: 87,
      skipped: 15,
      coveragePercent: 85,
      oneTapFolds: 55,
      handsWithContent: 32,
      handsWithNoMissingItems: 22,
      drafts: 10,
      completenessPercent: 69,
    },
    unexplained: { total: -38400, intervals: 11, largest: { from: '22:40', to: '23:05', chips: -22000 } },
    chipSnapshots: [
      { time: '14:00', levelId: 'L1', chips: 20000, isStartingChips: true },
      { time: '14:58', levelId: 'L2', chips: 21500 },
      { time: '15:31', levelId: 'L4', chips: 18400 },
      { time: '16:02', levelId: 'L5', chips: 24000 },
      { time: '17:20', levelId: 'L7', chips: 26400 },
      { time: '18:20', levelId: 'L9', chips: 41000 },
      { time: '19:20', levelId: 'L11', chips: 78000 },
      { time: '20:35', levelId: 'L13', chips: 180000 },
      { time: '21:05', levelId: 'L14', chips: 150000 },
      { time: '22:10', levelId: 'L16', chips: 380000 },
      { time: '22:40', levelId: 'L17', chips: 612000 },
      { time: '23:05', levelId: 'L18', chips: 310000 },
    ],
    keyHands: [
      { handNumber: 102, time: '23:18', levelId: 'L18', position: 'HJ', text: 'A♦J♦ ai', net: -310000 },
      { handNumber: 89, time: '22:36', levelId: 'L17', position: 'CO', text: 'A♣K♣ ai', net: 298000 },
      { handNumber: 71, time: '21:02', levelId: 'L14', position: 'SB', text: 'JJ', isImportant: true, net: -38000 },
      { handNumber: 44, time: '18:32', levelId: 'L9', position: 'BTN', text: 'A♥Q♥ ai', net: 43000 },
      { handNumber: 22, time: '16:05', levelId: 'L5', position: 'MP2', text: 'QQ ai', isImportant: true, isDraft: true, net: null },
    ],
    /**
     * Other hands that the AI summary names. Part 3 gives the Level, the
     * position, and the net. The texts are examples of the Developer.
     * Part 3 also names #7 and #12 for L1 to L3. The records have content in
     * #7 and #10 (see records.js).
     */
    otherSummaryHands: [
      {
        handNumber: 58,
        levelId: 'L12',
        position: 'BB',
        text: 'AJo BTN r c / J72 x BTN b c / 5♦ x x / K♠ x BTN b c / BTN AK',
        net: -21000,
      },
      { handNumber: 96, levelId: 'L18', position: 'BB', text: 'Q9o BTN ai c / 8♣5♦2♥ / K♠ / 3♦ / BTN A7', net: -48000 },
    ],
    aiResults: { tournamentSummaryAt: '23:41', messageAt: '23:44' },
  },
};
