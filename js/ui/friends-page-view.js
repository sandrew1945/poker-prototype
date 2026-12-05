/**
 * Shows the page P13 (Friends) from its model (friends-model.js): the friend
 * list (P13-A, P13-Q), "+ Add friend" with its three methods (P13-B, P13-E to
 * P13-G, P13-I, P13-K, P13-L), the scan of a QR code (P13-H), and the block
 * list (P13-O). The panels and the dialogs are in social-sheets-view.js.
 * Layout: the drafts P13-friends-v2-1 to -6 of "Poker PRD Part 3".
 *
 * Each control has a data attribute that pages/p13-friends.js reads. Text
 * goes into the page only as text.
 */
import { SEARCH_RESULT } from '../friends.js';
import { QR_SIZE, qrPattern } from '../qr-pattern.js';
import { FRIENDS_TEXT, scanNoteText } from '../social-labels.js';
import { ADD_TAB, FRIENDS_SCREEN } from '../social-view.js';
import { buildButton, buildElement } from './dom.js';
import { buildNoticeBox } from './notice-view.js';
import { buildFieldMessage, buildTitleBar } from './part1-view.js';
import { buildAvatar, buildSwitch, renderSocialLayer } from './social-sheets-view.js';

/** The ID of the box of the nickname of the search. */
export const NICKNAME_INPUT_ID = 'friends-nickname';

/** The ID of the scroll area of the page. */
export const FRIENDS_BODY_ID = 'friends-body';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const NICKNAME_MAX_LENGTH = '40';

const TABS = Object.freeze([
  { tab: ADD_TAB.NICKNAME, text: FRIENDS_TEXT.NICKNAME_TAB },
  { tab: ADD_TAB.QR_CODE, text: FRIENDS_TEXT.QR_CODE_TAB },
  { tab: ADD_TAB.INVITE_LINK, text: FRIENDS_TEXT.INVITE_LINK_TAB },
]);

/**
 * Makes the parts of the page.
 * @param {object} model - the model of the page
 * @returns {HTMLElement[]} the parts: the title bar, the notice, the body, and the layer of the sheets
 */
export function buildFriendsPage(model) {
  const layer = buildElement('div', { className: 'social-layer', attributes: { id: 'friends-layer' } });
  renderSocialLayer(layer, model.sheet);
  const screens = {
    [FRIENDS_SCREEN.ADD]: buildAddFriend,
    [FRIENDS_SCREEN.SCAN]: buildScan,
    [FRIENDS_SCREEN.BLOCKED]: buildBlockList,
  };
  const build = screens[model.screen] ?? buildFriendList;
  return [...build(model), layer].filter((part) => part !== null);
}

// ---- P13-A: the friend list ------------------------------------------------

function buildFriendList(model) {
  return [
    buildTitleBar({ title: FRIENDS_TEXT.TITLE, side: { control: 'add-friend', label: FRIENDS_TEXT.ADD_FRIEND_KEY } }),
    model.notice ? buildNotice(model.notice) : null,
    buildElement('div', { className: 'social-body', attributes: { id: FRIENDS_BODY_ID } }, [
      model.requests ? buildRequests(model.requests) : null,
      buildElement('h2', { className: 'social-section', text: FRIENDS_TEXT.FRIENDS_SECTION }),
      model.friends.length > 0
        ? buildElement('div', { className: 'friend-list' }, model.friends.map(buildFriendRow))
        : buildElement('p', { className: 'social-empty', text: FRIENDS_TEXT.NO_FRIENDS }),
      buildElement('h2', { className: 'social-section', text: FRIENDS_TEXT.NOTIFICATIONS }),
      buildNotifications(model.notifications),
      buildElement('button', { className: 'value-row is-control', attributes: { type: 'button' }, data: { control: 'block-list' } }, [
        buildElement('span', { className: 'value-row-label is-plain', text: FRIENDS_TEXT.BLOCK_LIST }),
        buildElement('span', { className: 'value-row-value', text: String(model.blockedCount) }),
        buildElement('span', { className: 'row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
      ]),
    ]),
  ];
}

function buildRequests(requests) {
  return buildElement('section', { className: 'friend-requests' }, [
    buildElement('h2', { className: 'social-section', text: requests.title }),
    ...requests.items.map((request) =>
      buildElement('div', { className: 'request-card' }, [
        buildAvatar(),
        buildElement('div', { className: 'request-name' }, [
          buildElement('div', { className: 'friend-name', text: request.nickname }),
          buildElement('div', { className: 'friend-summary', text: FRIENDS_TEXT.FRIEND_REQUEST }),
        ]),
        buildButton(FRIENDS_TEXT.ACCEPT, { className: 'button button-accent', data: { accept: request.nickname }, isDisabled: !request.canAnswer }),
        buildButton(FRIENDS_TEXT.DECLINE, { className: 'button', data: { decline: request.nickname }, isDisabled: !request.canAnswer }),
        buildElement('button', {
          className: 'more-key',
          text: '•••',
          attributes: { type: 'button', 'aria-label': `${FRIENDS_TEXT.MENU_LABEL}: ${request.nickname}` },
          data: { requestMenu: request.nickname },
        }),
      ]),
    ),
  ]);
}

/** A row of a friend: a tap opens the chat, a press and hold opens the menu (P13-C; P3-Q33). */
function buildFriendRow(friend) {
  return buildElement('button', { className: 'friend-row', attributes: { type: 'button' }, data: { friend: friend.nickname } }, [
    buildAvatar(),
    buildElement('span', { className: 'friend-text' }, [
      buildElement('span', { className: 'friend-head' }, [
        buildElement('span', { className: 'friend-name', text: friend.nickname }),
        friend.isMuted ? buildElement('span', { className: 'friend-muted', text: FRIENDS_TEXT.MUTED }) : null,
      ]),
      buildElement('span', { className: 'friend-summary', text: friend.text }),
    ]),
    buildElement('span', { className: 'friend-side' }, [
      buildElement('span', { className: 'friend-time', text: friend.time }),
      friend.unread > 0 ? buildElement('span', { className: 'count-badge', text: String(friend.unread) }) : null,
    ]),
  ]);
}

/** The notification control (M7-08-R9, R12, R13). The settings of the phone can turn the notifications off (P13-Q). */
function buildNotifications(notifications) {
  return buildElement('div', { className: 'notification-settings' }, [
    buildSwitchRow(FRIENDS_TEXT.ALL_MESSAGE_NOTIFICATIONS, null, notifications.allMessages, 'allMessages'),
    notifications.isOffInSystem ? buildSystemOffNotice() : null,
    buildSwitchRow(FRIENDS_TEXT.SILENT_DURING_TOURNAMENT, FRIENDS_TEXT.NO_SOUND, notifications.silentInTournament, 'silentInTournament'),
  ]);
}

function buildSwitchRow(label, subtext, value, setting) {
  return buildElement('div', { className: 'switch-row' }, [
    buildElement('span', { className: 'switch-text' }, [
      buildElement('span', { text: label }),
      subtext ? buildElement('span', { className: 'switch-subtext', text: subtext }) : null,
    ]),
    buildSwitch(value.isOn, label, { setting }, value.isEnabled),
  ]);
}

/** P13-Q. The setting of the phone is a system screen: the prototype tool says that the state is an example. */
function buildSystemOffNotice() {
  return buildElement('div', { className: 'system-off-part' }, [
    buildElement('div', { className: 'system-off' }, [
      buildElement('span', { className: 'page-notice-mark', text: '!', attributes: { 'aria-hidden': 'true' } }),
      buildElement('span', { className: 'system-off-text', text: FRIENDS_TEXT.OFF_IN_SYSTEM }),
      buildButton(FRIENDS_TEXT.OPEN_SETTINGS, { className: 'button button-accent button-small', data: { control: 'open-settings' } }),
    ]),
    buildElement('p', { className: 'system-off-tool' }, [
      buildElement('span', { className: 'tool-mark', text: FRIENDS_TEXT.SYSTEM_SCREEN_MARK }),
      buildElement('span', { text: FRIENDS_TEXT.SYSTEM_OFF_NOTE }),
    ]),
  ]);
}

// ---- "+ Add friend" --------------------------------------------------------

function buildAddFriend(model) {
  const content = {
    [ADD_TAB.NICKNAME]: () => buildSearch(model.search),
    [ADD_TAB.QR_CODE]: () => buildQrCode(model.qrCode),
    [ADD_TAB.INVITE_LINK]: () => buildInvite(model.invite),
  };
  return [
    buildTitleBar({ title: FRIENDS_TEXT.ADD_FRIEND_TITLE, backControl: 'friends-back' }),
    model.notice ? buildNotice(model.notice) : null,
    buildElement('div', { className: 'social-body', attributes: { id: FRIENDS_BODY_ID } }, [
      buildElement('div', { className: 'account-segments add-tabs' }, TABS.map((item) =>
        buildElement('button', {
          className: 'account-segment',
          text: item.text,
          attributes: { type: 'button', 'aria-pressed': String(item.tab === model.tab) },
          data: { tab: item.tab },
        }),
      )),
      ...content[model.tab](),
    ]),
  ];
}

function buildSearch(search) {
  const input = buildElement('input', {
    className: 'text-input',
    attributes: {
      id: NICKNAME_INPUT_ID,
      type: 'text',
      inputmode: 'text',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      maxlength: NICKNAME_MAX_LENGTH,
      placeholder: '',
    },
  });
  input.value = search.text;
  return [
    buildElement('label', { className: 'form-label', text: FRIENDS_TEXT.FULL_NICKNAME_LABEL, attributes: { for: NICKNAME_INPUT_ID } }),
    buildElement('div', { className: 'input-row' }, [input, buildButton(FRIENDS_TEXT.FIND, { className: 'button', data: { control: 'find' } })]),
    search.result ? buildSearchResult(search.result) : null,
  ];
}

function buildSearchResult(result) {
  if (result.kind === SEARCH_RESULT.FOUND) {
    return buildElement('div', { className: 'search-result' }, [
      buildAvatar(),
      buildElement('span', { className: 'friend-name', text: result.nickname }),
      buildButton(result.isSent ? FRIENDS_TEXT.REQUEST_SENT : FRIENDS_TEXT.SEND_FRIEND_REQUEST, {
        className: 'button button-accent',
        data: { control: 'request-send' },
        isDisabled: !result.canSend,
      }),
    ]);
  }
  if (result.kind === SEARCH_RESULT.NONE) {
    return buildElement('div', { className: 'search-none', attributes: { role: 'status' } }, [
      buildElement('div', { className: 'search-none-title', text: result.title }),
      buildElement('div', { className: 'muted', text: result.line }),
    ]);
  }
  return buildFieldMessage(result.error);
}

function buildQrCode(qrCode) {
  return [
    buildElement('p', { className: 'qr-label', text: FRIENDS_TEXT.MY_QR_CODE }),
    buildElement('div', { className: 'qr-frame' }, [buildQrSvg(qrCode.nickname)]),
    buildElement('p', { className: 'qr-nickname', text: qrCode.nickname }),
    qrCode.isCameraNoticeShown ? null : buildElement('p', { className: 'qr-hint', text: FRIENDS_TEXT.SCAN_HINT }),
    qrCode.isCameraNoticeShown
      ? buildCameraNotice()
      : buildButton(FRIENDS_TEXT.SCAN_KEY, { className: 'button button-accent button-block', data: { control: 'scan' } }),
  ];
}

/** P13-I: no camera permission. The two other methods stay available (M7-01-R4). */
function buildCameraNotice() {
  return buildElement('div', { className: 'camera-notice' }, [
    buildNoticeBox({ kind: 'info', title: FRIENDS_TEXT.NO_CAMERA, lines: [FRIENDS_TEXT.NO_CAMERA_LINE] }),
    buildButton(FRIENDS_TEXT.OPEN_SETTINGS, { className: 'button button-accent button-block', data: { control: 'open-settings' } }),
    buildElement('p', { className: 'qr-hint', text: FRIENDS_TEXT.OTHER_METHODS }),
  ]);
}

function buildInvite(invite) {
  return [
    buildElement('p', { className: 'invite-title', text: FRIENDS_TEXT.INVITE_TITLE }),
    buildElement('ol', { className: 'invite-steps' }, FRIENDS_TEXT.INVITE_STEPS.map((step) => buildElement('li', { text: step }))),
    buildButton(FRIENDS_TEXT.MAKE_INVITE, {
      className: 'button button-accent button-block',
      data: { control: 'invite-share' },
      isDisabled: !invite.canShare,
    }),
  ];
}

// ---- P13-H: the scan of a QR code ------------------------------------------

/** The prototype does not use the camera: the camera area shows a sample picture, and a tap simulates the scan. */
function buildScan(model) {
  return [
    buildTitleBar({ title: FRIENDS_TEXT.SCAN_KEY }),
    buildElement('div', { className: 'social-body scan-body', attributes: { id: FRIENDS_BODY_ID } }, [
      buildElement('p', { className: 'scan-hint', text: FRIENDS_TEXT.POINT_CAMERA }),
      buildElement('button', {
        className: 'scan-view',
        attributes: { type: 'button', 'aria-label': scanNoteText(model.scannedNickname) },
        data: { control: 'scan-picture' },
      }, [buildElement('span', { className: 'scan-picture' }, [buildQrSvg(model.scannedNickname)])]),
      buildElement('div', { className: 'tool-box' }, [
        buildElement('p', { className: 'tool-mark', text: 'Prototype tool' }),
        buildElement('p', { className: 'page-note', text: scanNoteText(model.scannedNickname) }),
      ]),
      buildButton(FRIENDS_TEXT.CANCEL, { className: 'button button-block', data: { control: 'scan-cancel' } }),
    ]),
  ];
}

// ---- P13-O: the block list ---------------------------------------------------

function buildBlockList(model) {
  return [
    buildTitleBar({ title: FRIENDS_TEXT.BLOCK_LIST_TITLE, backControl: 'friends-back' }),
    buildElement('div', { className: 'social-body', attributes: { id: FRIENDS_BODY_ID } }, [
      buildElement('h2', { className: 'social-section', text: model.countText }),
      model.items.length > 0
        ? buildElement('div', { className: 'friend-list' }, model.items.map((item) =>
            buildElement('div', { className: 'blocked-row' }, [
              buildAvatar(),
              buildElement('span', { className: 'friend-name', text: item.nickname }),
              buildButton(FRIENDS_TEXT.UNBLOCK, { className: 'button', data: { unblock: item.nickname }, isDisabled: !item.canUnblock }),
            ]),
          ))
        : buildElement('p', { className: 'social-empty', text: FRIENDS_TEXT.NO_BLOCKED }),
      buildElement('p', { className: 'social-note', text: FRIENDS_TEXT.BLOCKED_NOTE }),
      buildElement('p', { className: 'social-note', text: FRIENDS_TEXT.UNBLOCK_NOTE }),
    ]),
  ];
}

// ---- Shared parts ----------------------------------------------------------

/** The notice bar of P13-L: a line, not a dialog. */
function buildNotice(notice) {
  return buildElement('div', { className: 'social-notice', attributes: { role: 'status' } }, [
    buildElement('div', { className: 'social-notice-title', text: notice.title }),
    buildElement('div', { className: 'social-notice-line', text: notice.line }),
  ]);
}

/** A sample pattern of a QR code (qr-pattern.js): one SVG path of the dark cells. */
function buildQrSvg(text) {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', `0 0 ${QR_SIZE} ${QR_SIZE}`);
  svg.setAttribute('class', 'qr-code');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', FRIENDS_TEXT.MY_QR_CODE);
  svg.setAttribute('shape-rendering', 'crispEdges');
  const path = document.createElementNS(SVG_NAMESPACE, 'path');
  const commands = [];
  qrPattern(text).forEach((cells, row) => {
    cells.forEach((isDark, column) => {
      if (isDark) {
        commands.push(`M${column} ${row}h1v1h-1z`);
      }
    });
  });
  path.setAttribute('d', commands.join(''));
  svg.append(path);
  return svg;
}
