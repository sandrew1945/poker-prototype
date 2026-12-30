/**
 * The English texts of the pages P15 (Hand card and share) and P17
 * (Read-only share page), and of the result strip on P08. The texts come from
 * the tables of the texts below the drafts P15-card-share-v2-1 to -10 and
 * P17-share-page-v2-1 and -2 of "Poker PRD Part 3", section 5.3. A few texts
 * of the prototype are not in the drafts: they are marked "prototype" below.
 * All functions are pure.
 */
import { SHARE_FIELD } from './share-fields.js';
import { SHARE_CHANNEL } from './share-route.js';
import { SHARE_FAILURE, SHARE_METHOD, SHARE_RESULT } from './share-view.js';

/** The number of hidden fields that the line "Hidden: ..." names before "and N more" (draft P15-H). */
const NAMED_HIDDEN_FIELDS = 3;
/** The mark of a result that is good (drafts P15-T to P15-V), and of a failure (P15-X). */
const DONE_MARK = '✓';
const FAILURE_MARK = '!';

export const SHARE_TEXT = Object.freeze({
  EDIT: 'Edit',
  SEND_TO: 'To:',
  ALL_FRIENDS: 'All friends',
  SEND: 'Send',
  NOTE: 'Note',
  NOTE_PLACEHOLDER: 'optional',
  NOTE_OUTSIDE: 'The note goes with the system share only.',
  NO_FRIENDS_TITLE: 'No friends yet',
  NO_FRIENDS_LINE: 'Add a friend to send hand cards.',
  ADD_FRIEND: 'Add friend',
  NOTHING_TITLE: 'Nothing to send',
  NOTHING_LINE: 'Show a minimum of one of these fields: Hero hole cards, Board, Actions and amounts.',
  EDIT_FIELDS: 'Edit the shown fields',
  NO_NETWORK_TITLE: 'No network',
  NO_LINK_YET: 'Link: made when you share',
  STOP_SHARING: 'Stop sharing',
  RETRY: 'Retry',
  DONE: 'Done',
  OUTSIDE_ONLY: 'Share outside only',
  PROGRESS_TITLE: 'Making the image and the link…',
  CANCEL: 'Cancel',
  /** The targets of the example of the system share sheet. The two methods of the App are not in it (M7-05-R1). */
  SHARE_TARGETS: Object.freeze(['Chat app', 'Mail', 'Messages', 'More']),
  /** Prototype: the control that opens the share page (P17) of the newest link of the hand. */
  OPEN_SHARE_PAGE: 'Open the link (share page P17)',
  /** Prototype: the marks of the simulated actions. The prototype has no real link and no real share. */
  TOOL_MARK: 'Prototype tool',
  SIMULATED_SEND: 'Simulated: no message goes to a person.',
  SIMULATED_OUTSIDE: 'Simulated: no real link, image, or share.',
  SIMULATED_PROGRESS: 'Simulated: the prototype makes no real link.',
  STOP_LINES: Object.freeze(['All share links of this hand stop now.', 'Images that you sent do not change.', 'Hand cards in chats stay.']),
  GO_TO_CHAT: 'Go to chat',
  CLOSE_LABEL: 'Close',
  FRIEND_SELECTED_LABEL: 'Selected',
});

const TITLE_TEXTS = Object.freeze({
  [SHARE_CHANNEL.FRIEND]: (handNumber) => `Send hand ${handNumber} to a friend`,
  [SHARE_CHANNEL.OUTSIDE]: (handNumber) => `Share hand ${handNumber} outside`,
});

const FIELDS_TITLES = Object.freeze({
  [SHARE_CHANNEL.FRIEND]: 'Shown fields - Send to friend',
  [SHARE_CHANNEL.OUTSIDE]: 'Shown fields - Share outside',
});

/** What a page of P15 can do with no network (P15-AC, P15-Y). */
const NO_NETWORK_LINES = Object.freeze({
  [SHARE_CHANNEL.FRIEND]: 'The card waits and goes when the network is back.',
  [SHARE_CHANNEL.OUTSIDE]: 'Copy link and the system share need the network.',
});

const METHOD_TEXTS = Object.freeze({
  [SHARE_METHOD.COPY_LINK]: 'Copy link',
  [SHARE_METHOD.SAVE_IMAGE]: 'Save image',
  [SHARE_METHOD.SYSTEM_SHARE]: 'Open the system share',
});

/** The five results (M7-05-R12). The App never says "sent", "delivered", or "shared" (R13). */
const RESULT_TEXTS = Object.freeze({
  [SHARE_RESULT.LINK_COPIED]: 'Link copied',
  [SHARE_RESULT.IMAGE_SAVED]: 'Image saved',
  [SHARE_RESULT.HANDED_TO_SYSTEM]: 'Handed to the system',
  [SHARE_RESULT.CANCELED]: 'Canceled',
  [SHARE_RESULT.FAILED]: 'Failed',
});

const FAILURE_TEXTS = Object.freeze({
  [SHARE_FAILURE.NO_LINK]: 'no link was made',
  /** Prototype: the PRD gives no text for this reason (M7-05-R12). */
  [SHARE_FAILURE.NO_PHOTO_ACCESS]: 'the App has no access to the photos',
});

/** The texts of the share page (P17) and of the link preview (P17-D). */
export const SHARE_PAGE_TEXT = Object.freeze({
  PRODUCT_NAME: 'Poker APP',
  PAGE_TITLE: 'Shared hand',
  TAB_TITLE: 'Poker APP · Shared hand',
  LEGEND: 'Highlight = a value that is not sure',
  READ_ONLY: 'Read-only page. It shows one shared hand.',
  INTRODUCTION: 'Hand records and review for live tournaments.',
  GET_THE_APP: 'Get the app',
  STOPPED_TITLE: 'Sharing has stopped',
  STOPPED_LINE: 'The player stopped the share, or the link is not correct.',
  CHAT_APPLICATION: 'Chat application',
  IMAGE_CARD: 'Image card',
  PREVIEW_DOMAIN: 'share.example',
  CHAT_REPLY: 'Nice hand. I open the link.',
  /** Prototype: the mark and the back control of the browser page. */
  BROWSER_MARK: 'Browser page, not in the App',
  BACK: 'Back',
  /** Prototype: the message of "Get the app", because the PRD gives no target (P3-Q10). */
  GET_THE_APP_MESSAGE: '"Get the app" has no target in the PRD yet (P3-Q10).',
});

const FIELD_LABELS = Object.freeze({
  [SHARE_FIELD.HOLE_CARDS]: 'Hero hole cards',
  [SHARE_FIELD.BOARD]: 'Board',
  [SHARE_FIELD.ACTIONS]: 'Actions and amounts',
  [SHARE_FIELD.RESULT]: 'Result',
  [SHARE_FIELD.LEVEL]: 'Level and SB/BB/Ante',
  [SHARE_FIELD.STACK]: 'Hero stack and BB depth',
  [SHARE_FIELD.TOURNAMENT]: 'Tournament name and date',
  [SHARE_FIELD.NOTES]: 'Notes',
  [SHARE_FIELD.NICKNAME]: 'My nickname',
  [SHARE_FIELD.STAGE]: 'Tournament stage',
});

/** The short names of the line "Hidden: ..." (drafts P15-A and P15-H). */
const FIELD_SHORT_NAMES = Object.freeze({
  [SHARE_FIELD.HOLE_CARDS]: 'Hole cards',
  [SHARE_FIELD.BOARD]: 'Board',
  [SHARE_FIELD.ACTIONS]: 'Actions',
  [SHARE_FIELD.RESULT]: 'Result',
  [SHARE_FIELD.LEVEL]: 'Level',
  [SHARE_FIELD.STACK]: 'Stack',
  [SHARE_FIELD.TOURNAMENT]: 'Tournament name',
  [SHARE_FIELD.NOTES]: 'Notes',
  [SHARE_FIELD.NICKNAME]: 'My nickname',
  [SHARE_FIELD.STAGE]: 'Stage',
});

/**
 * The label of the switch of a field (P15-B).
 * @param {string} field - a SHARE_FIELD value
 * @returns {string} for example "Hero stack and BB depth"
 */
export function fieldLabel(field) {
  return FIELD_LABELS[field] ?? field;
}

/**
 * The title of a page of P15 (P15-Q, P15-S).
 * @param {number} handNumber - the number of the hand
 * @param {string} channel - a SHARE_CHANNEL value
 * @returns {string} for example "Send hand 26 to a friend" or "Share hand 26 outside"
 */
export function shareTitleText(handNumber, channel) {
  return TITLE_TEXTS[channel](handNumber);
}

/**
 * The title of the panel of the switches. It names the channel, because each channel keeps its own selection (P15-Z).
 * @param {string} channel - a SHARE_CHANNEL value
 * @returns {string} for example "Shown fields - Send to friend"
 */
export function fieldsTitleText(channel) {
  return FIELDS_TITLES[channel];
}

/**
 * The line below "No network" (P15-AC, P15-Y).
 * @param {string} channel - a SHARE_CHANNEL value
 * @returns {string} the line
 */
export function noNetworkText(channel) {
  return NO_NETWORK_LINES[channel];
}

/**
 * The text of a method of "Share outside" (M7-05-R1).
 * @param {string} method - a SHARE_METHOD value
 * @returns {string} for example "Copy link"
 */
export function methodText(method) {
  return METHOD_TEXTS[method];
}

/**
 * The status line of "Share outside" (P15-T to P15-X, M7-05-R12). It shows one result.
 * @param {{ kind: string, reason: string | null }} result - the result (share-view.js)
 * @returns {string} for example "Status: ✓ Link copied", "Status: Canceled", or "Status: ! Failed: no link was made"
 */
export function shareStatusText({ kind, reason }) {
  if (kind === SHARE_RESULT.FAILED) {
    return `Status: ${FAILURE_MARK} ${RESULT_TEXTS[kind]}: ${FAILURE_TEXTS[reason]}`;
  }
  return kind === SHARE_RESULT.CANCELED ? `Status: ${RESULT_TEXTS[kind]}` : `Status: ${DONE_MARK} ${RESULT_TEXTS[kind]}`;
}

/**
 * The line of the link of the hand (P15-S, P15-T).
 * @param {string | null} addressText - the address of the newest active link, or null if the hand has no link
 * @returns {string} for example "Link: share.example/h/7Fq2x9" or "Link: made when you share"
 */
export function shareLinkText(addressText) {
  return addressText ? `Link: ${addressText}` : SHARE_TEXT.NO_LINK_YET;
}

/**
 * The line of the current selection of "Send to friend" (M7-07-R4, P15-Q).
 * @param {number} shownCount - the number of shown fields
 * @param {number} fieldCount - the number of fields that the hand has (M7-03-R17)
 * @returns {string} for example "Shown: 8 of 10 fields"
 */
export function shownCountText(shownCount, fieldCount) {
  return `Shown: ${fieldsCountText(shownCount, fieldCount)} fields`;
}

/**
 * The count of the panel of the switches (P15-Z).
 * @param {number} shownCount - the number of shown fields
 * @param {number} fieldCount - the number of fields that the hand has
 * @returns {string} for example "8 of 10"
 */
export function fieldsCountText(shownCount, fieldCount) {
  return `${shownCount} of ${fieldCount}`;
}

/**
 * The line of the hidden fields of "Share outside" (P15-S, M7-07-R4).
 * @param {string[]} hiddenFields - the hidden fields, in the order of the switches
 * @returns {string} for example "Hidden: Notes, My nickname", "Hidden: Hole cards, Board, Actions, and 2 more", or
 *   "Hidden: None" (prototype) with no hidden field
 */
export function hiddenFieldsText(hiddenFields) {
  if (hiddenFields.length === 0) {
    return 'Hidden: None';
  }
  const names = hiddenFields.map((field) => FIELD_SHORT_NAMES[field] ?? field);
  if (names.length <= NAMED_HIDDEN_FIELDS) {
    return `Hidden: ${names.join(', ')}`;
  }
  return `Hidden: ${names.slice(0, NAMED_HIDDEN_FIELDS).join(', ')}, and ${names.length - NAMED_HIDDEN_FIELDS} more`;
}

/**
 * The text of the send control (M7-04-R2).
 * @param {string | null} nickname - the selected friend, or null with no friend
 * @returns {string} "Send to Mika" or "Send"
 */
export function sendButtonText(nickname) {
  return nickname ? `Send to ${nickname}` : SHARE_TEXT.SEND;
}

/**
 * The title of the example of the system share sheet (P15-K).
 * @param {number} handNumber - the number of the hand
 * @returns {string} for example "Hand 19 · 1 image and 1 link"
 */
export function shareSheetTitleText(handNumber) {
  return `Hand ${handNumber} · 1 image and 1 link`;
}

/**
 * The title of the confirmation of "Stop sharing" (P15-M).
 * @param {number} handNumber - the number of the hand
 * @returns {string} for example "Stop sharing hand 19?"
 */
export function stopTitleText(handNumber) {
  return `Stop sharing hand ${handNumber}?`;
}

/**
 * The result strip on P08 after a send (P15-AD).
 * @param {string} nickname - the friend
 * @returns {string} for example "Sent to Mika"
 */
export function sentToText(nickname) {
  return `Sent to ${nickname}`;
}
