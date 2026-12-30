/**
 * The missing items of a hand and the three requests "AI review", "Send to friend", and "Share outside" of P08. All
 * functions are pure: each takes the state of the prototype and returns a new state.
 *
 * A request for a hand with a missing item opens the pop-up "Missing information" first (L6). The App never opens it at a
 * save. After the player adds the last item, the App closes the pop-up and continues with the request. The AI review needs
 * the items; a share can continue without them ("Share anyway").
 *
 * Sources: "Poker PRD Part 2", M4-10-R6, R8, and "Poker PRD Part 3", M6-01-R8, R9, R12, R20, R23 to R25, M7-03-R10, R11, R16.
 */
import { APP_EVENT, createAppEvent } from './app-events.js';
import { goBack, navigateTo, reportEvent } from './app-state.js';
import { outcomeChoiceText } from './hand-detail-labels.js';
import { changeRecordInPlace, closePanel } from './hand-detail-state.js';
import { detailViewFor, PANEL_KIND, REVIEW_TARGET } from './hand-detail-view.js';
import { isHandEnded } from './hand-ended.js';
import { isShareableRecord } from './hand-card.js';
import { MISSING_ITEM, OUTCOME, standardRecordOf, withOpponentToggled, withResult } from './hand-record.js';
import { handNumberOf } from './hand-numbers.js';
import { handReviewOf, needsNewRequest } from './hand-review.js';
import { openHandReview, requestNewHandReview } from './hand-review-state.js';
import { knownMissingItemsOf, opponentPositions } from './missing-information.js';
import { createRoute, currentRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { SHARE_CHANNEL, shareRouteParam } from './share-route.js';
import { findRecord } from './tournament.js';

// ---- Missing items ---------------------------------------------------------

/**
 * "+ Add", or a tap on a value that the player added: shows the values in place. A second tap hides them (M4-10-R6).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} item - a MISSING_ITEM value
 * @returns {object} the new state
 */
export function toggleMissingItem(state, recordId, item) {
  if (!Object.values(MISSING_ITEM).includes(item)) {
    return state;
  }
  const view = detailViewFor(state.handDetail, recordId);
  return { ...state, handDetail: { ...view, openItem: view.openItem === item ? null : item } };
}

/**
 * Adds an opponent that is still in the hand, or removes the opponent. The App saves at once.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} position - the name of a position key, for example "BB"
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the position is not an opponent of the hand
 */
export function addOpponent(state, recordId, position, nowMs) {
  const located = locate(state, recordId);
  if (!located || !opponentPositions(located.record.context, located.tournament.playerCount).includes(position)) {
    return state;
  }
  const changed = changeRecordInPlace(state, recordId, (record) => withOpponentToggled(record, position));
  return continueRequest(withItemClosed(changed, recordId), recordId, nowMs);
}

/**
 * Saves a value of the result in place (M4-10-A4), and reports the event RESULT_ADDED. The event ends the test task
 * "T10 in place". A Draft with no more missing items is no longer a Draft (M4-10-R8).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} outcome - an OUTCOME value
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the value is not known
 */
export function addResult(state, recordId, outcome, nowMs) {
  if (!locate(state, recordId) || !Object.values(OUTCOME).includes(outcome)) {
    return state;
  }
  const changed = changeRecordInPlace(state, recordId, (record) => withResult(record, outcome));
  const text = `Hand ${handNumberOf(changed.data.tournament, recordId)}: ${outcomeChoiceText(outcome)}`;
  const reported = reportEvent(changed, createAppEvent(APP_EVENT.RESULT_ADDED, { recordId, outcome, text }), nowMs);
  return continueRequest(withItemClosed(reported, recordId), recordId, nowMs);
}

// ---- The three requests ----------------------------------------------------

/**
 * "AI review", "Send to friend", or "Share outside". A hand with a missing item opens the pop-up. A review that waits or is
 * ready opens P11 at once (M6-01-R9, R23). Before the parse, the App does not know the missing items: no pop-up (P3-Q50).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {string} target - a REVIEW_TARGET value
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the request is not available for the hand
 */
export function requestReview(state, recordId, target, nowMs) {
  const located = locate(state, recordId);
  if (!located || !Object.values(REVIEW_TARGET).includes(target) || !isAvailable(located, target)) {
    return state;
  }
  const isReview = target === REVIEW_TARGET.AI_REVIEW;
  const hasReview = isReview && !needsNewRequest(handReviewOf(located.tournament, recordId));
  if (hasReview || knownMissingItemsOf(located.record).length === 0) {
    return openTarget(state, recordId, target, nowMs);
  }
  const view = detailViewFor(state.handDetail, recordId);
  return { ...state, handDetail: { ...view, panel: { kind: PANEL_KIND.MISSING, target }, openItem: null } };
}

/**
 * "Share anyway" of the pop-up: P15 opens, and the card shows the missing items as "Unknown" (M7-03-R16).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state; the same state if the pop-up of a share does not show
 */
export function shareAnyway(state, recordId, nowMs) {
  const target = popUpTargetOf(state, recordId);
  return target === null || target === REVIEW_TARGET.AI_REVIEW ? state : openTarget(state, recordId, target, nowMs);
}

/**
 * "Cancel" of the pop-up, a tap outside it, or the back control: the player stays on the page. For the AI review, the
 * player left the task T12. For a share, the player left the task T14 or T15 (Part 3, section 5.2, usage data).
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function cancelRequest(state, recordId, nowMs) {
  const target = popUpTargetOf(state, recordId);
  const closed = closePanel(state, recordId);
  if (target === null) {
    return closed;
  }
  const type = target === REVIEW_TARGET.AI_REVIEW ? APP_EVENT.AI_REVIEW_LEFT : APP_EVENT.SHARE_PAGE_LEFT;
  return reportEvent(closed, createAppEvent(type, { recordId, text: '' }), nowMs);
}

/**
 * The back control of P08, also that of the phone. It closes an open pop-up, dialog, or panel first, as "Cancel" does: the
 * player stays on P08 (M7-03-R16). Else the App goes back to the page before P08.
 * @param {object} state - the state
 * @param {number} recordId - the internal number of the hand
 * @param {number} nowMs - the time of the tap
 * @returns {object} the new state
 */
export function leaveHandDetail(state, recordId, nowMs) {
  return detailViewFor(state.handDetail, recordId).panel ? cancelRequest(state, recordId, nowMs) : goBack(state);
}

// ---- Helpers ---------------------------------------------------------------

/**
 * After the last missing item, the App continues with the request of the player: it closes the pop-up and opens P11 or P15.
 * On P11 (P11-O), it starts the review.
 */
function continueRequest(state, recordId, nowMs) {
  if (knownMissingItemsOf(locate(state, recordId).record).length > 0) {
    return state;
  }
  if (currentRoute(state.trail).page === PAGE_ID.AI_HAND_REVIEW) {
    return requestNewHandReview(state, recordId, nowMs);
  }
  const target = popUpTargetOf(state, recordId);
  return target === null ? state : openTarget(state, recordId, target, nowMs);
}

/** P11 starts the review of the hand (M6-01-R9). Each of the two shares opens its own page of P15 (O18). */
function openTarget(state, recordId, target, nowMs) {
  const closed = closePanel(state, recordId);
  if (target === REVIEW_TARGET.AI_REVIEW) {
    return openHandReview(closed, recordId, nowMs);
  }
  const channel = target === REVIEW_TARGET.SHARE_OUTSIDE ? SHARE_CHANNEL.OUTSIDE : SHARE_CHANNEL.FRIEND;
  return navigateTo(closed, createRoute(PAGE_ID.HAND_CARD_SHARE, shareRouteParam(recordId, channel)));
}

/** The conditions of the three controls of P08 (hand-detail-model.js, buildButtons). */
function isAvailable({ record, tournament }, target) {
  if (!isHandEnded(record, tournament)) {
    return false;
  }
  if (target !== REVIEW_TARGET.AI_REVIEW) {
    return isShareableRecord(record);
  }
  return !record.isParseFailed && standardRecordOf(record)?.isHeroIn !== false;
}

function popUpTargetOf(state, recordId) {
  const { panel } = detailViewFor(state.handDetail, recordId);
  return panel && panel.kind === PANEL_KIND.MISSING ? panel.target : null;
}

function withItemClosed(state, recordId) {
  return { ...state, handDetail: { ...detailViewFor(state.handDetail, recordId), openItem: null } };
}

function locate(state, recordId) {
  const tournament = state.data ? state.data.tournament : null;
  const record = tournament ? findRecord(tournament, recordId) : null;
  return record ? { tournament, record } : null;
}
