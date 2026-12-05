/**
 * The content of the page P15 (Hand card and share) and of the result strip
 * on P08: the models that ui/share-page-view.js and ui/share-strip-view.js
 * show. All functions are pure.
 *
 * P15 (drafts P15-card-share-v2-1 to -5): the card with the shown fields
 * (P15-A to P15-E), the line of the selection with "Edit", the friends with
 * "All friends", the note, "Send to Mika", "System share (image and link)",
 * and "Stop sharing" for a hand with an active link (P15-L). The preview is
 * the card that the friend gets (M7-03-R7). The page states with no friend
 * (P15-G), no hand content (P15-H), and no network (P15-I) change the controls.
 *
 * Sources: "Poker PRD Part 3", M7-03 to M7-07 and the drafts of P15.
 */
import { isNetworkOn } from './conditions.js';
import { shareCardFromRecord } from './hand-card.js';
import { buildShareCardModel } from './hand-card-model.js';
import { activeLinkOf, cardFriendChoices, MAX_NOTE_LENGTH, shareAddressText } from './share-data.js';
import { hasHandContent, hiddenFieldsOf, SHARE_FIELD, SHARE_FIELD_ORDER } from './share-fields.js';
import {
  fieldLabel, fieldsCountText, hiddenFieldsText, linkMadeAtText, sendButtonText, sentToText, SHARE_TEXT,
  shareSheetTitleText, shareTitleText, shownCountText, stopTitleText,
} from './share-labels.js';
import { pageShownFieldsOf, selectedFriendOf, SHARE_SHEET, SHARE_STRIP, sharedRecordOf, shareViewOf } from './share-view.js';

/** The number of friends in the row "Send to" before "All friends" (draft P15-A). */
const FRIEND_CHIP_COUNT = 3;

/**
 * Builds the content of P15.
 * @param {object} state - the state of the prototype
 * @returns {object | null} the model, or null if the route has no record that the player can share
 */
export function buildSharePageModel(state) {
  const located = sharedRecordOf(state);
  if (!located) {
    return null;
  }
  const { tournament, record } = located;
  const fields = pageShownFieldsOf(state);
  const view = shareViewOf(state.shareView);
  const isOnline = isNetworkOn(state.conditions);
  const friend = selectedFriendOf(state);
  const choices = cardFriendChoices(state.data.social, state.data.share);
  const canShowContent = hasHandContent(fields);
  const link = activeLinkOf(state.data.share, tournament.id, record.handNumber);
  return {
    handNumber: record.handNumber,
    title: shareTitleText(record.handNumber),
    card: buildShareCardModel(shareCardFromRecord(record, tournament, fields)),
    selection: { shownText: shownCountText(fields.length), hiddenText: hiddenFieldsText(hiddenFieldsOf(fields)) },
    hasHandContent: canShowContent,
    friends: choices.length > 0 ? { chips: friendChips(choices, friend), selected: friend } : null,
    send: {
      text: sendButtonText(choices.length > 0 ? friend : null),
      isEnabled: canShowContent && friend !== null,
      isMain: choices.length > 0,
    },
    systemShare: { isEnabled: canShowContent && isOnline, isMain: choices.length === 0 },
    // The text of the note is not in the model: a key press must not make the page again (pageNoteOf of share-state.js).
    note: { maxLength: MAX_NOTE_LENGTH },
    networkNotice: isOnline ? null : { title: SHARE_TEXT.NO_NETWORK_TITLE, lines: [...SHARE_TEXT.NO_NETWORK_LINES] },
    link: link ? { madeAtText: linkMadeAtText(link.madeAt) } : null,
    sheet: buildSheet(view.sheet, { record, fields, choices, friend }),
  };
}

/**
 * Builds the result strip on P08 after a send or a system share (P15-N, P15-O).
 * @param {object | null} shareView - the page state of P15 (share-view.js)
 * @param {number} handNumber - the number of the hand of P08
 * @returns {{ text: string, hasChatControl: boolean } | null} the strip, or null if P08 shows no strip
 */
export function buildShareStripModel(shareView, handNumber) {
  const { strip } = shareViewOf(shareView);
  if (!strip || strip.handNumber !== handNumber) {
    return null;
  }
  if (strip.kind === SHARE_STRIP.SENT && strip.nickname) {
    return { text: sentToText(strip.nickname), hasChatControl: true };
  }
  return { text: SHARE_TEXT.SHARED, hasChatControl: false };
}

/** The friends of the row "Send to": the first friends of the order of M7-04-R2. A friend from "All friends" shows too. */
function friendChips(choices, friend) {
  const first = choices.slice(0, FRIEND_CHIP_COUNT);
  const shown = friend && !first.includes(friend) ? [...first.slice(0, FRIEND_CHIP_COUNT - 1), friend] : first;
  return shown.map((nickname) => ({ nickname, isSelected: nickname === friend }));
}

function buildSheet(sheet, { record, fields, choices, friend }) {
  if (!sheet) {
    return null;
  }
  switch (sheet.kind) {
    case SHARE_SHEET.FIELDS:
      return {
        kind: sheet.kind,
        title: SHARE_TEXT.FIELDS_TITLE,
        countText: fieldsCountText(fields.length),
        rows: SHARE_FIELD_ORDER.map((field) => ({
          field,
          label: fieldLabel(field),
          subtext: field === SHARE_FIELD.NICKNAME ? SHARE_TEXT.SYSTEM_SHARE_ONLY : null,
          isOn: fields.includes(field),
        })),
      };
    case SHARE_SHEET.FRIENDS:
      return {
        kind: sheet.kind,
        title: SHARE_TEXT.ALL_FRIENDS,
        rows: choices.map((nickname) => ({ nickname, initial: nickname.charAt(0).toUpperCase(), isSelected: nickname === friend })),
      };
    case SHARE_SHEET.PROGRESS:
      return { kind: sheet.kind, title: SHARE_TEXT.PROGRESS_TITLE, line: SHARE_TEXT.PROGRESS_LINE };
    case SHARE_SHEET.SYSTEM_SHARE:
      return {
        kind: sheet.kind,
        title: shareSheetTitleText(record.handNumber),
        linkText: shareAddressText(sheet.linkId),
        targets: [...SHARE_TEXT.SHARE_TARGETS],
        saveImageText: SHARE_TEXT.SAVE_IMAGE,
        openPageText: SHARE_TEXT.OPEN_SHARE_PAGE,
      };
    case SHARE_SHEET.STOP_CONFIRM:
      return { kind: sheet.kind, title: stopTitleText(record.handNumber), lines: [...SHARE_TEXT.STOP_LINES] };
    default:
      return null;
  }
}
