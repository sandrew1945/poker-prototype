/**
 * The page P18 (Tournament review) of "Poker PRD Part 3" (M6-04): the data of
 * the full ended tournament, the AI summary after "Generate review", the saved
 * stage reviews, and the key hands. The route has the ID of the tournament, for
 * example "#/P18/tournament-2026-11-28". A saved stage review has the route of
 * P18-J, for example "#/P18/tournament-2026-11-28__review-1". P18 is a page
 * after the tournament: it has no status bar (M6-04-R12).
 */
import { readCondition, registerTap } from '../app-state.js';
import { CONDITION_ID, NETWORK } from '../conditions.js';
import { PAGE_ID } from '../page-map.js';
import { POST_RESULT_KIND } from '../post-tournament-ai.js';
import { endedTournamentOf, readPostTournamentParam } from '../post-tournament-route.js';
import {
  leaveTournamentReview, openPostKeyHand, openResultCard, openSavedStageReview, ratePostTournamentResult, requestTournamentSummary,
} from '../post-tournament-state.js';
import { buildSavedStageReviewModel, buildTournamentReviewModel, REVIEW_SCROLL } from '../tournament-review-model.js';
import { onDataClick } from '../ui/dom.js';
import { scrollToPart, scrollTopOf, setScrollTop } from '../ui/post-tournament-view.js';
import {
  buildTournamentReviewFrame, renderSavedStageReview, renderTournamentReviewPage, REVIEW_PART_ID,
} from '../ui/tournament-review-view.js';

const SECTION_ID = 'screen-tournament-review';
const SECTION_CLASS = 'screen screen-post';

/** The parts of the page that a scroll can show at the top (see REVIEW_SCROLL). */
const SCROLL_PARTS = Object.freeze({ [REVIEW_SCROLL.CLOCK_SYNC]: REVIEW_PART_ID.CLOCK_SYNC, [REVIEW_SCROLL.AI]: REVIEW_PART_ID.AI });

/** The controls of P18 and their transitions. Each gets the state after the tap and the time of the tap. */
const CONTROLS = Object.freeze({
  generate: requestTournamentSummary,
  retry: requestTournamentSummary,
  regenerate: requestTournamentSummary,
  'result-card': (state) => openResultCard(state),
});

export const P18_PAGE = Object.freeze({
  id: PAGE_ID.TOURNAMENT_REVIEW,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    buildTournamentReviewFrame(section);
    const onTap = (transition) => context.safely((value) => tap(context, (state) => transition(state, value)));
    onDataClick(section, 'control', context.safely((control) => tapControl(context, control)));
    onDataClick(section, 'keyHand', onTap((state, handNumber) => openPostKeyHand(state, Number(handNumber))));
    onDataClick(section, 'stageReview', onTap(openSavedStageReview));
    onDataClick(section, 'rating', onTap((state, rating) => ratePostTournamentResult(state, POST_RESULT_KIND.SUMMARY, rating)));
  },

  render(context, { route, isEntering }) {
    const state = context.getState();
    const { tournamentId, reviewId } = readPostTournamentParam(route.param);
    const tournament = endedTournamentOf(state.data, tournamentId);
    if (!tournament) {
      return;
    }
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const scrollTop = scrollTopOf(section, REVIEW_PART_ID.BODY);
    if (reviewId) {
      const saved = buildSavedStageReviewModel({ tournament, reviewId });
      if (saved) {
        renderSavedStageReview(section, saved);
        setScrollTop(section, REVIEW_PART_ID.BODY, isEntering ? 0 : scrollTop);
      }
      section.dataset.aiKind = '';
      return;
    }
    const model = buildTournamentReviewModel({ tournament, isNetworkOn: readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON });
    const previousKind = section.dataset.aiKind;
    renderTournamentReviewPage(section, model);
    section.dataset.aiKind = model.ai.kind;
    placeScroll(section, { model, state, isEntering, scrollTop, previousKind });
  },

  /** The back control and the back control of the browser (post-tournament-state.js). */
  back(state, nowMs) {
    return leaveTournamentReview(state, nowMs);
  },
});

/**
 * The scroll of the page: a listed state can show the lower part (P18-C). When the page opens with a request or a
 * result, it shows the AI part (P18-B, P18-D to P18-G, P18-I). After "Generate review", the page shows the wait.
 */
function placeScroll(section, { model, state, isEntering, scrollTop, previousKind }) {
  if (isEntering) {
    const listed = state.postView ? state.postView.scrollTo : null;
    const target = listed ?? model.scrollTo;
    if (target && SCROLL_PARTS[target]) {
      scrollToPart(section, REVIEW_PART_ID.BODY, SCROLL_PARTS[target]);
    } else {
      setScrollTop(section, REVIEW_PART_ID.BODY, 0);
    }
    return;
  }
  setScrollTop(section, REVIEW_PART_ID.BODY, scrollTop);
  if (previousKind !== model.ai.kind && model.scrollTo && SCROLL_PARTS[model.scrollTo]) {
    scrollToPart(section, REVIEW_PART_ID.BODY, SCROLL_PARTS[model.scrollTo]);
  }
}

function tapControl(context, control) {
  if (control === 'review-back') {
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
  const state = registerTap(context.getState(), nowMs);
  context.commit(transition(state, nowMs));
}
