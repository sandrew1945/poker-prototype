/**
 * The content of the two pages of P15 (Hand card and share) and of the result strip on P08: the models that
 * ui/share-page-view.js and ui/share-strip-view.js show. All functions are pure.
 *
 * Both pages show the card with the shown fields, the line of the selection with "Edit", the note, and the panels. The
 * preview is the card that the other person gets (M7-03-R7). Then each page has only its own controls (O18):
 * - "Send to friend" (P15-Q, P15-R, P15-AA to P15-AC): the friends with "All friends", and "Send to Mika".
 * - "Share outside" (P15-S to P15-Y): the line of the link with "Stop sharing", "Copy link", "Save image", "Open the
 *   system share", and the status line with one result.
 *
 * Sources: "Poker PRD Part 3", M7-03 to M7-07 and the drafts P15-card-share-v2-4 to -10.
 */
import { isNetworkOn } from './conditions.js';
import { shareCardFromRecord } from './hand-card.js';
import { buildShareCardModel } from './hand-card-model.js';
import { activeLinkOf, cardFriendChoices, MAX_NOTE_LENGTH, noteOf, shareAddressText } from './share-data.js';
import { fieldsOfHand, hasHandContent, hiddenFieldsOf, isFieldOfChannel } from './share-fields.js';
import {
  fieldLabel, fieldsCountText, fieldsTitleText, hiddenFieldsText, methodText, noNetworkText, sendButtonText, sentToText,
  SHARE_TEXT, shareLinkText, shareSheetTitleText, shareStatusText, shareTitleText, shownCountText, stopTitleText,
} from './share-labels.js';
import { isMethodAvailable } from './share-outside.js';
import { SHARE_CHANNEL } from './share-route.js';
import {
  pageShownFieldsOf, selectedFriendOf, SHARE_METHOD, SHARE_RESULT, SHARE_SHEET, sharedRecordOf, shareViewOf,
} from './share-view.js';

/** The number of friends in the row "To:" before "All friends" (draft P15-Q). */
const FRIEND_CHIP_COUNT = 3;

/**
 * Builds the content of a page of P15.
 * @param {object} state - the state of the prototype
 * @returns {object | null} the model, or null if the route has no record that the player can share. "friend" is null on
 *   "Share outside", and "outside" is null on "Send to friend"
 */
export function buildSharePageModel(state) {
  const located = sharedRecordOf(state);
  if (!located) {
    return null;
  }
  const { tournament, record, channel } = located;
  const fields = pageShownFieldsOf(state, located);
  const page = { ...located, state, fields, available: fieldsOfHand(located.isHeroIn), hasContent: hasHandContent(fields) };
  const isFriendPage = channel === SHARE_CHANNEL.FRIEND;
  return {
    channel,
    title: shareTitleText(record.handNumber, channel),
    card: buildShareCardModel(shareCardFromRecord(record, tournament, fields, { nickname: nicknameOf(state) })),
    selectionText: selectionTextOf(page),
    hasHandContent: page.hasContent,
    // The text of the note is not in the model: a key press must not make the page again (pageNoteOf of share-state.js).
    note: { maxLength: MAX_NOTE_LENGTH, line: isFriendPage ? null : SHARE_TEXT.NOTE_OUTSIDE },
    networkNotice: isNetworkOn(state.conditions) ? null : { title: SHARE_TEXT.NO_NETWORK_TITLE, line: noNetworkText(channel) },
    friend: isFriendPage ? friendPartOf(page) : null,
    outside: isFriendPage ? null : outsidePartOf(page),
    sheet: buildSheet(page),
  };
}

/**
 * Builds the result strip on P08 after a send (P15-AD).
 * @param {object | null} shareView - the page state of P15 (share-view.js)
 * @param {number} recordId - the internal number of the hand of P08
 * @returns {{ text: string, simulationText: string } | null} the strip, or null if P08 shows no strip
 */
export function buildShareStripModel(shareView, recordId) {
  const { strip } = shareViewOf(shareView);
  if (!strip || strip.recordId !== recordId) {
    return null;
  }
  return { text: sentToText(strip.nickname), simulationText: SHARE_TEXT.SIMULATED_SEND };
}

/** "Shown: 8 of 10 fields" for a friend, and "Hidden: Notes, My nickname" for a share outside (M7-07-R4). */
function selectionTextOf({ channel, fields, available }) {
  return channel === SHARE_CHANNEL.FRIEND
    ? shownCountText(fields.length, available.length)
    : hiddenFieldsText(hiddenFieldsOf(fields, available));
}

/**
 * The friends and "Send to Mika" (M7-04-R2 to R4). With no friend, "Send" is not available (P15-AB, R11). The page has the mark
 * of the simulated send, because the App can go back to P14, and P14 has no result strip with the mark.
 */
function friendPartOf({ state, hasContent }) {
  const choices = cardFriendChoices(state.data.social, state.data.share);
  const friend = selectedFriendOf(state);
  return {
    chips: friendChips(choices, friend),
    hasFriends: choices.length > 0,
    send: { text: sendButtonText(choices.length > 0 ? friend : null), isEnabled: hasContent && friend !== null },
    simulationText: SHARE_TEXT.SIMULATED_SEND,
  };
}

/** The link, the three methods, and the status line (M7-05-R1, R6, R8, R12). */
function outsidePartOf({ state, tournament, record, hasContent }) {
  const link = activeLinkOf(state.data.share, tournament.id, record.id);
  const { result } = shareViewOf(state.shareView);
  const isSaveOnly = !isNetworkOn(state.conditions);
  const mainMethod = isSaveOnly ? SHARE_METHOD.SAVE_IMAGE : SHARE_METHOD.SYSTEM_SHARE;
  return {
    linkText: shareLinkText(link ? shareAddressText(link.id) : null),
    hasLink: link !== null,
    methods: Object.values(SHARE_METHOD).map((method) => ({
      method,
      text: methodText(method),
      isEnabled: isMethodAvailable(method, { hasContent, conditions: state.conditions }),
      // With no network, "Save image" is the main button (P15-Y).
      isMain: method === mainMethod,
    })),
    status: result ? statusOf(result) : null,
  };
}

/** One result (M7-05-R12). "Retry" does the same method again (P15-X). */
function statusOf(result) {
  const isFailed = result.kind === SHARE_RESULT.FAILED;
  return { text: shareStatusText(result), isFailed, retryMethod: isFailed ? result.method : null, simulationText: SHARE_TEXT.SIMULATED_OUTSIDE };
}

/** The friends of the row "To:": the first friends of the order of M7-04-R2. A friend from "All friends" shows too. */
function friendChips(choices, friend) {
  const first = choices.slice(0, FRIEND_CHIP_COUNT);
  const shown = friend && !first.includes(friend) ? [...first.slice(0, FRIEND_CHIP_COUNT - 1), friend] : first;
  return shown.map((nickname) => ({ nickname, isSelected: nickname === friend }));
}

function buildSheet(page) {
  const { sheet } = shareViewOf(page.state.shareView);
  return sheet ? { kind: sheet.kind, ...SHEET_MODELS[sheet.kind](page, sheet) } : null;
}

const SHEET_MODELS = Object.freeze({
  [SHARE_SHEET.FIELDS]: fieldsSheetOf,
  [SHARE_SHEET.FRIENDS]: friendsSheetOf,
  [SHARE_SHEET.PROGRESS]: () => ({ title: SHARE_TEXT.PROGRESS_TITLE, line: SHARE_TEXT.SIMULATED_PROGRESS }),
  [SHARE_SHEET.SYSTEM_SHARE]: systemShareSheetOf,
  [SHARE_SHEET.STOP_CONFIRM]: ({ record }) => ({ title: stopTitleText(record.handNumber), lines: [...SHARE_TEXT.STOP_LINES] }),
});

/** P15-Z: the switches of the fields that the hand has. "My nickname" is not available for a friend (M7-07-R1). */
function fieldsSheetOf({ channel, fields, available }) {
  return {
    title: fieldsTitleText(channel),
    countText: fieldsCountText(fields.length, available.length),
    rows: available.map((field) => {
      const isEnabled = isFieldOfChannel(field, channel);
      return { field, label: fieldLabel(field), subtext: isEnabled ? null : SHARE_TEXT.OUTSIDE_ONLY, isOn: fields.includes(field), isEnabled };
    }),
  };
}

/** P15-F: all friends, the friend that got the last card first. */
function friendsSheetOf({ state }) {
  const friend = selectedFriendOf(state);
  return {
    title: SHARE_TEXT.ALL_FRIENDS,
    rows: cardFriendChoices(state.data.social, state.data.share).map((nickname) => ({
      nickname, initial: nickname.charAt(0).toUpperCase(), isSelected: nickname === friend,
    })),
  };
}

/** P15-K: the image, the link, and the note that the App gives to the phone (M7-05-R2, R14). */
function systemShareSheetOf({ state, tournament, record, channel }, { linkId }) {
  const note = noteOf(state.data.share, { channel, tournamentId: tournament.id, recordId: record.id }).trim();
  return {
    title: shareSheetTitleText(record.handNumber),
    linkText: shareAddressText(linkId),
    noteText: note === '' ? null : note,
    targets: [...SHARE_TEXT.SHARE_TARGETS],
  };
}

function nicknameOf(state) {
  return state.data.account ? state.data.account.nickname : null;
}
