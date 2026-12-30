/**
 * The sample tournament in progress with a change of its records, for the listed states of the tool "State list" and
 * for the start of some test tasks. The changes use the functions of the App (tournament.js, chips.js), so the numbers,
 * the places of the snapshots, and the balance are correct.
 */
import { addSnapshot } from './chips.js';
import { parsedRecord } from './record-facts.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { createSessionData, recordFields, SITUATION_ID } from './situations.js';
import { blindsOf, findLevel } from './structure.js';
import { advanceHand, calibrateTable, withTablePositions } from './table-rules.js';
import { buildHandContext, findRecord, RECORD_KIND, replaceRecord, saveNewHand, savePastHand } from './tournament.js';

/** The time "now" of the sample tournament in progress. */
export const SAMPLE_TIME_NOW = '16:17';

const { earlierHands } = SAMPLE_DATA.records;

/**
 * Gives a new copy of the tournament of the situation "In progress".
 * @returns {object} the tournament
 */
export function sampleTournament() {
  return createSessionData(SITUATION_ID.IN_PROGRESS).tournament;
}

/**
 * Gives the data change that puts a tournament in the place of the tournament of the session.
 * @param {object} tournament - the tournament
 * @returns {{ path: string, value: object }} the change (state-list.js, applyChanges)
 */
export function tournamentChange(tournament) {
  return { path: 'tournament', value: tournament };
}

/**
 * Gives the data changes of an earlier sample hand (sample-data/records.js, EARLIER_SAMPLE_HANDS).
 * @param {{ recordId: number, text: string, isDraft: boolean, tags: string[] }} hand - the earlier sample hand
 * @returns {{ path: string, value: unknown }[]} the changes of the record
 */
function earlierHandChanges({ recordId, text, isDraft, tags }) {
  const path = `tournament.records.${recordId - 1}`;
  return [
    { path: `${path}.text`, value: text },
    { path: `${path}.isDraft`, value: isDraft },
    { path: `${path}.tags`, value: tags },
  ];
}

/** Hand #26 is the Draft "AKo r2.5bb BB c": the result is missing. */
export const DRAFT_26_CHANGES = Object.freeze(earlierHandChanges(earlierHands.draft26));

/** Hand #21 has a raise with two readings: "BB raise 3k". */
export const TWO_READINGS_21_CHANGES = Object.freeze(earlierHandChanges(earlierHands.twoReadings21));

/**
 * Saves hand 28 at 16:17. The Button then moves: the current hand is 29, and Hero is in HJ.
 * @param {{ text: string, isDraft: boolean }} hand - the text, and true for a Draft
 * @returns {object} the tournament
 */
export function tournamentWithHand28({ text, isDraft }) {
  const tournament = sampleTournament();
  return saveNewHand(tournament, { text, tags: [], context: buildHandContext(tournament, SAMPLE_TIME_NOW), isDraft });
}

/**
 * Gives the sample tournament at an earlier moment: the hand is the current hand, and the hands before it are recorded.
 * If the last hand is a "Fold" with no input, its "Undo" is available.
 * @param {number} recordId - the number of the current hand, for example 27
 * @returns {object} the tournament
 */
export function tournamentBeforeHand(recordId) {
  const tournament = sampleTournament();
  const records = tournament.records.slice(0, recordId - 1);
  const lastRecord = records.at(-1);
  const { heroPosition, time } = lastRecord.context;
  const table = advanceHand(calibrateTable(tournament.table, heroPosition, time));
  const lastFold = lastRecord.kind === RECORD_KIND.FOLD ? { recordId: lastRecord.id, endedDraft: null } : null;
  return withTablePositions({ ...tournament, ...recordFields(records), table, lastFold });
}

/**
 * Puts the mark "To parse" on a hand: the App saved it with no network.
 * @param {object} tournament - the tournament
 * @param {number} recordId - the internal number of the record
 * @returns {object} the tournament
 */
export function withRecordToParse(tournament, recordId) {
  return replaceRecord(tournament, { ...findRecord(tournament, recordId), isToParse: true });
}

/**
 * Saves hand 28 with an all-in that Hero lost, after its parse: the settled balance is 0 (drafts P06-Q and SB-10,
 * M5-05-A11).
 * @returns {object} the tournament; the current hand is 29, and Hero is in HJ
 */
export function tournamentWithLostAllIn() {
  const tournament = tournamentWithHand28({ text: SAMPLE_DATA.records.lostAllInText, isDraft: false });
  return replaceRecord(tournament, parsedRecord(findRecord(tournament, 28)));
}

/**
 * Inserts the past hand of the drafts P08-I and P09-D after hand 12. It gets the display number 13 (M4-10-A12).
 * @returns {{ tournament: object, recordId: number }} the tournament, and the internal number of the past hand
 */
export function tournamentWithPastHand() {
  const { text, afterRecordId, isDraft, savedAt } = SAMPLE_DATA.handDetailStateRecords.pastHand;
  const before = sampleTournament();
  const tournament = savePastHand(before, { text, tags: [], afterRecordId, isDraft, isToParse: false, time: savedAt });
  return { tournament, recordId: before.nextRecordId };
}

/**
 * Puts a hand of a showdown draft in the place of the sample hand with the same number. A snapshot before the hand
 * gives the start chips of the draft.
 * @param {{ recordId: number, time: string, level: string, position: string, chips: number, text: string,
 *   isDraft?: boolean }} row - a record of HAND_DETAIL_STATE_RECORDS
 * @returns {object} the tournament
 */
export function tournamentWithShowdownHand({ recordId, time, level, position, chips, text, isDraft = false }) {
  const tournament = sampleTournament();
  const record = findRecord(tournament, recordId);
  const blinds = blindsOf(findLevel(tournament.structure, level));
  const changed = {
    ...record,
    kind: RECORD_KIND.HAND,
    text,
    isDraft,
    tags: [],
    context: { ...record.context, time, level, blinds, heroPosition: position },
  };
  const isBefore = (snapshot) => (snapshot.afterRecordId ?? 0) < recordId;
  const snapshot = { time, levelId: level, chips, isStartingChips: false, afterRecordId: recordId - 1 };
  const chipSnapshots = [
    ...tournament.chipSnapshots.filter(isBefore),
    snapshot,
    ...tournament.chipSnapshots.filter((candidate) => !isBefore(candidate)),
  ];
  return replaceRecord({ ...tournament, chipSnapshots }, changed);
}

/**
 * Saves a chip snapshot at 16:17, after hand 27.
 * @param {number} chips - the chips
 * @returns {object} the tournament
 */
export function tournamentWithSnapshot(chips) {
  return addSnapshot(sampleTournament(), { chips, time: SAMPLE_TIME_NOW });
}
