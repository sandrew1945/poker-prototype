/**
 * The page P16 (Data export): the drafts P16-export-v2-1 to -3 of "Poker PRD
 * Part 3", section 5.3. The route has the ID of the tournament, for example
 * "#/P16/tournament-2026-11-28". It is not an on-site page: it has no status bar.
 *
 * Entries: "Export" on P03 (Tournament information) and on P09 (Hand list).
 *
 * Each tap on a control of the App is a user action. A tap on an example of a
 * system screen (the system file page, the system share sheet) is not a user
 * action of the App. The prototype saves no file and sends no data.
 */
import { registerTap } from '../app-state.js';
import {
  closeExportSheet, confirmSaveFiles, leaveExportPage, openFilesShare, openFormats, openPreview, saveToFiles,
  selectAllHands, selectRange, toggleFormat, toggleHand,
} from '../export-state.js';
import { buildExportModel } from '../export-model.js';
import { PAGE_ID } from '../page-map.js';
import { onDataClick } from '../ui/dom.js';
import { buildExportPage, EXPORT_BODY_ID, EXPORT_CONTROL, EXPORT_ROWS_ID } from '../ui/export-page-view.js';
import { renderWhenChanged } from '../ui/part1-view.js';

const SECTION_ID = 'screen-export';
const SECTION_CLASS = 'screen screen-social screen-export';

/** The controls of the App on P16. Each gets the state after the tap. */
const APP_CONTROLS = Object.freeze({
  [EXPORT_CONTROL.SELECT_ALL]: selectAllHands,
  [EXPORT_CONTROL.FORMATS]: openFormats,
  [EXPORT_CONTROL.SAVE]: saveToFiles,
  [EXPORT_CONTROL.RETRY]: saveToFiles,
  [EXPORT_CONTROL.SHARE]: openFilesShare,
  [EXPORT_CONTROL.SHEET_CLOSE]: closeExportSheet,
});

/** The controls of the examples of the system screens. They are not user actions of the App. */
const SYSTEM_CONTROLS = Object.freeze({
  [EXPORT_CONTROL.FILES_SAVE]: confirmSaveFiles,
  // "Cancel" of the system page: the App stays on P16 and makes no file (M8-05-R7).
  [EXPORT_CONTROL.FILES_CANCEL]: closeExportSheet,
  [EXPORT_CONTROL.SYSTEM_CLOSE]: closeExportSheet,
});

export const P16_PAGE = Object.freeze({
  id: PAGE_ID.EXPORT,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const onTap = (transition) => context.safely((value) => tap(context, (state) => transition(state, value)));
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'range', onTap(selectRange));
    onDataClick(section, 'format', onTap(toggleFormat));
    onDataClick(section, 'preview', onTap(openPreview));
    onDataClick(section, 'hand', onTap((state, handNumber) => toggleHand(state, Number(handNumber))));
    // A target of the example of the system share sheet closes it. The App stays on P16 (Part 3, notes of P16-G).
    onDataClick(section, 'filesTarget', context.safely(() => context.commit(closeExportSheet(context.getState()))));
  },

  render(context, { isEntering }) {
    const model = buildExportModel(context.getState());
    if (!model) {
      return;
    }
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const scrollTops = [EXPORT_BODY_ID, EXPORT_ROWS_ID].map((id) => scrollTopOf(section, id));
    const previousRange = section.dataset.shownRange;
    if (!renderWhenChanged(section, model, isEntering, buildExportPage)) {
      return;
    }
    section.dataset.shownRange = model.range;
    const isSameRange = !isEntering && previousRange === model.range;
    setScrollTop(section, EXPORT_BODY_ID, isSameRange ? scrollTops[0] : 0);
    const rows = section.querySelector(`#${EXPORT_ROWS_ID}`);
    if (rows) {
      rows.scrollTop = isSameRange ? scrollTops[1] : firstSelectedTop(rows);
    }
  },

  /** The back control closes a panel first (export-state.js, leaveExportPage). */
  back(state, nowMs) {
    return leaveExportPage(state, nowMs);
  },
});

function handleControl(context, control) {
  if (control === EXPORT_CONTROL.BACK) {
    context.goBackFromPage();
    return;
  }
  if (SYSTEM_CONTROLS[control]) {
    context.commit(SYSTEM_CONTROLS[control](context.getState(), context.now()));
    return;
  }
  const transition = APP_CONTROLS[control];
  if (transition) {
    tap(context, transition);
  }
}

/** Runs a transition after the tap counts as a user action. */
function tap(context, transition) {
  const nowMs = context.now();
  context.commit(transition(registerTap(context.getState(), nowMs), nowMs));
}

/** When the list shows first with selected hands, it starts at the first selected row (the list of P16-B is scrolled). */
function firstSelectedTop(rows) {
  const row = rows.querySelector('.export-row[aria-checked="true"]');
  // The list has "position: relative", so the offset of a row is from the top of the list.
  return row ? row.offsetTop : 0;
}

function scrollTopOf(section, id) {
  const element = section.querySelector(`#${id}`);
  return element ? element.scrollTop : 0;
}

function setScrollTop(section, id, scrollTop) {
  const element = section.querySelector(`#${id}`);
  if (element) {
    element.scrollTop = scrollTop;
  }
}
