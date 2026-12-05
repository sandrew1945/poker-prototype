/**
 * Shows the panels and the dialogs that P13 (Friends) and P14 (Chat) share
 * (social-sheets-model.js): the menu of a person, the confirmation of a
 * block, the report, "Report received", the player of a QR code, and the
 * examples of system screens (the share sheet and the lock screen). P14 adds
 * the list "Recent hands" (P14-D).
 *
 * A system screen is not a page of the App: it has the mark "System screen
 * (example)" of the prototype tools. Text goes into the page only as text.
 */
import { CHAT_TEXT, FRIENDS_TEXT } from '../social-labels.js';
import { SHEET_KIND } from '../social-view.js';
import { buildButton, buildElement } from './dom.js';

/** The controls of the sheets. The pages map them to their state transitions. */
export const SHEET_CONTROL = Object.freeze({
  CLOSE: 'sheet-close',
  MENU_BLOCK: 'menu-block',
  MENU_REPORT: 'menu-report',
  MENU_MUTE: 'menu-mute',
  CONFIRM_BLOCK: 'confirm-block',
  REPORT_SEND: 'report-send',
  REPORT_BLOCK: 'report-block',
  PLAYER_SEND: 'player-send',
  SHARE_TARGET: 'share-target',
});

/** The ID of the box of the details of a report. */
export const REPORT_DETAILS_ID = 'social-report-details';

/** The maximum length of the details of a report (friends.js, MAX_REPORT_DETAILS_LENGTH). */
const DETAILS_MAX_LENGTH = '300';

/**
 * Shows a sheet in the layer of a page, or hides the layer.
 * @param {HTMLElement} layer - the layer over the page
 * @param {object | null} sheet - the model of the sheet, or null
 * @param {(sheet: object) => HTMLElement | null} [buildPageSheet] - makes a sheet that only this page has
 */
export function renderSocialLayer(layer, sheet, buildPageSheet = () => null) {
  layer.hidden = sheet === null;
  if (!sheet) {
    layer.replaceChildren();
    layer.className = 'social-layer';
    return;
  }
  const builders = {
    [SHEET_KIND.MENU]: buildMenu,
    [SHEET_KIND.CONFIRM_BLOCK]: buildConfirmBlock,
    [SHEET_KIND.REPORT]: buildReport,
    [SHEET_KIND.REPORT_RECEIVED]: buildReportReceived,
    [SHEET_KIND.PLAYER]: buildPlayer,
    [SHEET_KIND.SHARE]: buildShareSheet,
    [SHEET_KIND.LOCK_SCREEN]: buildLockScreen,
  };
  const builder = builders[sheet.kind];
  const content = builder ? builder(sheet) : buildPageSheet(sheet);
  layer.className = `social-layer ${layerClassOf(sheet.kind)}`;
  layer.replaceChildren(...(content ? [content] : []));
}

/**
 * Makes the round picture of a person.
 * @param {string} [size] - "large" for the panel of a player
 * @returns {HTMLElement} the picture
 */
export function buildAvatar(size = '') {
  return buildElement('span', { className: size ? `avatar avatar-${size}` : 'avatar', attributes: { 'aria-hidden': 'true' } });
}

/**
 * Makes the header of a panel: the title and the close control "×".
 * @param {string} title - the title
 * @returns {HTMLElement} the header
 */
export function buildSheetHead(title) {
  return buildElement('div', { className: 'social-sheet-head' }, [
    buildElement('h2', { className: 'sheet-title', text: title }),
    buildElement('button', {
      className: 'social-sheet-close',
      text: '×',
      attributes: { type: 'button', 'aria-label': FRIENDS_TEXT.CLOSE_LABEL },
      data: { control: SHEET_CONTROL.CLOSE },
    }),
  ]);
}

/**
 * Makes the mark of a system screen of the prototype, with its close control.
 * @returns {HTMLElement} the mark
 */
export function buildSystemScreenMark() {
  return buildElement('div', { className: 'system-mark' }, [
    buildElement('span', { className: 'tool-mark', text: FRIENDS_TEXT.SYSTEM_SCREEN_MARK }),
    buildButton(FRIENDS_TEXT.CLOSE_EXAMPLE, { className: 'tools-strip-button', data: { control: SHEET_CONTROL.CLOSE } }),
  ]);
}

function layerClassOf(kind) {
  if (kind === SHEET_KIND.CONFIRM_BLOCK || kind === SHEET_KIND.REPORT_RECEIVED) {
    return 'is-dialog';
  }
  return kind === SHEET_KIND.LOCK_SCREEN ? 'is-full' : '';
}

/** P13-C and P14-B: "Block" and "Report"; in the chat also "Mute messages" (M7-08-R1, R5, R9). */
function buildMenu(sheet) {
  const rows = [
    sheet.mute ? buildMuteRow(sheet.mute) : null,
    buildMenuRow(FRIENDS_TEXT.BLOCK, SHEET_CONTROL.MENU_BLOCK, sheet.canAct),
    buildMenuRow(FRIENDS_TEXT.REPORT, SHEET_CONTROL.MENU_REPORT, sheet.canAct),
  ];
  return buildElement('div', { className: 'social-sheet', attributes: { role: 'dialog', 'aria-label': sheet.title } }, [
    buildElement('div', { className: 'sheet-handle', attributes: { 'aria-hidden': 'true' } }),
    buildSheetHead(sheet.title),
    ...rows,
    sheet.mute
      ? buildElement('p', { className: 'sheet-note', text: CHAT_TEXT.MUTE_NOTE })
      : buildButton(FRIENDS_TEXT.CANCEL, { className: 'button button-block', data: { control: SHEET_CONTROL.CLOSE } }),
  ]);
}

function buildMenuRow(text, control, isEnabled) {
  const row = buildElement('button', { className: 'menu-row', attributes: { type: 'button' }, data: { control } }, [
    buildElement('span', { text }),
    buildElement('span', { className: 'row-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
  ]);
  row.disabled = !isEnabled;
  return row;
}

function buildMuteRow(mute) {
  return buildElement('div', { className: 'menu-row' }, [
    buildElement('span', { text: CHAT_TEXT.MUTE_MESSAGES }),
    buildSwitch(mute.isOn, CHAT_TEXT.MUTE_MESSAGES, { control: SHEET_CONTROL.MENU_MUTE }, mute.isEnabled),
  ]);
}

/**
 * Makes a switch: a button with the role "switch" (M7-08-R9).
 * @param {boolean} isOn - the value
 * @param {string} label - the name of the switch
 * @param {Record<string, string>} data - the data attributes of the control
 * @param {boolean} isEnabled - false when the switch is not available
 * @returns {HTMLButtonElement} the switch
 */
export function buildSwitch(isOn, label, data, isEnabled) {
  const button = buildElement('button', {
    className: 'switch',
    attributes: { type: 'button', role: 'switch', 'aria-checked': String(isOn), 'aria-label': label },
    data,
  }, [buildElement('span', { className: 'switch-knob', attributes: { 'aria-hidden': 'true' } })]);
  button.disabled = !isEnabled;
  return button;
}

/** P13-D, P14-H: the confirmation of a block (M7-08-A1). */
function buildConfirmBlock(sheet) {
  return buildElement('div', { className: 'detail-dialog', attributes: { role: 'dialog', 'aria-label': sheet.title } }, [
    buildElement('h2', { className: 'dialog-title', text: sheet.title }),
    ...sheet.lines.map((line) => buildElement('p', { className: 'dialog-line muted', text: line })),
    buildElement('div', { className: 'sheet-footer sheet-footer-two' }, [
      buildButton(FRIENDS_TEXT.CANCEL, { className: 'button', data: { control: SHEET_CONTROL.CLOSE } }),
      buildButton(sheet.key, { className: 'button button-accent', data: { control: SHEET_CONTROL.CONFIRM_BLOCK }, isDisabled: !sheet.canBlock }),
    ]),
  ]);
}

/** P13-M, P14-G: one reason and optional details (M7-08-R6, R8). */
function buildReport(sheet) {
  const details = buildElement('textarea', {
    className: 'text-input social-details',
    attributes: {
      id: REPORT_DETAILS_ID,
      rows: '3',
      maxlength: DETAILS_MAX_LENGTH,
      placeholder: FRIENDS_TEXT.DETAILS_PLACEHOLDER,
      autocomplete: 'off',
    },
  });
  details.value = sheet.details;
  return buildElement('div', { className: 'social-sheet', attributes: { role: 'dialog', 'aria-label': sheet.title } }, [
    buildElement('div', { className: 'sheet-handle', attributes: { 'aria-hidden': 'true' } }),
    buildSheetHead(sheet.title),
    sheet.messageLine ? buildElement('p', { className: 'report-message', text: sheet.messageLine }) : null,
    buildElement('p', { className: 'sheet-label', text: FRIENDS_TEXT.SELECT_REASON }),
    buildElement('div', { className: 'report-reasons', attributes: { role: 'radiogroup' } }, sheet.reasons.map(buildReason)),
    buildElement('label', { className: 'sheet-label', text: FRIENDS_TEXT.DETAILS, attributes: { for: REPORT_DETAILS_ID } }),
    details,
    buildElement('p', { className: 'sheet-note', text: sheet.note }),
    buildButton(FRIENDS_TEXT.SEND_REPORT, {
      className: 'button button-accent button-block',
      data: { control: SHEET_CONTROL.REPORT_SEND },
      isDisabled: !sheet.canSend,
    }),
    buildButton(FRIENDS_TEXT.CANCEL, { className: 'button button-block', data: { control: SHEET_CONTROL.CLOSE } }),
  ]);
}

function buildReason(reason) {
  return buildElement('button', {
    className: 'picker-row report-reason',
    attributes: { type: 'button', role: 'radio', 'aria-checked': String(reason.isSelected), 'aria-pressed': String(reason.isSelected) },
    data: { reason: reason.reason },
  }, [
    buildElement('span', { className: 'picker-radio', attributes: { 'aria-hidden': 'true' } }),
    buildElement('span', { text: reason.text }),
  ]);
}

/** P13-N: "Report received" and the question about a block (M7-08-R6). */
function buildReportReceived(sheet) {
  return buildElement('div', { className: 'detail-dialog', attributes: { role: 'dialog', 'aria-label': sheet.title } }, [
    buildElement('h2', { className: 'dialog-title', text: sheet.title }),
    buildElement('p', { className: 'dialog-line', text: sheet.question }),
    buildButton(sheet.blockKey, {
      className: 'button button-accent button-block',
      data: { control: SHEET_CONTROL.REPORT_BLOCK },
      isDisabled: !sheet.canBlock,
    }),
    buildButton(FRIENDS_TEXT.NOT_NOW, { className: 'button button-block', data: { control: SHEET_CONTROL.CLOSE } }),
  ]);
}

/** P13-J: the player from a QR code or an invite link (M7-01-R4, R5). After the send, the key shows "Request sent". */
function buildPlayer(sheet) {
  return buildElement('div', { className: 'social-sheet', attributes: { role: 'dialog', 'aria-label': FRIENDS_TEXT.ADD_FRIEND_TITLE } }, [
    buildElement('div', { className: 'sheet-handle', attributes: { 'aria-hidden': 'true' } }),
    buildSheetHead(FRIENDS_TEXT.ADD_FRIEND_TITLE),
    buildElement('div', { className: 'player-card' }, [
      buildAvatar('large'),
      buildElement('div', { className: 'player-name', text: sheet.nickname }),
    ]),
    buildButton(sheet.isSent ? FRIENDS_TEXT.REQUEST_SENT : FRIENDS_TEXT.SEND_FRIEND_REQUEST, {
      className: 'button button-accent button-block',
      data: { control: SHEET_CONTROL.PLAYER_SEND },
      isDisabled: !sheet.canSend,
    }),
    sheet.isSent ? null : buildButton(FRIENDS_TEXT.CANCEL, { className: 'button button-block', data: { control: SHEET_CONTROL.CLOSE } }),
  ]);
}

/** An example of the system share sheet of the invite link. The prototype sends nothing. */
function buildShareSheet(sheet) {
  return buildElement('div', { className: 'social-sheet system-screen' }, [
    buildSystemScreenMark(),
    buildElement('div', { className: 'share-item' }, [
      buildElement('div', { className: 'share-item-title', text: sheet.title }),
      buildElement('div', { className: 'share-item-link', text: sheet.link }),
    ]),
    buildElement(
      'div',
      { className: 'share-targets' },
      sheet.targets.map((target) => buildButton(target, { className: 'share-target', data: { control: SHEET_CONTROL.SHARE_TARGET } })),
    ),
  ]);
}

/** P13-P: the lock screen of the phone with three system notifications (M7-08-R11). It is not a page of the App. */
function buildLockScreen(sheet) {
  return buildElement('div', { className: 'lock-screen system-screen' }, [
    buildSystemScreenMark(),
    buildElement('div', { className: 'lock-time', text: sheet.time }),
    buildElement('div', { className: 'lock-date', text: sheet.date }),
    buildElement('div', { className: 'lock-notifications' }, sheet.notifications.map(buildNotification)),
  ]);
}

function buildNotification(notification) {
  return buildElement('button', {
    className: 'lock-notification',
    attributes: { type: 'button' },
    data: { notification: String(notification.index) },
  }, [
    buildElement('span', { className: 'lock-app-icon', text: 'P', attributes: { 'aria-hidden': 'true' } }),
    buildElement('span', { className: 'lock-notification-text' }, [
      buildElement('span', { className: 'lock-notification-head' }, [
        buildElement('span', { text: notification.productName }),
        buildElement('span', { className: 'lock-notification-age', text: notification.age }),
      ]),
      buildElement('span', { className: 'lock-notification-body', text: notification.text }),
    ]),
  ]);
}
