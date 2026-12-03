/**
 * The content of the segment "Structure" of the page P04 (drafts
 * P04-structure-v2-1 to -4 of "Poker PRD Part 1"): the structure with its
 * source, the Levels and the breaks, the milestones, and the change log
 * (P04-C, P04-M, P04-S); the panels (P04-O, P04-P); the edit of a Level
 * (P04-D, P04-Q); the change log (P04-N); the structure sheet (P04-R, P04-E);
 * and the past structures (P04-T). The model is plain data. All functions are pure.
 */
import { formatChips } from './amount.js';
import { changeLogOf } from './change-log.js';
import {
  changesCountText, copiedFromText, endOfItemText, levelEditTitle, MILESTONE_TITLES, sameDurationNote, sheetSummaryText,
  STRUCTURE_TEXT,
} from './clock-labels.js';
import { segmentsModel } from './clock-page-model.js';
import { CLOCK_PANEL, CLOCK_SCREEN, CLOCK_SEGMENT, SCAN_PHASE } from './clock-view.js';
import { isNetworkOn } from './conditions.js';
import { MILESTONE, milestonesOf } from './milestones.js';
import { ITEM_KIND, structureItems } from './structure.js';
import {
  checkLevelTexts, firstLaterLevelId, isLaterBreak, isLaterLevel, isSheetStructure, ITEM_STATE, itemsWithState,
  levelsForNewBreak, newLevelId, pastStructureTournaments, SOURCE_KIND, structureSourceOf,
} from './structure-edit.js';
import { canUseSheet, fieldsOf, SHEET_FIELD, sheetSummary } from './structure-sheet.js';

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

/** The fields of the edit of a Level, in the order of draft P04-D. */
const LEVEL_FIELDS = Object.freeze([
  { field: 'smallBlind', label: 'SB' },
  { field: 'bigBlind', label: 'BB' },
  { field: 'ante', label: 'Ante' },
  { field: 'minutes', label: STRUCTURE_TEXT.DURATION },
]);

const LEVEL_CHANGES = Object.freeze([
  { change: 'skip', label: STRUCTURE_TEXT.SKIP },
  { change: 'delete', label: STRUCTURE_TEXT.DELETE },
  { change: 'deleteLater', label: STRUCTURE_TEXT.DELETE_LATER },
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
 * @returns {{ messages: Record<string, string>, isSaveAvailable: boolean }} the messages of each field
 */
export function levelTextMessages(texts) {
  const { values, errors } = checkLevelTexts(texts);
  const messages = Object.fromEntries(Object.entries(errors).filter(([field]) => String(texts[field] ?? '').trim() !== ''));
  return { messages, isSaveAvailable: values !== null };
}

// ---- P04-C, P04-M, P04-S ------------------------------------------------------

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
    history: {
      label: STRUCTURE_TEXT.HISTORY,
      rowLabel: STRUCTURE_TEXT.CHANGE_LOG,
      countText: changesCountText(changeLogOf(tournament).length),
    },
    panel: view.panel ? panelModel(tournament, view.panel) : null,
    scrollTarget: view.scrollTarget,
  };
}

function sourceModel(tournament) {
  const source = structureSourceOf(tournament);
  let note = null;
  if (source.kind === SOURCE_KIND.DEFAULT) {
    note = STRUCTURE_TEXT.DEFAULT_NOTE;
  } else if (source.kind === SOURCE_KIND.PAST && source.copiedFromName) {
    note = copiedFromText(source.copiedFromName, source.copiedFromDate);
  }
  return { label: STRUCTURE_TEXT.SOURCE, name: STRUCTURE_TEXT.SOURCE_NAMES[source.kind], note };
}

function rowModel(tournament, item) {
  const isLevel = item.kind === ITEM_KIND.LEVEL;
  const cells = isLevel
    ? [item.levelId, formatChips(item.level.smallBlind), formatChips(item.level.bigBlind), formatChips(item.level.ante), String(item.minutes)]
    : [STRUCTURE_TEXT.BREAK, '', '', '', String(item.minutes)];
  const isTappable = isLevel ? isLaterLevel(tournament, item.levelId) : isLaterBreak(tournament, item.levelId);
  return {
    kind: item.kind,
    key: item.key,
    levelId: item.levelId,
    cells,
    isOver: item.state === ITEM_STATE.OVER,
    isNow: item.state === ITEM_STATE.NOW,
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

/** The item of a key of "Registration closes", for example "L4" or "break:L6". */
function itemOfKey(key) {
  const [kindPart, levelPart] = key.split(':');
  return levelPart ? { kind: ITEM_KIND.BREAK, levelId: levelPart } : { kind: ITEM_KIND.LEVEL, levelId: kindPart };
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

// ---- P04-D, P04-Q ------------------------------------------------------------------

function levelEditModel(tournament, levelEdit) {
  const isNew = levelEdit.levelId === null;
  const levelId = isNew ? newLevelId(tournament) : levelEdit.levelId;
  const { messages, isSaveAvailable } = levelTextMessages(levelEdit.texts);
  return {
    kind: STRUCTURE_PAGE_KIND.LEVEL_EDIT,
    title: levelEditTitle(levelId, isNew),
    fields: LEVEL_FIELDS.map(({ field, label }) => ({ field, label, text: levelEdit.texts[field], message: messages[field] ?? null })),
    saveText: STRUCTURE_TEXT.SAVE,
    isSaveAvailable,
    changes: isNew ? null : { label: STRUCTURE_TEXT.CHANGE_OF_STRUCTURE, items: LEVEL_CHANGES.map((item) => ({ ...item })) },
    notes: [STRUCTURE_TEXT.THIS_TOURNAMENT_ONLY, STRUCTURE_TEXT.HANDS_DO_NOT_CHANGE],
  };
}

// ---- P04-N, P04-T ------------------------------------------------------------------

function changeLogModel(tournament) {
  const marks = { Skipped: STRUCTURE_TEXT.SKIPPED, Deleted: STRUCTURE_TEXT.DELETED };
  const entries = [...changeLogOf(tournament)].reverse().map((entry) => ({ time: entry.time, text: entry.text, mark: entry.mark ? marks[entry.mark] ?? entry.mark : null }));
  return { kind: STRUCTURE_PAGE_KIND.CHANGE_LOG, title: STRUCTURE_TEXT.CHANGE_LOG, entries, emptyText: STRUCTURE_TEXT.NO_CHANGES };
}

function pastListModel(data, tournament) {
  const rows = pastStructureTournaments(data, tournament.id).map((past) => ({
    id: past.id,
    name: past.name,
    detail: `${past.date} · ${isSheetStructure(past) ? STRUCTURE_TEXT.PAST_KINDS.sheet : STRUCTURE_TEXT.PAST_KINDS.changed}`,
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
