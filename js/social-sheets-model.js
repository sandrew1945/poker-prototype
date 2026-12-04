/**
 * The content of the panels and the dialogs that P13 (Friends) and P14
 * (Chat) share: the menu of a person (P13-C, P14-B), the confirmation of a
 * block (P13-D, P14-H), the report (P13-M, P14-G), "Report received" (P13-N),
 * the player of a QR code (P13-J), and the examples of system screens: the
 * share sheet of the invite link and the lock screen (P13-P).
 *
 * Block, report, and the notification settings need a network (M7-08-R14);
 * a friend request too (M7-01-R12). Without a network, these controls are not
 * available. All functions are pure.
 */
import { findFriend } from './chat.js';
import { hasSentRequest, isReportReason } from './friends.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import {
  blockConfirmTexts, FRIENDS_TEXT, notificationText, REPORT_REASON_ORDER, reportedMessageText, reportNoteText,
  reportReasonText, reportReceivedTexts, reportTitleText,
} from './social-labels.js';
import { MENU_SOURCE, SHEET_KIND } from './social-view.js';

/**
 * Builds the content of the open sheet.
 * @param {object | null} sheet - the sheet of the page state (social-view.js), or null
 * @param {{ social: object, isNetworkOn: boolean, findMessage: (id: string) => object | null }} input - the social
 *   data, the condition "Network", and the lookup of a reported message
 * @returns {object | null} the model of the sheet, or null; a sheet of P14-D (HANDS) is built by chat-model.js
 */
export function buildSheetModel(sheet, { social, isNetworkOn, findMessage }) {
  if (!sheet) {
    return null;
  }
  const builders = {
    [SHEET_KIND.MENU]: () => menuModel(sheet, social, isNetworkOn),
    [SHEET_KIND.CONFIRM_BLOCK]: () => confirmBlockModel(sheet, isNetworkOn),
    [SHEET_KIND.REPORT]: () => reportModel(sheet, isNetworkOn, findMessage),
    [SHEET_KIND.REPORT_RECEIVED]: () => reportReceivedModel(sheet, isNetworkOn),
    [SHEET_KIND.PLAYER]: () => playerModel(sheet, social, isNetworkOn),
    [SHEET_KIND.SHARE]: shareModel,
    [SHEET_KIND.LOCK_SCREEN]: lockScreenModel,
  };
  const builder = builders[sheet.kind];
  return builder ? builder() : null;
}

function menuModel(sheet, social, isNetworkOn) {
  const friend = sheet.source === MENU_SOURCE.CHAT ? findFriend(social, sheet.nickname) : null;
  return {
    kind: SHEET_KIND.MENU,
    title: sheet.nickname,
    mute: friend ? { isOn: friend.isMuted, isEnabled: isNetworkOn } : null,
    canAct: isNetworkOn,
  };
}

/** The confirmation on P13 also says where the player can unblock (P13-D). P14-H has no such line. */
function confirmBlockModel(sheet, isNetworkOn) {
  const texts = blockConfirmTexts(sheet.nickname);
  const lines = sheet.isFromChat ? texts.lines : [...texts.lines, FRIENDS_TEXT.UNBLOCK_HINT];
  return { kind: SHEET_KIND.CONFIRM_BLOCK, title: texts.title, lines, key: texts.key, canBlock: isNetworkOn };
}

function reportModel(sheet, isNetworkOn, findMessage) {
  const found = sheet.messageId ? findMessage(sheet.messageId) : null;
  const isMessage = Boolean(found);
  return {
    kind: SHEET_KIND.REPORT,
    title: isMessage ? FRIENDS_TEXT.REPORT_MESSAGE_TITLE : reportTitleText(sheet.nickname),
    messageLine: isMessage ? reportedMessageText(sheet.nickname, found.message.time, found.message.card !== null) : null,
    reasons: REPORT_REASON_ORDER.map((reason) => ({ reason, text: reportReasonText(reason), isSelected: sheet.reason === reason })),
    details: sheet.details,
    note: reportNoteText(sheet.nickname),
    canSend: isNetworkOn && isReportReason(sheet.reason),
  };
}

function reportReceivedModel(sheet, isNetworkOn) {
  const texts = reportReceivedTexts(sheet.nickname);
  return { kind: SHEET_KIND.REPORT_RECEIVED, title: FRIENDS_TEXT.REPORT_RECEIVED, ...texts, canBlock: isNetworkOn };
}

function playerModel(sheet, social, isNetworkOn) {
  const isSent = hasSentRequest(social, sheet.nickname);
  return { kind: SHEET_KIND.PLAYER, nickname: sheet.nickname, isSent, canSend: isNetworkOn && !isSent };
}

function shareModel() {
  return {
    kind: SHEET_KIND.SHARE,
    title: FRIENDS_TEXT.SHARE_SHEET_TITLE,
    link: SAMPLE_DATA.social.inviteLink,
    targets: [...FRIENDS_TEXT.SHARE_TARGETS],
  };
}

function lockScreenModel() {
  const { time, date, notifications } = SAMPLE_DATA.social.lockScreen;
  return {
    kind: SHEET_KIND.LOCK_SCREEN,
    time,
    date,
    notifications: notifications.map((notification, index) => ({
      index,
      text: notificationText(notification.nickname, notification.kind),
      age: notification.age,
      productName: FRIENDS_TEXT.PRODUCT_NAME,
    })),
  };
}
