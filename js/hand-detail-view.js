/**
 * The state of the page P08 (Hand detail) that is not data of the hand: the
 * panel or the dialog that shows, the missing item that shows its values in
 * place, and the part of the page to show first. It is the field "handDetail"
 * of the state of the prototype (app-state.js), or null.
 *
 * Shape: { recordId, panel, openItem, scrollTo, netText, hasNetError }
 * - panel: null, or one of these (drafts P08-hand-detail-v2-2, -6, -8, and -9):
 *   - { kind: "readings", fieldId }                            P08-E, and the players of P08-AC
 *   - { kind: "action", fieldId, actionType, amountText, unit, hasError }   P08-F
 *   - { kind: "card", fieldId, rank, suit }                    P2-Q34
 *   - { kind: "context", levelText, smallBlindText, bigBlindText, anteText, playersText, startChipsText, position,
 *     appliesToLater, hasError }                              P08-X, P08-Y
 *   - { kind: "result", outcome, netText, isNetTyped, hasError }   P08-Z; isNetTyped is false while the box has the net
 *     that the App calculates for the selected result
 *   - { kind: "missing", target }                              P08-U, P08-V, P08-W; target is a REVIEW_TARGET value
 *   - { kind: "tags" }                                         the tag panel of P06-K
 *   - { kind: "delete" }                                       P08-P
 * - openItem: null, "opponents", or "result": the missing item that shows its values in place, on the page, in the
 *   pop-up, or on P11 (P11-O).
 * - scrollTo: null, or "river": the page shows the river and the showdown first (P08-J to P08-N).
 * - netText and hasNetError: the text of the box "Type your net result" (P08-J) after a value that is not valid.
 *
 * Typed text stays in the box until the player taps a control. All functions are pure.
 */
import { formatChips } from './amount.js';
import { parseCard, RANKS, SUITS } from './cards.js';
import { isObject } from './data-utils.js';
import { ACTION_TYPES, MISSING_ITEM, OUTCOME } from './hand-record.js';

export const PANEL_KIND = Object.freeze({
  READINGS: 'readings',
  ACTION: 'action',
  CARD: 'card',
  CONTEXT: 'context',
  RESULT: 'result',
  MISSING: 'missing',
  TAGS: 'tags',
  DELETE: 'delete',
});

/** The texts of the boxes of the context panel, in their order. */
export const CONTEXT_TEXT_FIELDS = Object.freeze([
  'levelText', 'smallBlindText', 'bigBlindText', 'anteText', 'playersText', 'startChipsText',
]);

export const AMOUNT_INPUT_UNIT = Object.freeze({ CHIPS: 'chips', BIG_BLINDS: 'bigBlinds' });

/** The three requests of P08 that need a hand that is over (Part 3, M6-01-R20, R23, M7-03-R16). */
export const REVIEW_TARGET = Object.freeze({
  AI_REVIEW: 'aiReview',
  SEND_TO_FRIEND: 'sendToFriend',
  SHARE_OUTSIDE: 'shareOutside',
});

export const SCROLL_TARGET = Object.freeze({ RIVER: 'river' });

/**
 * Makes the state of P08 for a hand.
 * @param {number} recordId - the internal number of the hand
 * @param {{ panel?: object | null, openItem?: string | null, scrollTo?: string | null }} [spec] - the parts
 * @returns {object} the state of the page
 */
export function createDetailView(recordId, { panel = null, openItem = null, scrollTo = null } = {}) {
  return { recordId, panel, openItem, scrollTo, netText: '', hasNetError: false };
}

/**
 * Gives the state of P08 for a hand. A state of a different hand is not used.
 * @param {object | null} view - the field "handDetail" of the state
 * @param {number} recordId - the internal number of the hand that P08 shows
 * @returns {object} the state of the page
 */
export function detailViewFor(view, recordId) {
  return view && view.recordId === recordId ? view : createDetailView(recordId);
}

/**
 * Makes the panel of an action (P08-F) with the current value of the action.
 * @param {string} fieldId - the field ID
 * @param {{ type: string, chips?: number | null }} value - the action that shows now
 * @returns {object} the panel
 */
export function createActionPanel(fieldId, value) {
  const amountText = Number.isFinite(value.chips) ? String(value.chips) : '';
  return {
    kind: PANEL_KIND.ACTION,
    fieldId,
    actionType: value.type,
    amountText,
    unit: AMOUNT_INPUT_UNIT.CHIPS,
    hasError: false,
  };
}

/**
 * Makes the panel of a card (P2-Q34) with the current card.
 * @param {string} fieldId - the field ID
 * @param {string} card - the card that shows now
 * @returns {object} the panel
 */
export function createCardPanel(fieldId, card) {
  const { rank, suit } = parseCard(card);
  return { kind: PANEL_KIND.CARD, fieldId, rank, suit };
}

/**
 * Makes the panel of the context (P08-X) with the context of the hand.
 * @param {object} context - the context of the hand
 * @param {{ position: string | null, startChips: number | null, appliesToLater: boolean }} values - the position name of
 *   the list, the start chips (null if they are not known: the App does not use the balance of now), and the option
 * @returns {object} the panel
 */
export function createContextPanel(context, { position, startChips, appliesToLater }) {
  const blinds = context.blinds ?? {};
  return {
    kind: PANEL_KIND.CONTEXT,
    levelText: context.level ?? '',
    smallBlindText: textOf(blinds.smallBlind),
    bigBlindText: textOf(blinds.bigBlind),
    anteText: textOf(blinds.ante),
    playersText: textOf(context.playerCount),
    startChipsText: startChips === null ? '' : formatChips(startChips),
    position,
    appliesToLater,
    hasError: false,
  };
}

/**
 * Makes sure that a value from the browser storage is a state of P08. The storage is not trusted.
 * @param {unknown} value - the value
 * @returns {boolean} true if the value can be used
 */
export function isValidDetailView(value) {
  if (!isObject(value) || !Number.isInteger(value.recordId)) {
    return false;
  }
  if (![null, ...Object.values(MISSING_ITEM)].includes(value.openItem ?? null)) {
    return false;
  }
  if (![null, ...Object.values(SCROLL_TARGET)].includes(value.scrollTo ?? null)) {
    return false;
  }
  if (typeof value.netText !== 'string' || typeof value.hasNetError !== 'boolean') {
    return false;
  }
  return value.panel === null || value.panel === undefined || isValidPanel(value.panel);
}

function isValidPanel(panel) {
  if (!isObject(panel)) {
    return false;
  }
  switch (panel.kind) {
    case PANEL_KIND.READINGS:
      return typeof panel.fieldId === 'string';
    case PANEL_KIND.ACTION:
      return (
        typeof panel.fieldId === 'string' &&
        ACTION_TYPES.includes(panel.actionType) &&
        typeof panel.amountText === 'string' &&
        Object.values(AMOUNT_INPUT_UNIT).includes(panel.unit)
      );
    case PANEL_KIND.CARD:
      return typeof panel.fieldId === 'string' && isPart(panel.rank, RANKS) && isPart(panel.suit, SUITS);
    case PANEL_KIND.CONTEXT:
      return CONTEXT_TEXT_FIELDS.every((key) => typeof panel[key] === 'string') && typeof panel.appliesToLater === 'boolean';
    case PANEL_KIND.RESULT:
      return (
        typeof panel.netText === 'string' &&
        typeof panel.isNetTyped === 'boolean' &&
        [null, ...Object.values(OUTCOME)].includes(panel.outcome)
      );
    case PANEL_KIND.TAGS:
    case PANEL_KIND.DELETE:
      return true;
    case PANEL_KIND.MISSING:
      return Object.values(REVIEW_TARGET).includes(panel.target);
    default:
      return false;
  }
}

/** A part of a card is null (not known) or a value of the list. */
function isPart(value, list) {
  return value === null || list.includes(value);
}

function textOf(value) {
  return Number.isFinite(value) ? String(value) : '';
}

/**
 * Tells if the card panel can save: a card needs a rank. The suit can stay unknown.
 * @param {{ rank: string | null }} panel - the card panel
 * @returns {boolean} true if a rank is selected
 */
export function canSaveCard(panel) {
  return panel.rank !== null;
}
