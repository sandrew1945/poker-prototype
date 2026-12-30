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
 * The missing items and the three requests "AI review", "Send to friend", and "Share outside" are in
 * hand-request-state.js.
 *
 * Sources: "Poker PRD Part 2", M4-03-R16, R18, M4-07-R10, M4-08-R7, R11, R12, M4-10-R3, R5 to R10, R17, R18, M4-12-R7
 * to R10, R17, P2-Q34, and the drafts P08-hand-detail-v2-1 to -10.
 */
import { readTypedAmount, readTypedNet, readTypedWholeNumber } from './amount.js';
import { formatCard } from './cards.js';
import { settlementOf, startChipsFactsOf, typedStartChipsOf } from './chip-balance.js';
import { calculatedNetOf } from './hand-detail-header.js';
import { contextPositionNames, readPlayerCount, signedNetOf } from './hand-detail-panels.js';
import {
  AMOUNT_INPUT_UNIT, canSaveCard, CONTEXT_TEXT_FIELDS, createActionPanel, createCardPanel, createContextPanel, detailViewFor,
  PANEL_KIND,
} from './hand-detail-view.js';
import {
  actionHasAmount, editsOf, findField, MISSING_ITEM, missingItemsOf, OUTCOME, standardRecordOf, withActionEdit,
  withCardEdit, withContextEdit, withNet, withReading, withResult,
} from './hand-record.js';
import { signedChipsText } from './hand-status-labels.js';
import { heroKeyId } from './keyboard.js';
import { createRoute, popRoute, pushRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { currentDraftOf } from './quick-input.js';
import { settledRecordOf } from './settled-record.js';
import { HAND_STATUS, outcomeOf } from './settlement.js';
import { tagsOf, toggleTag } from './tags.js';
import { deleteRecord, findRecord, RECORD_KIND, replaceRecord } from './tournament.js';

const LEVEL_PATTERN = /^L([1-9]\d?)$/i;
const HAND_LIST_ROUTE = createRoute(PAGE_ID.HAND_LIST);

// ---- Marks and simple controls ---------------------------------------------

/**
 * A tap on the tags of the title: the tag panel (M4-10-R3).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function openTagPanel(state, recordId) {
  return openPanel(state, recordId, { kind: PANEL_KIND.TAGS });
}

/**
 * Selects or removes a tag of the hand. The App saves at once, and the panel stays open.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} tagId - a TAG_ID value
 * @returns {object} the new state
 */
export function toggleRecordTag(state, recordId, tagId) {
  return changeRecord(state, recordId, (record) => ({ ...record, tags: toggleTag(tagsOf(record), tagId) }));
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

// ---- The result (P08-Z) ----------------------------------------------------

/**
 * "Edit" of the result: the panel with the kind of the result and the net result. They have the values that show now.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state
 */
export function openResultPanel(state, recordId) {
  const located = locate(state, recordId);
  if (!located) {
    return state;
  }
  const { net } = settlementOf(located.tournament, recordId);
  return openPanel(state, recordId, {
    kind: PANEL_KIND.RESULT,
    outcome: shownOutcomeOf(located),
    netText: netTextOf(net),
    isNetTyped: editsOf(located.record).net !== null,
    hasError: false,
  });
}

/**
 * Selects "Win", "Lose", or "Split pot" in the panel of the result. A net that the player typed stays, and its sign follows
 * the selection. Else the box shows the net that the App calculates for the selected result, or it is empty if the App
 * cannot calculate the net (M4-12-R7, R10).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} outcome - an OUTCOME value
 * @param {string} netText - the text of the box "Net result"
 * @returns {object} the new state
 */
export function setPanelOutcome(state, recordId, outcome, netText) {
  const { panel } = viewOf(state, recordId);
  const located = locate(state, recordId);
  if (!panel || panel.kind !== PANEL_KIND.RESULT || !located || !Object.values(OUTCOME).includes(outcome)) {
    return state;
  }
  const isNetTyped = isNetOfPlayer(panel, netText);
  const text = isNetTyped ? signedNetTextOf(netText, outcome) : netTextOf(calculatedNetOfPanel(located, outcome));
  return openPanel(state, recordId, { ...panel, outcome, netText: text, isNetTyped, hasError: false });
}

/**
 * "Save" of the panel of the result (M4-12-R7). With no typed net, or with the net that the App calculates, the record has
 * no net of the player: the App then calculates the net again after each change. A text that is not a whole number keeps the
 * panel open.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} netText - the text of the box "Net result"
 * @returns {object} the new state
 */
export function saveResultPanel(state, recordId, netText) {
  const { panel } = viewOf(state, recordId);
  const located = locate(state, recordId);
  if (!panel || panel.kind !== PANEL_KIND.RESULT || !located) {
    return state;
  }
  const chips = signedNetOf(netText, panel.outcome);
  if (chips === null && String(netText ?? '').trim() !== '') {
    return openPanel(state, recordId, { ...panel, netText: String(netText), isNetTyped: true, hasError: true });
  }
  const outcome = panel.outcome ?? outcomeOfNet(located.record, chips);
  const isNewOutcome = outcome !== null && outcome !== shownOutcomeOf(located);
  const record = isNewOutcome ? withResult(located.record, outcome) : located.record;
  const isCalculated = !isNetOfPlayer(panel, netText) || chips === calculatedNetOfPanel(located, outcome);
  return closePanel(changeRecordInPlace(state, recordId, () => withNet(record, isCalculated ? null : chips)), recordId);
}

/** Tells if the player typed the net in the box. An empty box has no net of the player. */
function isNetOfPlayer(panel, netText) {
  const text = String(netText ?? '');
  return text.trim() !== '' && (panel.isNetTyped || text !== panel.netText);
}

/** The net that the App calculates for a result of the panel. */
function calculatedNetOfPanel({ record, tournament }, outcome) {
  return calculatedNetOf(record, startChipsFactsOf(tournament, record.id).startChips, outcome);
}

function netTextOf(net) {
  return net === null ? '' : signedChipsText(net);
}

/** The typed net with the sign of the result. A text that is not a whole number does not change. */
function signedNetTextOf(netText, outcome) {
  const chips = signedNetOf(netText, outcome);
  return chips === null ? String(netText) : signedChipsText(chips);
}

/** The result that shows now: the result of the player or of the App, else the sign of the net. No chip change has none. */
function shownOutcomeOf({ record, tournament }) {
  const { status, net } = settlementOf(tournament, record.id);
  if (status === HAND_STATUS.FOLD) {
    return null;
  }
  const standard = settledStandardOf(tournament, record);
  const outcome = standard ? outcomeOf(standard) : editsOf(record).result;
  return outcome ?? outcomeOfSign(net);
}

/** For a hand whose result is missing, a net result also gives the result. */
function outcomeOfNet(record, chips) {
  const isResultMissing = missingItemsOf(standardRecordOf(record), record).includes(MISSING_ITEM.RESULT);
  return isResultMissing ? outcomeOfSign(chips) : null;
}

function outcomeOfSign(chips) {
  if (!chips) {
    return null;
  }
  return chips > 0 ? OUTCOME.WON : OUTCOME.LOST;
}

/**
 * "Save" of the box "Type your net result" of a hand that the App does not settle (P08-J, M4-12-R8). A text that is not a
 * whole number stays in the box with a message.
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
  return withView(changed, { ...view, netText: '', hasNetError: false });
}

// ---- Fields of the standard record -----------------------------------------

/**
 * A tap on a field of the standard record (M4-03-R16). A field that is not sure
 * shows its readings (P08-E), or its possible players (P08-AC). A different action opens the edit panel (P08-F).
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
  if (found.field.isActorUnsure || (found.field.isUnsure && found.field.readings)) {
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
  const changed = changeRecordInPlace(state, recordId, (record) => withReading(record, panel.fieldId, index));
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
  // The player of an action with "V" is a reading: it stays (M4-03-R18).
  const keepsReading = Boolean(findField(resolvedOf(state, recordId), panel.fieldId)?.field.actorReadings);
  const changed = changeRecordInPlace(state, recordId, (record) => withActionEdit(record, panel.fieldId, value, { keepsReading }));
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
  const changed = changeRecordInPlace(state, recordId, (record) => withCardEdit(record, panel.fieldId, card));
  return closePanel(changed, recordId);
}

// ---- Context (P08-X, P08-Y) ------------------------------------------------

/**
 * "Edit context", or a tap on a highlighted Level (P08-I): the panel of P08-X. The box "Start chips" is empty when the App
 * has no basis for them (M4-08-R11).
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
  const context = { ...record.context, playerCount: record.context.playerCount ?? tournament.playerCount };
  return openPanel(state, recordId, createContextPanel(context, {
    position: heroKeyId(context.heroPosition ?? null, context.playerCount),
    startChips: startChipsFactsOf(tournament, recordId).startChips,
    appliesToLater: typedStartChipsOf(record)?.appliesToLater ?? false,
  }));
}

/**
 * Selects a position in the panel of the context. The typed values stay.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} position - a position name of the list, for example "CO"
 * @param {object} texts - the texts of the boxes (CONTEXT_TEXT_FIELDS)
 * @returns {object} the new state
 */
export function setContextPosition(state, recordId, position, texts) {
  return changeContextPanel(state, recordId, texts, { position });
}

/**
 * Selects "This hand only" or "This hand and the start chips of later hands" (M4-08-R12). The typed values stay.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {boolean} appliesToLater - true for the second option
 * @param {object} texts - the texts of the boxes (CONTEXT_TEXT_FIELDS)
 * @returns {object} the new state
 */
export function setContextScope(state, recordId, appliesToLater, texts) {
  return changeContextPanel(state, recordId, texts, { appliesToLater });
}

/**
 * Keeps the typed values of the panel of the context with a change. A selected position goes away if a table with the typed
 * number of players does not have it.
 */
function changeContextPanel(state, recordId, texts, change) {
  const { panel } = viewOf(state, recordId);
  const located = locate(state, recordId);
  if (!panel || panel.kind !== PANEL_KIND.CONTEXT || !located) {
    return state;
  }
  const next = { ...panel, ...contextTexts(texts), ...change, hasError: false };
  const names = contextPositionNames(next, located.record, located.tournament);
  return openPanel(state, recordId, { ...next, position: names.includes(next.position) ? next.position : null });
}

/**
 * "Save" of the panel of the context (M4-08-R7, R11, R12). The values are facts: no highlight. Only this hand changes. With
 * the second option, the start chips of the later hands and the balance also change. Values that are not valid keep the
 * panel open with a message.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {object} texts - the texts of the boxes (CONTEXT_TEXT_FIELDS)
 * @returns {object} the new state
 */
export function saveContextPanel(state, recordId, texts) {
  const changedState = changeContextPanel(state, recordId, texts, {});
  const { panel } = viewOf(changedState, recordId);
  const located = locate(state, recordId);
  if (!panel || panel.kind !== PANEL_KIND.CONTEXT || !located) {
    return state;
  }
  const values = readContext(panel);
  if (!values) {
    return openPanel(state, recordId, { ...panel, hasError: true });
  }
  const { startChips, ...context } = values;
  const typed = typedStartChipsAfter(located, startChips, panel.appliesToLater);
  const changed = changeRecord(state, recordId, (record) =>
    ({ ...withContextEdit(record, { ...context, heroPosition: panel.position }), startChips: typed }));
  return closePanel(changed, recordId);
}

/**
 * The start chips of the player after "Save". A value that did not change stays a value that the App calculates. An empty
 * value applies to this hand only: the App has no value for the later hands.
 */
function typedStartChipsAfter({ record, tournament }, chips, appliesToLater) {
  const isChanged = chips !== startChipsFactsOf(tournament, record.id).startChips;
  return isChanged || typedStartChipsOf(record) ? { chips, appliesToLater: appliesToLater && chips !== null } : null;
}

// ---- Delete ----------------------------------------------------------------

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

// ---- Helpers ---------------------------------------------------------------

function locate(state, recordId) {
  const tournament = state.data ? state.data.tournament : null;
  const record = tournament ? findRecord(tournament, recordId) : null;
  return record ? { tournament, record } : null;
}

/** The standard record as P08 shows it: with the amount of an all-in that the start chips give. */
function resolvedOf(state, recordId) {
  const located = locate(state, recordId);
  return located ? settledStandardOf(located.tournament, located.record) : null;
}

function settledStandardOf(tournament, record) {
  return settledRecordOf(record, settlementOf(tournament, record.id), startChipsFactsOf(tournament, record.id).startChips);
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

function changeActionPanel(state, recordId, change) {
  const view = viewOf(state, recordId);
  if (!view.panel || view.panel.kind !== PANEL_KIND.ACTION) {
    return state;
  }
  return withView(state, { ...view, panel: { ...view.panel, ...change } });
}

/**
 * Changes the standard record in place, and then sets the mark "Draft" (withDraftMark).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {(record: object) => object} change - gives the changed record
 * @returns {object} the new state
 */
export function changeRecordInPlace(state, recordId, change) {
  return changeRecord(state, recordId, (record) => withDraftMark(change(record), state.data.tournament));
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
 * (M4-09-R10, M4-10-R1, R8). A usual fold and a hand with "Stop completing" are never a Draft. When such a hand has no
 * missing item, the mark of "Stop completing" goes, so the completeness counts the hand (M5-04-R4). The current Draft
 * stays a Draft until the player ends it with "Save + next" or "Fold".
 */
function withDraftMark(record, tournament) {
  const standard = standardRecordOf(record);
  const isCurrentDraft = currentDraftOf(tournament)?.id === record.id;
  if (!standard || record.kind !== RECORD_KIND.HAND || isCurrentDraft) {
    return record;
  }
  const hasMissingItem = missingItemsOf(standard, record).length > 0;
  if (record.isCompletionStopped) {
    return hasMissingItem ? record : { ...record, isCompletionStopped: false };
  }
  return { ...record, isDraft: hasMissingItem };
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
  return Object.fromEntries(CONTEXT_TEXT_FIELDS.map((field) => [field, String(texts[field] ?? '')]));
}

/** Reads the values of P08-X. Returns null if a value is not valid. The start chips can be empty. */
function readContext(typed) {
  const levelMatch = LEVEL_PATTERN.exec(typed.levelText.trim());
  const smallBlind = readTypedWholeNumber(typed.smallBlindText);
  const bigBlind = readTypedWholeNumber(typed.bigBlindText);
  const ante = readTypedWholeNumber(typed.anteText);
  const playerCount = readPlayerCount(typed.playersText);
  const startChips = readTypedWholeNumber(typed.startChipsText);
  const isStartChipsValid = startChips !== null || typed.startChipsText.trim() === '';
  if (!levelMatch || !smallBlind || !bigBlind || ante === null || playerCount === null || !isStartChipsValid) {
    return null;
  }
  return { level: `L${levelMatch[1]}`, blinds: { smallBlind, bigBlind, ante }, playerCount, startChips };
}
