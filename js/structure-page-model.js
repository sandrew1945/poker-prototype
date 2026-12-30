/**
 * The content of the segment "Structure" of the page P04 (drafts
 * P04-structure-v2-1 to -6 of "Poker PRD Part 1"): the structure with its
 * source, the Levels and the breaks, the milestones, and the change log
 * (P04-C, P04-S, P04-U, P04-X); the panels (P04-O, P04-P, P04-W); the edit of
 * a Level (P04-V, P04-Q) and a new Level before it (P04-Y); the change log
 * (P04-Z); the structure sheet (P04-R, P04-E); and the past structures (P04-T).
 *
 * The rows, the previews, "Next level", the manual input, and the automatic
 * change read the same Levels: tournament.structure (M2-05-R9).
 * The model is plain data. All functions are pure.
 */
import { formatChips } from './amount.js';
import { changeCountOf, changeLogOf } from './change-log.js';
import {
  changesCountText, CLOCK_TEXT, clockContinuesText, copiedFromText, endOfItemText, levelEditTitle, MILESTONE_TITLES,
  newLevelPositionText, previewText, sameDurationNote, sheetSummaryText, STRUCTURE_TEXT,
} from './clock-labels.js';
import { segmentsModel } from './clock-page-model.js';
import { CLOCK_PANEL, CLOCK_SCREEN, CLOCK_SEGMENT, SCAN_PHASE } from './clock-view.js';
import { isNetworkOn } from './conditions.js';
import { anteTypeOf } from './forced-bets.js';
import { MILESTONE, milestonesOf } from './milestones.js';
import { breakAfter, findLevel, hasLevel, ITEM_KIND, itemOfKey, levelIdOf, structureItems } from './structure.js';
import {
  checkLevelTexts, firstLaterLevelId, isLaterBreak, isLaterLevel, ITEM_STATE, itemsWithState,
  levelsForNewBreak, newLevelId, newNumbersOf, pastStructureTournaments, SOURCE_KIND, structureSourceOf,
} from './structure-edit.js';
import { canUseSheet, fieldsOf, SHEET_FIELD, sheetSummary } from './structure-sheet.js';
import { CLOCK_STATUS } from './tournament-status.js';

/** The kinds of the content of the segment "Structure". */
export const STRUCTURE_PAGE_KIND = Object.freeze({
  MAIN: 'structureMain',
  LEVEL_EDIT: 'levelEdit',
  CHANGE_LOG: 'changeLog',
  PAST_LIST: 'pastList',
  CAPTURE: 'sheetCapture',
  SHEET_READING: 'sheetReading',
  SHEET_RESULT: 'sheetResult',
});

/** The fields of the edit of a Level, in the order of draft P04-V. */
const LEVEL_FIELDS = Object.freeze([
  { field: 'smallBlind', label: 'SB' },
  { field: 'bigBlind', label: 'BB' },
  { field: 'ante', label: 'Ante' },
  { field: 'minutes', label: STRUCTURE_TEXT.DURATION },
]);

const SHEET_COLUMNS = Object.freeze([SHEET_FIELD.SMALL_BLIND, SHEET_FIELD.BIG_BLIND, SHEET_FIELD.ANTE, SHEET_FIELD.MINUTES]);

/**
 * Makes the content of the segment "Structure".
 * @param {{ data: object, tournament: object, view: object, conditions: object }} input - the session data, the
 *   tournament in progress, the page state (clock-view.js), and the simulated conditions
 * @returns {object} the model
 */
export function buildStructureModel({ data, tournament, view, conditions }) {
  if (view.screen === CLOCK_SCREEN.LEVEL_EDIT && view.levelEdit) {
    return levelEditModel(tournament, view.levelEdit);
  }
  if (view.screen === CLOCK_SCREEN.CHANGE_LOG) {
    return changeLogModel(tournament);
  }
  if (view.screen === CLOCK_SCREEN.PAST_LIST) {
    return pastListModel(data, tournament);
  }
  if (view.screen === CLOCK_SCREEN.SHEET_CAMERA || view.screen === CLOCK_SCREEN.SHEET_PICKER) {
    return captureModel(view.screen);
  }
  if (view.sheet && view.sheet.phase === SCAN_PHASE.READING) {
    return sheetReadingModel(view.sheet);
  }
  if (view.sheet) {
    return sheetResultModel(view.sheet);
  }
  return mainModel(tournament, view, conditions);
}

/**
 * Gives the messages of the typed values of a Level (draft P04-Q). An empty box has no message, but
 * "Save" is not available.
 * @param {{ smallBlind: string, bigBlind: string, ante: string, minutes: string }} texts - the typed texts
 * @param {string} [anteType] - an ANTE_TYPE value (forced-bets.js)
 * @returns {{ messages: Record<string, string>, isSaveAvailable: boolean }} the messages of each field
 */
export function levelTextMessages(texts, anteType) {
  const { values, errors } = checkLevelTexts(texts, anteType);
  const messages = Object.fromEntries(Object.entries(errors).filter(([field]) => String(texts[field] ?? '').trim() !== ''));
  return { messages, isSaveAvailable: values !== null };
}

// ---- P04-C, P04-S, P04-U, P04-X ------------------------------------------------------

function mainModel(tournament, view, conditions) {
  const isOnline = isNetworkOn(conditions);
  return {
    kind: STRUCTURE_PAGE_KIND.MAIN,
    segments: segmentsModel(CLOCK_SEGMENT.STRUCTURE),
    source: sourceModel(tournament),
    networkNotice: isOnline ? null : { title: STRUCTURE_TEXT.NO_NETWORK_TITLE, lines: [...STRUCTURE_TEXT.SHEET_NO_NETWORK_LINES] },
    sheetButtons: { scanText: STRUCTURE_TEXT.SCAN_SHEET, chooseText: STRUCTURE_TEXT.CHOOSE_IMAGE, pastText: STRUCTURE_TEXT.USE_PAST, isScanAvailable: isOnline },
    columns: [...STRUCTURE_TEXT.COLUMNS],
    rows: itemsWithState(tournament).map((item) => rowModel(tournament, item)),
    nowText: STRUCTURE_TEXT.NOW,
    actions: {
      addLevelText: STRUCTURE_TEXT.ADD_LEVEL,
      addBreakText: STRUCTURE_TEXT.ADD_BREAK,
      sameDurationText: STRUCTURE_TEXT.SAME_DURATION,
      isAddBreakAvailable: levelsForNewBreak(tournament).length > 0,
      isSameDurationAvailable: firstLaterLevelId(tournament) !== null,
    },
    milestones: milestonesModel(tournament),
    changeLog: { label: STRUCTURE_TEXT.CHANGE_LOG, countText: changesCountText(changeCountOf(tournament)) },
    panel: view.panel ? panelModel(tournament, view.panel) : null,
  };
}

/** The source of the structure. After the first change, it is "Custom", with the source before it (M2-06-R10). */
function sourceModel(tournament) {
  const source = structureSourceOf(tournament);
  const isCustom = Boolean(tournament.isStructureChanged);
  let note = null;
  if (source.kind === SOURCE_KIND.DEFAULT && !isCustom) {
    note = STRUCTURE_TEXT.DEFAULT_NOTE;
  } else if (source.kind === SOURCE_KIND.PAST && source.copiedFromName) {
    note = copiedFromText(source.copiedFromName, source.copiedFromDate);
  }
  const names = isCustom ? STRUCTURE_TEXT.CUSTOM_NAMES : STRUCTURE_TEXT.SOURCE_NAMES;
  return { label: STRUCTURE_TEXT.SOURCE, name: names[source.kind], note };
}

function rowModel(tournament, item) {
  const isLevel = item.kind === ITEM_KIND.LEVEL;
  const isNow = item.state === ITEM_STATE.NOW;
  const isAnteUnknown = isLevel && item.level.ante === null;
  const anteText = isAnteUnknown ? STRUCTURE_TEXT.UNKNOWN : isLevel ? formatChips(item.level.ante) : '';
  const cells = isLevel
    ? [item.levelId, formatChips(item.level.smallBlind), formatChips(item.level.bigBlind), anteText, String(item.minutes)]
    : [STRUCTURE_TEXT.BREAK, '', '', '', String(item.minutes)];
  // A tap on the current Level opens "Confirm the Level now" (M2-05-R4).
  const isTappable = isLevel ? isNow || isLaterLevel(tournament, item.levelId) : isLaterBreak(tournament, item.levelId);
  return {
    kind: item.kind,
    key: item.key,
    levelId: item.levelId,
    cells,
    isAnteUnknown,
    isOver: item.state === ITEM_STATE.OVER,
    isNow,
    isTappable,
  };
}

function milestonesModel(tournament) {
  const milestones = milestonesOf(tournament);
  const closesKey = milestones.registrationClosesAfter;
  const inTheMoneyTime = milestones.inTheMoneyAt
    ? [milestones.inTheMoneyAt, milestones.inTheMoneyLevelId].filter(Boolean).join(' · ')
    : null;
  return {
    label: STRUCTURE_TEXT.MILESTONES,
    registrationCloses: {
      label: STRUCTURE_TEXT.REGISTRATION_CLOSES,
      value: closesKey ? endOfItemText(itemOfKey(closesKey)) : STRUCTURE_TEXT.NOT_SET,
    },
    entries: [
      milestoneEntry(MILESTONE.REGISTRATION, milestones.registrationClosedAt, null),
      milestoneEntry(MILESTONE.IN_THE_MONEY, inTheMoneyTime, milestones.isInTheMoneyEstimated ? STRUCTURE_TEXT.NOT_LATER : null),
    ],
  };
}

function milestoneEntry(milestone, time, note) {
  return {
    milestone,
    label: MILESTONE_TITLES[milestone],
    time,
    sub: time ? note : STRUCTURE_TEXT.NOT_RECORDED,
    keyText: MILESTONE_TITLES[milestone],
    editText: STRUCTURE_TEXT.EDIT,
  };
}

function panelModel(tournament, panel) {
  const common = { kind: panel.kind, error: panel.error, closeText: STRUCTURE_TEXT.CLOSE };
  if (panel.kind === CLOCK_PANEL.ADD_BREAK) {
    const options = levelsForNewBreak(tournament).map((levelId) => ({ value: levelId, label: levelId, isSelected: levelId === panel.afterLevelId }));
    return {
      ...common,
      title: STRUCTURE_TEXT.ADD_BREAK_TITLE,
      afterLabel: STRUCTURE_TEXT.AFTER,
      options,
      durationLabel: STRUCTURE_TEXT.DURATION,
      minutesText: panel.minutesText,
      cancelText: STRUCTURE_TEXT.CANCEL,
      saveText: STRUCTURE_TEXT.SAVE,
    };
  }
  if (panel.kind === CLOCK_PANEL.BREAK_EDIT) {
    return {
      ...common,
      title: `${STRUCTURE_TEXT.BREAK} after ${panel.afterLevelId}`,
      durationLabel: STRUCTURE_TEXT.DURATION,
      minutesText: panel.minutesText,
      saveText: STRUCTURE_TEXT.SAVE,
      deleteText: STRUCTURE_TEXT.DELETE_BREAK,
    };
  }
  if (panel.kind === CLOCK_PANEL.SAME_DURATION) {
    return {
      ...common,
      title: STRUCTURE_TEXT.SAME_DURATION,
      fieldLabel: STRUCTURE_TEXT.SAME_DURATION_FIELD,
      minutesText: panel.minutesText,
      note: sameDurationNote(firstLaterLevelId(tournament) ?? ''),
      cancelText: STRUCTURE_TEXT.CANCEL,
      applyText: STRUCTURE_TEXT.APPLY,
    };
  }
  if (panel.kind === CLOCK_PANEL.CURRENT_LEVEL) {
    return { ...common, ...currentLevelModel(tournament, panel.manual) };
  }
  if (panel.kind === CLOCK_PANEL.REGISTRATION) {
    const selected = milestonesOf(tournament).registrationClosesAfter ?? '';
    const items = structureItems(tournament.structure).map((item) => ({ value: item.key, label: endOfItemText(item), isSelected: item.key === selected }));
    return { ...common, title: STRUCTURE_TEXT.REGISTRATION_CLOSES, options: [{ value: '', label: STRUCTURE_TEXT.NOT_SET, isSelected: selected === '' }, ...items] };
  }
  return {
    ...common,
    title: MILESTONE_TITLES[panel.milestone],
    fieldLabel: STRUCTURE_TEXT.TIME_FIELD,
    timeText: panel.timeText,
    cancelText: STRUCTURE_TEXT.CANCEL,
    saveText: STRUCTURE_TEXT.SAVE,
  };
}

/** "Confirm the Level now" with the values of now (draft P04-W). The Levels of the list are the Levels of the structure. */
function currentLevelModel(tournament, manual) {
  const { structure } = tournament;
  const levelIds = structure.levels.map((level) => level.id);
  const options = hasLevel(structure, tournament.level) ? levelIds : [...levelIds, tournament.level];
  return {
    title: STRUCTURE_TEXT.CURRENT_LEVEL_TITLE,
    levelLabel: CLOCK_TEXT.LEVEL,
    options: options.map((levelId) => ({ value: levelId, label: levelId, isSelected: levelId === levelIdOf(manual.levelNumber) })),
    timeLabel: CLOCK_TEXT.TIME_LEFT_FIELD,
    timePlaceholder: CLOCK_TEXT.TIME_PLACEHOLDER,
    timeText: manual.timeText,
    blinds: [
      { field: 'smallBlind', label: CLOCK_TEXT.SMALL_BLIND, text: manual.smallBlindText },
      { field: 'bigBlind', label: CLOCK_TEXT.BIG_BLIND, text: manual.bigBlindText },
      { field: 'ante', label: CLOCK_TEXT.ANTE, text: manual.anteText },
    ],
    note: STRUCTURE_TEXT.HANDS_DO_NOT_CHANGE,
    cancelText: STRUCTURE_TEXT.CANCEL,
    confirmText: STRUCTURE_TEXT.CONFIRM,
  };
}

// ---- P04-V, P04-Q, P04-Y ------------------------------------------------------------------

function levelEditModel(tournament, levelEdit) {
  const { levelId, beforeLevelId } = levelEdit;
  const { messages, isSaveAvailable } = levelTextMessages(levelEdit.texts, anteTypeOf(tournament));
  const continuesNotes = [STRUCTURE_TEXT.VALUES_DO_NOT_CHANGE, ...clockNotes(tournament)];
  const generalNotes = [STRUCTURE_TEXT.THIS_TOURNAMENT_ONLY, STRUCTURE_TEXT.HANDS_DO_NOT_CHANGE];
  return {
    kind: STRUCTURE_PAGE_KIND.LEVEL_EDIT,
    title: levelEditTitle(levelEdit, newLevelId(tournament)),
    anteType: anteTypeOf(tournament),
    fields: LEVEL_FIELDS.map(({ field, label }) => ({ field, label, text: levelEdit.texts[field], message: messages[field] ?? null })),
    saveText: STRUCTURE_TEXT.SAVE,
    isSaveAvailable,
    insert: beforeLevelId === null ? null : insertModel(tournament.structure, beforeLevelId, continuesNotes),
    changes: levelId === null ? null : changesModel(tournament.structure, levelId),
    notes: levelId === null ? generalNotes : [...continuesNotes, ...generalNotes],
  };
}

/** The changes of the structure, with a preview of the new numbers below "Add a level before" and "Delete this level". */
function changesModel(structure, levelId) {
  const { add, remove } = newNumbersOf(structure, levelId);
  return {
    label: STRUCTURE_TEXT.CHANGE_OF_STRUCTURE,
    items: [
      { change: 'addBefore', label: STRUCTURE_TEXT.ADD_BEFORE, preview: previewText(add) },
      { change: 'delete', label: STRUCTURE_TEXT.DELETE, preview: previewText(remove) },
      { change: 'deleteLater', label: STRUCTURE_TEXT.DELETE_LATER, preview: null },
    ],
  };
}

/** The position and the preview of a new Level before a Level (draft P04-Y). */
function insertModel(structure, beforeLevelId, notes) {
  const index = structure.levels.findIndex((level) => level.id === beforeLevelId);
  const levelBefore = structure.levels[index - 1] ?? null;
  const isAfterBreak = levelBefore !== null && breakAfter(structure, levelBefore.id) !== null;
  return {
    positionText: newLevelPositionText({ isAfterBreak, levelBefore, levelAfter: findLevel(structure, beforeLevelId) }),
    preview: previewText(newNumbersOf(structure, beforeLevelId).add),
    notes,
    cancelText: STRUCTURE_TEXT.CANCEL,
  };
}

/** "The clock of L5 does not start again." The clock does not run before the start and after the end of the structure. */
function clockNotes(tournament) {
  const { status } = tournament.clock;
  if (status === CLOCK_STATUS.BREAK) {
    return [clockContinuesText(null)];
  }
  return status === CLOCK_STATUS.RUNNING ? [clockContinuesText(tournament.level)] : [];
}

// ---- P04-Z, P04-T ------------------------------------------------------------------

function changeLogModel(tournament) {
  const marks = { Deleted: STRUCTURE_TEXT.DELETED };
  const entries = [...changeLogOf(tournament)].reverse().map((entry) => ({ time: entry.time, text: entry.text, mark: entry.mark ? marks[entry.mark] ?? entry.mark : null }));
  return { kind: STRUCTURE_PAGE_KIND.CHANGE_LOG, title: STRUCTURE_TEXT.CHANGE_LOG, note: STRUCTURE_TEXT.LOG_NOTE, entries, emptyText: STRUCTURE_TEXT.NO_CHANGES };
}

function pastListModel(data, tournament) {
  const rows = pastStructureTournaments(data, tournament.id).map((past) => ({
    id: past.id,
    name: past.name,
    detail: `${past.date} · ${past.isStructureChanged ? STRUCTURE_TEXT.PAST_KINDS.changed : STRUCTURE_TEXT.PAST_KINDS.sheet}`,
  }));
  return {
    kind: STRUCTURE_PAGE_KIND.PAST_LIST,
    title: STRUCTURE_TEXT.USE_PAST,
    label: STRUCTURE_TEXT.PAST_LIST_LABEL,
    rows,
    emptyText: STRUCTURE_TEXT.NO_PAST,
    notes: [...STRUCTURE_TEXT.PAST_NOTES],
  };
}

// ---- Structure sheet ------------------------------------------------------------------

function captureModel(screen) {
  const isCamera = screen === CLOCK_SCREEN.SHEET_CAMERA;
  return {
    kind: STRUCTURE_PAGE_KIND.CAPTURE,
    isCamera,
    toolText: isCamera ? STRUCTURE_TEXT.CAMERA_TOOL : STRUCTURE_TEXT.PICKER_TOOL,
    hint: STRUCTURE_TEXT.CAMERA_HINT,
    shutterLabel: 'Shutter',
    sampleImageText: STRUCTURE_TEXT.SAMPLE_IMAGE,
    cancelText: STRUCTURE_TEXT.CANCEL,
  };
}

function sheetReadingModel(sheet) {
  return {
    kind: STRUCTURE_PAGE_KIND.SHEET_READING,
    title: STRUCTURE_TEXT.SHEET_TITLE,
    imageText: STRUCTURE_TEXT.SHEET_IMAGE,
    readingText: STRUCTURE_TEXT.READING_SHEET,
    notes: [STRUCTURE_TEXT.LEAVE_NOTE, STRUCTURE_TEXT.NO_CHANGE_NOTE],
    imageCount: sheet.imageCount,
  };
}

function sheetResultModel(sheet) {
  const summary = sheetSummary(sheet.rows);
  const rows = sheet.rows.map((row, index) => {
    const fields = fieldsOf(row);
    const cells = SHEET_COLUMNS.map((field) => {
      if (!fields.includes(field)) {
        return { field, isEmpty: true };
      }
      const isEditing = Boolean(sheet.editing && sheet.editing.index === index && sheet.editing.field === field);
      const value = row[field];
      return {
        field,
        isEmpty: false,
        text: value === null ? null : field === SHEET_FIELD.MINUTES ? String(value) : formatChips(value),
        isCheck: row.checks.includes(field),
        isEditing,
        editingText: isEditing ? sheet.editing.text : '',
      };
    });
    const label = row.kind === 'level' ? `L${row.levelNumber}` : STRUCTURE_TEXT.BREAK;
    return { index, kind: row.kind, label, cells };
  });
  return {
    kind: STRUCTURE_PAGE_KIND.SHEET_RESULT,
    title: STRUCTURE_TEXT.SHEET_RESULT_TITLE,
    imageCount: sheet.imageCount,
    addImageText: STRUCTURE_TEXT.ADD_IMAGE,
    summaryText: sheetSummaryText(summary),
    checkText: `Check: ${summary.checks}`,
    unknownText: `Unknown: ${summary.unknown}`,
    columns: [...STRUCTURE_TEXT.COLUMNS],
    rows,
    texts: { unknown: 'Unknown', deleteRow: STRUCTURE_TEXT.DELETE_ROW },
    addRowText: STRUCTURE_TEXT.ADD_ROW,
    useText: STRUCTURE_TEXT.USE_THIS,
    discardText: STRUCTURE_TEXT.DISCARD,
    isUseReady: canUseSheet(sheet.rows),
    error: sheet.error,
  };
}
