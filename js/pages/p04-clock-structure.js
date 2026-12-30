/**
 * The page P04 (Clock and structure): the drafts P04-clock-sync-v2-1 to -4 and
 * P04-structure-v2-1 to -6 of "Poker PRD Part 1", section 7.3. The page has
 * two segments: "Clock sync" (the scan of the clock, the manual input, and
 * "Next level") and "Structure" (the Levels and the breaks, the milestones,
 * the change log, the structure sheet, and the past structures).
 *
 * Entries: the clock zone of the status bar, and "Scan clock" and "Enter
 * manually" of the bar before the start (shell, app.js). "Confirm and start
 * timer", "Next level", and "Confirm" of the current Level go back to the page
 * from which the player came.
 *
 * Each tap on a control is a user action. A key press in a box counts in its
 * typed field. The prototype has no camera and no recognition service: the
 * scans are simulated (clock-sync.js, structure-sheet.js).
 */
import { registerKeyPress, registerTap } from '../app-state.js';
import {
  clockTournament, confirmCurrentLevel, confirmManual, confirmScan, editResultField, enterManuallyFromScan,
  leaveClockPage, openCurrentLevel, pressShutter, retakeClockScan, selectClockSegment, selectCurrentLevel,
  stepManualLevel, tapNextLevel,
} from '../clock-page-state.js';
import { buildClockModel, CLOCK_PAGE_KIND, resultConfirmModel } from '../clock-page-model.js';
import { CLOCK_PANEL, CLOCK_SCREEN, CLOCK_SEGMENT, clockViewOf, SCAN_PHASE } from '../clock-view.js';
import { anteTypeOf } from '../forced-bets.js';
import { PAGE_ID } from '../page-map.js';
import { buildStructureModel, STRUCTURE_PAGE_KIND } from '../structure-page-model.js';
import {
  addSheetImage, addSheetRowAt, applySameDuration, backToStructure, changeStructureLevel, closeClockPanel, closeLevelEdit,
  copyPastStructure, deleteBreakOfPanel, deleteSheetRowAt, discardSheet, editSheetCell, openAddBreak, openAddLevel,
  openBreakEdit, openChangeLog, openLevelEdit, openMilestoneEdit, openPastList, openRegistrationList, openSameDuration,
  openSheetCapture, recordMilestoneNow, saveBreakEdit, saveLevelEdit, saveMilestoneTime, saveNewBreak, selectRegistrationItem,
  takeSheetImage, useSheetStructure,
} from '../structure-page-state.js';
import {
  buildClockMain, buildClockResult, CLOCK_INPUT_ID, readManualTexts, updateResultConfirm, updateSuggestions,
} from '../ui/clock-page-view.js';
import { onDataClick } from '../ui/dom.js';
import { focusInput, readInput, renderWhenChanged } from '../ui/part1-view.js';
import {
  buildStructurePage, readCurrentLevelTexts, readLevelTexts, refreshLevelMessages, STRUCTURE_INPUT_ID,
} from '../ui/structure-page-view.js';

const SECTION_ID = 'screen-clock';
const SECTION_CLASS = 'screen part1-page p04-page';

const MANUAL_INPUT_IDS = Object.freeze([CLOCK_INPUT_ID.TIME_LEFT, CLOCK_INPUT_ID.SMALL_BLIND, CLOCK_INPUT_ID.BIG_BLIND, CLOCK_INPUT_ID.ANTE]);
const LEVEL_INPUT_IDS = Object.freeze(Object.values(STRUCTURE_INPUT_ID.LEVEL));
const COUNTED_INPUT_IDS = Object.freeze([
  ...MANUAL_INPUT_IDS,
  CLOCK_INPUT_ID.RESULT,
  ...LEVEL_INPUT_IDS,
  STRUCTURE_INPUT_ID.PANEL_MINUTES,
  STRUCTURE_INPUT_ID.PANEL_TIME,
  STRUCTURE_INPUT_ID.SHEET_CELL,
  STRUCTURE_INPUT_ID.CURRENT.timeText,
  STRUCTURE_INPUT_ID.CURRENT.smallBlind,
  STRUCTURE_INPUT_ID.CURRENT.bigBlind,
  STRUCTURE_INPUT_ID.CURRENT.ante,
]);

/** The panels whose box gets the input focus when they open (drafts P04-O and P04-P show the number pad). */
const PANEL_FOCUS = Object.freeze({
  [CLOCK_PANEL.ADD_BREAK]: STRUCTURE_INPUT_ID.PANEL_MINUTES,
  [CLOCK_PANEL.BREAK_EDIT]: STRUCTURE_INPUT_ID.PANEL_MINUTES,
  [CLOCK_PANEL.SAME_DURATION]: STRUCTURE_INPUT_ID.PANEL_MINUTES,
  [CLOCK_PANEL.MILESTONE_TIME]: STRUCTURE_INPUT_ID.PANEL_TIME,
});

/** The time when the page opened: the time left of the manual input stays the same during one visit. */
let openedAtMs = 0;

/** The controls of P04. Each gets the state after the tap, the time of the tap, the section, and the control element. */
const CONTROLS = Object.freeze({
  segment: (state, nowMs, section, target) => selectClockSegment(state, target.dataset.segment, readManualTexts(section), nowMs),
  shutter: pressShutter,
  'enter-manually': enterManuallyFromScan,
  retake: retakeClockScan,
  'level-down': (state, nowMs) => stepManualLevel(state, -1, nowMs),
  'level-up': (state, nowMs) => stepManualLevel(state, 1, nowMs),
  'confirm-manual': (state, nowMs, section) => confirmManual(state, readManualTexts(section) ?? {}, nowMs),
  'next-level': tapNextLevel,
  'result-field': (state, nowMs, section, target) => editResultField(state, target.dataset.field, readInput(CLOCK_INPUT_ID.RESULT)),
  'confirm-scan': (state, nowMs) => confirmScan(state, readInput(CLOCK_INPUT_ID.RESULT), nowMs),
  'scan-sheet': (state) => openSheetCapture(state, CLOCK_SCREEN.SHEET_CAMERA),
  'choose-image': (state) => openSheetCapture(state, CLOCK_SCREEN.SHEET_PICKER),
  'use-past': openPastList,
  'structure-row': openStructureRow,
  'current-confirm': (state, nowMs) => confirmCurrentLevel(state, readCurrentLevelTexts(), nowMs),
  'add-level': openAddLevel,
  'add-break': openAddBreak,
  'same-duration': openSameDuration,
  'registration-closes': openRegistrationList,
  'registration-option': (state, nowMs, section, target) => selectRegistrationItem(state, target.dataset.value),
  'milestone-record': (state, nowMs, section, target) => recordMilestoneNow(state, target.dataset.milestone, nowMs),
  'milestone-edit': (state, nowMs, section, target) => openMilestoneEdit(state, target.dataset.milestone),
  'change-log': openChangeLog,
  'level-save': (state, nowMs) => saveLevelEdit(state, readLevelTexts(), nowMs),
  'level-cancel': closeLevelEdit,
  'level-change': (state, nowMs, section, target) => changeStructureLevel(state, target.dataset.change, nowMs),
  'panel-close': closeClockPanel,
  'panel-save': savePanel,
  'panel-delete': deleteBreakOfPanel,
  'capture-take': takeSheetImage,
  'capture-cancel': backToStructure,
  'sheet-cell': (state, nowMs, section, target) =>
    editSheetCell(state, Number(target.dataset.index), target.dataset.field, readInput(STRUCTURE_INPUT_ID.SHEET_CELL)),
  'sheet-delete-row': (state, nowMs, section, target) =>
    deleteSheetRowAt(state, Number(target.dataset.index), readInput(STRUCTURE_INPUT_ID.SHEET_CELL)),
  'sheet-add-row': (state) => addSheetRowAt(state, readInput(STRUCTURE_INPUT_ID.SHEET_CELL)),
  'sheet-add-image': (state) => addSheetImage(state, readInput(STRUCTURE_INPUT_ID.SHEET_CELL)),
  'sheet-use': (state, nowMs) => useSheetStructure(state, readInput(STRUCTURE_INPUT_ID.SHEET_CELL), nowMs),
  'sheet-discard': discardSheet,
  'past-row': (state, nowMs, section, target) => copyPastStructure(state, target.dataset.tournamentId, nowMs),
});

export const P04_PAGE = Object.freeze({
  id: PAGE_ID.CLOCK,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    onDataClick(section, 'control', context.safely((control, target) => handleControl(context, section, control, target)));
    section.addEventListener('click', context.safely((event) => closeOnDarkPage(context, event)));
    section.addEventListener('input', context.safely((event) => onInput(context, section, event.target)));
    section.addEventListener('change', context.safely((event) => onSelect(context, event.target)));
  },

  render(context, { isEntering }) {
    const state = context.getState();
    const tournament = clockTournament(state);
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    if (!tournament) {
      return;
    }
    if (isEntering) {
      openedAtMs = context.now();
    }
    const view = clockViewOf(state.clockView);
    const model =
      view.segment === CLOCK_SEGMENT.STRUCTURE
        ? buildStructureModel({ data: state.data, tournament, view, conditions: state.conditions })
        : buildClockModel({ tournament, view, conditions: state.conditions, openedAtMs });
    if (renderWhenChanged(section, model, isEntering, buildPage)) {
      afterNewContent(model, view);
    }
  },

  leave() {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  },

  /**
   * The back control: a panel closes first, then a page of the segment "Structure" goes back to P04-C,
   * and the result of a scan goes back to the camera. Else the page before P04 shows.
   */
  back(state, nowMs) {
    const view = clockViewOf(state.clockView);
    if (view.panel) {
      return closeClockPanel(state);
    }
    if (view.screen !== CLOCK_SCREEN.MAIN) {
      return closeLevelEdit(state);
    }
    if (view.segment === CLOCK_SEGMENT.CLOCK && view.clockScan && view.clockScan.phase === SCAN_PHASE.RESULT) {
      return retakeClockScan(state);
    }
    return leaveClockPage(state, nowMs);
  },
});

function buildPage(model) {
  if (model.kind === CLOCK_PAGE_KIND.MAIN) {
    return buildClockMain(model);
  }
  if (model.kind === CLOCK_PAGE_KIND.RESULT) {
    return buildClockResult(model);
  }
  return buildStructurePage(model);
}

/** The input focus of the drafts that show the keyboard. */
function afterNewContent(model, view) {
  if (model.kind === CLOCK_PAGE_KIND.MAIN && model.manual && model.manual.focusField) {
    focusInput(CLOCK_INPUT_ID.SMALL_BLIND);
  } else if (model.kind === CLOCK_PAGE_KIND.RESULT && model.rows.some((row) => row.isEditing)) {
    focusInput(CLOCK_INPUT_ID.RESULT);
  } else if (model.kind === STRUCTURE_PAGE_KIND.SHEET_RESULT && view.sheet && view.sheet.editing) {
    focusInput(STRUCTURE_INPUT_ID.SHEET_CELL);
  } else if (model.kind === STRUCTURE_PAGE_KIND.MAIN && model.panel && PANEL_FOCUS[model.panel.kind]) {
    focusInput(PANEL_FOCUS[model.panel.kind]);
  } else if (model.kind === STRUCTURE_PAGE_KIND.LEVEL_EDIT && model.insert) {
    focusInput(STRUCTURE_INPUT_ID.LEVEL.smallBlind);
  }
}

function handleControl(context, section, control, target) {
  if (control === 'page-back') {
    context.goBackFromPage();
    return;
  }
  const transition = CONTROLS[control];
  if (!transition) {
    return;
  }
  const nowMs = context.now();
  context.commit(transition(registerTap(context.getState(), nowMs), nowMs, section, target));
}

/** A tap on a row of the structure: the current Level, a later break, or a later Level. */
function openStructureRow(state, nowMs, section, target) {
  const { kind, level } = target.dataset;
  if (kind === 'now') {
    return openCurrentLevel(state, nowMs);
  }
  return kind === 'break' ? openBreakEdit(state, level) : openLevelEdit(state, level);
}

/** The selection of a Level in the panel "Confirm the Level now" is one user action. */
function onSelect(context, target) {
  if (target.id !== STRUCTURE_INPUT_ID.CURRENT.level) {
    return;
  }
  const nowMs = context.now();
  context.commit(selectCurrentLevel(registerTap(context.getState(), nowMs), target.value, nowMs));
}

/** "Save" or "Apply" of a panel over P04-C. */
function savePanel(state, nowMs) {
  const { panel } = clockViewOf(state.clockView);
  if (!panel) {
    return state;
  }
  const minutesText = readInput(STRUCTURE_INPUT_ID.PANEL_MINUTES);
  if (panel.kind === CLOCK_PANEL.ADD_BREAK) {
    return saveNewBreak(state, readSelect(STRUCTURE_INPUT_ID.PANEL_AFTER), minutesText, nowMs);
  }
  if (panel.kind === CLOCK_PANEL.BREAK_EDIT) {
    return saveBreakEdit(state, minutesText, nowMs);
  }
  if (panel.kind === CLOCK_PANEL.SAME_DURATION) {
    return applySameDuration(state, minutesText, nowMs);
  }
  return panel.kind === CLOCK_PANEL.MILESTONE_TIME ? saveMilestoneTime(state, readInput(STRUCTURE_INPUT_ID.PANEL_TIME)) : state;
}

function readSelect(selectId) {
  const select = document.getElementById(selectId);
  return select instanceof HTMLSelectElement ? select.value : '';
}

/** A tap on the dark page outside a panel closes it, as the close control does. */
function closeOnDarkPage(context, event) {
  if (event.target.dataset && event.target.dataset.layer === 'panel-close') {
    const nowMs = context.now();
    context.commit(closeClockPanel(registerTap(context.getState(), nowMs)));
  }
}

/**
 * A key press in a box counts in the typed field of the box. The suggested values, the key "Confirm and
 * start timer" of the result, and the messages of the edit of a Level change in place: the page does not
 * show a new content.
 */
function onInput(context, section, target) {
  if (!COUNTED_INPUT_IDS.includes(target.id)) {
    return;
  }
  if (MANUAL_INPUT_IDS.includes(target.id)) {
    updateSuggestions(section, target.id);
  }
  if (target.id === CLOCK_INPUT_ID.RESULT) {
    refreshResultConfirm(context, section, target.value);
  }
  if (LEVEL_INPUT_IDS.includes(target.id)) {
    refreshLevelMessages(section, anteTypeOf(clockTournament(context.getState()) ?? {}));
  }
  const state = context.getState();
  const next = registerKeyPress(state, target.id, context.now());
  if (next !== state) {
    context.commit(next);
  }
}

/** The typed text of the open field of the result counts at once for "Confirm and start timer" (draft P04-K). */
function refreshResultConfirm(context, section, typedText) {
  const { clockScan } = clockViewOf(context.getState().clockView);
  if (clockScan && clockScan.phase === SCAN_PHASE.RESULT) {
    updateResultConfirm(section, resultConfirmModel(clockScan, typedText));
  }
}
