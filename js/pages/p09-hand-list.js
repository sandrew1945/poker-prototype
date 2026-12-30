/**
 * The page P09 (Hand list and queue): the drafts P09-hand-list-v2-1 and -2 of
 * "Poker PRD Part 2", section 4.4.
 *
 * Entries: "History" on P06, and "To complete" on the strip of a break
 * (the segment "To complete"). A row opens P08 (M4-10-R5). "Add a past hand"
 * opens P06 for a missed hand (P06-Y, M4-10-R15); "Save" there goes back to P09.
 * The page has no "Export": the export is not in the product (card POKER-47).
 *
 * Each tap on a control is a user action.
 */
import { navigateTo, registerTap, selectHandListSegment } from '../app-state.js';
import { buildHandListModel } from '../hand-list-model.js';
import { createRoute } from '../navigation.js';
import { PAGE_ID } from '../page-map.js';
import { openPastHandInput } from '../quick-input-state.js';
import { onDataClick } from '../ui/dom.js';
import { buildHandListFrame, renderHandListPage } from '../ui/hand-list-view.js';

const SECTION_ID = 'screen-hands';
const SECTION_CLASS = 'screen screen-hands';
/** The space above the row of a new past hand: about two rows, as the draft P09-D shows. */
const FOCUS_MARGIN_PX = 110;

/** The controls of P09 and their transitions. Each gets the state after the tap and the time of the tap. */
const CONTROLS = Object.freeze({
  'add-past-hand': openPastHandInput,
});

export const P09_PAGE = Object.freeze({
  id: PAGE_ID.HAND_LIST,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    buildHandListFrame(section);
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'segment', context.safely((segment) => tap(context, (state) => selectHandListSegment(state, segment))));
    onDataClick(section, 'record', context.safely((recordId) =>
      tap(context, (state) => navigateTo(state, createRoute(PAGE_ID.HAND_DETAIL, Number(recordId))))));
  },

  render(context, { isEntering }) {
    const state = context.getState();
    const tournament = state.data ? state.data.tournament : null;
    if (!tournament) {
      return;
    }
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const list = section.querySelector('#hands-list');
    // Not data-segment: that attribute marks the segment controls.
    const previousSegment = list.dataset.shownSegment;
    const scrollTop = list.scrollTop;
    const model = buildHandListModel(tournament, state.handList);
    renderHandListPage(section, model);
    list.dataset.shownSegment = model.segment;
    list.scrollTop = isEntering || previousSegment !== model.segment ? scrollTargetOf(list, model.focusRecordId) : scrollTop;
  },
});

function handleControl(context, control) {
  if (control === 'hands-back') {
    context.goBackFromPage();
    return;
  }
  const transition = CONTROLS[control];
  if (transition) {
    tap(context, transition);
  }
}

/** Runs a transition after the tap counts as a user action. */
function tap(context, transition) {
  const nowMs = context.now();
  context.commit(transition(registerTap(context.getState(), nowMs), nowMs));
}

/** After the add of a past hand, the list shows the new row (draft P09-D). Else the list starts at the top. */
function scrollTargetOf(list, focusRecordId) {
  if (focusRecordId === null) {
    return 0;
  }
  const row = list.querySelector(`[data-record="${focusRecordId}"]`);
  // The list is the offset parent of the rows (position: relative in the styles).
  return row ? Math.max(row.offsetTop - FOCUS_MARGIN_PX, 0) : 0;
}
