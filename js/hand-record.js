/**
 * The standard record of a hand (P08) and the changes of the player.
 *
 * The prototype has no AI parse and no hand evaluator (POKER-24, B6). The
 * "parse" finds the standard record of the text in the sample data
 * (sample-data/standard-records.js). The changes of the player stay in the
 * record of the tournament, in the field "edits":
 * { actions: { [fieldId]: { type, chips? } }, readings: { [fieldId]: index },
 *   cards: { [fieldId]: card }, opponents: position[], result: outcome | null, net: number | null }.
 * The start chips that the player typed are in the field "startChips" of the record (chip-balance.js).
 *
 * A field ID names one field of the standard record, for example "flop-0" (the
 * first action of the flop), "hero-1" (the second hole card of Hero),
 * "board-3" (the turn card), or "player-BTN-0" (a card that BTN showed).
 *
 * Sources: "Poker PRD Part 2", M4-03-R12 to R18, M4-04-R2, R8, R17 (a usual
 * fold), M4-05, M4-07, M4-10-R1, R6, M4-11-R14 to R16, and M4-12. All functions
 * are pure.
 */
import { parseCard } from './cards.js';
import { deepCopy, isObject } from './data-utils.js';
import { ACTION_TYPE, FOLD_DECISION, foldDecisionOf, foldedActorsOf, withCalculatedAmounts } from './hand-actions.js';
import { SAMPLE_DATA } from './sample-data/index.js';
import { RECORD_KIND } from './tournament.js';

export const STREET = Object.freeze({ PREFLOP: 'preflop', FLOP: 'flop', TURN: 'turn', RIVER: 'river' });

// The kinds of an action are a part of a standard record, thus the pages get them from this module.
export { ACTION_TYPE };

/** The order of the kinds of an action in the edit panel (draft P08-F). */
export const ACTION_TYPES = Object.freeze(Object.values(ACTION_TYPE));

/**
 * The missing items of a hand (M4-10-R1), in the order of the drafts: the opponents that are still in the hand, and the
 * result. Unknown hole cards, actions, and amounts are not missing items.
 */
export const MISSING_ITEM = Object.freeze({ OPPONENTS: 'opponents', RESULT: 'result' });

/** The result of Hero that the player selects (M4-10-A4): "Won", "Lost", "Split pot". */
export const OUTCOME = Object.freeze({ WON: 'won', LOST: 'lost', SPLIT: 'split' });

const HERO = 'Hero';
/** The row "Result" of a hand that the folds decide. If Hero folded, the App does not name the winner (M4-12-R15). */
const FOLD_RESULT = Object.freeze({
  [FOLD_DECISION.HERO_FOLDED]: 'Hero folded',
  [FOLD_DECISION.OPPONENTS_FOLDED]: 'Hero wins, no showdown',
});
const BOARD_SIZE_BEFORE = Object.freeze({ preflop: 0, flop: 0, turn: 3, river: 4 });
const UNKNOWN_BOARD_SIZE = Object.freeze({ preflop: 0, flop: 3, turn: 1, river: 1 });
const MISSING_ITEM_ORDER = Object.freeze([MISSING_ITEM.OPPONENTS, MISSING_ITEM.RESULT]);
const AMOUNT_TYPES = Object.freeze([ACTION_TYPE.CALL, ACTION_TYPE.BET, ACTION_TYPE.RAISE_TO, ACTION_TYPE.RAISE_BY, ACTION_TYPE.ALL_IN]);

/**
 * Finds the standard record of a shorthand text: the "parse" of the prototype. A standard record with a sample
 * reference belongs to one sample record only (standardRecordOf), so this function does not give it.
 * @param {string} text - the text of the record
 * @param {object[]} [records] - the standard records
 * @returns {object | null} the standard record, or null if the sample data have none for the text
 */
export function findStandardRecord(text, records = SAMPLE_DATA.standardRecords) {
  const trimmed = trimmedText(text);
  if (!trimmed) {
    return null;
  }
  return records.find((record) => !record.sampleRef && record.text === trimmed) ?? null;
}

/**
 * Finds the standard record of a record of a tournament: the standard record of its sample reference, else the
 * standard record of its text (findStandardRecord).
 * @param {object} record - the record
 * @param {object[]} [records] - the standard records
 * @returns {object | null} the standard record, or null if the sample data have none for the record
 */
export function standardRecordOf(record, records = SAMPLE_DATA.standardRecords) {
  return findBySampleRef(record, records) ?? findStandardRecord(record.text, records);
}

/**
 * Finds the standard record of a sample record with a reference (sample-data/sample-refs.js). It applies only while the
 * text of the record is the text of the entry: after a change of the text, the record gets the parse of its new text.
 * @param {object} record - the record
 * @param {object[]} entries - the standard records; each has a text and an optional sampleRef
 * @returns {object | null} the entry, or null if the record has no sample reference or a different text
 */
export function findBySampleRef(record, entries) {
  if (!record || !record.sampleRef) {
    return null;
  }
  const trimmed = trimmedText(record.text);
  return entries.find((entry) => entry.sampleRef === record.sampleRef && entry.text === trimmed) ?? null;
}

function trimmedText(text) {
  return typeof text === 'string' ? text.trim() : '';
}

/**
 * Tells if an action kind has an amount.
 * @param {string} type - an ACTION_TYPE value
 * @returns {boolean} true for call, bet, raise to, raise by, and all-in
 */
export function actionHasAmount(type) {
  return AMOUNT_TYPES.includes(type);
}

/**
 * Gives the ID of the field of an action.
 * @param {string} street - a STREET value
 * @param {number} index - the index of the action in its street
 * @returns {string} for example "flop-0"
 */
export function actionFieldId(street, index) {
  return `${street}-${index}`;
}

/**
 * Gives the changes of the player in a record, with a value for each part.
 * @param {object} record - the record of the tournament
 * @returns {{ actions: object, readings: object, cards: object, opponents: string[], result: string | null,
 *   net: number | null }} the changes
 */
export function editsOf(record) {
  const edits = isObject(record.edits) ? record.edits : {};
  return {
    actions: isObject(edits.actions) ? edits.actions : {},
    readings: isObject(edits.readings) ? edits.readings : {},
    cards: isObject(edits.cards) ? edits.cards : {},
    opponents: Array.isArray(edits.opponents) ? edits.opponents.filter((name) => typeof name === 'string') : [],
    result: Object.values(OUTCOME).includes(edits.result) ? edits.result : null,
    net: Number.isFinite(edits.net) ? edits.net : null,
  };
}

/**
 * Applies the changes of the player to a standard record. The result has the
 * field ID and the state of each field. A usual fold also has the fold of Hero
 * that the key "Fold" saved. The App calculates the values that depend on an
 * action again: the calls, the total bets, and the result of the folds (M4-03-R16).
 * @param {object} sample - the standard record of the sample data
 * @param {object} record - the record of the tournament, with its "kind" and its "edits"
 * @returns {object} the record that P08 shows:
 *   { heroCards, heroCardKind, isHeroIn, streets, opponents, showdown, result, outcome, actual, playerResult,
 *   itemsNotInText, missingItems }. "itemsNotInText" are the MISSING_ITEM values that the text does not give, and
 *   "missingItems" are those that the player did not add. "opponents" are the opponents that the player added (M4-10-R6).
 */
export function resolveStandardRecord(sample, record) {
  const standard = withFoldOfKey(sample, record);
  const edits = editsOf(record);
  const heroCards = standard.heroCards.map((card, index) => cardField(`hero-${index}`, card, edits));
  const heroCardKind = kindWhenNoSuit(standard.heroCardKind, heroCards);
  const bigBlind = record.context?.blinds?.bigBlind ?? null;
  const streets = resolveStreets(standard.streets, edits, bigBlind);
  const hero = { cards: heroCards, cardKind: heroCardKind };
  // False for a hand that the player recorded and that Hero did not play (O11).
  const isHeroIn = standard.isHeroIn !== false;
  const foldDecision = isHeroIn ? foldDecisionOf(streets) : null;
  const ending = endingOf(standard, streets, foldDecision);
  const playerResult = edits.result ?? ending.playerResult ?? null;
  // A hand that the folds decide, and a hand that Hero did not play, have no missing item (M4-10-R1).
  const itemsNotInText = foldDecision || !isHeroIn
    ? []
    : MISSING_ITEM_ORDER.filter((item) => (ending.missingItems ?? []).includes(item));
  const opponents = itemsNotInText.includes(MISSING_ITEM.OPPONENTS) ? edits.opponents : [];
  return {
    heroCards,
    heroCardKind,
    isHeroIn,
    streets,
    opponents,
    showdown: ending.showdown ? resolveShowdown(ending.showdown, hero, streets, edits) : null,
    result: ending.result ?? (foldDecision ? FOLD_RESULT[foldDecision] : null),
    outcome: edits.result,
    actual: resolveActual(ending.actual, edits),
    playerResult,
    playerResultHint: ending.playerResultHint ?? null,
    itemsNotInText,
    missingItems: remainingMissingItems(itemsNotInText, { opponents, playerResult }),
  };
}

/**
 * Gives the missing items that a hand still has after the changes of the player.
 * @param {object | null} standard - the standard record, or null
 * @param {object} record - the record of the tournament
 * @returns {string[]} MISSING_ITEM values
 */
export function missingItemsOf(standard, record) {
  return standard ? resolveStandardRecord(standard, record).missingItems : [];
}

/**
 * Finds one field of a resolved record.
 * @param {object} resolved - the result of resolveStandardRecord()
 * @param {string} fieldId - the field ID
 * @returns {{ kind: 'action' | 'card', street?: string, field: object } | null} the field, or null
 */
export function findField(resolved, fieldId) {
  for (const street of resolved.streets) {
    const found = street.actions.find((candidate) => candidate.fieldId === fieldId);
    if (found) {
      return { kind: 'action', street: street.street, field: found };
    }
  }
  const card = allCardFields(resolved).find((candidate) => candidate.fieldId === fieldId);
  return card ? { kind: 'card', field: card } : null;
}

// ---- Changes of the player (each returns a new record) ---------------------

/**
 * Saves a new value of an action (P08-F). The field is then a fact, with no highlight (M4-03-R16).
 * @param {object} record - the record
 * @param {string} fieldId - the field ID of the action
 * @param {{ type: string, chips?: number | null }} value - the kind and the amount in chips
 * @param {{ keepsReading?: boolean }} [options] - true to keep the selected reading: the player of the action (M4-03-R18)
 * @returns {object} the new record
 * @throws {RangeError} if the kind is not known
 */
export function withActionEdit(record, fieldId, { type, chips = null }, { keepsReading = false } = {}) {
  if (!ACTION_TYPES.includes(type)) {
    throw new RangeError(`Unknown action "${type}".`);
  }
  const value = actionHasAmount(type) ? { type, chips } : { type };
  return withEdits(record, (edits) => {
    edits.actions[fieldId] = value;
    if (!keepsReading) {
      delete edits.readings[fieldId];
    }
  });
}

/**
 * Selects one reading of a field that is not sure (P08-E). The current reading is also a selection.
 * @param {object} record - the record
 * @param {string} fieldId - the field ID
 * @param {number} index - the index of the reading
 * @returns {object} the new record
 */
export function withReading(record, fieldId, index) {
  return withEdits(record, (edits) => {
    edits.readings[fieldId] = index;
    delete edits.actions[fieldId];
  });
}

/**
 * Saves a new card (P2-Q34: the panel with rank keys and suit keys).
 * @param {object} record - the record
 * @param {string} fieldId - the field ID of the card
 * @param {string} card - the card, for example "J♠"
 * @returns {object} the new record
 * @throws {RangeError} if the card is not valid
 */
export function withCardEdit(record, fieldId, card) {
  parseCard(card);
  return withEdits(record, (edits) => {
    edits.cards[fieldId] = card;
  });
}

/**
 * Adds a player to the opponents that are still in the hand, or removes the player ("+ Add", M4-10-R6).
 * @param {object} record - the record
 * @param {string} position - the position of the player, for example "BB"
 * @returns {object} the new record
 */
export function withOpponentToggled(record, position) {
  return withEdits(record, (edits) => {
    edits.opponents = edits.opponents.includes(position)
      ? edits.opponents.filter((name) => name !== position)
      : [...edits.opponents, position];
  });
}

/**
 * Saves the result of Hero that the player selected ("+ Add" of the result, or the panel "Edit the result").
 * @param {object} record - the record
 * @param {string | null} outcome - an OUTCOME value, or null to remove the result of the player
 * @returns {object} the new record
 * @throws {RangeError} if the outcome is not known
 */
export function withResult(record, outcome) {
  if (outcome !== null && !Object.values(OUTCOME).includes(outcome)) {
    throw new RangeError(`Unknown result "${outcome}".`);
  }
  return withEdits(record, (edits) => {
    edits.result = outcome;
  });
}

/**
 * Saves the net result that the player typed (M4-12-R7, R8).
 * @param {object} record - the record
 * @param {number | null} chips - the net result in chips, for example -1000, or null for the net that the App calculates
 * @returns {object} the new record
 * @throws {RangeError} if the value is not a whole number
 */
export function withNet(record, chips) {
  if (chips !== null && !Number.isInteger(chips)) {
    throw new RangeError(`The net result must be a whole number of chips. Received: ${chips}`);
  }
  return withEdits(record, (edits) => {
    edits.net = chips;
  });
}

/**
 * Saves the context of one hand (P08-X, M4-08-R7). The values are then facts: no highlight.
 * @param {object} record - the record
 * @param {{ level: string, blinds: object, playerCount: number, heroPosition: string | null }} context - the new values
 * @returns {object} the new record
 */
export function withContextEdit(record, { level, blinds, playerCount, heroPosition }) {
  return {
    ...record,
    isContextConfirmed: true,
    context: { ...record.context, level, blinds: { ...blinds }, playerCount, heroPosition, isPositionToCalibrate: false },
  };
}

// ---- Helpers ---------------------------------------------------------------

function withEdits(record, change) {
  const edits = deepCopy(editsOf(record));
  change(edits);
  return { ...record, edits };
}

function cardField(fieldId, card, edits) {
  return { fieldId, card: edits.cards[fieldId] ?? card };
}

/** The mark "o" or "s" shows only while a hole card has no suit (M4-05-A5, A7). */
function kindWhenNoSuit(kind, cards) {
  return kind && cards.some((field) => parseCard(field.card).suit === null) ? kind : null;
}

/**
 * Applies the changes to the streets. After a change of an earlier action to "Fold", the later actions of the same player
 * are not possible: the App ignores them. They come back when the player changes the fold again.
 */
function resolveStreets(streets, edits, bigBlind) {
  const folded = new Set();
  return streets.map((street) => {
    const values = street.actions
      .map((base, index) => resolveAction(street.street, base, index, edits))
      .filter((action) => {
        const isPossible = !folded.has(action.actor);
        if (action.type === ACTION_TYPE.FOLD) {
          folded.add(action.actor);
        }
        return isPossible;
      });
    return resolveStreet(street, values, edits, bigBlind);
  });
}

function resolveStreet(street, values, edits, bigBlind) {
  const actions = withCalculatedAmounts(values, street.street === STREET.PREFLOP ? bigBlind : 0);
  const isKnown = street.board !== null;
  const board = isKnown
    ? street.board.map((card, index) => cardField(`board-${BOARD_SIZE_BEFORE[street.street] + index}`, card, edits))
    : Array.from({ length: UNKNOWN_BOARD_SIZE[street.street] }, () => ({ fieldId: null, card: '?' }));
  return { street: street.street, isKnown, board, actions, ...resolvePot(street, actions) };
}

function resolveAction(street, base, index, edits) {
  const fieldId = actionFieldId(street, index);
  if (base.actorReadings) {
    return resolveActor(base, fieldId, edits);
  }
  const shown = { actor: base.actor, sourceText: base.sourceText ?? null, readings: base.readings ?? null };
  if (edits.actions[fieldId]) {
    return { ...shown, ...amountOf(edits.actions[fieldId]), fieldId, readingIndex: null, isUnsure: false };
  }
  const readingIndex = base.readings && Number.isInteger(edits.readings[fieldId]) ? edits.readings[fieldId] : null;
  const value = readingIndex !== null && base.readings[readingIndex] ? base.readings[readingIndex] : base;
  return { ...shown, ...amountOf(value), fieldId, readingIndex, isUnsure: Boolean(base.readings) && readingIndex === null };
}

/**
 * An action whose player is not sure: the text has "V", and the hand has more than one opponent (M4-03-R18). The record
 * has the most probable player until the player selects one.
 */
function resolveActor(base, fieldId, edits) {
  const index = edits.readings[fieldId];
  const selected = Number.isInteger(index) ? base.actorReadings[index] ?? null : null;
  return {
    actor: selected ?? base.actor,
    sourceText: base.sourceText ?? null,
    readings: null,
    actorReadings: base.actorReadings,
    ...amountOf(edits.actions[fieldId] ?? base),
    fieldId,
    readingIndex: selected === null ? null : index,
    isUnsure: false,
    isActorUnsure: selected === null,
  };
}

function amountOf(value) {
  const amount = { type: value.type };
  if ('chips' in value) {
    amount.chips = value.chips;
  }
  return amount;
}

/** A pot that comes from a field that is not sure is also not sure (M4-11-R6). A selected reading gives its pot. */
function resolvePot(street, actions) {
  if (!('pot' in street)) {
    return { hasPot: false, pot: null, isPotUnsure: false };
  }
  const source = street.potDependsOn ? actions.find((candidate) => candidate.fieldId === street.potDependsOn) : null;
  if (!source) {
    return { hasPot: true, pot: street.pot, isPotUnsure: false };
  }
  const reading = source.readingIndex !== null ? source.readings[source.readingIndex] : null;
  return { hasPot: true, pot: reading ? reading.pot : street.pot, isPotUnsure: source.isUnsure };
}

function resolveShowdown(showdown, hero, streets, edits) {
  const board = streets.flatMap((street) => (street.isKnown ? street.board : []));
  const players = showdown.players.map((player) => {
    if (player.actor === HERO) {
      return { actor: HERO, cards: hero.cards, cardKind: hero.cardKind, handName: player.handName, mark: player.mark ?? null };
    }
    const cards = player.cards.map((card, index) => cardField(`player-${player.actor}-${index}`, card, edits));
    const cardKind = kindWhenNoSuit(player.cardKind, cards);
    return { actor: player.actor, cards, cardKind, handName: player.handName, mark: player.mark ?? null };
  });
  return { board, players, decision: { ...showdown.decision, isUnsure: Boolean(showdown.decision.isUnsure) } };
}

/** The net that the player typed replaces the net of the sample data and the "Needs your check" (M4-12-R8). */
function resolveActual(actual, edits) {
  if (edits.net !== null) {
    return { net: edits.net, note: null, needsCheck: null };
  }
  if (!actual) {
    return null;
  }
  if (actual.needsCheck) {
    return { net: null, note: null, needsCheck: actual.needsCheck };
  }
  return { net: actual.net ?? null, note: actual.note ?? null, needsCheck: null };
}

/** An item that the player gave is no longer missing. */
function remainingMissingItems(items, { opponents, playerResult }) {
  const given = { [MISSING_ITEM.OPPONENTS]: opponents.length > 0, [MISSING_ITEM.RESULT]: playerResult !== null };
  return items.filter((item) => !given[item]);
}

/**
 * Gives the end of the hand: the showdown, the result, the net, and the missing items of the text. They apply while the
 * folds are those of the text. After a change of a fold, the folds decide the hand, or the result is missing (M4-10-R1).
 */
function endingOf(standard, streets, foldDecision) {
  if (hasFoldsOfText(standard, streets)) {
    return standard;
  }
  if (foldDecision) {
    return withoutEndingOfText(standard);
  }
  return standard.showdown
    ? standard
    : { ...standard, result: null, missingItems: [...(standard.missingItems ?? []), MISSING_ITEM.RESULT] };
}

function withoutEndingOfText(standard) {
  return { ...standard, showdown: null, result: null, actual: null, playerResult: null, playerResultHint: null };
}

function hasFoldsOfText(standard, streets) {
  const foldsOfText = foldedActorsOf(standard.streets);
  const folds = foldedActorsOf(streets);
  return folds.size === foldsOfText.size && [...folds].every((actor) => foldsOfText.has(actor));
}

function allCardFields(resolved) {
  const board = resolved.streets.flatMap((street) => street.board.filter((field) => field.fieldId !== null));
  const players = resolved.showdown
    ? resolved.showdown.players.filter((player) => player.actor !== HERO).flatMap((player) => player.cards)
    : [];
  return [...resolved.heroCards, ...board, ...players];
}

function hasHeroFold(streets) {
  return foldedActorsOf(streets).has(HERO);
}

/**
 * Adds the fold of the key "Fold" to the standard record of a usual fold. The App saves the text and "Hero folds", and
 * the player does not write "f" (M4-04-R2). The fold is after the last action of the text, as an "f" at its end
 * (M4-04-R8). A result, a showdown, or a net of the text does not apply to a hand that Hero folded.
 * @param {object} standard - the standard record of the text
 * @param {object} record - the record of the tournament
 * @returns {object} the standard record with the fold; the same standard record if the record is not a usual fold, if
 *   its text already has a fold of Hero, or if Hero did not play the hand
 */
function withFoldOfKey(standard, record) {
  if (record.kind !== RECORD_KIND.FOLD || standard.isHeroIn === false || hasHeroFold(standard.streets)) {
    return standard;
  }
  const lastKnownIndex = standard.streets.findLastIndex((street) => street.board !== null || street.actions.length > 0);
  // With no known street, Hero folded before the flop.
  const lastIndex = Math.max(lastKnownIndex, 0);
  const lastStreet = standard.streets[lastIndex];
  const foldStreet = { ...lastStreet, actions: [...lastStreet.actions, { actor: HERO, type: ACTION_TYPE.FOLD }] };
  return { ...withoutEndingOfText(standard), streets: [...standard.streets.slice(0, lastIndex), foldStreet] };
}
