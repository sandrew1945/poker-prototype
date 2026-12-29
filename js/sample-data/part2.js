/**
 * The sample data of "Poker PRD Part 2 - Hand Record and Chips".
 *
 * Source: the section "Sample data" of the card POKER-61. It replaces the sample data of POKER-21 (known point KP24 of
 * POKER-55). The records are in records.js. The numbers and the names are examples.
 */

export const PART2 = {
  /** The counts of the hands #1 to #27 (layout L8). The App calculates them; the tests compare. */
  records: {
    all: 27,
    recorded: 9,
    notRecorded: 18,
    toComplete: 2,
    complete: 7,
    coveragePercent: 33,
    completenessPercent: 78,
  },
  /** The balance after hand #27 (layout L13): 24,000 − 800 (#25) + 1,200 (#26). The App calculates it; the tests compare. */
  balance: { chips: 24400, bigBlinds: 61 },
  /** "afterRecordId" is the last hand before the snapshot. */
  chipSnapshots: [
    { time: '14:00', levelId: 'L1', chips: 20000, isStartingChips: true, afterRecordId: null },
    { time: '14:58', levelId: 'L2', chips: 21500, afterRecordId: 7 },
    { time: '15:31', levelId: 'L4', chips: 18400, afterRecordId: 18 },
    { time: '16:08', levelId: 'L5', chips: 24000, afterRecordId: 23 },
  ],
  newSnapshotExample: { chips: 21300 },
};
