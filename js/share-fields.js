/**
 * The shown fields of a share (M7-07): the 10 fields that the player shows or
 * hides on P15, and the copy of a hand card with only the shown fields.
 *
 * Each channel has its own selection: one for "Send to friend", and one for the
 * image card and the share page of "Share outside" (M7-03-R6, M7-07-R3). A hidden
 * field is not in the copy: not as a value and not as "Unknown" (M7-07-R6, R7).
 * The copy also has the list of the shown fields, so a page knows which parts it
 * shows.
 *
 * Rules:
 * - The default of the first share shows all fields but "Notes" and "My
 *   nickname" (M7-07-R2). The App keeps the last selection as the next default (R3).
 * - Hero's position and the number of players go with "Actions and amounts" (R10).
 * - The cards that an opponent shows at a showdown go with "Result". The name of a
 *   hand does not show when "Board" is hidden (P3-Q38).
 * - The BB of the hand is a part of "Level and SB/BB/Ante". When that field is
 *   hidden, the copy has no blinds, so the amounts show in chips only.
 * - At least one of "Hero hole cards", "Board", and "Actions and amounts" must
 *   show (R8). Else the App does not send.
 * - "My nickname" is a field of "Share outside" only (R1). "Send to friend" shows its
 *   switch, but the switch is not available (P15-Z).
 * - A hand that Hero did not play has no field "Hero hole cards" and no field "Hero
 *   stack and BB depth" (M7-03-R17, P15-AA).
 * - The opponents that the player added go with "Actions and amounts" (P15-R).
 *
 * Sources: "Poker PRD Part 3", M7-03-R2, R12, R17, M7-06-R5, R12, M7-07, and the
 * drafts P15-card-share-v2-1, -6, and -9. All functions are pure.
 */
import { deepCopy } from './data-utils.js';
import { MISSING_ITEM } from './hand-record.js';
import { SHARE_CHANNEL } from './share-route.js';

export const SHARE_FIELD = Object.freeze({
  HOLE_CARDS: 'holeCards',
  BOARD: 'board',
  ACTIONS: 'actions',
  RESULT: 'result',
  LEVEL: 'level',
  STACK: 'stack',
  TOURNAMENT: 'tournament',
  NOTES: 'notes',
  NICKNAME: 'nickname',
  STAGE: 'stage',
});

/** The order of the switches of the draft P15-B. */
export const SHARE_FIELD_ORDER = Object.freeze(Object.values(SHARE_FIELD));

/** The default of the first share (M7-07-R2). */
export const DEFAULT_SHOWN_FIELDS = Object.freeze(
  SHARE_FIELD_ORDER.filter((field) => field !== SHARE_FIELD.NOTES && field !== SHARE_FIELD.NICKNAME),
);

/** The fields of the hand content: one of them must show (M7-07-R8). */
export const HAND_CONTENT_FIELDS = Object.freeze([SHARE_FIELD.HOLE_CARDS, SHARE_FIELD.BOARD, SHARE_FIELD.ACTIONS]);

/** The fields of Hero: a hand that Hero did not play does not have them (M7-03-R17). */
const HERO_FIELDS = Object.freeze([SHARE_FIELD.HOLE_CARDS, SHARE_FIELD.STACK]);

const HERO = 'Hero';

/**
 * Tells if a value is a valid selection: a list of known fields with no field two times.
 * @param {unknown} value - the value, for example from the browser storage
 * @returns {boolean} true if the selection can be used
 */
export function isValidShownFields(value) {
  return (
    Array.isArray(value) &&
    value.every((field) => SHARE_FIELD_ORDER.includes(field)) &&
    new Set(value).size === value.length
  );
}

/**
 * Shows or hides one field.
 * @param {string[]} fields - the shown fields
 * @param {string} field - a SHARE_FIELD value
 * @returns {string[]} the new shown fields, in the order of the switches; the same list for a field that is not known
 */
export function toggleShownField(fields, field) {
  if (!SHARE_FIELD_ORDER.includes(field)) {
    return fields;
  }
  const isShown = fields.includes(field);
  return SHARE_FIELD_ORDER.filter((candidate) => (candidate === field ? !isShown : fields.includes(candidate)));
}

/**
 * Gives the fields that a hand has.
 * @param {boolean} isHeroIn - false for a hand that Hero did not play
 * @returns {string[]} the 10 fields, or the 8 fields with no field of Hero (M7-03-R17)
 */
export function fieldsOfHand(isHeroIn) {
  return isHeroIn ? [...SHARE_FIELD_ORDER] : SHARE_FIELD_ORDER.filter((field) => !HERO_FIELDS.includes(field));
}

/**
 * Tells if a channel can show a field: "My nickname" is a field of "Share outside" only (M7-07-R1).
 * @param {string} field - a SHARE_FIELD value
 * @param {string} channel - a SHARE_CHANNEL value
 * @returns {boolean} false for "My nickname" of "Send to friend"
 */
export function isFieldOfChannel(field, channel) {
  return field !== SHARE_FIELD.NICKNAME || channel === SHARE_CHANNEL.OUTSIDE;
}

/**
 * Gives the fields of a selection that a share shows: those that the hand has and that the channel can show.
 * @param {string[]} fields - the selection of the player
 * @param {{ channel: string, isHeroIn: boolean }} share - the channel, and false for a hand that Hero did not play
 * @returns {string[]} the shown fields, in the order of the switches
 */
export function shownFieldsOfShare(fields, { channel, isHeroIn }) {
  return fieldsOfHand(isHeroIn).filter((field) => fields.includes(field) && isFieldOfChannel(field, channel));
}

/**
 * Gives the hidden fields.
 * @param {string[]} fields - the shown fields
 * @param {string[]} [available] - the fields that the hand has (default: the 10 fields)
 * @returns {string[]} the hidden fields, in the order of the switches
 */
export function hiddenFieldsOf(fields, available = SHARE_FIELD_ORDER) {
  return available.filter((field) => !fields.includes(field));
}

/**
 * Tells if a selection has hand content to send (M7-07-R8).
 * @param {string[]} fields - the shown fields
 * @returns {boolean} true if one of the hole cards, the board, and the actions shows
 */
export function hasHandContent(fields) {
  return HAND_CONTENT_FIELDS.some((field) => fields.includes(field));
}

/**
 * Makes the copy of a hand card with only the shown fields (M7-07-R6). The copy
 * has no value of a hidden field.
 * @param {object} card - the full hand card (hand-card.js)
 * @param {string[]} fields - the shown fields
 * @param {{ nickname?: string | null }} [options] - the nickname of the player, for the field "My nickname"
 * @returns {object} the copy, with "shownFields"
 */
export function withShownFields(card, fields, { nickname = null } = {}) {
  const isShown = (field) => fields.includes(field);
  const { context } = card;
  const isLevelShown = isShown(SHARE_FIELD.LEVEL);
  const isActionsShown = isShown(SHARE_FIELD.ACTIONS);
  return {
    ...card,
    tournamentName: isShown(SHARE_FIELD.TOURNAMENT) ? card.tournamentName : null,
    context: {
      level: isLevelShown ? context.level : null,
      blinds: isLevelShown && context.blinds ? { ...context.blinds } : null,
      heroPosition: isActionsShown ? context.heroPosition : null,
      playerCount: isActionsShown ? context.playerCount : null,
      chips: isShown(SHARE_FIELD.STACK) ? context.chips : null,
    },
    stage: isShown(SHARE_FIELD.STAGE) && card.stage ? deepCopy(card.stage) : null,
    notes: isShown(SHARE_FIELD.NOTES) ? card.notes ?? null : null,
    sharedBy: isShown(SHARE_FIELD.NICKNAME) && typeof nickname === 'string' ? nickname : null,
    shownFields: SHARE_FIELD_ORDER.filter(isShown),
    record: card.record ? recordWithShownFields(card.record, isShown) : null,
  };
}

/** The standard record of a card with only the shown fields. */
function recordWithShownFields(record, isShown) {
  const areCardsShown = isShown(SHARE_FIELD.HOLE_CARDS);
  const isResultShown = isShown(SHARE_FIELD.RESULT);
  const isActionsShown = isShown(SHARE_FIELD.ACTIONS);
  return {
    heroCards: areCardsShown ? deepCopy(record.heroCards) : [],
    heroCardKind: areCardsShown ? record.heroCardKind : null,
    isHeroIn: record.isHeroIn,
    streets: record.streets.map((street) => ({
      street: street.street,
      isKnown: street.isKnown,
      board: isShown(SHARE_FIELD.BOARD) ? deepCopy(street.board) : [],
      actions: isActionsShown ? deepCopy(street.actions) : [],
      hasPot: false,
      pot: null,
      isPotUnsure: false,
    })),
    showdown: isResultShown && record.showdown ? showdownWithShownFields(record.showdown, isShown) : null,
    result: isResultShown ? record.result : null,
    outcome: isResultShown ? record.outcome : null,
    actual: isResultShown && record.actual ? { net: record.actual.net, note: record.actual.note ?? null, needsCheck: null } : null,
    status: isResultShown ? record.status ?? null : null,
    opponents: isActionsShown ? [...record.opponents] : [],
    // Only "Opponents" is a part of a card: a missing result shows as "Unknown" in the row "Result".
    itemsNotInText: isActionsShown ? record.itemsNotInText.filter((item) => item === MISSING_ITEM.OPPONENTS) : [],
    playerResult: null,
    playerResultHint: null,
    missingItems: [],
  };
}

function showdownWithShownFields(showdown, isShown) {
  const isBoardShown = isShown(SHARE_FIELD.BOARD);
  return {
    board: isBoardShown ? deepCopy(showdown.board) : [],
    players: showdown.players.map((player) => ({
      actor: player.actor,
      cards: player.actor === HERO && !isShown(SHARE_FIELD.HOLE_CARDS) ? [] : deepCopy(player.cards),
      cardKind: player.actor === HERO && !isShown(SHARE_FIELD.HOLE_CARDS) ? null : player.cardKind,
      handName: isBoardShown ? player.handName : null,
      mark: player.mark,
    })),
    decision: deepCopy(showdown.decision),
  };
}
