/**
 * The English texts of the pages P15 (Hand card and share) and P17
 * (Read-only share page), and of the result strip on P08. The texts come from
 * the tables of the texts below the drafts P15-card-share-v2-1 to -5 and
 * P17-share-page-v2-1 and -2 of "Poker PRD Part 3", section 5.3. A few texts
 * of the prototype are not in the drafts: they are marked "prototype" below.
 * All functions are pure.
 */
import { SHARE_FIELD, SHARE_FIELD_ORDER } from './share-fields.js';

/** The number of hidden fields that the line "Hidden: ..." names before "and N more" (draft P15-H). */
const NAMED_HIDDEN_FIELDS = 3;

export const SHARE_TEXT = Object.freeze({
  EDIT: 'Edit',
  SEND_TO: 'Send to',
  ALL_FRIENDS: 'All friends',
  SEND: 'Send',
  NOTE_PLACEHOLDER: 'Add a note (optional)',
  SYSTEM_SHARE: 'System share (image and link)',
  NO_FRIENDS_TITLE: 'No friends yet',
  NO_FRIENDS_LINE: 'Add a friend to send hand cards.',
  ADD_FRIEND: 'Add friend',
  NOTHING_TITLE: 'Nothing to send',
  NOTHING_LINE: 'Show a minimum of one of these fields: Hero hole cards, Board, Actions and amounts.',
  EDIT_FIELDS: 'Edit the shown fields',
  NO_NETWORK_TITLE: 'No network',
  NO_NETWORK_LINES: Object.freeze(['System share needs network.', 'A card to a friend waits in the queue.']),
  LINK_ACTIVE: 'Link is active',
  STOP_SHARING: 'Stop sharing',
  FIELDS_TITLE: 'Shown fields',
  DONE: 'Done',
  SYSTEM_SHARE_ONLY: 'System share only',
  PROGRESS_TITLE: 'Making the image and the link…',
  PROGRESS_LINE: 'The share sheet opens after this.',
  CANCEL: 'Cancel',
  SHARE_TARGETS: Object.freeze(['Chat app', 'Mail', 'Copy link', 'More']),
  SAVE_IMAGE: 'Save image',
  /** Prototype: the control of the example of the share sheet that opens the share page (P17). */
  OPEN_SHARE_PAGE: 'Open the link (share page P17)',
  STOP_LINES: Object.freeze(['All share links of this hand stop now.', 'Images that you sent do not change.', 'Hand cards in chats stay.']),
  GO_TO_CHAT: 'Go to chat',
  SHARED: 'Shared',
  CLOSE_LABEL: 'Close',
  FRIEND_SELECTED_LABEL: 'Selected',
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
 * The title of P15.
 * @param {number} handNumber - the number of the hand
 * @returns {string} for example "Share hand 19"
 */
export function shareTitleText(handNumber) {
  return `Share hand ${handNumber}`;
}

/**
 * The line of the current selection (M7-07-R4).
 * @param {number} shownCount - the number of shown fields
 * @returns {string} for example "Shown: 8 of 10 fields"
 */
export function shownCountText(shownCount) {
  return `Shown: ${shownCount} of ${SHARE_FIELD_ORDER.length} fields`;
}

/**
 * The count of the panel of the switches (P15-B).
 * @param {number} shownCount - the number of shown fields
 * @returns {string} for example "7 of 10"
 */
export function fieldsCountText(shownCount) {
  return `${shownCount} of ${SHARE_FIELD_ORDER.length}`;
}

/**
 * The line of the hidden fields (P15-A, P15-H).
 * @param {string[]} hiddenFields - the hidden fields, in the order of the switches
 * @returns {string | null} for example "Hidden: Notes, My nickname" or "Hidden: Hole cards, Board, Actions, and 2 more";
 *   null with no hidden field
 */
export function hiddenFieldsText(hiddenFields) {
  if (hiddenFields.length === 0) {
    return null;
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
 * The time of the newest share link of a hand (P15-L).
 * @param {string} madeAt - the clock time
 * @returns {string} for example "Made at 16:21"
 */
export function linkMadeAtText(madeAt) {
  return `Made at ${madeAt}`;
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
 * The result strip on P08 after a send (P15-N).
 * @param {string} nickname - the friend
 * @returns {string} for example "Sent to Mika"
 */
export function sentToText(nickname) {
  return `Sent to ${nickname}`;
}
