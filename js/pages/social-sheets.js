/**
 * The controls of the panels and the dialogs that the pages P13 (Friends) and
 * P14 (Chat) share (ui/social-sheets-view.js): the menu of a person, the
 * block, the report, and "Report received". Each tap is a user action.
 */
import { registerTap } from '../app-state.js';
import {
  blockAfterReport, closeSocialSheet, confirmBlock, openBlockConfirm, openPersonReport, selectReportReason, submitReport,
  toggleMute,
} from '../social-state.js';
import { onDataClick } from '../ui/dom.js';
import { REPORT_DETAILS_ID, SHEET_CONTROL } from '../ui/social-sheets-view.js';

/** The transitions of the shared controls. Each gets the state after the tap and the time of the tap. */
const SHEET_TRANSITIONS = Object.freeze({
  [SHEET_CONTROL.CLOSE]: (state) => closeSocialSheet(state),
  [SHEET_CONTROL.MENU_BLOCK]: (state) => openBlockConfirm(state),
  [SHEET_CONTROL.MENU_REPORT]: (state) => openPersonReport(state),
  [SHEET_CONTROL.MENU_MUTE]: (state) => toggleMute(state),
  [SHEET_CONTROL.CONFIRM_BLOCK]: (state) => confirmBlock(state),
  [SHEET_CONTROL.REPORT_SEND]: (state, nowMs) => submitReport(state, readReportDetails(), nowMs),
  [SHEET_CONTROL.REPORT_BLOCK]: (state) => blockAfterReport(state),
  // The prototype sends nothing: a target of the example of the share sheet closes it.
  [SHEET_CONTROL.SHARE_TARGET]: (state) => closeSocialSheet(state),
});

/**
 * Gives the transition of a shared control.
 * @param {string} control - the value of data-control
 * @returns {((state: object, nowMs: number) => object) | null} the transition, or null for a control of the page
 */
export function sheetTransitionOf(control) {
  return SHEET_TRANSITIONS[control] ?? null;
}

/**
 * Connects the reasons of a report and the dark page around a panel. A tap on the dark page closes the panel, as
 * the close control does.
 * @param {object} context - the context of the shell
 * @param {HTMLElement} section - the section of the page
 */
export function bindSocialSheets(context, section) {
  onDataClick(section, 'reason', context.safely((reason) => tapSheet(context, (state) => selectReportReason(state, reason, readReportDetails()))));
  section.addEventListener(
    'click',
    context.safely((event) => {
      if (event.target.classList && event.target.classList.contains('social-layer')) {
        tapSheet(context, closeSocialSheet);
      }
    }),
  );
}

/**
 * Runs a transition after the tap counts as a user action.
 * @param {object} context - the context of the shell
 * @param {(state: object, nowMs: number) => object} transition - the transition
 */
export function tapSheet(context, transition) {
  const nowMs = context.now();
  context.commit(transition(registerTap(context.getState(), nowMs), nowMs));
}

/** The typed details of a report. The text is not trusted (friends.js cuts it at the limit). */
function readReportDetails() {
  const box = document.getElementById(REPORT_DETAILS_ID);
  return box instanceof HTMLTextAreaElement ? box.value : '';
}
