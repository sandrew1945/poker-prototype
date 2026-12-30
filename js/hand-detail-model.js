/**
 * The content of the page P08 (Hand detail) for one record: the model that
 * ui/detail-view.js shows. All functions are pure.
 *
 * P08 has three kinds of content:
 * - "record": the standard record of the text (P08-A, P08-R, P08-S, and so on).
 * - "waiting": the text has no standard record now: no network, a failed parse,
 *   or no standard record in the sample data (P08-AA, P08-H).
 * - "notRecorded": a fold with no input (P08-T).
 *
 * The header and the block "Chips" are in hand-detail-header.js, the missing
 * items in missing-information.js, and the panels in hand-detail-panels.js.
 *
 * Sources: "Poker PRD Part 2", M4-03-R10 to R18, M4-05-R9, M4-07-R6 to R10,
 * M4-08-R1, R11, M4-09-R11, M4-10-R1 to R10, R16, R17, M4-11-R14 to R17, M4-12,
 * "Poker PRD Part 3", M6-01-R11, R12, R20 to R25, M7-03-R10, and the drafts
 * P08-hand-detail-v2-1 to -10.
 */
import { formatChipsWithBigBlinds } from './amount.js';
import { settlementOf, startChipsOf } from './chip-balance.js';
import { buildChipsBlock, buildHeader } from './hand-detail-header.js';
import {
  actionLabel, actionText, amountParts, amountSemanticText, DETAIL_TEXT, detailTitleText, outcomeText, pastHandAddedText,
  showdownMarkText, streetLabel,
} from './hand-detail-labels.js';
import { buildDetailPanel } from './hand-detail-panels.js';
import { isHandEnded } from './hand-ended.js';
import { ACTION_TYPE, MISSING_ITEM, standardRecordOf, STREET } from './hand-record.js';
import { isShareableRecord } from './hand-card.js';
import { REVIEW_KEY_STATE, reviewKeyState } from './hand-review.js';
import { HAND_REVIEW_TEXT } from './hand-review-labels.js';
import { heroKeyId } from './keyboard.js';
import { recordContextParts, tagsButtonText } from './labels.js';
import { buildMissingRows } from './missing-information.js';
import { settledRecordOf } from './settled-record.js';
import { shortPositionName } from './positions.js';
import { TAGS, tagsOf } from './tags.js';
import { isNotRecorded } from './tournament.js';

export const DETAIL_CONTENT = Object.freeze({ RECORD: 'record', WAITING: 'waiting', NOT_RECORDED: 'notRecorded' });

const HERO = 'Hero';
const DEFAULT_PLAYER_COUNT = 9;
/** The new drafts of P08 have a hyphen between the parts of a line (layout L5). */
const PART_SEPARATOR = ' - ';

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
  const startChips = startChipsOf(tournament, record.id);
  const resolved = content === DETAIL_CONTENT.RECORD ? settledRecordOf(record, settlement, startChips) : null;
  const bigBlind = record.context.blinds ? record.context.blinds.bigBlind : null;
  const isContextUnsure = Boolean(record.isPastHand) && !record.isContextConfirmed;
  const isHeroIn = !resolved || resolved.isHeroIn;
  const shared = {
    record,
    bigBlind,
    isBigBlindsUnsure: isContextUnsure,
    isControl: content === DETAIL_CONTENT.RECORD,
    actionTextOf: actionText,
    heroPositionText: heroKeyId(record.context.heroPosition ?? null, record.context.playerCount ?? tournament.playerCount),
  };
  const context = buildContext(record, isContextUnsure, isHeroIn);
  const header = buildHeader({ record, resolved, settlement, bigBlind });
  const body = resolved ? buildRecordBody(resolved, shared) : buildOtherBody(record, content, isNetworkOn);
  const missingRows = resolved
    ? buildMissingRows(resolved, { context: record.context, playerCount: tournament.playerCount, openItem: view.openItem })
    : [];
  return {
    title: detailTitleText(record.handNumber),
    badges: buildBadges(record),
    tags: buildTagsButton(record),
    content,
    context,
    startChipsText: startChips === null || !isHeroIn ? DETAIL_TEXT.NOT_KNOWN : formatChipsWithBigBlinds(startChips, bigBlind),
    header,
    hasLegend: context.isUnsure || header.isUnsure || Boolean(resolved && hasUnsureField(body)),
    text: record.text || DETAIL_TEXT.NOT_KNOWN,
    ...body,
    chipsBlock: buildChipsBlock({ record, resolved, settlement, bigBlind, startChips }),
    missing: buildMissing(missingRows, record),
    netInput: { text: view.netText, hasError: view.hasNetError },
    ...buildButtons({ record, tournament, content, isNetworkOn, isHeroIn }),
    panel: buildDetailPanel(view.panel, { record, resolved, tournament, bigBlind, missingRows }),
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
    heroPositionText: context.heroPosition ? shortPositionName(context.heroPosition) : null,
  };
  const body = buildRecordBody(resolved, shared);
  return { streets: body.streets, showdown: body.showdown, resultRow: body.resultRow, hasUnsureField: hasUnsureField(body) };
}

// ---- Title, context, and buttons -------------------------------------------

/** The line of the context (L5). The Level of a past hand comes from the record before it, thus it is not sure (M4-10-R16). */
function buildContext(record, isUnsure, isHeroIn) {
  const { time, level, blinds, position, players } = recordContextParts(record.context);
  // A hand that Hero did not play has no position of Hero (P11-Q).
  const rest = [...(isHeroIn ? [position] : []), players];
  if (!record.isPastHand) {
    return { addedText: null, parts: [{ text: [time, level, blinds, ...rest].join(PART_SEPARATOR), isUnsure: false }], isUnsure: false };
  }
  return {
    addedText: pastHandAddedText(record.savedAt ?? record.context.time, record.handNumber - 1),
    parts: [
      { text: [level, blinds].join(PART_SEPARATOR), isUnsure },
      { text: `${PART_SEPARATOR}${rest.join(PART_SEPARATOR)}`, isUnsure: false },
    ],
    isUnsure,
  };
}

function buildBadges(record) {
  return [record.isDraft ? DETAIL_TEXT.DRAFT : null, record.isPastHand ? DETAIL_TEXT.ADDED_LATER : null].filter(Boolean);
}

/** One tag shows its star and its text. Two or more tags show their stars and the number (P2-Q58). */
function buildTagsButton(record) {
  const selected = TAGS.filter((tag) => tagsOf(record).includes(tag.id));
  return {
    text: selected.length === 1 ? selected[0].label : tagsButtonText(selected.length),
    colors: selected.map((tag) => tag.color),
    label: [tagsButtonText(0), ...selected.map((tag) => tag.label)].join(', '),
  };
}

/**
 * The three rows of controls (P08-R). The first control is "Complete" for a Draft and for a hand that is not recorded, else
 * "Edit text" (M4-10-R6). The key "AI review" shows the state of the review of the hand (Part 3, M6-01-R11; P11-J, P11-K).
 * One line above the controls gives the reason when a control is not available.
 */
function buildButtons({ record, tournament, content, isNetworkOn, isHeroIn }) {
  const isEnded = isHandEnded(record, tournament);
  const hasContent = isShareableRecord(record);
  const isComplete = Boolean(record.isDraft) || content === DETAIL_CONTENT.NOT_RECORDED;
  const keyState = reviewKeyState(tournament, record.id);
  const hasReview = keyState !== REVIEW_KEY_STATE.NONE;
  const canReview = hasReview || (isHeroIn && canRequestReview(record));
  return {
    notice: buildNotice({ isEnded, hasContent, isHeroIn }),
    buttons: {
      first: { text: isComplete ? DETAIL_TEXT.COMPLETE : DETAIL_TEXT.EDIT_TEXT, isAccent: isComplete && isEnded },
      aiReview: {
        text: AI_REVIEW_KEY_TEXTS[keyState],
        state: keyState,
        isEnabled: isEnded && canReview,
        isAccent: isEnded && canReview && !isComplete && !hasReview && content === DETAIL_CONTENT.RECORD,
      },
      share: { isEnabled: isEnded && hasContent },
    },
  };
}

function buildNotice({ isEnded, hasContent, isHeroIn }) {
  if (!hasContent) {
    // M7-03-R10, P08-T.
    return { text: DETAIL_TEXT.NO_RECORD_TO_SHARE, isStrong: false };
  }
  if (!isEnded) {
    // M6-01-R24, P11-P.
    return { text: DETAIL_TEXT.SAVE_HAND_FIRST, isStrong: true };
  }
  // M6-01-R25, P11-Q.
  return isHeroIn ? null : { text: DETAIL_TEXT.HERO_NOT_IN, isStrong: true };
}

/**
 * Tells if a tap on "AI review" can start a review. A failed parse keeps the key gray (P08-H). With no network, P11 shows
 * "Needs network" and keeps the request until the network is back and the parse is complete (Part 3, M6-01-R12, P08-AA).
 */
function canRequestReview(record) {
  return !record.isParseFailed;
}

/** The text of the key "AI review" in each state (drafts P08-A, P11-J, P11-K). */
const AI_REVIEW_KEY_TEXTS = Object.freeze({
  [REVIEW_KEY_STATE.NONE]: DETAIL_TEXT.AI_REVIEW,
  [REVIEW_KEY_STATE.IN_PROGRESS]: HAND_REVIEW_TEXT.KEY_IN_PROGRESS,
  [REVIEW_KEY_STATE.READY]: HAND_REVIEW_TEXT.KEY_READY,
});

/** The box "Missing items" (P08-S). After the last item, it keeps the opponents of the player, thus the player can change them. */
function buildMissing(rows, record) {
  const isMissing = rows.some((row) => row.value === null);
  return {
    isMissing,
    rows: isMissing ? rows : rows.filter((row) => row.id === MISSING_ITEM.OPPONENTS).map((row) => ({ ...row, text: DETAIL_TEXT.STILL_IN_THE_HAND })),
    canStopCompleting: Boolean(record.isDraft),
  };
}

// ---- The body: standard record, showdown, and results ----------------------

function buildOtherBody(record, content, isNetworkOn) {
  const isNotRecordedHand = content === DETAIL_CONTENT.NOT_RECORDED;
  return {
    parseBox: isNotRecordedHand ? null : buildParseBox(record, isNetworkOn),
    streets: isNotRecordedHand ? [notRecordedPreflop(record)] : [],
    showsParsePlaceholder: !isNotRecordedHand,
    showdown: null,
    resultRow: isNotRecordedHand ? { text: DETAIL_TEXT.HERO_FOLDED, isUnknown: false } : null,
    playerResultRow: null,
  };
}

/** P08-H: a failed parse. P08-AA: no network. With a network, the prototype has no parse for the text (card POKER-28). */
function buildParseBox(record, isNetworkOn) {
  if (record.isParseFailed) {
    return { title: DETAIL_TEXT.PARSE_FAILED, lines: [DETAIL_TEXT.TRIES_AGAIN], hasRetry: true };
  }
  if (!isNetworkOn) {
    return { title: null, lines: [DETAIL_TEXT.NO_NETWORK, DETAIL_TEXT.WRITE_NEXT_HAND], hasRetry: false };
  }
  return { title: null, lines: [DETAIL_TEXT.NO_PARSE_IN_PROTOTYPE], hasRetry: false };
}

function notRecordedPreflop(record) {
  const unknownCards = [unknownCard(), unknownCard()];
  const positionText = heroKeyId(record.context.heroPosition ?? null, record.context.playerCount ?? DEFAULT_PLAYER_COUNT);
  return {
    street: STREET.PREFLOP,
    label: streetLabel(STREET.PREFLOP),
    hero: { label: heroLabel(positionText), cards: unknownCards, kind: null },
    board: [],
    isKnown: true,
    pot: null,
    actions: [plainAction(HERO, 'Fold')],
  };
}

function buildRecordBody(resolved, shared) {
  return {
    parseBox: null,
    streets: resolved.streets.map((street) => buildStreet(street, resolved, shared)),
    showsParsePlaceholder: false,
    showdown: resolved.showdown ? buildShowdown(resolved.showdown, shared) : null,
    resultRow: resolved.showdown ? null : buildResultRow(resolved),
    playerResultRow: resolved.showdown ? buildPlayerResultRow(resolved) : null,
  };
}

function buildStreet(street, resolved, shared) {
  const isPreflop = street.street === STREET.PREFLOP;
  return {
    street: street.street,
    label: streetLabel(street.street),
    hero: isPreflop && resolved.isHeroIn
      ? {
          label: heroLabel(shared.heroPositionText),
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
    semantic: semanticOf(value, shared),
    isUnsure: value.isUnsure,
    isActorUnsure: Boolean(value.isActorUnsure),
    isControl: shared.isControl,
  };
}

/** An all-in with no known amount shows "All-in" and "amount unknown" on P08 (P08-S). */
function isAllInUnknown(value, shared) {
  return shared.isControl && value.type === ACTION_TYPE.ALL_IN && !Number.isFinite(value.chips);
}

function semanticOf(value, shared) {
  if (isAllInUnknown(value, shared)) {
    return DETAIL_TEXT.AMOUNT_UNKNOWN;
  }
  return 'chips' in value ? amountSemanticText(value.type) : null;
}

function actionSegments(value, shared) {
  if (isAllInUnknown(value, shared)) {
    return [{ text: actionLabel(value.type), isUnsure: value.isUnsure }];
  }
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

/** "Your result" (M4-12-R10): the result of the player and the system decision show together. */
function buildPlayerResultRow(resolved) {
  if (!resolved.playerResult) {
    return null;
  }
  const decisionOutcome = resolved.showdown.decision.outcome ?? null;
  const differs = decisionOutcome !== null && decisionOutcome !== resolved.playerResult;
  return { text: outcomeText(resolved.playerResult), differs, hint: differs ? resolved.playerResultHint : null };
}

// ---- Helpers ---------------------------------------------------------------

/** Hero with the position: P08 has the names of the position keys, for example "Hero (MP2)" (P08-S). */
function heroLabel(positionText) {
  return positionText ? `${HERO} (${positionText})` : HERO;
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
    (street) => (street.pot && isAnyUnsure(street.pot))
      || street.actions.some((value) => value.isActorUnsure || isAnyUnsure(value.segments)),
  );
  return inStreets || Boolean(body.showdown && body.showdown.decision.isUnsure);
}
