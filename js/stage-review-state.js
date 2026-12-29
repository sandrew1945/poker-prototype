/**
 * The state transitions of the page P12 (Stage review). All functions are
 * pure: each takes the state of the prototype and returns a new state. The
 * page code counts each tap as a user action before it calls them.
 *
 * Sources: "Poker PRD Part 3", M6-02-R2, R6, R12 to R19, M6-03-R9, the drafts
 * P12-stage-review-v2-1 to -4, and the interruption table of section 5.2
 * (T13): a player who leaves P12 before the AI part shows stops the test task.
 * During the wait, the player can record chips, complete hands, or open a key
 * hand: these entries do not stop the task (M6-02-R13, A9).
 */
import { isAiRequestPending } from './ai-request.js';
import { APP_EVENT, createAppEvent } from './app-events.js';
import { aiRequestInput, goBack, navigateTo, openHandList, reportEvent, returnToLiveMain } from './app-state.js';
import { HAND_LIST_SEGMENT } from './hand-list-model.js';
import { createRoute, currentRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { STAGE_KIND } from './stage-data.js';
import { DEFAULT_STAGE_SELECTION, rateStageReview, stageFocus, stageRequestFor, startStageReview } from './stage-review.js';
import { isSelectionAvailable, STAGE_SEGMENT } from './stage-review-model.js';
import { stageViewOf } from './stage-view.js';
import { findRecord } from './tournament.js';

/**
 * A tap on a part of the stage control: "Since last review" or "Tournament so far" selects the stage (one tap,
 * M6-02-R2). "Other stage" opens or closes the sheet "Select a stage" (M6-02-R18).
 * @param {object} state - the state
 * @param {string} segment - a STAGE_SEGMENT value
 * @returns {object} the new state
 */
export function selectStageSegment(state, segment) {
  const view = stageViewOf(state.stageView);
  if (segment === STAGE_SEGMENT.OTHER) {
    return { ...state, stageView: { ...view, isSheetOpen: !view.isSheetOpen } };
  }
  const kind = segment === STAGE_SEGMENT.TOURNAMENT_SO_FAR ? STAGE_KIND.TOURNAMENT_SO_FAR : STAGE_KIND.SINCE_LAST_REVIEW;
  return selectStage(state, { kind, levelId: null });
}

/**
 * A tap on an option of the sheet: one Level, or a node (M6-02-R18). The sheet closes.
 * @param {object} state - the state
 * @param {{ kind: string, levelId?: string | null }} selection - the option
 * @returns {object} the new state; the same state if the stage is not available now
 */
export function selectStage(state, selection) {
  const tournament = state.data.tournament;
  const normalized = { kind: selection.kind, levelId: selection.kind === STAGE_KIND.LEVEL ? selection.levelId : null };
  if (!tournament || !isSelectionAvailable(tournament, normalized)) {
    return state;
  }
  return { ...state, stageView: { selection: normalized, isSheetOpen: false } };
}

/**
 * Closes the sheet: the close control, or a tap on the dark page.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeStageSheet(state) {
  return { ...state, stageView: { ...stageViewOf(state.stageView), isSheetOpen: false } };
}

/**
 * "Generate review", "Regenerate", or "Retry" (M6-02-R12, R14, R19): a request for the stage of the page. The
 * AI summary and the advice come together; the player waits one time (M6-03-R1).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function requestStageReview(state, nowMs) {
  const { tournament } = state.data;
  const focus = focusOf(state);
  return { ...state, data: { ...state.data, tournament: startStageReview(tournament, focus.stage, aiRequestInput(state, nowMs)) } };
}

/**
 * "Useful" or "Not useful" of a saved review (M6-02-R16). The player can change the rating.
 * @param {object} state - the state
 * @param {string} reviewId - the ID of the review
 * @param {string} rating - a RATING value
 * @returns {object} the new state
 */
export function rateStage(state, reviewId, rating) {
  return { ...state, data: { ...state.data, tournament: rateStageReview(state.data.tournament, reviewId, rating) } };
}

/**
 * "View" of an earlier review (M6-02-R15): the saved review as a page that the player cannot change (P12-K).
 * @param {object} state - the state
 * @param {string} reviewId - the ID of the review
 * @returns {object} the new state
 */
export function openSavedReview(state, reviewId) {
  return navigateTo(state, createRoute(PAGE_ID.STAGE_REVIEW, reviewId));
}

/**
 * A tap on a key hand: P08 of the hand (M6-02-R6, A5).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @returns {object} the new state; the same state if the record does not exist
 */
export function openKeyHand(state, recordId) {
  const { tournament } = state.data;
  return tournament && findRecord(tournament, recordId) ? navigateTo(state, createRoute(PAGE_ID.HAND_DETAIL, recordId)) : state;
}

/**
 * "Record chips": P10 (M6-02-R13, M6-03-R9).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function recordChipsFromStage(state) {
  return navigateTo(state, createRoute(PAGE_ID.CHIPS));
}

/**
 * "Complete · 3": the segment "To complete" of P09 (M6-02-R13).
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function completeFromStage(state) {
  return openHandList(state, HAND_LIST_SEGMENT.TO_COMPLETE);
}

/**
 * "Back to main screen" (Part 3, section 5.2): P06. The request continues.
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function backToMainFromStage(state, nowMs) {
  return reportLeft(state, returnToLiveMain(state), nowMs);
}

/**
 * The back control of P12. On an opened earlier review, it goes back to the stage of the page (P12-K).
 * @param {object} state - the state
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveStageReview(state, nowMs) {
  return reportLeft(state, goBack(state), nowMs);
}

function focusOf(state) {
  const { tournament } = state.data;
  return stageFocus(tournament, stageViewOf(state.stageView).selection) ?? stageFocus(tournament, DEFAULT_STAGE_SELECTION);
}

/** A player who leaves P12 while the AI part waits gives the event STAGE_REVIEW_LEFT (T13, abandon). */
function reportLeft(before, after, nowMs) {
  const { tournament } = before.data;
  // An opened earlier review (P12-K) goes back to the stage of the page: the player does not leave P12.
  if (after === before || !tournament || currentRoute(before.trail).param !== null) {
    return after;
  }
  const focus = focusOf(before);
  if (!isAiRequestPending(stageRequestFor(tournament, focus.stage))) {
    return after;
  }
  return reportEvent(after, createAppEvent(APP_EVENT.STAGE_REVIEW_LEFT, { stageKind: focus.stage.kind, text: '' }), nowMs);
}
