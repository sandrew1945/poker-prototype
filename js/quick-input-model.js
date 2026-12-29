/**
 * The content of the quick input page (P06): the model that ui/live-view.js and ui/input-view.js show. From top to
 * bottom (M4-01-R11): the last-hand strip or the card keys, the title and the context line of the hand, the box, the
 * conversion bar, the poker keyboard, and the action keys. The shell shows the status bar and the strip (quick-strip.js).
 *
 * A different hand (P06-X, P06-Y) has no last-hand strip, and it has only the key "Save" (M4-10-R20).
 *
 * Sources: "Poker PRD Part 2", M4-01-R11, M4-02, M4-04-R6, R7, R13, R15, M4-08-R8, M4-09-R7, R17, R18, M4-10-R15, R20,
 * and the drafts P06-quick-input-v2-1 to -6. All functions are pure.
 */
import { conversionText } from './amount.js';
import { balanceBefore, balanceOf, settlementOf, settleTournament } from './chip-balance.js';
import { handNumberOf } from './hand-numbers.js';
import { standardRecordOf } from './hand-record.js';
import { heroKeyId } from './keyboard.js';
import {
  cardKeysTitleText, contextParts, currentContextText, handTitleText, historyText, lastHandTexts, newHandTitleText,
  pastHandContextTexts, pickerRecordText, QUICK_INPUT_TEXT, recordContextText, tagPanelTitleText, tagsButtonText,
} from './labels.js';
import {
  canUndoFold, currentDraftOf, currentInputOf, hasInputText, inputContextOf, inputPlayerCount, inputRecordId, lastHandOf,
} from './quick-input.js';
import { TAGS } from './tags.js';
import { findRecord, isNotRecorded, needsHoleCards, upcomingLevel } from './tournament.js';

/** The keys that end a hand. "Save" is only for a different hand (P06-C25). */
export const ACTION_KEY = Object.freeze({ FOLD: 'fold', SAVE_NEXT: 'save-next', SAVE: 'save' });

/**
 * Builds the content of the page.
 * @param {object} tournament - the tournament in progress
 * @param {object | null} [otherInput] - the input of a different hand, or null for the current hand
 * @returns {object} the model: { lastHand, cardKeys, hand, text, conversion, usesSystemKeyboard, keyboard, actionKeys,
 *   tagPanel, picker }
 */
export function buildQuickInputModel(tournament, otherInput = null) {
  const input = otherInput ?? currentInputOf(tournament);
  const context = inputContextOf(tournament, input);
  const playerCount = inputPlayerCount(tournament, input);
  const handNumber = shownHandNumber(tournament, input);
  const cardKeys = otherInput ? null : buildCardKeysModel(tournament);
  return {
    lastHand: otherInput || cardKeys ? null : buildLastHand(tournament),
    cardKeys,
    hand: { ...buildHandLines(tournament, input, handNumber, Boolean(otherInput)), tags: buildTagsButton(input) },
    text: input.text,
    // The system keyboard covers the place of the conversion bar (draft P06-U).
    conversion: input.usesSystemKeyboard ? null : conversionText(input.text, context.blinds ? context.blinds.bigBlind : null),
    usesSystemKeyboard: input.usesSystemKeyboard,
    keyboard: { playerCount, heroKey: heroKeyId(context.heroPosition, playerCount) },
    actionKeys: otherInput ? [saveKey(input)] : [foldKey(input), saveNextKey(input)],
    tagPanel: input.isTagPanelOpen ? buildTagPanel(input, handNumber) : null,
    picker: input.pastHand && input.pastHand.isPickerOpen ? buildPicker(tournament, input.pastHand.afterRecordId) : null,
  };
}

// ---- The last hand -------------------------------------------------------------------------

/** The last-hand strip (P06-C10, L4 d to f). Before the first hand, it has only the entry of the history. */
function buildLastHand(tournament) {
  const history = historyText(tournament.records.length);
  const record = lastHandOf(tournament);
  if (!record) {
    return { title: QUICK_INPUT_TEXT.NO_HANDS, detail: '', isPending: false, canUndo: false, canAddCards: false, checkRecordId: null, history };
  }
  const settlement = settlementOf(tournament, record.id);
  const isSettled = settlement.net !== null;
  return {
    ...lastHandTexts(record, settlement),
    isPending: !isSettled && !isNotRecorded(record),
    canUndo: canUndoFold(tournament),
    canAddCards: needsHoleCards(record),
    // "Check" opens the standard record by street (O9). It shows after the parse and the settlement.
    checkRecordId: isSettled && !isNotRecorded(record) && standardRecordOf(record) ? record.id : null,
    history,
  };
}

/** The card keys take the place of the last-hand strip (P06-C19, L4 g). */
function buildCardKeysModel(tournament) {
  const recordId = tournament.cardKeysRecordId ?? null;
  const record = recordId === null ? null : findRecord(tournament, recordId);
  return record ? { title: cardKeysTitleText(record), selectedKeys: Array.from(record.holeCards ?? '') } : null;
}

// ---- The hand of the input -------------------------------------------------------------------

/** A missed hand gets the number after the selected record (M4-10-R16). */
function shownHandNumber(tournament, input) {
  return input.pastHand
    ? handNumberOf(tournament, input.pastHand.afterRecordId) + 1
    : handNumberOf(tournament, inputRecordId(tournament, input));
}

function buildHandLines(tournament, input, handNumber, isOtherHand) {
  if (input.pastHand) {
    const { text, unsureText } = pastHandContextTexts(input.context, handNumber - 1);
    return { title: newHandTitleText(handNumber), mark: QUICK_INPUT_TEXT.ADDED_LATER, context: text, unsureText, isPending: false, canChangePlace: true };
  }
  const record = input.continuesRecordId === null ? null : findRecord(tournament, input.continuesRecordId);
  const lines = { title: handTitleText(handNumber), mark: record && record.isDraft ? QUICK_INPUT_TEXT.DRAFT : null, unsureText: '', canChangePlace: false };
  if (isOtherHand) {
    return { ...lines, context: recordContextText(input.context), isPending: false };
  }
  return { ...lines, ...currentContext(tournament, inputContextOf(tournament, input)) };
}

/** While an earlier hand waits, the chips are the last confirmed balance with the mark "Pending" (P2-Q40). */
function currentContext(tournament, context) {
  const draft = currentDraftOf(tournament);
  const { chips, isPending } = draft ? balanceBefore(tournament, draft.id) : balanceOf(tournament);
  return { context: currentContextText(context, { chips, showsLevel: !isLevelOfNow(tournament, context) }), isPending: isPending && chips !== null };
}

/** During a break, the Level of now is the Level after the break, as the status bar shows it. */
function isLevelOfNow(tournament, context) {
  const levelTextOf = ({ level, blinds }) => contextParts({ level, blinds, heroPosition: null }, null).slice(0, 2).join(' ');
  return levelTextOf(context) === levelTextOf(upcomingLevel(tournament));
}

// ---- Keys, tags, and the record list ------------------------------------------------------------

function foldKey(input) {
  const hint = hasInputText(input) ? QUICK_INPUT_TEXT.FOLD_WITH_TEXT : QUICK_INPUT_TEXT.FOLD_NOT_RECORDED;
  return { control: ACTION_KEY.FOLD, label: 'Fold', hint, isMain: false, isEnabled: true };
}

function saveNextKey(input) {
  return { control: ACTION_KEY.SAVE_NEXT, label: 'Save + next', hint: '', isMain: true, isEnabled: hasInputText(input) };
}

function saveKey(input) {
  return { control: ACTION_KEY.SAVE, label: 'Save', hint: '', isMain: true, isEnabled: hasInputText(input) };
}

function buildTagsButton(input) {
  return { text: tagsButtonText(input.tags.length), colors: selectedTags(input).map((tag) => tag.color) };
}

function selectedTags(input) {
  return TAGS.filter((tag) => input.tags.includes(tag.id));
}

/** The four stars always show their text, because the color is not sufficient (M4-09-R17). */
function buildTagPanel(input, handNumber) {
  return {
    title: tagPanelTitleText(handNumber),
    rows: TAGS.map((tag) => ({ ...tag, isSelected: input.tags.includes(tag.id) })),
    note: QUICK_INPUT_TEXT.TAGS_NOTE,
  };
}

/** The record list "Put this hand after": all records, the newest first. */
function buildPicker(tournament, selectedRecordId) {
  const { entries } = settleTournament(tournament);
  return entries
    .map(({ record, settlement }) => ({ recordId: record.id, isSelected: record.id === selectedRecordId, ...pickerRecordText(record, settlement) }))
    .reverse();
}
