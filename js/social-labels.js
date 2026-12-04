/**
 * The English texts of the pages P13 (Friends) and P14 (Chat). The texts
 * come from the tables of the texts below the drafts P13-friends-v2-1 to -6
 * and P14-chat-v2-1 to -3 of "Poker PRD Part 3", section 5.3. A text that the
 * drafts do not give is marked "prototype" below. All functions are pure.
 */
import { REPORT_REASON } from './friends.js';

export const FRIENDS_TEXT = Object.freeze({
  TITLE: 'Friends',
  ADD_FRIEND_KEY: '+ Add friend',
  FRIEND_REQUEST: 'Friend request',
  ACCEPT: 'Accept',
  DECLINE: 'Decline',
  FRIENDS_SECTION: 'Friends',
  MUTED: 'Muted',
  NOTIFICATIONS: 'Notifications',
  ALL_MESSAGE_NOTIFICATIONS: 'All message notifications',
  SILENT_DURING_TOURNAMENT: 'Silent during a tournament',
  NO_SOUND: 'No sound and no vibration',
  BLOCK_LIST: 'Block list',
  OFF_IN_SYSTEM: 'Notifications are off in the system settings of the phone.',
  OPEN_SETTINGS: 'Open settings',
  NO_NETWORK: 'No network',
  REQUEST_NEEDS_NETWORK: 'A friend request needs a network.',
  /** Prototype: the line of the notice on the friend list (M7-01-R12, M7-08-R14). */
  LIST_NEEDS_NETWORK: 'Friend requests, block, report, and notifications need a network.',
  /** Prototype: the friend list of a player with no friends. */
  NO_FRIENDS: 'No friends yet',
  ADD_FRIEND_TITLE: 'Add friend',
  NICKNAME_TAB: 'Nickname',
  QR_CODE_TAB: 'QR code',
  INVITE_LINK_TAB: 'Invite link',
  FULL_NICKNAME_LABEL: 'Full nickname of your friend',
  FIND: 'Find',
  SEND_FRIEND_REQUEST: 'Send friend request',
  REQUEST_SENT: 'Request sent',
  NO_PLAYER: 'No player has this nickname',
  TYPE_FULL_NICKNAME: 'Type the full nickname of your friend.',
  OWN_NICKNAME: 'This is your nickname. You cannot add yourself.',
  MY_QR_CODE: 'My QR code',
  SCAN_HINT: 'Your friend scans this code with the App.',
  SCAN_KEY: 'Scan a QR code',
  POINT_CAMERA: 'Point the camera at the QR code',
  NO_CAMERA: 'No camera permission',
  NO_CAMERA_LINE: 'To scan a QR code, allow the camera in the system settings of the phone.',
  OTHER_METHODS: 'You can also add a friend with the nickname or with an invite link.',
  INVITE_TITLE: 'Send an invite link to your friend.',
  INVITE_STEPS: Object.freeze([
    'You share the link, for example in a chat app.',
    'Your friend opens the link in this App.',
    'Your friend sends you a friend request.',
    'You accept the request.',
  ]),
  MAKE_INVITE: 'Make invite link and share',
  BLOCK_LIST_TITLE: 'Block list',
  UNBLOCK: 'Unblock',
  BLOCKED_NOTE: 'A blocked person cannot send you messages, hand cards, or friend requests.',
  UNBLOCK_NOTE: 'After Unblock, you are friends again as before.',
  /** The empty block list (the note below the draft P13-friends-v2-5). */
  NO_BLOCKED: 'No blocked people',
  BLOCK: 'Block',
  REPORT: 'Report',
  CANCEL: 'Cancel',
  UNBLOCK_HINT: 'You can unblock in the block list.',
  REPORT_MESSAGE_TITLE: 'Report this message',
  SELECT_REASON: 'Select one reason',
  DETAILS: 'Details (optional)',
  DETAILS_PLACEHOLDER: 'Write what occurred',
  SEND_REPORT: 'Send report',
  REPORT_RECEIVED: 'Report received',
  NOT_NOW: 'Not now',
  PRODUCT_NAME: 'Poker APP',
  /** Prototype: the type of a text message in the line of a reported message (P14-G gives "Hand card"). */
  TEXT_MESSAGE: 'Message',
  /** Prototype tool: the mark of a screen of the phone system that the prototype shows as an example. */
  SYSTEM_SCREEN_MARK: 'System screen (example)',
  /** Prototype tool: the note of P13-Q. The settings of the phone are a system screen. */
  SYSTEM_OFF_NOTE: 'The settings of the phone turned off the notifications of the App.',
  /** Prototype tool: the close control of a system screen of the prototype. */
  CLOSE_EXAMPLE: 'Close',
  /** Prototype: the system share sheet of the invite link. */
  SHARE_SHEET_TITLE: 'Invite to Poker APP',
  SHARE_TARGETS: Object.freeze(['Messages', 'WhatsApp', 'WeChat', 'Copy link']),
  MENU_LABEL: 'Menu',
  CLOSE_LABEL: 'Close',
});

export const CHAT_TEXT = Object.freeze({
  MUTE_MESSAGES: 'Mute messages',
  MUTE_NOTE: 'Mute stops the system notifications of this friend only.',
  NO_NETWORK: 'No network. Messages go when the network is back.',
  SENT: 'Sent',
  QUEUED: 'Queued',
  NOT_SENT: 'Not sent',
  SEND_AGAIN: 'Send again',
  CANCEL: 'Cancel',
  QUEUED_CARD: 'Queued · goes automatically',
  ADD_HAND: '+ Hand',
  MESSAGE_PLACEHOLDER: 'Message',
  SEND: 'Send',
  RECENT_HANDS: 'Recent hands',
  NOT_IN_LIST: 'Folds with no cards and skipped hands are not in this list.',
  /** Prototype: the list "Recent hands" with no record that the player can share. */
  NO_HANDS: 'No hands to share yet.',
  DRAFT: 'Draft',
  TO_PARSE: 'To parse',
  IMPORTANT: 'Important',
});

const REPORT_REASON_TEXTS = Object.freeze({
  [REPORT_REASON.SPAM]: 'Spam or advertising',
  [REPORT_REASON.ABUSE]: 'Abuse or harassment',
  [REPORT_REASON.CHEATING]: 'Cheating or collusion',
  [REPORT_REASON.OTHER]: 'Other',
});

/** The reasons of a report in the order of the drafts. */
export const REPORT_REASON_ORDER = Object.freeze([REPORT_REASON.SPAM, REPORT_REASON.ABUSE, REPORT_REASON.CHEATING, REPORT_REASON.OTHER]);

/** The kinds of a system notification on the lock screen (P13-P, M7-08-R11). */
export const NOTIFICATION_KIND = Object.freeze({ HAND: 'hand', MESSAGE: 'message', REQUEST: 'request' });

/**
 * @param {number} count - the number of requests
 * @returns {string} for example "Friend requests · 1"
 */
export function friendRequestsTitle(count) {
  return `Friend requests · ${count}`;
}

/**
 * @param {string} nickname - the nickname of a friend
 * @returns {string} for example "Leo88 is your friend already" (M7-01-R10)
 */
export function friendAlreadyText(nickname) {
  return `${nickname} is your friend already`;
}

/**
 * @param {number} count - the number of blocked people
 * @returns {string} for example "Blocked · 1"
 */
export function blockedCountText(count) {
  return `Blocked · ${count}`;
}

/**
 * The texts of the confirmation of a block (P13-D, P14-H; M7-08-R2).
 * @param {string} nickname - the nickname
 * @returns {{ title: string, lines: string[], key: string }} the texts
 */
export function blockConfirmTexts(nickname) {
  return {
    title: `Block ${nickname}?`,
    lines: [`${nickname} cannot send you messages, hand cards, or friend requests.`, `The App does not tell ${nickname}.`],
    key: FRIENDS_TEXT.BLOCK,
  };
}

/**
 * @param {string} nickname - the nickname
 * @returns {string} for example "Report RiverKid"
 */
export function reportTitleText(nickname) {
  return `Report ${nickname}`;
}

/**
 * @param {string} nickname - the nickname
 * @returns {string} for example "The App does not tell RiverKid who made this report." (M7-08-R8)
 */
export function reportNoteText(nickname) {
  return `The App does not tell ${nickname} who made this report.`;
}

/**
 * The line of a reported message (P14-G).
 * @param {string} nickname - the friend
 * @param {string} time - the time of the message
 * @param {boolean} isCard - true for a hand card
 * @returns {string} for example "Mika · 16:24 · Hand card"
 */
export function reportedMessageText(nickname, time, isCard) {
  return `${nickname} · ${time} · ${isCard ? 'Hand card' : FRIENDS_TEXT.TEXT_MESSAGE}`;
}

/**
 * @param {string} reason - a REPORT_REASON value
 * @returns {string} for example "Abuse or harassment"
 */
export function reportReasonText(reason) {
  return REPORT_REASON_TEXTS[reason] ?? '';
}

/**
 * The question after a report (P13-N; M7-08-R6).
 * @param {string} nickname - the nickname
 * @returns {{ question: string, blockKey: string }} the texts
 */
export function reportReceivedTexts(nickname) {
  return { question: `Do you also want to block ${nickname}?`, blockKey: `Block ${nickname}` };
}

/**
 * The text of a system notification (P13-P; M7-08-R11): the nickname and the type only.
 * @param {string} nickname - the nickname
 * @param {string} kind - a NOTIFICATION_KIND value
 * @returns {string} for example "Mika sent you a hand"
 */
export function notificationText(nickname, kind) {
  if (kind === NOTIFICATION_KIND.HAND) {
    return `${nickname} sent you a hand`;
  }
  return kind === NOTIFICATION_KIND.REQUEST ? `${nickname} sent you a friend request` : `${nickname} sent you a message`;
}

/**
 * Prototype tool: the note of the simulated scan (P13-H).
 * @param {string} nickname - the player of the sample picture
 * @returns {string} the note
 */
export function scanNoteText(nickname) {
  return `Tap the picture: the prototype simulates the scan of the code of ${nickname}.`;
}

/**
 * The title of the list of P14-D.
 * @param {string} nickname - the friend
 * @returns {string} for example "Send a hand to Mika"
 */
export function sendHandTitle(nickname) {
  return `Send a hand to ${nickname}`;
}

/**
 * The line of a record in the list of P14-D.
 * @param {{ handNumber: number, context: object }} record - the record
 * @returns {string} for example "#26 · 16:13 · L5 · SB"
 */
export function recentHandText(record) {
  const { time, level, heroPosition } = record.context;
  return [`#${record.handNumber}`, time, level, heroPosition].filter((part) => part).join(' · ');
}
