/**
 * The panels of the page P09 (History) over the dark page: the filter (draft P09-I), "Add a past hand" with the preview
 * of the new numbers (draft P09-J, layout L9), and the list of the hands for the control "After hand".
 *
 * The preview has the numbers of a real insert (tournament.js, savePastHand) on a copy of the data. Thus it always agrees
 * with the numbers after "Save", and it changes no data (M4-10-R15, A16).
 *
 * Sources: "Poker PRD Part 2", M4-10-R14, R15, R19, R21, and the layouts L8 and L9. All functions are pure.
 */
import { settleTournament } from './chip-balance.js';
import { completeHandNote, currentHandText, HAND_LIST_TEXT, numberRangeText } from './hand-list-labels.js';
import { HAND_LIST_PANEL } from './hand-list-view.js';
import { handNumberOf } from './hand-numbers.js';
import { pickerRecordText } from './labels.js';
import { currentInputOf, inputRecordId } from './quick-input.js';
import { TAGS } from './tags.js';
import { countHands, savePastHand } from './tournament.js';

/** The ID of the row "All hands" of the filter. The other rows have the ID of their tag. */
export const ALL_HANDS_ID = 'allHands';

const PREVIEW_HAND = Object.freeze({ text: '', tags: Object.freeze([]), isDraft: true, time: '' });

/**
 * Builds the panel that shows.
 * @param {object} tournament - the tournament
 * @param {object} view - the page state (hand-list-view.js)
 * @returns {object | null} the panel with its "kind" (HAND_LIST_PANEL), or null
 */
export function buildHandListPanel(tournament, { panel, tagFilter, afterRecordId }) {
  switch (panel) {
    case HAND_LIST_PANEL.FILTER:
      return buildFilterPanel(tagFilter);
    case HAND_LIST_PANEL.ADD_PAST_HAND:
      return buildAddPastHandPanel(tournament, afterRecordId);
    case HAND_LIST_PANEL.AFTER_HAND:
      return buildAfterHandPanel(tournament, afterRecordId);
    default:
      return null;
  }
}

/**
 * Gives the display numbers before and after the insert of a missed hand.
 * @param {object} tournament - the tournament
 * @param {number} afterRecordId - the internal number of the record before the new hand
 * @returns {{ newNumber: number, moved: { from: number[], to: number[] } | null, current: { from: number, to: number } }}
 *   the number of the new hand, the first and the last number of the hands that move (null if no hand moves), and the
 *   number of the current hand
 */
export function insertPreview(tournament, afterRecordId) {
  const inserted = savePastHand(tournament, { ...PREVIEW_HAND, afterRecordId });
  const currentId = inputRecordId(tournament, currentInputOf(tournament));
  const moved = tournament.records.filter((record) => record.id !== currentId && handNumberOf(inserted, record.id) !== record.handNumber);
  const ends = [moved[0], moved.at(-1)];
  return {
    newNumber: handNumberOf(inserted, tournament.nextRecordId),
    moved: moved.length === 0
      ? null
      : { from: ends.map((record) => record.handNumber), to: ends.map((record) => handNumberOf(inserted, record.id)) },
    current: { from: handNumberOf(tournament, currentId), to: handNumberOf(inserted, currentId) },
  };
}

function buildFilterPanel(tagFilter) {
  return {
    kind: HAND_LIST_PANEL.FILTER,
    title: HAND_LIST_TEXT.FILTER_TITLE,
    allHands: { id: ALL_HANDS_ID, label: HAND_LIST_TEXT.ALL_HANDS, isSelected: tagFilter.length === 0 },
    rows: TAGS.map((tag) => ({ ...tag, isSelected: tagFilter.includes(tag.id) })),
  };
}

function buildAddPastHandPanel(tournament, afterRecordId) {
  const { notRecorded } = countHands(tournament.records);
  const afterNumber = afterRecordId === null ? null : handNumberOf(tournament, afterRecordId);
  return {
    kind: HAND_LIST_PANEL.ADD_PAST_HAND,
    title: HAND_LIST_TEXT.ADD_PAST_HAND,
    complete: { title: HAND_LIST_TEXT.COMPLETE_HAND, note: completeHandNote(notRecorded), isEnabled: notRecorded > 0 },
    insert: {
      title: HAND_LIST_TEXT.INSERT_HAND,
      // A missed hand goes after a record. Before the first record, the player writes the hand on the quick input page.
      emptyText: afterNumber === null ? HAND_LIST_TEXT.NO_HANDS : null,
      afterLabel: HAND_LIST_TEXT.AFTER_HAND,
      afterNumber: afterNumber === null ? '' : String(afterNumber),
      preview: afterNumber === null ? [] : previewRows(insertPreview(tournament, afterRecordId)),
      notes: [HAND_LIST_TEXT.STAYS_WITH_HAND, HAND_LIST_TEXT.SENT_CARD],
      isEnabled: afterNumber !== null,
    },
  };
}

function previewRows({ newNumber, moved, current }) {
  return [
    { from: HAND_LIST_TEXT.NEW_HAND, to: `#${newNumber}` },
    ...(moved ? [{ from: numberRangeText(...moved.from), to: numberRangeText(...moved.to) }] : []),
    { from: currentHandText(current.from), to: String(current.to) },
  ];
}

/** All the records, the newest first. One tap selects the record before the missed hand. */
function buildAfterHandPanel(tournament, afterRecordId) {
  const { entries } = settleTournament(tournament);
  return {
    kind: HAND_LIST_PANEL.AFTER_HAND,
    title: HAND_LIST_TEXT.AFTER_HAND,
    records: entries
      .map(({ record, settlement }) => ({ recordId: record.id, isSelected: record.id === afterRecordId, ...pickerRecordText(record, settlement) }))
      .reverse(),
  };
}
