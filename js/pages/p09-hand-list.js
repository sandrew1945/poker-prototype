/**
 * The page P09 (History): the drafts P09-hand-list-v2-1 to -5 of "Poker PRD Part 2", section 4.4.
 *
 * Entries: "History" on P06, and "To complete" on the strip of a break (the segment "To complete"). A row opens P08
 * (M4-10-R5). "Filter" selects the hands by their tags. "Add a past hand" opens a panel with two methods (layout L9):
 * the list of the hands that are not recorded, or a missed hand on P06 (P06-Y). "Save" there goes back to P09.
 *
 * Each tap on a control is a user action.
 */
import { navigateTo, registerTap, selectHandListSegment } from '../app-state.js';
import { buildHandListModel } from '../hand-list-model.js';
import {
  closeHandListPanel, completeNotRecordedHand, insertAndWrite, leaveHandList, openAddPastHand, openAfterHandList,
  openTagFilter, selectAfterHand, showAllHands, showNotRecordedHands, toggleFilterTag,
} from '../hand-list-state.js';
import { HAND_LIST_KIND, handListViewOf } from '../hand-list-view.js';
import { createRoute } from '../navigation.js';
import { PAGE_ID } from '../page-map.js';
import { onDataClick } from '../ui/dom.js';
import { buildHandListFrame, renderHandListPage } from '../ui/hand-list-view.js';

const SECTION_ID = 'screen-hands';
const SECTION_CLASS = 'screen screen-hands';
/** The space above the row of a new missed hand: about five rows, as the draft P09-L shows. */
const FOCUS_MARGIN_PX = 230;

/** The controls of P09 and their transitions. Each gets the state after the tap and the time of the tap. */
const CONTROLS = Object.freeze({
  filter: openTagFilter,
  'all-hands': showAllHands,
  'add-past-hand': openAddPastHand,
  'complete-not-recorded': showNotRecordedHands,
  'after-hand': openAfterHandList,
  'insert-and-write': insertAndWrite,
  'panel-close': closeHandListPanel,
});

export const P09_PAGE = Object.freeze({
  id: PAGE_ID.HAND_LIST,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    buildHandListFrame(section);
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'segment', context.safely((segment) => tap(context, (state) => selectHandListSegment(state, segment))));
    onDataClick(section, 'tag', context.safely((tagId) => tap(context, (state) => toggleFilterTag(state, tagId))));
    onDataClick(section, 'afterHand', context.safely((recordId) => tap(context, (state) => selectAfterHand(state, Number(recordId)))));
    onDataClick(section, 'record', context.safely((recordId) => tap(context, (state) => openRecord(state, Number(recordId)))));
    bindLayer(context, section);
  },

  render(context, { isEntering }) {
    const state = context.getState();
    const tournament = state.data ? state.data.tournament : null;
    if (!tournament) {
      return;
    }
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const list = section.querySelector('#hands-list');
    const scrollTop = list.scrollTop;
    const model = buildHandListModel(tournament, state.handList);
    renderHandListPage(section, model);
    // Different rows start at the top. Not data-segment: that attribute marks the segment controls.
    const shownRows = [model.list, model.segment, model.filter?.text].join();
    const hasNewRows = isEntering || list.dataset.shownRows !== shownRows;
    list.dataset.shownRows = shownRows;
    list.scrollTop = hasNewRows ? scrollTargetOf(list, model.focusRecordId) : scrollTop;
  },

  /** The transition of the back control: a panel and the list "Not recorded" close first. */
  back: leaveHandList,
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

/** A row of the history opens P08. A row of the list "Not recorded" opens P06 to complete the hand (M4-10-R14). */
function openRecord(state, recordId) {
  return handListViewOf(state.handList).list === HAND_LIST_KIND.NOT_RECORDED
    ? completeNotRecordedHand(state, recordId)
    : navigateTo(state, createRoute(PAGE_ID.HAND_DETAIL, recordId));
}

/** A tap on the dark page above a panel closes it, as "Done" and "Cancel" do. */
function bindLayer(context, section) {
  const layer = section.querySelector('#hands-layer');
  layer.addEventListener('click', context.safely((event) => {
    if (event.target === layer) {
      tap(context, closeHandListPanel);
    }
  }));
}

/** After the insert of a missed hand, the list shows the new row (draft P09-L). Else the list starts at the top. */
function scrollTargetOf(list, focusRecordId) {
  if (focusRecordId === null) {
    return 0;
  }
  const row = list.querySelector(`[data-record="${focusRecordId}"]`);
  // The list is the offset parent of the rows (position: relative in the styles).
  return row ? Math.max(row.offsetTop - FOCUS_MARGIN_PX, 0) : 0;
}
