/**
 * The page P12 (Stage review): the drafts P12-stage-review-v2-1 to -4 of
 * "Poker PRD Part 3", section 5.3. The route "#/P12" shows the stage that the
 * player selected. The route "#/P12/review-1" shows an earlier review as a
 * page that the player cannot change (P12-K).
 *
 * Entries: "Stage review" on P06 and in the bar of the break (SB-6)
 * (M6-02-R1). The data show at once. The AI part shows "Not made yet" with
 * "Generate review" until the player asks (M6-02-R12). A key hand opens P08,
 * "Record chips" opens P10, "Complete · 3" opens the segment "To complete" of
 * P09, and "Back to main screen" opens P06.
 *
 * Each tap on a control is a user action.
 */
import { readCondition, registerTap } from '../app-state.js';
import { CONDITION_ID, NETWORK } from '../conditions.js';
import { PAGE_ID } from '../page-map.js';
import { activeTournament } from '../situations.js';
import { STAGE_KIND } from '../stage-data.js';
import { buildSavedReviewModel, buildStageReviewModel } from '../stage-review-model.js';
import {
  backToMainFromStage, closeStageSheet, completeFromStage, leaveStageReview, openKeyHand, openSavedReview, rateStage,
  recordChipsFromStage, requestStageReview, selectStage, selectStageSegment,
} from '../stage-review-state.js';
import { stageViewOf } from '../stage-view.js';
import { onDataClick } from '../ui/dom.js';
import { buildStageReviewFrame, renderStageReviewPage } from '../ui/stage-review-view.js';

const SECTION_ID = 'screen-stage';
const SECTION_CLASS = 'screen screen-stage';

/** The controls of P12 and their transitions. Each gets the state after the tap and the time of the tap. */
const CONTROLS = Object.freeze({
  'stage-back': (state, nowMs) => leaveStageReview(state, nowMs),
  generate: requestStageReview,
  regenerate: requestStageReview,
  retry: requestStageReview,
  'record-chips': (state) => recordChipsFromStage(state),
  complete: (state) => completeFromStage(state),
  'back-to-main': backToMainFromStage,
  'sheet-close': (state) => closeStageSheet(state),
});

export const P12_PAGE = Object.freeze({
  id: PAGE_ID.STAGE_REVIEW,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    buildStageReviewFrame(section);
    const onTap = (transition) => context.safely((value, target) => tap(context, (state) => transition(state, value, target)));
    onDataClick(section, 'control', context.safely((control) => tapControl(context, control)));
    onDataClick(section, 'segment', onTap(selectStageSegment));
    onDataClick(section, 'stageLevel', onTap((state, levelId) => selectStage(state, { kind: STAGE_KIND.LEVEL, levelId })));
    onDataClick(section, 'stageNode', onTap((state, kind) => selectStage(state, { kind, levelId: null })));
    onDataClick(section, 'keyHand', onTap((state, handNumber) => openKeyHand(state, Number(handNumber))));
    onDataClick(section, 'review', onTap(openSavedReview));
    onDataClick(section, 'rating', onTap((state, rating, target) => rateStage(state, reviewIdOf(target), rating)));
    bindLayer(context, section);
  },

  render(context, { route, isEntering }) {
    const state = context.getState();
    const tournament = state.data ? state.data.tournament : null;
    if (!tournament) {
      return;
    }
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const canOpenMainScreen = activeTournament(state.data) !== null;
    const model =
      route.param === null
        ? buildStageReviewModel({
            tournament,
            view: stageViewOf(state.stageView),
            outcome: readCondition(state, CONDITION_ID.AI_RESULT),
            isNetworkOn: readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON,
            canOpenMainScreen,
          })
        : buildSavedReviewModel({ tournament, reviewId: route.param, canOpenMainScreen });
    if (!model) {
      return;
    }
    const body = section.querySelector('#stage-body');
    const scrollTop = body.scrollTop;
    renderStageReviewPage(section, model);
    body.scrollTop = isEntering ? 0 : scrollTop;
  },
});

function tapControl(context, control) {
  const transition = CONTROLS[control];
  if (transition) {
    tap(context, transition);
  }
}

/** Runs a transition after the tap counts as a user action. */
function tap(context, transition) {
  const nowMs = context.now();
  const state = registerTap(context.getState(), nowMs);
  context.commit(transition(state, nowMs));
}

/** A tap on the dark page outside the sheet closes it, as the close control does. */
function bindLayer(context, section) {
  const layer = section.querySelector('#stage-layer');
  layer.addEventListener(
    'click',
    context.safely((event) => {
      if (event.target === layer) {
        tap(context, closeStageSheet);
      }
    }),
  );
}

function reviewIdOf(target) {
  const holder = target.closest('[data-review-id]');
  return holder ? holder.dataset.reviewId : '';
}

