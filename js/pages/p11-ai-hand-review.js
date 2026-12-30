/**
 * The page P11 (AI hand review): the drafts P11-ai-hand-review-v2-1 to -6 of
 * "Poker PRD Part 3", section 5.3. The route has the internal number of the hand, for
 * example "#/P11/19".
 *
 * Entry: "AI review" on P08 (M6-01-R1). The pop-up "Missing information"
 * (P11-L) shows on P08. If only the parse shows that items are missing, this
 * page lists them (P11-O). The review waits on each page; the result is
 * ready when the player comes back (M6-01-R10). "Back to quick input" opens
 * P06, and "Back to hand" opens P08 (M6-01-R17). "Complete" of "Not enough
 * data" opens P06 with the text of the hand (M6-01-R8).
 *
 * Each tap on a control is a user action.
 */
import { registerTap } from '../app-state.js';
import { detailViewFor } from '../hand-detail-view.js';
import { addOpponent, addResult, toggleMissingItem } from '../hand-request-state.js';
import { handReviewOf } from '../hand-review.js';
import { buildHandReviewModel } from '../hand-review-model.js';
import {
  backToHand, backToMainFromReview, cancelReviewItems, completeFromReview, leaveHandReview, rateReviewOfHand,
  requestNewHandReview,
} from '../hand-review-state.js';
import { currentRoute } from '../navigation.js';
import { PAGE_ID } from '../page-map.js';
import { activeTournament } from '../situations.js';
import { findRecord } from '../tournament.js';
import { onDataClick } from '../ui/dom.js';
import { buildHandReviewFrame, renderHandReviewPage } from '../ui/hand-review-view.js';

const SECTION_ID = 'screen-review';
const SECTION_CLASS = 'screen screen-review';

/** The controls of P11 and their transitions. Each gets the state after the tap, the internal number of the hand, and the time. */
const CONTROLS = Object.freeze({
  'review-back': (state, recordId, nowMs) => leaveHandReview(state, nowMs),
  retry: requestNewHandReview,
  'review-again': requestNewHandReview,
  'missing-cancel': cancelReviewItems,
  'back-to-hand': backToHand,
  'back-to-main': backToMainFromReview,
});

export const P11_PAGE = Object.freeze({
  id: PAGE_ID.AI_HAND_REVIEW,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    buildHandReviewFrame(section);
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(
      section,
      'rating',
      context.safely((rating) => tap(context, (state, recordId) => rateReviewOfHand(state, recordId, rating))),
    );
    onDataClick(section, 'missing', context.safely((item) =>
      tap(context, (state, recordId) => toggleMissingItem(state, recordId, item))));
    onDataClick(section, 'opponent', context.safely((position) =>
      tap(context, (state, recordId, nowMs) => addOpponent(state, recordId, position, nowMs))));
    onDataClick(section, 'outcome', context.safely((outcome) =>
      tap(context, (state, recordId, nowMs) => addResult(state, recordId, outcome, nowMs))));
  },

  render(context, { route }) {
    const state = context.getState();
    const recordId = Number(route.param);
    const tournament = state.data ? state.data.tournament : null;
    const record = tournament ? findRecord(tournament, recordId) : null;
    if (!record) {
      return;
    }
    const model = buildHandReviewModel({
      record,
      tournament,
      entry: handReviewOf(tournament, recordId),
      canOpenMainScreen: activeTournament(state.data) !== null,
      openItem: detailViewFor(state.handDetail, recordId).openItem,
    });
    renderHandReviewPage(context.ensureSection(SECTION_ID, SECTION_CLASS), model);
  },
});

function handleControl(context, control) {
  if (control === 'complete') {
    openInput(context);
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
  const state = registerTap(context.getState(), nowMs);
  context.commit(transition(state, routeRecordId(state), nowMs));
}

/** "Complete" opens P06. After the end of the tournament, P06 cannot show (README, "Limits of P08"). */
function openInput(context) {
  const nowMs = context.now();
  const state = registerTap(context.getState(), nowMs);
  const opened = completeFromReview(state, routeRecordId(state));
  context.commit(opened);
  if (opened === state) {
    context.showNotInPrototype();
  }
}

function routeRecordId(state) {
  return Number(currentRoute(state.trail).param);
}
