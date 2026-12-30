/**
 * Shows the two pages of P15 (Hand card and share) from their model (share-model.js): "Send to friend" (P15-Q) with the
 * friends and "Send to Mika", and "Share outside" (P15-S) with the link, the three methods, and the status line. Both have
 * the card, the line of the selection, the note, and the panels and the dialogs (P15-F, P15-J, P15-K, P15-M, P15-Z).
 * Layout: the drafts P15-card-share-v2-4 to -10 of "Poker PRD Part 3". The controls are in the lower half of the page.
 *
 * The example of the system share sheet (P15-K) is not a page of the App: it
 * has the mark "System screen (example)". Each control has a data attribute
 * that pages/p15-hand-card-share.js reads. Text goes into the page only as text.
 */
import { SHARE_SHEET } from '../share-view.js';
import { SHARE_PAGE_TEXT, SHARE_TEXT } from '../share-labels.js';
import { buildButton, buildElement } from './dom.js';
import { buildShareCard } from './hand-card-view.js';
import { buildTitleBar } from './part1-view.js';
import { buildSheetHead, buildSwitch, buildSystemScreenMark } from './social-sheets-view.js';

/** The ID of the box of the note. */
export const NOTE_INPUT_ID = 'share-note';

/** The ID of the scroll area of the card. */
export const SHARE_BODY_ID = 'share-body';

/** The controls of P15. pages/p15-hand-card-share.js maps them to their state transitions. */
export const SHARE_CONTROL = Object.freeze({
  BACK: 'share-back',
  EDIT: 'share-edit',
  ALL_FRIENDS: 'share-all-friends',
  ADD_FRIEND: 'share-add-friend',
  SEND: 'share-send',
  STOP: 'share-stop',
  SHEET_DONE: 'share-sheet-done',
  SHEET_CLOSE: 'share-sheet-close',
  /** The close control of a panel of the social pages and of an example of a system screen (social-sheets-view.js). */
  SOCIAL_SHEET_CLOSE: 'sheet-close',
  SYSTEM_CLOSE: 'share-system-close',
  OPEN_PAGE: 'share-open-page',
  STOP_CONFIRM: 'share-stop-confirm',
});

/**
 * Makes the parts of a page of P15.
 * @param {object} model - the model of buildSharePageModel()
 * @param {string} noteText - the note that the player typed (it is not in the model, so a key press does not make
 *   the page again)
 * @returns {HTMLElement[]} the parts: the title bar, the friends (only "Send to friend"), the card, the controls, and
 *   the layer
 */
export function buildSharePage(model, noteText) {
  return [
    buildTitleBar({ title: model.title, backControl: SHARE_CONTROL.BACK }),
    model.friend ? buildRecipients(model.friend) : null,
    buildElement('div', { className: 'share-body', attributes: { id: SHARE_BODY_ID } }, [
      buildShareCard(model.card),
      model.hasHandContent ? null : buildNothingToSend(),
    ]),
    model.friend ? buildFriendControls(model, noteText) : buildOutsideControls(model, noteText),
    buildLayer(model.sheet, model.card),
  ].filter((part) => part !== null);
}

function buildNothingToSend() {
  return buildElement('div', { className: 'share-nothing', attributes: { role: 'status' } }, [
    buildElement('div', { className: 'share-nothing-title' }, [
      buildElement('span', { className: 'page-notice-mark', text: '!', attributes: { 'aria-hidden': 'true' } }),
      buildElement('span', { text: SHARE_TEXT.NOTHING_TITLE }),
    ]),
    buildElement('p', { className: 'share-nothing-line', text: SHARE_TEXT.NOTHING_LINE }),
    buildButton(SHARE_TEXT.EDIT_FIELDS, { className: 'button button-accent button-block', data: { control: SHARE_CONTROL.EDIT } }),
  ]);
}

// ---- "Send to friend" ------------------------------------------------------

/** The friends are above the card (P15-Q). With no friend, "Add friend" is there (P15-AB). */
function buildRecipients(friend) {
  return friend.hasFriends ? buildFriends(friend) : buildNoFriends();
}

/** P15-Q, P15-AC: the notice of the network, the selection, the note, the mark of the simulated send, and "Send to Mika". */
function buildFriendControls(model, noteText) {
  const { send, simulationText } = model.friend;
  return buildElement('div', { className: 'share-controls' }, [
    model.networkNotice ? buildNetworkNotice(model.networkNotice) : null,
    buildSelection(model.selectionText),
    buildNote(model.note, noteText),
    buildSimulationMark(simulationText),
    buildButton(send.text, {
      className: 'button button-accent button-block button-tall',
      data: { control: SHARE_CONTROL.SEND },
      isDisabled: !send.isEnabled,
    }),
  ]);
}

// ---- "Share outside" -------------------------------------------------------

/** P15-S to P15-Y: the link, the selection, the note, the three methods, and the status line. */
function buildOutsideControls(model, noteText) {
  const { methods, status, hasLink } = model.outside;
  const mainMethod = methods.find((method) => method.isMain);
  return buildElement('div', { className: 'share-controls' }, [
    model.networkNotice ? buildNetworkNotice(model.networkNotice) : null,
    buildLinkRow(model.outside),
    buildSelection(model.selectionText),
    buildNote(model.note, noteText),
    buildElement('div', { className: 'share-methods' }, methods.filter((method) => !method.isMain).map(buildMethodButton)),
    buildMethodButton(mainMethod),
    status ? buildStatus(status) : null,
    hasLink ? buildLinkTool() : null,
  ]);
}

function buildMethodButton({ method, text, isEnabled, isMain }) {
  return buildButton(text, {
    className: isMain ? 'button button-accent button-block button-tall' : 'button',
    data: { shareMethod: method },
    isDisabled: !isEnabled,
  });
}

function buildLinkRow({ linkText, hasLink }) {
  return buildElement('div', { className: 'share-link-row' }, [
    buildElement('span', { className: 'share-link-text', text: linkText }),
    hasLink ? buildButton(SHARE_TEXT.STOP_SHARING, { className: 'button button-small', data: { control: SHARE_CONTROL.STOP } }) : null,
  ]);
}

/** One result (P15-T to P15-X). A failure has "Retry" for the same method. */
function buildStatus(status) {
  return buildElement('div', { className: status.isFailed ? 'share-status is-failed' : 'share-status', attributes: { role: 'status' } }, [
    buildElement('div', { className: 'share-status-row' }, [
      buildElement('span', { className: 'share-status-text', text: status.text }),
      status.isFailed
        ? buildButton(SHARE_TEXT.RETRY, { className: 'button button-accent button-small', data: { shareMethod: status.retryMethod } })
        : null,
    ]),
    buildSimulationMark(status.simulationText),
  ]);
}

/** The control of the prototype that opens the share page of the link, because a simulated link does not open. */
function buildLinkTool() {
  return buildElement('div', { className: 'tool-box share-tool-box' }, [
    buildElement('span', { className: 'tool-mark', text: SHARE_TEXT.TOOL_MARK }),
    buildButton(SHARE_TEXT.OPEN_SHARE_PAGE, { className: 'tools-strip-button', data: { control: SHARE_CONTROL.OPEN_PAGE } }),
  ]);
}

// ---- The parts of the two pages --------------------------------------------

/** The mark of a simulated action of the prototype. */
function buildSimulationMark(text) {
  return buildElement('span', { className: 'share-simulated', text });
}

/** The line of the selection with "Edit" (M7-07-R4). */
function buildSelection(selectionText) {
  return buildElement('div', { className: 'share-selection' }, [
    buildElement('span', { className: 'share-selection-text', text: selectionText }),
    buildButton(SHARE_TEXT.EDIT, { className: 'button button-small', data: { control: SHARE_CONTROL.EDIT } }),
  ]);
}

/** The label, the box, and on "Share outside" the line below the box (M7-05-R14). */
function buildNote(note, noteText) {
  return buildElement('div', { className: 'share-note-row' }, [
    buildElement('label', { className: 'share-note-label', text: SHARE_TEXT.NOTE, attributes: { for: NOTE_INPUT_ID } }),
    buildNoteInput(note, noteText),
    note.line ? buildElement('span', { className: 'share-note-line', text: note.line }) : null,
  ]);
}

function buildFriends(friends) {
  return buildElement('div', { className: 'share-friends' }, [
    buildElement('span', { className: 'share-friends-label', text: SHARE_TEXT.SEND_TO }),
    buildElement('div', { className: 'share-friend-row' }, [
      ...friends.chips.map((chip) =>
        buildElement('button', {
          className: chip.isSelected ? 'share-friend is-selected' : 'share-friend',
          text: chip.isSelected ? `${chip.nickname} ✓` : chip.nickname,
          attributes: { type: 'button', 'aria-pressed': String(chip.isSelected) },
          data: { friend: chip.nickname },
        }),
      ),
      buildElement('button', {
        className: 'share-friend share-friend-all',
        text: `${SHARE_TEXT.ALL_FRIENDS} ›`,
        attributes: { type: 'button' },
        data: { control: SHARE_CONTROL.ALL_FRIENDS },
      }),
    ]),
  ]);
}

function buildNoFriends() {
  return buildElement('div', { className: 'share-no-friends' }, [
    buildElement('div', { className: 'share-no-friends-text' }, [
      buildElement('span', { className: 'share-no-friends-title', text: SHARE_TEXT.NO_FRIENDS_TITLE }),
      buildElement('span', { className: 'muted', text: SHARE_TEXT.NO_FRIENDS_LINE }),
    ]),
    buildButton(SHARE_TEXT.ADD_FRIEND, { className: 'button button-accent button-small', data: { control: SHARE_CONTROL.ADD_FRIEND } }),
  ]);
}

function buildNoteInput(note, noteText) {
  const input = buildElement('input', {
    className: 'share-note',
    attributes: {
      id: NOTE_INPUT_ID,
      type: 'text',
      maxlength: String(note.maxLength),
      placeholder: SHARE_TEXT.NOTE_PLACEHOLDER,
      autocomplete: 'off',
      enterkeyhint: 'done',
    },
  });
  input.value = noteText;
  return input;
}

function buildNetworkNotice(notice) {
  return buildElement('div', { className: 'share-network', attributes: { role: 'status' } }, [
    buildElement('span', { className: 'share-network-title', text: notice.title }),
    buildElement('span', { className: 'muted', text: notice.line }),
  ]);
}

// ---- Panels and dialogs ----------------------------------------------------

const LAYER_CLASSES = Object.freeze({
  [SHARE_SHEET.FIELDS]: 'social-layer is-clear',
  [SHARE_SHEET.FRIENDS]: 'social-layer',
  [SHARE_SHEET.PROGRESS]: 'social-layer is-dialog',
  [SHARE_SHEET.SYSTEM_SHARE]: 'social-layer',
  [SHARE_SHEET.STOP_CONFIRM]: 'social-layer is-dialog',
});

const SHEET_BUILDERS = Object.freeze({
  [SHARE_SHEET.FIELDS]: buildFieldsSheet,
  [SHARE_SHEET.FRIENDS]: buildFriendsSheet,
  [SHARE_SHEET.PROGRESS]: buildProgressDialog,
  [SHARE_SHEET.SYSTEM_SHARE]: buildSystemShareSheet,
  [SHARE_SHEET.STOP_CONFIRM]: buildStopDialog,
});

function buildLayer(sheet, card) {
  const layer = buildElement('div', { className: 'social-layer', attributes: { id: 'share-layer' } });
  layer.hidden = sheet === null;
  if (sheet) {
    layer.className = LAYER_CLASSES[sheet.kind];
    if (sheet.kind === SHARE_SHEET.SYSTEM_SHARE) {
      layer.append(buildImageCard(card));
    }
    layer.append(SHEET_BUILDERS[sheet.kind](sheet));
  }
  return layer;
}

/**
 * P15-K: the image card above the dark layer and above the example of the system share sheet. It is the same card
 * as the preview (M7-05-R3, M7-03-R6, R7), at the place of the card of the page.
 */
function buildImageCard(card) {
  return buildElement('div', { className: 'share-image-card', attributes: { role: 'group', 'aria-label': SHARE_PAGE_TEXT.IMAGE_CARD } }, [
    buildShareCard(card, { className: 'share-card-image' }),
  ]);
}

/** P15-Z: the switches of the fields of the hand. The card above the panel changes at each tap (M7-07-R5). */
function buildFieldsSheet(sheet) {
  return buildElement('div', { className: 'social-sheet share-fields-sheet', attributes: { role: 'dialog', 'aria-label': sheet.title } }, [
    buildElement('div', { className: 'sheet-handle' }),
    buildElement('div', { className: 'social-sheet-head' }, [
      buildElement('h2', { className: 'sheet-title', text: sheet.title }),
      buildElement('span', { className: 'muted', text: sheet.countText }),
    ]),
    ...sheet.rows.map((row) =>
      buildElement('div', { className: row.isEnabled ? 'switch-row' : 'switch-row is-disabled' }, [
        buildElement('span', { className: 'switch-text' }, [
          buildElement('span', { text: row.label }),
          row.subtext ? buildElement('span', { className: 'switch-subtext', text: row.subtext }) : null,
        ]),
        buildSwitch(row.isOn, row.label, { field: row.field }, row.isEnabled),
      ]),
    ),
    buildButton(SHARE_TEXT.DONE, {
      className: 'button button-accent button-block share-sheet-main',
      data: { control: SHARE_CONTROL.SHEET_DONE },
    }),
  ]);
}

/** P15-F: all friends. A tap on a friend selects the friend and closes the panel. */
function buildFriendsSheet(sheet) {
  return buildElement('div', { className: 'social-sheet', attributes: { role: 'dialog', 'aria-label': sheet.title } }, [
    buildElement('div', { className: 'sheet-handle' }),
    buildSheetHead(sheet.title),
    ...sheet.rows.map((row) =>
      buildElement('button', {
        className: 'share-friend-pick',
        attributes: { type: 'button', role: 'radio', 'aria-checked': String(row.isSelected) },
        data: { pickFriend: row.nickname },
      }, [
        buildElement('span', { className: 'share-friend-initial', text: row.initial, attributes: { 'aria-hidden': 'true' } }),
        buildElement('span', { className: row.isSelected ? 'share-friend-name is-selected' : 'share-friend-name', text: row.nickname }),
        buildElement('span', { className: row.isSelected ? 'radio-mark is-on' : 'radio-mark', attributes: { 'aria-hidden': 'true' } }),
      ]),
    ),
  ]);
}

/** P15-J: the App makes the image card and the link. The player can cancel (M7-05-R6). */
function buildProgressDialog(sheet) {
  return buildElement('div', { className: 'social-sheet share-dialog', attributes: { role: 'alertdialog', 'aria-label': sheet.title } }, [
    buildElement('span', { className: 'spinner share-dialog-spinner', attributes: { 'aria-hidden': 'true' } }),
    buildElement('h2', { className: 'dialog-title', text: sheet.title }),
    buildElement('p', { className: 'muted', text: sheet.line }),
    buildButton(SHARE_TEXT.CANCEL, { className: 'button button-block', data: { control: SHARE_CONTROL.SHEET_CLOSE } }),
  ]);
}

/** P15-K: an example of the system share sheet with the image card, the link, and the note. It is not a page of the App. */
function buildSystemShareSheet(sheet) {
  return buildElement('div', { className: 'social-sheet system-screen share-system-sheet' }, [
    buildSystemScreenMark(),
    buildElement('div', { className: 'share-system-item' }, [
      buildElement('span', { className: 'share-system-thumb', attributes: { 'aria-hidden': 'true' } }),
      buildElement('span', { className: 'share-system-text' }, [
        buildElement('span', { className: 'share-item-title', text: sheet.title }),
        buildElement('span', { className: 'share-item-link', text: sheet.linkText }),
        sheet.noteText ? buildElement('span', { className: 'share-item-note', text: sheet.noteText }) : null,
      ]),
      buildElement('button', {
        className: 'social-sheet-close',
        text: '×',
        attributes: { type: 'button', 'aria-label': SHARE_TEXT.CLOSE_LABEL },
        data: { control: SHARE_CONTROL.SYSTEM_CLOSE },
      }),
    ]),
    buildElement('div', { className: 'share-targets' }, sheet.targets.map((target) =>
      buildButton(target, { className: 'share-target', data: { shareTarget: target } }))),
  ]);
}

/** P15-M: the confirmation of "Stop sharing" (M7-05-R8). */
function buildStopDialog(sheet) {
  return buildElement('div', { className: 'social-sheet share-dialog', attributes: { role: 'alertdialog', 'aria-label': sheet.title } }, [
    buildElement('h2', { className: 'dialog-title', text: sheet.title }),
    ...sheet.lines.map((line) => buildElement('p', { className: 'share-dialog-line', text: line })),
    buildButton(SHARE_TEXT.STOP_SHARING, { className: 'button button-accent button-block', data: { control: SHARE_CONTROL.STOP_CONFIRM } }),
    buildButton(SHARE_TEXT.CANCEL, { className: 'button button-block', data: { control: SHARE_CONTROL.SHEET_CLOSE } }),
  ]);
}
