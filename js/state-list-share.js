/**
 * The states of the pages P15 (Hand card and share), P16 (Data export), and
 * P17 (Read-only share page) for the tool "State list": the 15 states of the
 * drafts P15-card-share-v2-1 to -5, the 8 states of P16-export-v2-1 to -3,
 * and the 4 states of P17-share-page-v2-1 and -2 ("Poker PRD Part 3",
 * section 5.3). Each state is data (see state-list.js). A state of P15 can
 * also have "shareView" (share-view.js), and a state of P16 "exportView"
 * (export-view.js).
 *
 * Choices where the drafts do not agree:
 * - P15-D and P17-C use hand 10 of P08-M (Part 3 says so). The draft P15-D shows
 *   "Check" on the flop and the turn; P08-M of Part 2 has bets. The states use
 *   the record of P08-M, as the state P08-M does.
 * - The drafts of P16 continue from P09-D (the past hand #28 after #12). The
 *   states of P16 add the past hand, as the state P09-D does.
 * - P15-G (no friends), P15-I (no network), P16-H (save failed), and P17-D (link
 *   preview in a chat application) open only from this list.
 */
import { CONDITION_ID, NETWORK, STORAGE } from './conditions.js';
import { deepFreeze } from './data-utils.js';
import { EXPORT_FORMAT, EXPORT_RANGE } from './export-data.js';
import { EXPORT_RESULT, EXPORT_SHEET } from './export-view.js';
import { shareCardFromRecord } from './hand-card.js';
import { createRoute } from './navigation.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { DEFAULT_SHOWN_FIELDS, SHARE_FIELD, toggleShownField } from './share-fields.js';
import { SHARE_SHEET, SHARE_STRIP } from './share-view.js';
import { LINK_PREVIEW_PREFIX } from './shared-hand-model.js';
import { createSessionData, SITUATION_ID } from './situations.js';
import { showdownRecord } from './state-list-hand-detail.js';
import { HAND_LIST_AND_CHIPS_STATES } from './state-list-hands-chips.js';
import { findRecord } from './tournament.js';

const MIKA = 'Mika';
const HERO_NICKNAME = SAMPLE_DATA.part1.hero.nickname;
const { hand19: HAND_19_LINK, hand10: HAND_10_LINK } = SAMPLE_DATA.social.shareLinks;
const HAND_10_RECORD = showdownRecord(SAMPLE_DATA.handDetailStateRecords.hand10);

/** The sample tournament of the situation "In progress": the records of the cards and of the export. */
const TOURNAMENT = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;

/** The records #1 to #27 have the indexes 0 to 26. */
function recordIndex(handNumber) {
  return handNumber - 1;
}

/** Hides fields of the default selection of the first share (M7-07-R2). */
function withoutFields(...fields) {
  return fields.reduce((shown, field) => toggleShownField(shown, field), [...DEFAULT_SHOWN_FIELDS]);
}

/** A share link of the sample data with the card of the shown fields. */
function sampleLink(sample, record, fields = DEFAULT_SHOWN_FIELDS, nickname = null) {
  return {
    id: sample.id,
    tournamentId: TOURNAMENT.id,
    handNumber: record.handNumber,
    madeAt: sample.madeAt,
    isStopped: false,
    card: shareCardFromRecord(record, TOURNAMENT, fields, { nickname }),
  };
}

const HAND_19_LINK_CHANGE = Object.freeze({ path: 'share.links', value: [sampleLink(HAND_19_LINK, findRecord(TOURNAMENT, 19))] });
const HAND_10_CHANGE = Object.freeze({ path: `tournament.records.${recordIndex(10)}`, value: HAND_10_RECORD });

/** P15-N: the card of hand 19 at the end of the chat with Mika, after the send. Mika is the first friend. */
function sentCardChanges() {
  const count = SAMPLE_DATA.social.chats[MIKA].length;
  const message = {
    id: `${MIKA}-${count + 1}`,
    from: 'me',
    kind: 'card',
    time: HAND_19_LINK.madeAt,
    dateLabel: null,
    text: null,
    card: shareCardFromRecord(findRecord(TOURNAMENT, 19), TOURNAMENT, DEFAULT_SHOWN_FIELDS),
    status: 'sent',
  };
  return [
    { path: 'social.friends.0.messages', insertAt: count, value: message },
    { path: 'social.friends.0.nextMessageNumber', value: count + 2 },
  ];
}

/** A complete page state of P15 (share-view.js). */
function shareView(fields) {
  return { fields: null, friend: null, sheet: null, strip: null, ...fields };
}

function p15State(stateId, name, { handNumber = 19, route = null, conditions = {}, changes = [], view = null } = {}) {
  return {
    stateId,
    name,
    group: 'P15',
    route: route ?? createRoute('P15', handNumber),
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions,
    changes,
    shareView: view,
  };
}

/** The data changes of the state P09-D: the past hand #28 after #12. The drafts of P16 continue from P09-D. */
const PAST_HAND_CHANGES = HAND_LIST_AND_CHIPS_STATES.find((state) => state.stateId === 'P09-D').changes;
/** The three selected hands of the drafts P16-B, P16-D, and P16-E. */
const SELECTED_RANGE = Object.freeze({ range: EXPORT_RANGE.SELECTED, selected: [21, 19, 28] });
const ALL_FORMATS = Object.freeze([EXPORT_FORMAT.TXT, EXPORT_FORMAT.JSON, EXPORT_FORMAT.CSV]);
const FULL_TOURNAMENT_FILES = Object.freeze(ALL_FORMATS.map((format) => `${TOURNAMENT.date}_full-tournament.${format}`));

/** A complete page state of P16 (export-view.js). */
function exportView(fields) {
  return { range: EXPORT_RANGE.FULL, selected: [], formats: [EXPORT_FORMAT.TXT, EXPORT_FORMAT.JSON], sheet: null, result: null, ...fields };
}

function p16State(stateId, name, { view = null, conditions = {} } = {}) {
  return {
    stateId,
    name,
    group: 'P16',
    route: createRoute('P16', TOURNAMENT.id),
    situationId: SITUATION_ID.IN_PROGRESS,
    conditions,
    changes: PAST_HAND_CHANGES,
    exportView: view,
  };
}

function p17State(stateId, name, param, changes) {
  return { stateId, name, group: 'P17', route: createRoute('P17', param), situationId: SITUATION_ID.IN_PROGRESS, conditions: {}, changes };
}

export const SHARE_STATES = deepFreeze([
  p15State('P15-A', 'Default: card, friend, and send'),
  p15State('P15-B', 'Selection of the shown fields', {
    view: shareView({ fields: withoutFields(SHARE_FIELD.STACK), sheet: { kind: SHARE_SHEET.FIELDS } }),
  }),
  p15State('P15-C', 'Card of a Draft: fuzzy and unknown items', { handNumber: 26 }),
  p15State('P15-D', 'Card with a highlighted result', { handNumber: 10, changes: [HAND_10_CHANGE] }),
  p15State('P15-E', 'Hand that waits for the parse', { handNumber: 20 }),
  p15State('P15-F', 'List of all friends', { view: shareView({ sheet: { kind: SHARE_SHEET.FRIENDS } }) }),
  p15State('P15-G', 'No friends', {
    changes: [{ path: 'social.friends', value: [] }, { path: 'share.cardRecipients', value: [] }],
  }),
  p15State('P15-H', 'Send not available: no hand content', {
    view: shareView({ fields: withoutFields(SHARE_FIELD.HOLE_CARDS, SHARE_FIELD.BOARD, SHARE_FIELD.ACTIONS) }),
  }),
  p15State('P15-I', 'No network', { conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF } }),
  // The time of the progress starts when the state shows; then the example of the share sheet opens.
  p15State('P15-J', 'Link in progress, with cancel', {
    view: shareView({ sheet: { kind: SHARE_SHEET.PROGRESS, startedAtMs: null, linkId: HAND_19_LINK.id } }),
  }),
  p15State('P15-K', 'Image card and system share sheet', {
    changes: [HAND_19_LINK_CHANGE],
    view: shareView({ sheet: { kind: SHARE_SHEET.SYSTEM_SHARE, linkId: HAND_19_LINK.id } }),
  }),
  p15State('P15-L', 'Hand with a share link: "Stop sharing"', { changes: [HAND_19_LINK_CHANGE] }),
  p15State('P15-M', 'Stop of a share: confirmation', {
    changes: [HAND_19_LINK_CHANGE],
    view: shareView({ sheet: { kind: SHARE_SHEET.STOP_CONFIRM } }),
  }),
  p15State('P15-N', 'After the send: result strip on P08', {
    route: createRoute('P08', 19),
    changes: sentCardChanges(),
    view: shareView({ strip: { handNumber: 19, kind: SHARE_STRIP.SENT, nickname: MIKA } }),
  }),
  p15State('P15-O', 'After the system share: result strip on P08', {
    route: createRoute('P08', 19),
    changes: [HAND_19_LINK_CHANGE],
    view: shareView({ strip: { handNumber: 19, kind: SHARE_STRIP.SHARED, nickname: null } }),
  }),

  p16State('P16-A', 'Range and format: full tournament'),
  p16State('P16-B', 'Selected hands: 3 hands', { view: exportView(SELECTED_RANGE) }),
  p16State('P16-C', 'Selected hands: no selection', { view: exportView({ range: EXPORT_RANGE.SELECTED }) }),
  p16State('P16-D', 'Example of a TXT file', {
    view: exportView({ ...SELECTED_RANGE, sheet: { kind: EXPORT_SHEET.PREVIEW, format: EXPORT_FORMAT.TXT } }),
  }),
  p16State('P16-E', 'Example of a JSON file', {
    view: exportView({ ...SELECTED_RANGE, sheet: { kind: EXPORT_SHEET.PREVIEW, format: EXPORT_FORMAT.JSON } }),
  }),
  p16State('P16-F', 'Example of a CSV file', { view: exportView({ sheet: { kind: EXPORT_SHEET.PREVIEW, format: EXPORT_FORMAT.CSV } }) }),
  p16State('P16-G', 'Save completed: name and location', {
    view: exportView({ formats: ALL_FORMATS, result: { kind: EXPORT_RESULT.SAVED, fileNames: FULL_TOURNAMENT_FILES } }),
  }),
  p16State('P16-H', 'Save failed: reason and retry', {
    view: exportView({ result: { kind: EXPORT_RESULT.FAILED, fileNames: FULL_TOURNAMENT_FILES.slice(0, 2) } }),
    conditions: { [CONDITION_ID.STORAGE]: STORAGE.FULL },
  }),

  p17State('P17-A', 'Phone browser: shared hand', HAND_19_LINK.id, [HAND_19_LINK_CHANGE]),
  p17State('P17-B', 'Sharing has stopped', HAND_19_LINK.id, [
    { path: 'share.links', value: [{ ...HAND_19_LINK_CHANGE.value[0], isStopped: true, card: null }] },
  ]),
  p17State('P17-D', 'Link preview in a chat application', `${LINK_PREVIEW_PREFIX}${HAND_19_LINK.id}`, [HAND_19_LINK_CHANGE]),
  // The share hides "Tournament name and date" and "Hero stack and BB depth", and shows "My nickname" (P17-C).
  p17State('P17-C', 'Desktop browser: hidden fields and a highlight', HAND_10_LINK.id, [
    HAND_10_CHANGE,
    {
      path: 'share.links',
      value: [
        sampleLink(
          HAND_10_LINK,
          HAND_10_RECORD,
          toggleShownField(withoutFields(SHARE_FIELD.TOURNAMENT, SHARE_FIELD.STACK), SHARE_FIELD.NICKNAME),
          HERO_NICKNAME,
        ),
      ],
    },
  ]),
]);
