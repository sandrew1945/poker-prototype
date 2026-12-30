/**
 * The states of the pages P15 (Hand card and share) and P17 (Read-only share
 * page) for the tool "State list": the 22 states of the drafts
 * P15-card-share-v2-1 to -10 that apply, and the 4 states of P17-share-page-v2-1 and -2
 * ("Poker PRD Part 3", section 5.3). Each state is data (see state-list.js). A
 * state of P15 can also have "shareView" (share-view.js).
 *
 * The states P15-A, B, C, G, I, L, N, and O are not in the list: the card POKER-63 replaced them with the states of the two
 * pages "Send to friend" and "Share outside" (P15-Q to P15-AD). P16 (Data export) is not in the product (card POKER-47):
 * the list has no state P16-A to P16-H.
 *
 * Choices where the drafts do not agree:
 * - P15-D and P17-C use hand 10 of P08-M (Part 3 says so). The draft P15-D shows
 *   "Check" on the flop and the turn; P08-M of Part 2 has bets. The states use
 *   the record of P08-M, as the state P08-M does.
 * - P15-F and P15-H show the page "Send to friend", and P15-J, P15-K, and P15-M show the page "Share outside", with the
 *   title and the buttons of the new pages.
 * - P15-AB (no friends), P15-AC and P15-Y (no network), and P17-D (link preview in a chat
 *   application) open only from this list, or with a condition.
 */
import { CONDITION_ID, NETWORK } from './conditions.js';
import { deepFreeze } from './data-utils.js';
import { shareCardFromRecord } from './hand-card.js';
import { PANEL_KIND, REVIEW_TARGET } from './hand-detail-view.js';
import { createRoute } from './navigation.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { DEFAULT_SHOWN_FIELDS, SHARE_FIELD, toggleShownField } from './share-fields.js';
import { SHARE_CHANNEL, shareRouteParam } from './share-route.js';
import { SHARE_FAILURE, SHARE_METHOD, SHARE_RESULT, SHARE_SHEET } from './share-view.js';
import { LINK_PREVIEW_PREFIX } from './shared-hand-model.js';
import { createSessionData, SITUATION_ID } from './situations.js';
import { tournamentChange, tournamentWithHand29, tournamentWithShowdownHand } from './state-list-records.js';
import { findRecord } from './tournament.js';

const MIKA = 'Mika';
const HERO_NICKNAME = SAMPLE_DATA.part1.hero.nickname;
const { hand19: HAND_19_LINK, hand10: HAND_10_LINK } = SAMPLE_DATA.social.shareLinks;
/** The sample tournament with the hand 10 of the draft P08-M. */
const HAND_10_TOURNAMENT = tournamentWithShowdownHand(SAMPLE_DATA.handDetailStateRecords.hand10);

/** The sample tournament of the situation "In progress": the records of the cards. */
const TOURNAMENT = createSessionData(SITUATION_ID.IN_PROGRESS).tournament;

/** Hides fields of the default selection of the first share (M7-07-R2). */
function withoutFields(...fields) {
  return fields.reduce((shown, field) => toggleShownField(shown, field), [...DEFAULT_SHOWN_FIELDS]);
}

/** A share link of the sample data with the card of the shown fields. */
function sampleLink(sample, { tournament = TOURNAMENT, recordId, fields = DEFAULT_SHOWN_FIELDS, nickname = null }) {
  return {
    id: sample.id,
    tournamentId: TOURNAMENT.id,
    recordId,
    madeAt: sample.madeAt,
    isStopped: false,
    card: shareCardFromRecord(findRecord(tournament, recordId), tournament, fields, { nickname }),
  };
}

const HAND_19_LINK_CHANGE = Object.freeze({ path: 'share.links', value: [sampleLink(HAND_19_LINK, { recordId: 19 })] });
/** The drafts P15-T, P15-V, and P15-W show the link of P17-A for hand 26. */
const HAND_26_LINK_CHANGE = Object.freeze({ path: 'share.links', value: [sampleLink(HAND_19_LINK, { recordId: 26 })] });
const HAND_10_CHANGE = Object.freeze(tournamentChange(HAND_10_TOURNAMENT));

/** P15-AD: the card of hand 26 at the end of the chat with Mika, after the send. Mika is the first friend. */
function sentCardChanges() {
  const count = SAMPLE_DATA.social.chats[MIKA].length;
  const message = {
    id: `${MIKA}-${count + 1}`,
    from: 'me',
    kind: 'card',
    time: HAND_19_LINK.madeAt,
    dateLabel: null,
    text: null,
    card: shareCardFromRecord(findRecord(TOURNAMENT, 26), TOURNAMENT, DEFAULT_SHOWN_FIELDS),
    status: 'sent',
  };
  return [
    { path: 'social.friends.0.messages', insertAt: count, value: message },
    { path: 'social.friends.0.nextMessageNumber', value: count + 2 },
  ];
}

/** A complete page state of P15 (share-view.js). */
function shareView(fields) {
  return { fields: null, friend: null, sheet: null, strip: null, linkId: null, result: null, ...fields };
}

function shareState(stateId, name, { route, conditions = {}, changes = [], view = null, detail = null }) {
  return { stateId, name, group: 'P15', route, situationId: SITUATION_ID.IN_PROGRESS, conditions, changes, shareView: view, detail };
}

/** A state of "Send to friend", usually of hand 26. */
function friendState(stateId, name, { recordId = 26, ...rest } = {}) {
  return shareState(stateId, name, { route: createRoute('P15', shareRouteParam(recordId, SHARE_CHANNEL.FRIEND)), ...rest });
}

/** A state of "Share outside" of hand 26. "result" is the status line. */
function outsideState(stateId, name, { hasLink = false, changes = [], view = {}, result = null, conditions = {} } = {}) {
  return shareState(stateId, name, {
    route: createRoute('P15', shareRouteParam(26, SHARE_CHANNEL.OUTSIDE)),
    conditions,
    changes: hasLink ? [HAND_26_LINK_CHANGE, ...changes] : changes,
    view: shareView({ linkId: hasLink ? HAND_19_LINK.id : null, result, ...view }),
  });
}

function resultOf(kind, method, reason = null) {
  return { kind, method, reason };
}

function p17State(stateId, name, param, changes) {
  return { stateId, name, group: 'P17', route: createRoute('P17', param), situationId: SITUATION_ID.IN_PROGRESS, conditions: {}, changes };
}

export const SHARE_STATES = deepFreeze([
  // The same pop-up as P08-V (POKER-63, H2).
  shareState('P15-P', 'Missing information, before a share (on P08)', {
    route: createRoute('P08', 22),
    detail: { panel: { kind: PANEL_KIND.MISSING, target: REVIEW_TARGET.SEND_TO_FRIEND } },
  }),
  friendState('P15-Q', 'Send to friend'),
  friendState('P15-R', 'Send to friend: unknown items, after "Share anyway"', { recordId: 22 }),
  friendState('P15-D', 'Send to friend: highlighted result', { recordId: 10, changes: [HAND_10_CHANGE] }),
  friendState('P15-E', 'Send to friend: hand that waits for the parse', {
    recordId: 20,
    // The sample data have no parse of this text.
    changes: [{ path: 'tournament.records.19.text', value: 'A? r BB c / K72 x' }],
  }),
  friendState('P15-AA', 'Send to friend: Hero did not play the hand', {
    recordId: 29,
    changes: [tournamentChange(tournamentWithHand29())],
  }),
  friendState('P15-F', 'Send to friend: list of all friends', { view: shareView({ sheet: { kind: SHARE_SHEET.FRIENDS } }) }),
  friendState('P15-Z', 'Send to friend: selection of the shown fields', { view: shareView({ sheet: { kind: SHARE_SHEET.FIELDS } }) }),
  friendState('P15-H', 'Send to friend: no hand content', {
    view: shareView({ fields: withoutFields(SHARE_FIELD.HOLE_CARDS, SHARE_FIELD.BOARD, SHARE_FIELD.ACTIONS) }),
  }),
  friendState('P15-AB', 'Send to friend: no friends', {
    changes: [{ path: 'social.friends', value: [] }, { path: 'share.cardRecipients', value: [] }],
  }),
  friendState('P15-AC', 'Send to friend: no network', { conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF } }),
  shareState('P15-AD', 'After the send: result strip on P08', {
    route: createRoute('P08', 26),
    changes: sentCardChanges(),
    view: shareView({ strip: { recordId: 26, nickname: MIKA } }),
  }),

  outsideState('P15-S', 'Share outside: before a share'),
  // The time of the progress starts when the state shows; then the example of the share sheet opens.
  outsideState('P15-J', 'Share outside: link in progress, with cancel', {
    view: { sheet: { kind: SHARE_SHEET.PROGRESS, method: SHARE_METHOD.SYSTEM_SHARE, startedAtMs: null, linkId: HAND_19_LINK.id } },
  }),
  outsideState('P15-K', 'Share outside: image card and system share sheet', {
    hasLink: true,
    view: { sheet: { kind: SHARE_SHEET.SYSTEM_SHARE, linkId: HAND_19_LINK.id } },
  }),
  outsideState('P15-T', 'Share outside: "Link copied"', { hasLink: true, result: resultOf(SHARE_RESULT.LINK_COPIED, SHARE_METHOD.COPY_LINK) }),
  outsideState('P15-U', 'Share outside: "Image saved"', { result: resultOf(SHARE_RESULT.IMAGE_SAVED, SHARE_METHOD.SAVE_IMAGE) }),
  outsideState('P15-V', 'Share outside: "Handed to the system"', {
    hasLink: true,
    changes: [{
      path: 'share.notes',
      value: [{ channel: SHARE_CHANNEL.OUTSIDE, tournamentId: TOURNAMENT.id, recordId: 26, text: 'Good size on the flop?' }],
    }],
    result: resultOf(SHARE_RESULT.HANDED_TO_SYSTEM, SHARE_METHOD.SYSTEM_SHARE),
  }),
  outsideState('P15-W', 'Share outside: "Canceled"', {
    hasLink: true,
    result: resultOf(SHARE_RESULT.CANCELED, SHARE_METHOD.SYSTEM_SHARE),
  }),
  // The service operates again, so "Retry" gives "Link copied" (M7-05-A12). The condition "Share outside" makes more failures.
  outsideState('P15-X', 'Share outside: "Failed" with "Retry"', {
    result: resultOf(SHARE_RESULT.FAILED, SHARE_METHOD.COPY_LINK, SHARE_FAILURE.NO_LINK),
  }),
  outsideState('P15-Y', 'Share outside: no network', { conditions: { [CONDITION_ID.NETWORK]: NETWORK.OFF } }),
  outsideState('P15-M', 'Share outside: confirmation of "Stop sharing"', {
    hasLink: true,
    view: { sheet: { kind: SHARE_SHEET.STOP_CONFIRM } },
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
        sampleLink(HAND_10_LINK, {
          tournament: HAND_10_TOURNAMENT,
          recordId: 10,
          fields: toggleShownField(withoutFields(SHARE_FIELD.TOURNAMENT, SHARE_FIELD.STACK), SHARE_FIELD.NICKNAME),
          nickname: HERO_NICKNAME,
        }),
      ],
    },
  ]),
]);
