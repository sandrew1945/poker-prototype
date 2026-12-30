/**
 * The panels and the pop-ups of the page P08 (Hand detail): the models that ui/detail-panels.js shows. All functions are pure.
 *
 * Sources: "Poker PRD Part 2", M4-03-R16, R18, M4-07-R10, M4-08-R7, R11, R12, M4-10-R3, R17, M4-12-R6, R7, R17, "Poker PRD
 * Part 3", M6-01-R23, M7-03-R16, and the drafts P08-E, P08-F, P08-P, and P08-U to P08-Z.
 */
import { readTypedAmount, readTypedNet, readTypedWholeNumber } from './amount.js';
import { RANKS, SUITS } from './cards.js';
import { START_CHIPS_SOURCE, startChipsFactsOf } from './chip-balance.js';
import { calculatedNetOf, calculatedText } from './hand-detail-header.js';
import {
  actionPanelTitleText, actionText, amountConversionText, balanceSourceText, cardPanelTitleText, contextPanelTitleText,
  DETAIL_TEXT, deleteTitleText, missingInformationTitleText, outcomeChoiceText, pendingHandsText, readingDetailText,
  readingsTitleText, resultPanelTitleText, snapshotSourceText, streetLabel,
} from './hand-detail-labels.js';
import { AMOUNT_INPUT_UNIT, canSaveCard, PANEL_KIND, REVIEW_TARGET } from './hand-detail-view.js';
import { ACTION_TYPES, actionHasAmount, findField, OUTCOME, STREET } from './hand-record.js';
import { handNumberOf } from './hand-numbers.js';
import { signedBigBlindsText } from './hand-status-labels.js';
import { tagPanelTitleText } from './labels.js';
import { displayPositionNames } from './positions.js';
import { TAGS, tagsOf } from './tags.js';

const HERO = 'Hero';
const MIN_PLAYER_COUNT = 2;
const MAX_PLAYER_COUNT = 10;
const OUTCOME_ORDER = Object.freeze([OUTCOME.WON, OUTCOME.LOST, OUTCOME.SPLIT]);
const STREET_OF_BOARD_CARD = Object.freeze([
  { street: STREET.FLOP, index: 0 },
  { street: STREET.FLOP, index: 1 },
  { street: STREET.FLOP, index: 2 },
  { street: STREET.TURN, index: 0 },
  { street: STREET.RIVER, index: 0 },
]);

/**
 * Builds the open panel or pop-up of P08.
 * @param {object | null} panel - the panel of the state (hand-detail-view.js)
 * @param {{ record: object, resolved: object | null, tournament: object, bigBlind: number | null,
 *   missingRows: object[] }} input - the record, its standard record, the tournament, the BB of the hand, and the rows of
 *   the missing items (missing-information.js)
 * @returns {object | null} the model, or null if no panel shows
 */
export function buildDetailPanel(panel, { record, resolved, tournament, bigBlind, missingRows }) {
  if (!panel) {
    return null;
  }
  switch (panel.kind) {
    case PANEL_KIND.READINGS:
      return resolved ? buildReadingsPanel(panel, resolved, bigBlind) : null;
    case PANEL_KIND.ACTION:
      return resolved ? buildActionPanel(panel, resolved, bigBlind) : null;
    case PANEL_KIND.CARD:
      return resolved ? buildCardPanel(panel, resolved) : null;
    case PANEL_KIND.CONTEXT:
      return buildContextPanel(panel, record, tournament);
    case PANEL_KIND.RESULT:
      return buildResultPanel(panel, record, { tournament, bigBlind });
    case PANEL_KIND.MISSING:
      return missingRows.length > 0 ? buildMissingPopUp(panel, record, missingRows) : null;
    case PANEL_KIND.TAGS:
      return buildTagPanel(record);
    case PANEL_KIND.DELETE:
      return { kind: panel.kind, title: deleteTitleText(record.handNumber), lines: DETAIL_TEXT.DELETE_LINES };
    default:
      return null;
  }
}

/** P08-U and P08-V: the missing items, one line, and two keys. The main key of a share is "Share anyway" (POKER-61, D9). */
function buildMissingPopUp(panel, record, rows) {
  const isReview = panel.target === REVIEW_TARGET.AI_REVIEW;
  const addNow = { text: DETAIL_TEXT.ADD_NOW, control: 'complete' };
  return {
    kind: panel.kind,
    title: missingInformationTitleText(record.handNumber, record.text),
    rows,
    note: isReview ? DETAIL_TEXT.AI_REVIEW_NEEDS_ITEMS : DETAIL_TEXT.CARD_SHOWS_UNKNOWN,
    buttons: isReview
      ? [{ text: DETAIL_TEXT.CANCEL, control: 'missing-cancel' }, addNow]
      : [addNow, { text: DETAIL_TEXT.SHARE_ANYWAY, control: 'share-anyway' }],
  };
}

/** P06-K on P08: the four stars always show their text (M4-09-R17). */
function buildTagPanel(record) {
  const selected = tagsOf(record);
  return {
    kind: PANEL_KIND.TAGS,
    title: tagPanelTitleText(record.handNumber),
    rows: TAGS.map((tag) => ({ ...tag, isSelected: selected.includes(tag.id) })),
    note: DETAIL_TEXT.TAGS_NOTE,
  };
}

/** P08-Z: the kind of the result, the net result, and the net that the App calculates for the selected result. */
function buildResultPanel(panel, record, { tournament, bigBlind }) {
  const { startChips } = startChipsFactsOf(tournament, record.id);
  return {
    kind: panel.kind,
    title: resultPanelTitleText(record.handNumber),
    options: OUTCOME_ORDER.map((outcome) => ({ outcome, text: outcomeChoiceText(outcome), isSelected: outcome === panel.outcome })),
    outcome: panel.outcome,
    netText: panel.netText,
    conversionText: netConversionText(panel.netText, panel.outcome, bigBlind),
    calculatedText: calculatedText(calculatedNetOf(record, startChips, panel.outcome), bigBlind),
    errorText: panel.hasError ? DETAIL_TEXT.NET_ERROR : null,
  };
}

/**
 * Gives a typed net result with the sign of the selected result: a number pad has no minus sign, thus "Lose" makes the
 * value negative. A split pot can have the two signs (P2-Q51).
 * @param {string} netText - the typed text
 * @param {string | null} outcome - the selected OUTCOME value, or null
 * @returns {number | null} the net result in chips, or null if the text is not a whole number
 */
export function signedNetOf(netText, outcome) {
  const chips = readTypedNet(netText);
  if (chips === null || outcome === null || outcome === OUTCOME.SPLIT) {
    return chips;
  }
  return outcome === OUTCOME.WON ? Math.abs(chips) : -Math.abs(chips);
}

/**
 * Gives the number of BB of the typed net result (P08-Z).
 * @param {string} netText - the typed text
 * @param {string | null} outcome - the selected OUTCOME value, or null
 * @param {number | null} bigBlind - the BB of the hand
 * @returns {string} for example "+2.5BB (BB 400)"; "" for a text that is not a number, or with an unknown BB
 */
export function netConversionText(netText, outcome, bigBlind) {
  const chips = signedNetOf(netText, outcome);
  const isKnown = chips !== null && Number.isFinite(bigBlind) && bigBlind > 0;
  return isKnown ? `${signedBigBlindsText(chips / bigBlind)} (BB ${bigBlind.toLocaleString('en-US')})` : '';
}

function buildReadingsPanel(panel, resolved, bigBlind) {
  const found = findField(resolved, panel.fieldId);
  if (!found || found.kind !== 'action') {
    return null;
  }
  const { field } = found;
  if (field.actorReadings) {
    return buildActorPanel(panel, found);
  }
  if (!field.readings) {
    return null;
  }
  const shownIndex = field.readingIndex ?? (field.isUnsure ? 0 : null);
  return {
    kind: panel.kind,
    title: readingsTitleText(field.actor, field.sourceText ?? ''),
    subtitle: DETAIL_TEXT.SELECT_READING,
    options: field.readings.map((reading, index) => ({
      index,
      mainText: actionText({ type: reading.type, chips: reading.chips }, bigBlind),
      detailText: readingDetailText(reading, bigBlind, index === shownIndex),
      isSelected: index === shownIndex,
    })),
    hasDifferentValue: true,
  };
}

/** The players that an action with "V" can belong to (M4-03-R18, P08-AC). */
function buildActorPanel(panel, { street, field }) {
  return {
    kind: panel.kind,
    title: actionPanelTitleText(street, field.sourceText ?? actionText({ type: field.type }, null)),
    subtitle: DETAIL_TEXT.SELECT_PLAYER,
    options: field.actorReadings.map((actor, index) => ({
      index,
      mainText: actor,
      detailText: actor === field.actor ? DETAIL_TEXT.SHOWN_READING : '',
      isSelected: actor === field.actor,
    })),
    hasDifferentValue: false,
  };
}

function buildActionPanel(panel, resolved, bigBlind) {
  const found = findField(resolved, panel.fieldId);
  if (!found || found.kind !== 'action') {
    return null;
  }
  const typed = readTypedAmount(panel.amountText);
  return {
    kind: panel.kind,
    title: actionPanelTitleText(found.street, found.field.actor),
    types: ACTION_TYPES.map((type) => ({ type, text: actionText({ type }, bigBlind), isSelected: type === panel.actionType })),
    showsAmount: actionHasAmount(panel.actionType),
    amountText: panel.amountText,
    unit: panel.unit,
    units: [
      { unit: AMOUNT_INPUT_UNIT.CHIPS, text: DETAIL_TEXT.CHIPS, isSelected: panel.unit === AMOUNT_INPUT_UNIT.CHIPS },
      { unit: AMOUNT_INPUT_UNIT.BIG_BLINDS, text: DETAIL_TEXT.BB, isSelected: panel.unit === AMOUNT_INPUT_UNIT.BIG_BLINDS },
    ],
    conversionText: amountConversionText(typed.value, panel.unit, panel.actionType, bigBlind),
    errorText: panel.hasError ? DETAIL_TEXT.AMOUNT_ERROR : null,
  };
}

function buildCardPanel(panel, resolved) {
  if (!findField(resolved, panel.fieldId)) {
    return null;
  }
  return {
    kind: panel.kind,
    title: cardPanelTitle(panel.fieldId),
    ranks: RANKS.map((rank) => ({ value: rank, isSelected: rank === panel.rank })),
    suits: SUITS.map((suit) => ({ value: suit, isSelected: suit === panel.suit })),
    canSave: canSaveCard(panel),
  };
}

/** P08-X and P08-Y: the context with the start chips, their source, and the two options (M4-08-R11, R12). */
function buildContextPanel(panel, record, tournament) {
  const facts = startChipsFactsOf(tournament, record.id);
  return {
    kind: panel.kind,
    title: contextPanelTitleText(record.handNumber),
    fields: [
      { id: 'levelText', label: DETAIL_TEXT.LEVEL, text: panel.levelText, isNumber: false },
      { id: 'smallBlindText', label: DETAIL_TEXT.SB, text: panel.smallBlindText, isNumber: true },
      { id: 'bigBlindText', label: DETAIL_TEXT.BB, text: panel.bigBlindText, isNumber: true },
      { id: 'anteText', label: DETAIL_TEXT.ANTE, text: panel.anteText, isNumber: true },
      { id: 'playersText', label: DETAIL_TEXT.PLAYERS, text: panel.playersText, isNumber: true },
    ],
    positions: buildContextPositions(panel, record, tournament),
    startChips: {
      text: panel.startChipsText,
      bigBlindsText: startChipsBigBlindsText(panel.startChipsText, panel.bigBlindText),
      sourceText: startChipsSourceText(facts, tournament),
    },
    scopes: [
      { appliesToLater: false, text: DETAIL_TEXT.THIS_HAND_ONLY, isSelected: !panel.appliesToLater },
      { appliesToLater: true, text: DETAIL_TEXT.LATER_HANDS_TOO, isSelected: panel.appliesToLater },
    ],
    errorText: panel.hasError ? DETAIL_TEXT.CONTEXT_ERROR : null,
  };
}

/**
 * Gives the positions of the context panel: they follow the typed number of players.
 * @param {{ playersText: string }} panel - the context panel
 * @param {object} record - the record
 * @param {object} tournament - the tournament
 * @returns {string[]} the names of the position keys
 */
export function contextPositionNames(panel, record, tournament) {
  return displayPositionNames(readPlayerCount(panel.playersText) ?? record.context.playerCount ?? tournament.playerCount);
}

/**
 * Builds the position keys of the context panel.
 * @param {{ playersText: string, position: string | null }} panel - the context panel with the typed texts
 * @param {object} record - the record
 * @param {object} tournament - the tournament
 * @returns {{ name: string, isSelected: boolean }[]} the keys
 */
export function buildContextPositions(panel, record, tournament) {
  return contextPositionNames(panel, record, tournament).map((name) => ({ name, isSelected: name === panel.position }));
}

/**
 * Reads a typed number of players.
 * @param {string} text - the typed text
 * @returns {number | null} a number from 2 to 10, or null for a different text
 */
export function readPlayerCount(text) {
  const count = readTypedWholeNumber(text);
  return count !== null && count >= MIN_PLAYER_COUNT && count <= MAX_PLAYER_COUNT ? count : null;
}

/**
 * Gives the number of BB of the typed start chips.
 * @param {string} chipsText - the text of the box "Start chips"
 * @param {string} bigBlindText - the text of the box "BB"
 * @returns {string} for example "58BB"; "" for a text that is not a number
 */
export function startChipsBigBlindsText(chipsText, bigBlindText) {
  const chips = readTypedWholeNumber(chipsText);
  const bigBlind = readTypedWholeNumber(bigBlindText);
  return chips !== null && bigBlind ? `${Math.round(chips / bigBlind)}BB` : '';
}

function startChipsSourceText({ startChips, source }, tournament) {
  switch (source.kind) {
    case START_CHIPS_SOURCE.TYPED:
      return startChips === null ? DETAIL_TEXT.START_CHIPS_LEFT_EMPTY : DETAIL_TEXT.START_CHIPS_TYPED;
    case START_CHIPS_SOURCE.BALANCE:
      return balanceSourceText(handNumberOf(tournament, source.recordId));
    case START_CHIPS_SOURCE.SNAPSHOT:
      return snapshotSourceText(source.snapshot);
    case START_CHIPS_SOURCE.PENDING:
      return pendingHandsText(source.recordIds.map((recordId) => handNumberOf(tournament, recordId)));
    default:
      return DETAIL_TEXT.START_CHIPS_NO_BASIS;
  }
}

/** The title of the card panel: "Hero · card 1", "Flop · card 2", "Turn · card 1", or "BTN · card 1". */
export function cardPanelTitle(fieldId) {
  const [owner, ...rest] = fieldId.split('-');
  const index = Number(rest.at(-1));
  if (owner === 'hero') {
    return cardPanelTitleText(HERO, index);
  }
  if (owner === 'board') {
    const place = STREET_OF_BOARD_CARD[index];
    return cardPanelTitleText(streetLabel(place.street), place.index);
  }
  return cardPanelTitleText(rest.slice(0, -1).join('-'), index);
}
