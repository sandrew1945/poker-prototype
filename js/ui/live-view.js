/**
 * Shows the quick input page (P06) from its model (quick-input-model.js): the last-hand strip or the card keys, the
 * title and the context line of the hand, the tags, and the keys that end the hand. input-view.js shows the box and the
 * poker keyboard. The shell shows the status bar and the strip (shell-view.js).
 * Layout: the drafts P06-quick-input-v2-1 to -6 of "Poker PRD Part 2", section 4.4.
 * Typed text goes into the page only as text.
 */
import { CARD_KEYS } from '../card-keys.js';
import { buildButton, buildElement, getElement, setText, setVisible } from './dom.js';
import { buildPicker, renderInput } from './input-view.js';

const EMPTY_STAR = '☆';
const STAR = '★';
const CHECK_MARK = '✓';

/**
 * Shows the page.
 * @param {object} model - the model of the page
 */
export function renderQuickInputPage(model) {
  renderLastHand(model.lastHand);
  renderCardKeys(model.cardKeys);
  renderHandHead(model.hand);
  renderInput(model);
  renderEndKeys(model.actionKeys);
  renderTagPanel(model.tagPanel);
  renderPicker(model.picker);
}

/** Builds the card keys one time: two rows of eight keys (draft P06-O). */
export function buildCardKeys() {
  const keys = CARD_KEYS.map((key) =>
    buildElement('button', {
      className: 'key card-key',
      text: key.label,
      attributes: { type: 'button', 'aria-label': key.hint ? `${key.label} ${key.hint}` : key.label },
      data: { cardKey: key.id },
    }),
  );
  getElement('card-keys').replaceChildren(...keys);
}

function renderLastHand(lastHand) {
  setVisible(getElement('last-hand'), lastHand !== null);
  if (!lastHand) {
    return;
  }
  setText(getElement('last-hand-title'), lastHand.title);
  setText(getElement('last-hand-detail'), lastHand.detail);
  setText(getElement('history-button'), lastHand.history);
  setVisible(getElement('last-hand-pending'), lastHand.isPending);
  setVisible(getElement('undo-button'), lastHand.canUndo);
  setVisible(getElement('add-cards-button'), lastHand.canAddCards);
  setVisible(getElement('check-button'), lastHand.checkRecordId !== null);
}

/** The keys of the saved hole cards are marked (draft P06-O). */
function renderCardKeys(cardKeys) {
  setVisible(getElement('card-keys-panel'), cardKeys !== null);
  if (!cardKeys) {
    return;
  }
  setText(getElement('card-keys-title'), cardKeys.title);
  for (const keyButton of getElement('card-keys').children) {
    keyButton.classList.toggle('is-selected', cardKeys.selectedKeys.includes(keyButton.dataset.cardKey));
  }
}

function renderHandHead(hand) {
  setText(getElement('hand-title'), hand.title);
  setVisible(getElement('hand-mark'), hand.mark !== null);
  setText(getElement('hand-mark'), hand.mark ?? '');
  setText(getElement('hand-context-text'), hand.context);
  setVisible(getElement('hand-context-unsure'), hand.unsureText !== '');
  setText(getElement('hand-context-unsure'), hand.unsureText);
  setVisible(getElement('hand-context-pending'), hand.isPending);
  setVisible(getElement('change-place-button'), hand.canChangePlace);
  const stars = hand.tags.colors.length > 0 ? hand.tags.colors.map(buildStar) : [buildStar(null)];
  getElement('tags-button').replaceChildren(...stars, buildElement('span', { text: hand.tags.text }));
}

/** A star in the color of its tag, or an empty star. The text of the tag always shows with it (M4-09-R17). */
function buildStar(color) {
  return buildElement('span', {
    className: color ? `tag-star is-${color}` : 'tag-star',
    text: color ? STAR : EMPTY_STAR,
    attributes: { 'aria-hidden': 'true' },
  });
}

/** "Fold" and "Save + next", or only "Save". The elements stay the same while the keys do not change, so a tap is not lost. */
function renderEndKeys(actionKeys) {
  const container = getElement('end-keys');
  const key = JSON.stringify(actionKeys);
  if (container.dataset.modelKey === key) {
    return;
  }
  container.dataset.modelKey = key;
  container.replaceChildren(...actionKeys.map(buildEndKey));
}

function buildEndKey({ control, label, hint, isMain, isEnabled }) {
  const button = buildElement(
    'button',
    { className: isMain ? 'action-key is-main' : 'action-key', attributes: { type: 'button' }, data: { control } },
    [
      buildElement('span', { className: 'action-key-label', text: label }),
      hint ? buildElement('span', { className: 'action-key-hint', text: hint }) : null,
    ],
  );
  button.disabled = !isEnabled;
  return button;
}

/** The tag panel comes from below (P06-K). The box stays visible above it. */
function renderTagPanel(tagPanel) {
  const layer = getElement('tag-panel');
  setVisible(layer, tagPanel !== null);
  const key = JSON.stringify(tagPanel);
  if (layer.dataset.modelKey === key) {
    return;
  }
  layer.dataset.modelKey = key;
  layer.replaceChildren(...(tagPanel ? [buildTagSheet(tagPanel)] : []));
}

function buildTagSheet({ title, rows, note }) {
  return buildElement('div', { className: 'detail-sheet tag-sheet', attributes: { role: 'dialog', 'aria-label': title } }, [
    buildElement('div', { className: 'sheet-header' }, [
      buildElement('h2', { className: 'sheet-title', text: title }),
      buildButton('Done', { className: 'button button-accent tag-sheet-done', data: { control: 'tags' } }),
    ]),
    ...rows.map(buildTagRow),
    buildElement('p', { className: 'sheet-note', text: note }),
  ]);
}

function buildTagRow({ id, color, label, isSelected }) {
  return buildElement(
    'button',
    { className: 'tag-row', attributes: { type: 'button', role: 'checkbox', 'aria-checked': String(isSelected) }, data: { tag: id } },
    [
      buildElement('span', { className: 'tag-row-box', text: isSelected ? CHECK_MARK : '', attributes: { 'aria-hidden': 'true' } }),
      buildStar(color),
      buildElement('span', { className: 'tag-row-label', text: label }),
    ],
  );
}

function renderPicker(picker) {
  setVisible(getElement('past-hand-picker'), picker !== null);
  if (picker) {
    getElement('picker-records').replaceChildren(...buildPicker(picker));
  }
}
