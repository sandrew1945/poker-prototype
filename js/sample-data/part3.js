/**
 * The sample data of "Poker PRD Part 3 - AI Review, Friends, and Export".
 *
 * Source: the section "Sample data of Part 3" of the card POKER-22 and its file
 * "POKER-22-draft-details.txt". These data add to the data of Part 1 and Part 2.
 * The cards for the pages P11 to P19 add the other data of their pages.
 */

export const PART3 = {
  friends: [
    { nickname: 'Mika', lastMessage: 'I like the turn bet. Why no bet on the river?', time: '16:20', unread: 2 },
    { nickname: 'Leo88', lastMessage: 'You: Hand #15 · UTG · L4', time: '15:50', unread: 0 },
    { nickname: 'Ana_R', lastMessage: 'See you at the break', time: '15:05', unread: 0, isMuted: true },
    { nickname: 'TomK', lastMessage: 'Good luck today', time: 'Nov 27', unread: 0 },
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
