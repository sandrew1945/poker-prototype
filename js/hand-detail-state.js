/**
 * The state transitions of the page P08 (Hand detail). All functions are pure:
 * each takes the state of the prototype and returns a new state. The page code
 * (pages/p08-hand-detail.js) counts each tap as a user action before it calls them.
 *
 * Each change of the player saves at once (M4-03-R16, M4-10-R6). The App then
 * calculates the calls, the net result, and the missing items again
 * (hand-record.js, settlement.js). The prototype does not calculate the pot or
 * the Showdown decision again after a change (card POKER-28).
 *
 * Sources: "Poker PRD Part 2", M4-03-R16, M4-07-R10, M4-08-R7, M4-10-R5 to R10,
 * R17, R18, M4-12-R7 to R10, P2-Q34, the drafts P08-hand-detail-v2-1 to -6, and
 * "Poker PRD Part 3", M6-01-R20, R21.
 */
import { readTypedAmount, readTypedNet, readTypedWholeNumber } from './amount.js';
import { APP_EVENT, createAppEvent } from './app-events.js';
import { navigateTo, reportEvent } from './app-state.js';
import { formatCard } from './cards.js';
import { outcomeChoiceText } from './hand-detail-labels.js';
import {
  AMOUNT_INPUT_UNIT, canSaveCard, createActionPanel, createCardPanel, createContextPanel, detailViewFor, OPEN_ITEM,
  PANEL_KIND, REVIEW_TARGET,
} from './hand-detail-view.js';
import {
  actionHasAmount, findField, isHandOver, MISSING_ITEM, missingItemsOf, OUTCOME, resolveStandardRecord,
  standardRecordOf, withActionEdit, withCardEdit, withContextEdit, withNet, withReading, withResult,
} from './hand-record.js';
import { handNumberOf } from './hand-numbers.js';
import { openHandReview } from './hand-review-state.js';
import { createRoute, popRoute, pushRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { displayPositionNames, positionsFor } from './positions.js';
import { openRecordInput } from './quick-input-state.js';
import { TAG_ID, tagsOf, toggleTag } from './tags.js';
import { deleteRecord, findRecord, RECORD_KIND, replaceRecord } from './tournament.js';

const LEVEL_PATTERN = /^L([1-9]\d?)$/i;
const HAND_LIST_ROUTE = createRoute(PAGE_ID.HAND_LIST);

// ---- Marks and simple controls ---------------------------------------------

/**
 * Sets or removes the gold star "Key hand" of the hand (M4-10-R3).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function toggleRecordKeyHand(state, recordId) {
  return changeRecord(state, recordId, (record) => ({ ...record, tags: toggleTag(tagsOf(record), TAG_ID.KEY_HAND) }));
}

/**
 * "Stop completing": the hand leaves the queue "To complete". Its content does not change (M4-10-R10).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function stopCompleting(state, recordId) {
  return changeRecord(state, recordId, (record) => ({ ...record, isDraft: false, isCompletionStopped: true }));
}

/**
 * "Retry" after a failed parse (M4-03-R9). The prototype has no parse: the
 * failure goes, and the page shows what the sample data give for the text.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function retryParse(state, recordId) {
  return changeRecord(state, recordId, (record) => ({ ...record, isParseFailed: false }));
}

/**
 * Closes the panel or the dialog of P08 ("Cancel", "×", or a tap on the dark page).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function closePanel(state, recordId) {
  return withView(state, { ...viewOf(state, recordId), panel: null });
}

// ---- Missing items and the results -----------------------------------------

/**
 * A tap on a missing item (M4-10-R6). "+ Result" shows its values in place
 * (P08-C), and a second tap hides them. "+ Hole cards" opens the card panel
 * for the first card that Hero does not know. "+ Actions after pre-flop" opens
 * the quick input page with the text, as "Complete" does.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} item - a MISSING_ITEM value
 * @returns {object} the new state
 */
export function openMissingItem(state, recordId, item) {
  return item === MISSING_ITEM.RESULT
    ? toggleOpenItem(state, recordId, OPEN_ITEM.RESULT)
    : openRecordInput(state, recordId);
}

/**
 * "Edit" of "Your result": shows the values in place (M4-12-R10).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function openPlayerResult(state, recordId) {
  return toggleOpenItem(state, recordId, OPEN_ITEM.PLAYER_RESULT);
}

/**
 * A tap on a value of "Result of Hero" (P08-C, M4-10-A4). The App saves at
 * once. A Draft with no more missing items is no longer a Draft (M4-10-R8).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} outcome - an OUTCOME value
 * @returns {object} the new state
 */
export function selectOutcome(state, recordId, outcome) {
  if (!Object.values(OUTCOME).includes(outcome)) {
    return state;
  }
  const changed = changeRecord(state, recordId, (record) => withDraftMark(withResult(record, outcome)));
  return withView(changed, { ...viewOf(changed, recordId), openItem: null });
}

/**
 * Saves a value of "+ Result" or of "Your result" in place (P08-C), and reports
 * the event RESULT_ADDED. The event ends the test task "T10 in place" (M4-10-A4).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} outcome - an OUTCOME value
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the value is not known
 */
export function addResult(state, recordId, outcome, nowMs) {
  const changed = selectOutcome(state, recordId, outcome);
  if (changed === state) {
    return state;
  }
  const text = `Hand ${handNumberOf(changed.data.tournament, recordId)}: ${outcomeChoiceText(outcome)}`;
  return reportEvent(changed, createAppEvent(APP_EVENT.RESULT_ADDED, { recordId, outcome, text }), nowMs);
}

/**
 * "Edit" of the actual result: shows the box "Type your net result".
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function openNetInput(state, recordId) {
  return withView(state, { ...viewOf(state, recordId), openItem: OPEN_ITEM.NET, netText: '', hasNetError: false });
}

/**
 * "Save" of the net result that the player typed (M4-12-R7, R8). A text that is
 * not a whole number stays in the box with a message.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} netText - the typed text, for example "-1000"
 * @returns {object} the new state
 */
export function saveNet(state, recordId, netText) {
  const chips = readTypedNet(netText);
  const view = viewOf(state, recordId);
  if (chips === null) {
    return withView(state, { ...view, netText: String(netText ?? ''), hasNetError: true });
  }
  const changed = changeRecord(state, recordId, (record) => withNet(record, chips));
  return withView(changed, { ...view, openItem: null, netText: '', hasNetError: false });
}

// ---- Fields of the standard record -----------------------------------------

/**
 * A tap on a field of the standard record (M4-03-R16). A field that is not sure
 * shows its readings (P08-E). A different action opens the edit panel (P08-F).
 * A card opens the card panel (P2-Q34).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} fieldId - the field ID
 * @returns {object} the new state
 */
export function openField(state, recordId, fieldId) {
  const resolved = resolvedOf(state, recordId);
  const found = resolved ? findField(resolved, fieldId) : null;
  if (!found) {
    return state;
  }
  if (found.kind === 'card') {
    return openPanel(state, recordId, createCardPanel(fieldId, found.field.card));
  }
  if (found.field.isUnsure && found.field.readings) {
    return openPanel(state, recordId, { kind: PANEL_KIND.READINGS, fieldId });
  }
  return openPanel(state, recordId, createActionPanel(fieldId, found.field));
}

/**
 * Selects one reading (P08-E). The highlight goes, also when the player selects the current reading (M4-03-R16).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {number} index - the index of the reading
 * @returns {object} the new state
 */
export function selectReading(state, recordId, index) {
  const panel = viewOf(state, recordId).panel;
  if (!panel || panel.kind !== PANEL_KIND.READINGS || !Number.isInteger(index)) {
    return state;
  }
  const changed = changeRecord(state, recordId, (record) => withReading(record, panel.fieldId, index));
  return closePanel(changed, recordId);
}

/**
 * "Enter a different value" of the readings: the edit panel of the same field (P08-F).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function enterDifferentValue(state, recordId) {
  const panel = viewOf(state, recordId).panel;
  const resolved = resolvedOf(state, recordId);
  const found = panel && resolved ? findField(resolved, panel.fieldId) : null;
  if (!found || found.kind !== 'action') {
    return state;
  }
  return openPanel(state, recordId, createActionPanel(panel.fieldId, found.field));
}

/**
 * Selects the kind of the action in the edit panel. The typed amount stays.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} actionType - an ACTION_TYPE value
 * @param {string} amountText - the text of the box "Amount"
 * @returns {object} the new state
 */
export function setPanelActionType(state, recordId, actionType, amountText) {
  return changeActionPanel(state, recordId, { actionType, amountText: String(amountText ?? ''), hasError: false });
}

/**
 * Selects the unit of the typed amount: chips or BB (M4-06-R4, R5). The typed number stays.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} unit - an AMOUNT_INPUT_UNIT value
 * @param {string} amountText - the text of the box "Amount"
 * @returns {object} the new state
 */
export function setPanelAmountUnit(state, recordId, unit, amountText) {
  if (!Object.values(AMOUNT_INPUT_UNIT).includes(unit)) {
    return state;
  }
  return changeActionPanel(state, recordId, { unit, amountText: String(amountText ?? ''), hasError: false });
}

/**
 * "Done" of the edit panel (P08-F): the App saves the action at once. An empty
 * amount is "Unknown"; for a call, the App calculates it (M4-07-R5). An amount
 * that is not a number keeps the panel open with a message.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} amountText - the text of the box "Amount"
 * @returns {object} the new state
 */
export function saveActionPanel(state, recordId, amountText) {
  const panel = viewOf(state, recordId).panel;
  const located = locate(state, recordId);
  if (!panel || panel.kind !== PANEL_KIND.ACTION || !located) {
    return state;
  }
  const bigBlind = located.record.context.blinds ? located.record.context.blinds.bigBlind : null;
  const chips = actionHasAmount(panel.actionType) ? chipsOf(amountText, panel.unit, bigBlind) : null;
  if (chips === undefined) {
    return changeActionPanel(state, recordId, { amountText: String(amountText ?? ''), hasError: true });
  }
  const value = { type: panel.actionType, chips };
  if (isCalculatedCall(state, recordId, panel.fieldId, value)) {
    return closePanel(state, recordId);
  }
  const changed = changeRecord(state, recordId, (record) => withDraftMark(withActionEdit(record, panel.fieldId, value)));
  return closePanel(changed, recordId);
}

/**
 * Selects a rank or a suit in the card panel (P2-Q34). A second tap on the selected suit removes it.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {{ rank?: string, suit?: string }} part - the rank or the suit
 * @returns {object} the new state
 */
export function setPanelCardPart(state, recordId, part) {
  const view = viewOf(state, recordId);
  const panel = view.panel;
  if (!panel || panel.kind !== PANEL_KIND.CARD) {
    return state;
  }
  const next = { ...panel };
  if (part.rank !== undefined) {
    next.rank = part.rank;
  }
  if (part.suit !== undefined) {
    next.suit = panel.suit === part.suit ? null : part.suit;
  }
  try {
    formatCard(next.rank, next.rank === null ? null : next.suit);
  } catch {
    return state;
  }
  return withView(state, { ...view, panel: next });
}

/**
 * "Done" of the card panel: the App saves the card at once. A Draft with no
 * more missing items is no longer a Draft.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function saveCardPanel(state, recordId) {
  const panel = viewOf(state, recordId).panel;
  if (!panel || panel.kind !== PANEL_KIND.CARD || !canSaveCard(panel)) {
    return state;
  }
  const card = formatCard(panel.rank, panel.suit);
  const changed = changeRecord(state, recordId, (record) => withDraftMark(withCardEdit(record, panel.fieldId, card)));
  return closePanel(changed, recordId);
}

// ---- Context (P08-O) -------------------------------------------------------

/**
 * "Edit" of the context, or a tap on a highlighted Level (P08-I): the panel of P08-O.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function openContextPanel(state, recordId) {
  const located = locate(state, recordId);
  if (!located) {
    return state;
  }
  const { record, tournament } = located;
  const position = listPositionName(record.context.heroPosition, tournament.playerCount);
  return openPanel(state, recordId, createContextPanel(record.context, position));
}

/**
 * Selects a position in the panel of the context. The typed values stay.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} position - a position name of the list, for example "CO"
 * @param {object} texts - the texts of the boxes: levelText, smallBlindText, bigBlindText, anteText
 * @returns {object} the new state
 */
export function setContextPosition(state, recordId, position, texts) {
  const view = viewOf(state, recordId);
  const located = locate(state, recordId);
  if (!view.panel || view.panel.kind !== PANEL_KIND.CONTEXT || !located) {
    return state;
  }
  if (!displayPositionNames(located.tournament.playerCount).includes(position)) {
    return state;
  }
  return withView(state, { ...view, panel: { ...view.panel, ...contextTexts(texts), position, hasError: false } });
}

/**
 * "Save" of the panel of the context (M4-08-R7). The change applies to this
 * hand only, and the values are facts: no highlight. Values that are not valid
 * keep the panel open with a message.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {object} texts - the texts of the boxes: levelText, smallBlindText, bigBlindText, anteText
 * @returns {object} the new state
 */
export function saveContextPanel(state, recordId, texts) {
  const view = viewOf(state, recordId);
  if (!view.panel || view.panel.kind !== PANEL_KIND.CONTEXT) {
    return state;
  }
  const typed = contextTexts(texts);
  const values = readContext(typed);
  if (!values) {
    return withView(state, { ...view, panel: { ...view.panel, ...typed, hasError: true } });
  }
  const context = { ...values, heroPosition: view.panel.position };
  const changed = changeRecord(state, recordId, (record) => withContextEdit(record, context));
  return closePanel(changed, recordId);
}

// ---- Delete, AI review, and share ------------------------------------------

/**
 * "Delete": the confirmation of P08-P (M4-10-R17).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function openDeleteDialog(state, recordId) {
  return openPanel(state, recordId, { kind: PANEL_KIND.DELETE });
}

/**
 * "Delete" in the confirmation: the record goes (M4-10-R18), and the App shows
 * P09 in the place of P08. The display numbers of the later hands move down.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function confirmDelete(state, recordId) {
  if (!locate(state, recordId)) {
    return state;
  }
  const tournament = deleteRecord(state.data.tournament, recordId);
  const trail = pushRoute(popRoute(state.trail), HAND_LIST_ROUTE);
  return { ...state, data: { ...state.data, tournament }, handDetail: null, trail };
}

/**
 * "AI review" or "Share" (Part 3, M6-01-R20, R21). A hand that is over opens
 * P11 or P15 at once. Else the App asks one time: "Is this hand over?" (P08-Q).
 * "AI review" starts the review of a hand that has none (hand-review-state.js).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} target - a REVIEW_TARGET value
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function requestReview(state, recordId, target, nowMs) {
  const located = locate(state, recordId);
  if (!located || !Object.values(REVIEW_TARGET).includes(target)) {
    return state;
  }
  if (isHandOver(located.record, located.tournament)) {
    return openTarget(state, recordId, target, nowMs);
  }
  return openPanel(state, recordId, { kind: PANEL_KIND.HAND_OVER, target });
}

/**
 * "Hand is over": the App saves the answer and continues to P11 or P15. It does not ask again for this hand.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function confirmHandOver(state, recordId, nowMs) {
  const panel = viewOf(state, recordId).panel;
  if (!panel || panel.kind !== PANEL_KIND.HAND_OVER) {
    return state;
  }
  const changed = changeRecord(state, recordId, (record) => ({ ...record, isHandOverConfirmed: true }));
  return openTarget(changed, recordId, panel.target, nowMs);
}

/** P11 starts the review of the hand (M6-01-R9). P15 is a page of a later card. */
function openTarget(state, recordId, target, nowMs) {
  return target === REVIEW_TARGET.AI_REVIEW ? openHandReview(state, recordId, nowMs) : navigateTo(state, createRoute(target, recordId));
}

// ---- Helpers ---------------------------------------------------------------

function locate(state, recordId) {
  const tournament = state.data ? state.data.tournament : null;
  const record = tournament ? findRecord(tournament, recordId) : null;
  return record ? { tournament, record } : null;
}

function resolvedOf(state, recordId) {
  const located = locate(state, recordId);
  const standard = located ? standardRecordOf(located.record) : null;
  return standard ? resolveStandardRecord(standard, located.record) : null;
}

function viewOf(state, recordId) {
  return detailViewFor(state.handDetail, recordId);
}

function withView(state, view) {
  return { ...state, handDetail: view };
}

function openPanel(state, recordId, panel) {
  return withView(state, { ...viewOf(state, recordId), panel, openItem: null });
}

function toggleOpenItem(state, recordId, item) {
  const view = viewOf(state, recordId);
  return withView(state, { ...view, openItem: view.openItem === item ? null : item });
}

function changeActionPanel(state, recordId, change) {
  const view = viewOf(state, recordId);
  if (!view.panel || view.panel.kind !== PANEL_KIND.ACTION) {
    return state;
  }
  return withView(state, { ...view, panel: { ...view.panel, ...change } });
}

function changeRecord(state, recordId, change) {
  const located = locate(state, recordId);
  if (!located) {
    return state;
  }
  const tournament = replaceRecord(located.tournament, change(located.record));
  return { ...state, data: { ...state.data, tournament } };
}

/**
 * Tells if the panel has the amount that the App calculated for a call. "Done" then changes nothing, and the call
 * continues to follow the bet before it. A call that is not sure becomes a fact with "Done" (M4-03-R16).
 */
function isCalculatedCall(state, recordId, fieldId, { type, chips }) {
  const resolved = resolvedOf(state, recordId);
  const field = resolved ? findField(resolved, fieldId)?.field : null;
  return Boolean(field?.isAmountCalculated) && !field.isUnsure && type === field.type && chips === field.chips;
}

/**
 * Sets the mark "Draft" after a change in place: a hand with a missing item is a Draft, and a hand with none is not
 * (M4-09-R10, M4-10-R1, R8). A usual fold and a hand with "Stop completing" are never a Draft.
 */
function withDraftMark(record) {
  const standard = standardRecordOf(record);
  if (!standard || record.kind !== RECORD_KIND.HAND || record.isCompletionStopped) {
    return record;
  }
  return { ...record, isDraft: missingItemsOf(standard, record).length > 0 };
}

/** Gives the amount in chips; null for an empty box ("Unknown"); undefined for a text that is not valid. */
function chipsOf(amountText, unit, bigBlind) {
  const typed = readTypedAmount(amountText);
  if (typed.isEmpty) {
    return null;
  }
  if (!typed.isValid || typed.value <= 0) {
    return undefined;
  }
  if (unit === AMOUNT_INPUT_UNIT.CHIPS) {
    return Math.round(typed.value);
  }
  return Number.isFinite(bigBlind) && bigBlind > 0 ? Math.round(typed.value * bigBlind) : undefined;
}

function contextTexts(texts = {}) {
  return {
    levelText: String(texts.levelText ?? ''),
    smallBlindText: String(texts.smallBlindText ?? ''),
    bigBlindText: String(texts.bigBlindText ?? ''),
    anteText: String(texts.anteText ?? ''),
  };
}

/** Reads the Level and the blinds of P08-O. Returns null if a value is not valid. */
function readContext(typed) {
  const levelMatch = LEVEL_PATTERN.exec(typed.levelText.trim());
  const smallBlind = readTypedWholeNumber(typed.smallBlindText);
  const bigBlind = readTypedWholeNumber(typed.bigBlindText);
  const ante = readTypedWholeNumber(typed.anteText);
  if (!levelMatch || !smallBlind || !bigBlind || ante === null) {
    return null;
  }
  return { level: `L${levelMatch[1]}`, blinds: { smallBlind, bigBlind, ante } };
}

/** The name of a position in the list of P08-O: MP1 for UTG+1 at a table of 9 players. */
function listPositionName(position, playerCount) {
  if (!position) {
    return null;
  }
  const names = displayPositionNames(playerCount);
  if (names.includes(position)) {
    return position;
  }
  const index = positionsFor(playerCount).indexOf(position);
  return index === -1 ? null : names[index];
}
