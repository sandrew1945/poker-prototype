/**
 * The content of the page P08 (Hand detail) for one record: the model that
 * ui/detail-view.js shows. All functions are pure.
 *
 * P08 has three kinds of content:
 * - "record": the standard record of the text (P08-A to P08-F, P08-I to P08-Q).
 * - "waiting": the text has no standard record now: no network, a failed parse,
 *   or no standard record in the sample data (P08-G, P08-H). The mark is "To parse".
 * - "notRecorded": a fold with no input. It uses the page of P08-B
 *   with its own result text (the notes below the drafts).
 *
 * Sources: "Poker PRD Part 2", M4-03-R10 to R17, M4-05-R9, M4-07-R7 to R10,
 * M4-08-R7, M4-09-R11, M4-10-R1 to R10, R16, R17, M4-11-R14 to R16, M4-12, and
 * the drafts P08-hand-detail-v2-1 to -6. Page "AI review" and "Share" rules:
 * the main page, section 9.7, and the draft P08-H.
 */
import { RANKS, SUITS } from './cards.js';
import { settlementOf, startChipsOf } from './chip-balance.js';
import {
  actionPanelTitleText, actionText, amountConversionText, amountParts, amountSemanticText, cardPanelTitleText,
  contextPanelNoteText, contextPanelTitleText, DETAIL_TEXT, deleteTitleText, detailTitleText, missingItemText,
  netParts, outcomeChoiceText, outcomeText, pastHandAddedText, readingDetailText, readingsTitleText,
  showdownMarkText, streetLabel,
} from './hand-detail-labels.js';
import { AMOUNT_INPUT_UNIT, canSaveCard, OPEN_ITEM, PANEL_KIND } from './hand-detail-view.js';
import {
  ACTION_TYPES, actionHasAmount, findField, MISSING_ITEM, OUTCOME, standardRecordOf, STREET,
} from './hand-record.js';
import { readTypedAmount } from './amount.js';
import { isShareableRecord } from './hand-card.js';
import { REVIEW_KEY_STATE, reviewKeyState } from './hand-review.js';
import { HAND_REVIEW_TEXT } from './hand-review-labels.js';
import { contextParts, handContextText, recordDescription } from './labels.js';
import { settledRecordOf } from './settled-record.js';
import { hasGoldStar } from './tags.js';
import { displayPositionNames, shortPositionName } from './positions.js';
import { isNotRecorded } from './tournament.js';

export const DETAIL_CONTENT = Object.freeze({ RECORD: 'record', WAITING: 'waiting', NOT_RECORDED: 'notRecorded' });

const HERO = 'Hero';
const SEPARATOR = ' · ';
const OUTCOME_ORDER = Object.freeze([OUTCOME.WON, OUTCOME.LOST, OUTCOME.SPLIT]);
const STREET_OF_BOARD_CARD = Object.freeze([
  { street: STREET.FLOP, index: 0 },
  { street: STREET.FLOP, index: 1 },
  { street: STREET.FLOP, index: 2 },
  { street: STREET.TURN, index: 0 },
  { street: STREET.RIVER, index: 0 },
]);

/**
 * Tells which content P08 shows for a record.
 * @param {object} record - the record
 * @param {boolean} isNetworkOn - false when the phone has no network
 * @returns {string} a DETAIL_CONTENT value
 */
export function detailContentOf(record, isNetworkOn) {
  if (isNotRecorded(record)) {
    return DETAIL_CONTENT.NOT_RECORDED;
  }
  const standard = standardRecordOf(record);
  const isWaitingForNetwork = Boolean(record.isToParse) && !isNetworkOn;
  return standard && !record.isParseFailed && !isWaitingForNetwork ? DETAIL_CONTENT.RECORD : DETAIL_CONTENT.WAITING;
}

/**
 * Builds the content of P08.
 * @param {{ record: object, tournament: object, isNetworkOn: boolean, view: object }} input
 *   the record, its tournament, the condition "Network", and the state of the page (hand-detail-view.js)
 * @returns {object} the model of the page
 */
export function buildHandDetailModel({ record, tournament, isNetworkOn, view }) {
  const content = detailContentOf(record, isNetworkOn);
  const settlement = settlementOf(tournament, record.id);
  const resolved = content === DETAIL_CONTENT.RECORD ? settledRecordOf(record, settlement) : null;
  const bigBlind = record.context.blinds ? record.context.blinds.bigBlind : null;
  const isContextUnsure = Boolean(record.isPastHand) && !record.isContextConfirmed;
  const shared = {
    record,
    bigBlind,
    isBigBlindsUnsure: isContextUnsure,
    isControl: content === DETAIL_CONTENT.RECORD,
    actionTextOf: actionText,
  };
  const context = buildContext(record, startChipsOf(tournament, record.id), isContextUnsure);
  const body = resolved ? buildRecordBody(resolved, shared, view) : buildOtherBody(record, { content, settlement, isNetworkOn });
  const missingItems = resolved ? resolved.missingItems : [];
  return {
    title: detailTitleText(record.handNumber),
    isKeyHand: hasGoldStar(record),
    content,
    context,
    marks: buildMarks(record, content),
    hasLegend: context.isUnsure || Boolean(resolved && hasUnsureField(body)),
    text: record.text || null,
    ...body,
    missing: buildMissing(missingItems, record, view),
    netInput: { text: view.netText, hasError: view.hasNetError },
    buttons: buildButtons(record, content, missingItems, { isNetworkOn, keyState: reviewKeyState(tournament, record.id) }),
    panel: buildPanel(view.panel, { record, resolved, tournament, bigBlind }),
  };
}

/**
 * Builds the body of a record that the player cannot change: the full record of a hand card ("Poker PRD
 * Part 3", M7-04-R7; drafts P14-E and P14-F). It is the standard record of P08 with no control: the streets,
 * the showdown, and the result row.
 * @param {object} resolved - the standard record with the changes of the player (resolveStandardRecord)
 * @param {{ heroPosition: string | null, blinds: object | null }} context - the context of the hand
 * @param {{ actionTextOf?: (value: object, bigBlind: number | null) => string }} [options] - the text of an action.
 *   The card of a share gives its own text: with no BB, the amount shows in chips only (M7-07-R7).
 * @returns {{ streets: object[], showdown: object | null, resultRow: object | null, hasUnsureField: boolean }} the body
 */
export function buildReadOnlyRecordBody(resolved, context, { actionTextOf = actionText } = {}) {
  const shared = {
    record: { context },
    bigBlind: context.blinds ? context.blinds.bigBlind : null,
    isBigBlindsUnsure: false,
    isControl: false,
    actionTextOf,
  };
  const body = buildRecordBody(resolved, shared, { openItem: null });
  return { streets: body.streets, showdown: body.showdown, resultRow: body.resultRow, hasUnsureField: hasUnsureField(body) };
}

// ---- Context, marks, and buttons -------------------------------------------

function buildContext(record, startChips, isUnsure) {
  if (!record.isPastHand) {
    return { addedText: null, parts: [{ text: handContextText(record.context, startChips), isUnsure: false }], isUnsure: false };
  }
  const [level, blinds, ...rest] = contextParts(record.context, startChips);
  return {
    addedText: pastHandAddedText(record.savedAt ?? record.context.time, record.handNumber - 1),
    parts: [
      { text: `${level}${SEPARATOR}${blinds}`, isUnsure },
      { text: `${SEPARATOR}${rest.join(SEPARATOR)}`, isUnsure: false },
    ],
    isUnsure,
  };
}

function buildMarks(record, content) {
  const marks = [];
  if (record.isPastHand) {
    marks.push(DETAIL_TEXT.ADDED_LATER);
  }
  if (record.isDraft) {
    marks.push(DETAIL_TEXT.DRAFT);
  }
  if (content === DETAIL_CONTENT.WAITING) {
    marks.push(DETAIL_TEXT.TO_PARSE);
  }
  return marks;
}

/**
 * The two rows of controls. "Complete" for a Draft or a hand with missing items, else
 * "Edit text" (P2-Q33). "Share" needs the network (P08-G) and a record with content; for a record with no content,
 * P08 gives the reason below the controls (Part 3, M7-03-R10, M7-03-A5). The key "AI review" shows the state
 * of the review of the hand (Part 3, M6-01-R11; P11-J, P11-K): a review that waits or is ready
 * opens with no network.
 */
function buildButtons(record, content, missingItems, { isNetworkOn, keyState }) {
  const isComplete = record.isDraft || missingItems.length > 0 || content !== DETAIL_CONTENT.RECORD;
  const hasReview = keyState !== REVIEW_KEY_STATE.NONE;
  return {
    first: { text: isComplete ? DETAIL_TEXT.COMPLETE : DETAIL_TEXT.EDIT_TEXT, isAccent: isComplete },
    aiReview: {
      text: AI_REVIEW_KEY_TEXTS[keyState],
      state: keyState,
      isEnabled: hasReview || canRequestReview(record, content, isNetworkOn),
      isAccent: !isComplete && !hasReview,
    },
    share: shareButtonOf(record, isNetworkOn),
  };
}

/** A record with no content cannot be shared, and P08 says why (Part 3, M7-03-R10, M7-03-A5). */
function shareButtonOf(record, isNetworkOn) {
  const hasContent = isShareableRecord(record);
  return {
    isEnabled: isNetworkOn && hasContent,
    reasonText: hasContent ? null : DETAIL_TEXT.SHARE_NO_CONTENT,
  };
}

/**
 * Tells if a tap on "AI review" can start a review. The review needs the parse: a failed parse (P08-H) and a
 * hand with the mark "To parse" with no network (P08-G) keep the key gray. With no network, the key of a parsed
 * hand stays available: P11 shows "Needs network" and keeps the request until the network is back (Part 3,
 * M6-01-R12, M6-01-A7, P11-D).
 */
function canRequestReview(record, content, isNetworkOn) {
  if (record.isParseFailed) {
    return false;
  }
  return isNetworkOn || content !== DETAIL_CONTENT.WAITING;
}

/** The text of the key "AI review" in each state (drafts P08-A, P11-J, P11-K). */
const AI_REVIEW_KEY_TEXTS = Object.freeze({
  [REVIEW_KEY_STATE.NONE]: DETAIL_TEXT.AI_REVIEW,
  [REVIEW_KEY_STATE.IN_PROGRESS]: HAND_REVIEW_TEXT.KEY_IN_PROGRESS,
  [REVIEW_KEY_STATE.READY]: HAND_REVIEW_TEXT.KEY_READY,
});

function buildMissing(items, record, view) {
  const isResultOpen = view.openItem === OPEN_ITEM.RESULT;
  return {
    items: items.map((item) => ({ id: item, text: missingItemText(item), isOpen: isResultOpen && item === MISSING_ITEM.RESULT })),
    choices: isResultOpen && items.includes(MISSING_ITEM.RESULT) ? buildOutcomeChoices() : null,
    canStopCompleting: Boolean(record.isDraft),
  };
}

function buildOutcomeChoices() {
  return {
    title: DETAIL_TEXT.RESULT_OF_HERO,
    options: OUTCOME_ORDER.map((outcome) => ({ outcome, text: outcomeChoiceText(outcome) })),
  };
}

// ---- The body: standard record, showdown, and results ----------------------

function buildOtherBody(record, { content, settlement, isNetworkOn }) {
  if (content === DETAIL_CONTENT.NOT_RECORDED) {
    return {
      parseBox: null,
      streets: [notRecordedPreflop(record)],
      showsParsePlaceholder: false,
      showdown: null,
      resultRow: { text: recordDescription(record, settlement), isUnknown: false },
      actualRow: null,
      playerResultRow: null,
    };
  }
  return {
    parseBox: buildParseBox(record, isNetworkOn),
    streets: [],
    showsParsePlaceholder: true,
    showdown: null,
    resultRow: null,
    actualRow: null,
    playerResultRow: null,
  };
}

/** P08-H: a failed parse. P08-G: no network. With a network, the prototype has no parse for the text (card POKER-28). */
function buildParseBox(record, isNetworkOn) {
  if (record.isParseFailed) {
    return { title: DETAIL_TEXT.PARSE_FAILED, text: DETAIL_TEXT.TRIES_AGAIN, hasRetry: true, isAccent: true };
  }
  if (!isNetworkOn) {
    return { title: DETAIL_TEXT.NO_NETWORK, text: DETAIL_TEXT.PARSE_WHEN_NETWORK, hasRetry: false, isAccent: false };
  }
  return { title: null, text: DETAIL_TEXT.NO_PARSE_IN_PROTOTYPE, hasRetry: false, isAccent: false };
}

function notRecordedPreflop(record) {
  const unknownCards = [unknownCard(), unknownCard()];
  return {
    street: STREET.PREFLOP,
    label: streetLabel(STREET.PREFLOP),
    hero: { label: heroLabel(record.context.heroPosition), cards: unknownCards, kind: null },
    board: [],
    isKnown: true,
    pot: null,
    actions: [plainAction(HERO, 'Fold')],
  };
}

function buildRecordBody(resolved, shared, view) {
  return {
    parseBox: null,
    streets: resolved.streets.map((street) => buildStreet(street, resolved, shared)),
    showsParsePlaceholder: false,
    showdown: resolved.showdown ? buildShowdown(resolved.showdown, shared) : null,
    resultRow: resolved.showdown ? null : buildResultRow(resolved),
    actualRow: buildActualRow(resolved.actual, shared, view),
    playerResultRow: resolved.showdown ? buildPlayerResultRow(resolved, view) : null,
  };
}

function buildStreet(street, resolved, shared) {
  const isPreflop = street.street === STREET.PREFLOP;
  return {
    street: street.street,
    label: streetLabel(street.street),
    hero: isPreflop
      ? {
          label: heroLabel(shared.record.context.heroPosition),
          cards: resolved.heroCards.map((field) => cardModel(field, shared)),
          kind: resolved.heroCardKind,
        }
      : null,
    board: isPreflop ? [] : street.board.map((field) => cardModel(field, shared)),
    isKnown: street.isKnown,
    pot: street.hasPot ? potSegments(street.pot, street.isPotUnsure, shared) : null,
    actions: street.actions.map((value) => buildAction(value, shared)),
  };
}

function buildAction(value, shared) {
  return {
    fieldId: value.fieldId,
    actor: value.actor,
    segments: actionSegments(value, shared),
    semantic: 'chips' in value ? amountSemanticText(value.type) : null,
    isUnsure: value.isUnsure,
    isControl: shared.isControl,
  };
}

function actionSegments(value, shared) {
  const fullText = shared.actionTextOf(value, shared.bigBlind);
  const parts = 'chips' in value ? amountParts(value.chips, shared.bigBlind) : null;
  if (value.isUnsure || !parts || !shared.isBigBlindsUnsure) {
    return [{ text: fullText, isUnsure: value.isUnsure }];
  }
  const head = fullText.slice(0, fullText.indexOf(parts.bigBlindsText));
  const tail = fullText.slice(head.length + parts.bigBlindsText.length);
  return [
    { text: head, isUnsure: false },
    { text: parts.bigBlindsText, isUnsure: true },
    { text: tail, isUnsure: false },
  ].filter((segment) => segment.text !== '');
}

function potSegments(pot, isPotUnsure, shared) {
  const parts = amountParts(pot, shared.bigBlind);
  if (!parts) {
    return [{ text: `Pot ${DETAIL_TEXT.UNKNOWN}`, isUnsure: isPotUnsure }];
  }
  if (isPotUnsure || !shared.isBigBlindsUnsure) {
    return [{ text: `Pot ${parts.chipsText} ${parts.bigBlindsText}`, isUnsure: isPotUnsure }];
  }
  return [
    { text: `Pot ${parts.chipsText} `, isUnsure: false },
    { text: parts.bigBlindsText, isUnsure: true },
  ];
}

function buildShowdown(showdown, shared) {
  return {
    board: showdown.board.map((field) => cardModel(field, shared)),
    players: showdown.players.map((player) => ({
      actor: player.actor,
      cards: player.cards.map((field) => cardModel(field, shared)),
      kind: player.cardKind,
      handName: player.handName,
      markText: showdownMarkText(player.mark),
    })),
    decision: {
      text: showdown.decision.text,
      isUnsure: showdown.decision.isUnsure,
      note: showdown.decision.note ?? null,
    },
    hint: showdown.decision.hint ?? null,
  };
}

/** The row "Result" of a hand with no showdown: the selected result, the result of the record, or "Unknown". */
function buildResultRow(resolved) {
  const text = resolved.outcome ? outcomeText(resolved.outcome) : resolved.result;
  return { text: text ?? DETAIL_TEXT.UNKNOWN, isUnknown: text === null };
}

function buildActualRow(actual, shared, view) {
  if (!actual) {
    return null;
  }
  const isInput = actual.needsCheck !== null || view.openItem === OPEN_ITEM.NET;
  if (isInput) {
    return { needsCheck: actual.needsCheck, isInput: true, segments: [], note: null };
  }
  const parts = netParts(actual.net, shared.bigBlind);
  const segments = parts
    ? [
        { text: `${parts.chipsText} `, isUnsure: false },
        { text: parts.bigBlindsText, isUnsure: shared.isBigBlindsUnsure },
      ]
    : [{ text: `Net ${DETAIL_TEXT.UNKNOWN}`, isUnsure: false }];
  return { needsCheck: null, isInput: false, segments, note: actual.note };
}

/** "Your result" (M4-12-R10): the result of the player and the system decision show together. */
function buildPlayerResultRow(resolved, view) {
  if (!resolved.playerResult) {
    return null;
  }
  const decisionOutcome = resolved.showdown.decision.outcome ?? null;
  const differs = decisionOutcome !== null && decisionOutcome !== resolved.playerResult;
  return {
    text: outcomeText(resolved.playerResult),
    differs,
    hint: differs ? resolved.playerResultHint : null,
    choices: view.openItem === OPEN_ITEM.PLAYER_RESULT ? buildOutcomeChoices() : null,
  };
}

// ---- Panels and dialogs ----------------------------------------------------

function buildPanel(panel, { record, resolved, tournament, bigBlind }) {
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
    case PANEL_KIND.DELETE:
      return { kind: panel.kind, title: deleteTitleText(record.handNumber), lines: DETAIL_TEXT.DELETE_LINES };
    case PANEL_KIND.HAND_OVER:
      return { kind: panel.kind, title: DETAIL_TEXT.HAND_OVER_TITLE, text: DETAIL_TEXT.HAND_OVER_TEXT };
    default:
      return null;
  }
}

function buildReadingsPanel(panel, resolved, bigBlind) {
  const found = findField(resolved, panel.fieldId);
  if (!found || found.kind !== 'action' || !found.field.readings) {
    return null;
  }
  const { field } = found;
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

function buildContextPanel(panel, record, tournament) {
  const positions = displayPositionNames(tournament.playerCount);
  return {
    kind: panel.kind,
    title: contextPanelTitleText(record.handNumber),
    fields: [
      { id: 'levelText', label: DETAIL_TEXT.LEVEL, text: panel.levelText, isNumber: false },
      { id: 'smallBlindText', label: DETAIL_TEXT.SB, text: panel.smallBlindText, isNumber: true },
      { id: 'bigBlindText', label: DETAIL_TEXT.BB, text: panel.bigBlindText, isNumber: true },
      { id: 'anteText', label: DETAIL_TEXT.ANTE, text: panel.anteText, isNumber: true },
    ],
    positions: positions.map((name) => ({ name, isSelected: name === panel.position })),
    note: contextPanelNoteText(record.handNumber),
    errorText: panel.hasError ? DETAIL_TEXT.CONTEXT_ERROR : null,
  };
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

// ---- Helpers ---------------------------------------------------------------

/** The position of Hero with the names of Part 1: UTG+1 to UTG+3 show as "MP" (P1-C17). */
function heroLabel(position) {
  return position ? `${HERO} (${shortPositionName(position)})` : HERO;
}

function cardModel(field, shared) {
  return { card: field.card, fieldId: field.fieldId, isControl: shared.isControl && field.fieldId !== null };
}

function unknownCard() {
  return { card: '?', fieldId: null, isControl: false };
}

function plainAction(actor, text) {
  return { fieldId: null, actor, segments: [{ text, isUnsure: false }], semantic: null, isUnsure: false, isControl: false };
}

function hasUnsureField(body) {
  const isAnyUnsure = (segments) => segments.some((segment) => segment.isUnsure);
  const inStreets = body.streets.some(
    (street) => (street.pot && isAnyUnsure(street.pot)) || street.actions.some((value) => isAnyUnsure(value.segments)),
  );
  return inStreets || Boolean(body.showdown && body.showdown.decision.isUnsure);
}
