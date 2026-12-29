/**
 * Shows the page P07 (Hand input): the context bar, the shorthand box, the
 * conversion bar, the poker keyboard or the row above the system keyboard,
 * and the record list of a past hand. Layout: the drafts P07-hand-input-v2-1
 * to -4 of "Poker PRD Part 2", section 4.4. Typed text goes into the page only as text.
 */
import { conversionText } from '../amount.js';
import { balanceOf, settleTournament, startChipsOf } from '../chip-balance.js';
import { handNumberOf } from '../hand-numbers.js';
import { heroKeyId, isBlankText, keyboardRows } from '../keyboard.js';
import { handContextText, inputTitleText, pastHandContextText, pickerRecordText, SAVE_FAILED_TEXT } from '../labels.js';
import { hasGoldStar } from '../tags.js';
import { findRecord } from '../tournament.js';
import { buildElement, createElement, getElement, setText, setVisible } from './dom.js';
import { buildNoticeBox } from './notice-view.js';

const SMALL_LABEL_LENGTH = 3;
const HERO_HINT = 'Hero';
const CHANGE_ANCHOR_CONTROL = 'change-anchor';

let builtKeyboardSignature = '';

/**
 * Shows the page P07 for a draft. The text of the box is set by showEntry().
 * @param {object} draft - the input of the hand
 * @param {object} tournament - the tournament
 */
export function renderInputScreen(draft, tournament) {
  const isPastHand = Boolean(draft.pastHand);
  setText(getElement('input-title'), inputTitleText(handNumberOf(tournament, draft.recordId), isPastHand));
  renderKeyHandButton(draft);
  renderContextBar(draft, tournament);
  const bigBlind = draft.context.blinds ? draft.context.blinds.bigBlind : null;
  setText(getElement('conversion-bar'), conversionText(draft.text, bigBlind));
  renderSaveFailedNotice(Boolean(draft.hasSaveFailed));
  const isSaveAvailable = !isBlankText(draft.text);
  getElement('save-button').disabled = !isSaveAvailable;
  getElement('system-save-button').disabled = !isSaveAvailable;
  getElement('abc-button').setAttribute('aria-pressed', String(draft.usesSystemKeyboard));
  // The system keyboard covers the lower half: the row "Poker keys" and "Save" shows above it (P07-D, P2-Q32).
  setVisible(getElement('poker-keyboard'), !draft.usesSystemKeyboard);
  setVisible(getElement('system-keys-row'), draft.usesSystemKeyboard);
  buildPokerKeys(tournament.playerCount, heroKeyId(draft.context.heroPosition, tournament.playerCount));
  renderPastHandPicker(draft, tournament);
}

/**
 * Shows the notice of a save that failed (SF-1): the input stays, and "Save" stays available (M8-01-R7).
 * @param {boolean} hasSaveFailed - true after a save that failed
 */
function renderSaveFailedNotice(hasSaveFailed) {
  const notice = getElement('save-failed-notice');
  setVisible(notice, hasSaveFailed);
  notice.replaceChildren(
    ...(hasSaveFailed ? [buildNoticeBox({ kind: 'error', title: SAVE_FAILED_TEXT.TITLE, lines: [...SAVE_FAILED_TEXT.LINES] })] : []),
  );
}

/**
 * Puts the text and the caret of the draft into the shorthand box.
 * @param {{ text: string, caret: number }} draft - the draft
 */
export function showEntry(draft) {
  const box = getShorthandBox();
  if (box.value !== draft.text) {
    box.value = draft.text;
  }
  box.setSelectionRange(draft.caret, draft.caret);
  if (draft.caret === draft.text.length) {
    box.scrollTop = box.scrollHeight;
  }
}

/**
 * Puts the input focus in the shorthand box (M4-01-R2). With the poker
 * keyboard, the box has the input mode "none": the caret shows, but the system
 * keyboard does not open.
 * @param {boolean} usesSystemKeyboard - true to open the system keyboard
 */
export function focusShorthandBox(usesSystemKeyboard) {
  const box = getShorthandBox();
  const inputMode = usesSystemKeyboard ? 'text' : 'none';
  if (box.getAttribute('inputmode') !== inputMode) {
    // A change of the input mode applies at the next focus.
    box.blur();
    box.setAttribute('inputmode', inputMode);
  }
  box.focus({ preventScroll: true });
}

/**
 * Reads the selection of the shorthand box.
 * @returns {{ start: number, end: number }} the selection
 */
export function readSelection() {
  const box = getShorthandBox();
  return { start: box.selectionStart, end: box.selectionEnd };
}

/**
 * Gives the shorthand box.
 * @returns {HTMLTextAreaElement} the box
 */
export function getShorthandBox() {
  return getElement('shorthand-input');
}

function renderKeyHandButton(draft) {
  getElement('key-hand-button').setAttribute('aria-pressed', String(hasGoldStar(draft)));
}

/**
 * The context bar (P07-C4). For a Draft it has the mark "Draft" (M4-09-R11).
 * For a past hand it says "Past hand · after hand N", and a tap on it opens
 * the record list (M4-10-R15).
 */
function renderContextBar(draft, tournament) {
  const bar = getElement('context-bar');
  const isPastHand = Boolean(draft.pastHand);
  const record = draft.continuesRecordId === null ? null : findRecord(tournament, draft.continuesRecordId);
  setText(getElement('context-text'), contextText(draft, tournament));
  setVisible(getElement('context-draft-mark'), Boolean(record && record.isDraft));
  setVisible(getElement('context-change'), isPastHand);
  bar.classList.toggle('is-control', isPastHand);
  if (isPastHand) {
    bar.dataset.control = CHANGE_ANCHOR_CONTROL;
  } else {
    delete bar.dataset.control;
  }
}

/** The start chips of a saved hand come from its place; the start chips of the current hand are the balance of now. */
function contextText(draft, tournament) {
  if (draft.pastHand) {
    return pastHandContextText(handNumberOf(tournament, draft.pastHand.afterRecordId));
  }
  const balance = balanceOf(tournament);
  const balanceOfNow = balance.isPending ? null : balance.chips;
  const chips = draft.continuesRecordId === null ? balanceOfNow : startChipsOf(tournament, draft.continuesRecordId);
  return handContextText(draft.context, chips);
}

/** Builds rows K1 to K5 again only when the players or Hero's key change. */
function buildPokerKeys(playerCount, heroKey) {
  const signature = `${playerCount}:${heroKey}`;
  if (signature === builtKeyboardSignature) {
    return;
  }
  const rows = keyboardRows(playerCount).map(({ rowId, keys }) => {
    const row = createElement('div', { className: 'keyboard-row' });
    row.dataset.row = rowId;
    row.style.setProperty('--key-count', String(keys.length));
    row.append(...keys.map((key) => createKeyButton(key, rowId === 'K1', key.id === heroKey)));
    return row;
  });
  getElement('poker-keys').replaceChildren(...rows);
  builtKeyboardSignature = signature;
}

function createKeyButton(key, isPositionKey, isHeroPosition) {
  const button = createElement('button', { className: isHeroPosition ? 'key key-hero' : 'key' });
  button.type = 'button';
  button.dataset.key = key.id;
  button.setAttribute('aria-label', key.hint ? `${key.label} ${key.hint}` : key.label);
  const isSmall = isPositionKey || key.label.length >= SMALL_LABEL_LENGTH;
  button.append(createElement('span', { className: isSmall ? 'key-label key-label-small' : 'key-label', text: key.label }));
  const hint = isHeroPosition ? HERO_HINT : key.hint;
  if (hint) {
    button.append(createElement('span', { className: 'key-hint', text: hint }));
  }
  return button;
}

/** The record list of a past hand (P07-J): all records, the newest first. One tap selects a record. */
function renderPastHandPicker(draft, tournament) {
  const isOpen = Boolean(draft.pastHand && draft.pastHand.isPickerOpen);
  setVisible(getElement('past-hand-picker'), isOpen);
  if (!isOpen) {
    return;
  }
  const rows = settleTournament(tournament).entries.reverse().map(({ record, settlement }) => {
    const isSelected = record.id === draft.pastHand.afterRecordId;
    const { head, main } = pickerRecordText(record, settlement);
    return buildElement('li', {}, [
      buildElement(
        'button',
        {
          className: 'picker-row',
          attributes: { type: 'button', 'aria-pressed': String(isSelected) },
          data: { anchor: String(record.id) },
        },
        [
          buildElement('span', { className: 'picker-radio', attributes: { 'aria-hidden': 'true' } }),
          buildElement('span', { className: 'picker-row-text' }, [
            buildElement('span', { className: 'picker-row-head', text: head }),
            buildElement('span', { className: 'picker-row-main', text: main }),
          ]),
        ],
      ),
    ]);
  });
  getElement('picker-records').replaceChildren(...rows);
}
