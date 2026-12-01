/**
 * The sample data of "Poker PRD Part 2 - Hand Record and Chips".
 *
 * Source: the section "Sample data of Part 2" of the card POKER-21. These data
 * add to the data of Part 1. The numbers and the names are examples.
 */

export const PART2 = {
  records: {
    firstHandNumber: 1,
    lastHandNumber: 27,
    nextHandNumber: 28,
    recorded: 23,
    skipped: 4,
    drafts: 3,
    oneTapFolds: 15,
    handsWithContent: 8,
    handsWithNoMissingItems: 5,
    coveragePercent: 85,
    completenessPercent: 63,
  },
  /** The last records of the drafts, the newest first. */
  lastRecords: [
    { handNumber: 27, time: '16:15', position: 'BTN', kind: 'fold' },
    { handNumber: 26, time: '16:13', position: 'SB', kind: 'hand', text: 'AKo r2.5bb BB c', isDraft: true },
    { handNumber: 25, time: '16:11', position: 'BB', kind: 'skip' },
    { handNumber: 24, time: '16:09', position: 'UTG', kind: 'hand', text: '72o f' },
    { handNumber: 23, time: '16:07', position: 'MP1', kind: 'fold', isPositionToCalibrate: true },
    { handNumber: 22, time: '16:05', position: 'MP2', kind: 'hand', text: 'QQ ai', isDraft: true, isImportant: true },
    { handNumber: 21, time: '16:04', position: 'LJ', kind: 'hand', text: 'AQs r1k BB raise 3k f' },
    { handNumber: 20, time: '16:03', position: 'HJ', kind: 'hand', text: 'A? r BB c / K72', isDraft: true, isToParse: true },
  ],
  completeHand: {
    handNumber: 19,
    time: '16:01',
    position: 'CO',
    chips: 18400,
    text: 'A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣',
    result: 'Hero wins',
    net: 6200,
  },
  chipSnapshots: [
    { time: '14:00', levelId: 'L1', chips: 20000, isStartingChips: true },
    { time: '14:58', levelId: 'L2', chips: 21500 },
    { time: '15:31', levelId: 'L4', chips: 18400 },
    { time: '16:02', levelId: 'L5', chips: 24000 },
  ],
  newSnapshotExample: { chips: 21300 },
};
