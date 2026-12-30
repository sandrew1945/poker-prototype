/**
 * The content of the page P14 (Chat): the drafts P14-chat-v2-1 to -3 of
 * "Poker PRD Part 3", section 5.3. The route "#/P14/Mika" is the chat with a
 * friend. The route "#/P14/card-Mika-5" is the full record of a hand card
 * that the player cannot change (P14-E, P14-F).
 *
 * The messages show in the order of the time (M7-02-R3): the messages of the
 * friend at the left, the own messages at the right. A time shows below the
 * last message of a group of the same sender at the same time. An own message
 * shows its state (M7-02-R4). All functions are pure.
 */
import { findMessage, MESSAGE_FROM, MESSAGE_KIND, MESSAGE_STATUS } from './chat.js';
import { buildCardRecordModel, buildHandCardModel } from './hand-card-model.js';
import { recentShareableRecords } from './hand-card.js';
import { buildDetailPanel } from './hand-detail-panels.js';
import { PANEL_KIND } from './hand-detail-view.js';
import { isHandEnded } from './hand-ended.js';
import { resolveStandardRecord, standardRecordOf } from './hand-record.js';
import { buildMissingRows } from './missing-information.js';
import { shortPositionName } from './positions.js';
import { CHAT_TEXT, recentHandText, sendHandTitle } from './social-labels.js';
import { buildSheetModel } from './social-sheets-model.js';
import { SHEET_KIND, socialViewOf } from './social-view.js';
import { tagLabelsOf } from './tags.js';
import { findRecord } from './tournament.js';

/**
 * Builds the content of a chat.
 * @param {{ social: object, nickname: string, view: object | null, isNetworkOn: boolean, tournament: object | null,
 *   handDetail?: object | null }} input - the social data, the friend, the page state, the condition "Network", the
 *   tournament of the session, and the pop-up "Missing information" of a hand of "Recent hands" (hand-detail-view.js)
 * @returns {object | null} the model of the page, or null if the friend does not exist
 */
export function buildChatModel({ social, nickname, view, isNetworkOn, tournament, handDetail = null }) {
  const friend = social.friends.find((candidate) => candidate.nickname === nickname);
  if (!friend) {
    return null;
  }
  const { sheet } = socialViewOf(view);
  return {
    nickname: friend.nickname,
    notice: isNetworkOn ? null : CHAT_TEXT.NO_NETWORK,
    messages: friend.messages.map((message, index) => messageModel(message, friend.messages[index + 1] ?? null)),
    sheet:
      sheet && sheet.kind === SHEET_KIND.HANDS
        ? handsSheetModel(friend.nickname, tournament)
        : buildSheetModel(sheet, { social, isNetworkOn, findMessage: (id) => findMessage(social, id) }),
    missing: missingPopUpModel(handDetail, tournament),
  };
}

/** The pop-up "Missing information" of a hand of "Recent hands" (M7-03-R16). It is the pop-up of P08 (P08-V, P15-P). */
function missingPopUpModel(handDetail, tournament) {
  const record = handDetail && tournament ? findRecord(tournament, handDetail.recordId) : null;
  const standard = record ? standardRecordOf(record) : null;
  if (!standard || handDetail.panel?.kind !== PANEL_KIND.MISSING) {
    return null;
  }
  const missingRows = buildMissingRows(resolveStandardRecord(standard, record), {
    context: record.context, playerCount: tournament.playerCount, openItem: handDetail.openItem,
  });
  return buildDetailPanel(handDetail.panel, { record, resolved: null, tournament, bigBlind: null, missingRows });
}

/**
 * Builds the content of the full record of a card message (P14-E, P14-F).
 * @param {object} social - the social data
 * @param {string} messageId - the ID of the message
 * @returns {object | null} the model, or null if no card message has this ID
 */
export function buildCardRecordPageModel(social, messageId) {
  const found = findMessage(social, messageId);
  if (!found || found.message.kind !== MESSAGE_KIND.CARD) {
    return null;
  }
  const { friend, message } = found;
  const friendNickname = message.from === MESSAGE_FROM.FRIEND ? friend.nickname : null;
  return buildCardRecordModel(message.card, { friendNickname, sentAt: message.time });
}

function messageModel(message, next) {
  const isOwn = message.from === MESSAGE_FROM.ME;
  const isCard = message.kind === MESSAGE_KIND.CARD;
  const isQueuedCard = isCard && message.status === MESSAGE_STATUS.QUEUED;
  return {
    id: message.id,
    isOwn,
    text: isCard ? null : message.text,
    card: isCard ? buildHandCardModel(message.card) : null,
    canOpenRecord: isCard && !message.card.isParsing && !isQueuedCard,
    isQueuedCard,
    status: isOwn ? message.status : null,
    timeLine: timeLineOf(message, next),
  };
}

/**
 * The line below a message: the time, and "Sent" for an own message (P14-A). A queued message and a message that
 * was not sent show their state instead (P14-C). The time shows once for a group of the same sender at the same time.
 */
function timeLineOf(message, next) {
  if (message.from === MESSAGE_FROM.ME && message.status !== MESSAGE_STATUS.SENT) {
    return null;
  }
  const time = message.dateLabel ? `${message.dateLabel} · ${message.time}` : message.time;
  const isGrouped = next && next.from === message.from && next.time === message.time && next.dateLabel === message.dateLabel && next.status === message.status;
  if (isGrouped) {
    return null;
  }
  return message.from === MESSAGE_FROM.ME ? `${time} · ${CHAT_TEXT.SENT}` : time;
}

/** P14-D: the records that the player can share, the newest first (M7-04-R10, M7-03-R10). A hand must be over (M6-01-R24). */
function handsSheetModel(nickname, tournament) {
  const records = recentShareableRecords(tournament).filter((record) => isHandEnded(record, tournament));
  const rows = records.map((record) => ({
    recordId: record.id,
    text: recentHandText({ ...record, context: { ...record.context, heroPosition: displayPosition(record.context.heroPosition) } }),
    marks: [
      ...tagLabelsOf(record),
      record.isDraft ? CHAT_TEXT.DRAFT : null,
      record.isToParse ? CHAT_TEXT.TO_PARSE : null,
    ].filter((mark) => mark),
    shorthand: record.text,
  }));
  return {
    kind: SHEET_KIND.HANDS,
    title: sendHandTitle(nickname),
    subtitle: CHAT_TEXT.RECENT_HANDS,
    rows,
    emptyText: rows.length === 0 ? CHAT_TEXT.NO_HANDS : null,
    note: CHAT_TEXT.NOT_IN_LIST,
  };
}

function displayPosition(position) {
  return position ? shortPositionName(position) : null;
}
