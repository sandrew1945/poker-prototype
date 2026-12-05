/**
 * The page P19 (Result card) of "Poker PRD Part 3" (M6-05, M6-07): the result
 * card of the ended tournament, the post-tournament message after "Generate
 * message", and the key "Tournament review". The route has the ID of the
 * tournament, for example "#/P19/tournament-2026-11-28". P19 is a page after
 * the tournament: it has no status bar and no share control (M6-05-R7, R8).
 */
import { readCondition, registerTap } from '../app-state.js';
import { CONDITION_ID, NETWORK } from '../conditions.js';
import { PAGE_ID } from '../page-map.js';
import { POST_RESULT_KIND } from '../post-tournament-ai.js';
import { endedTournamentOf, readPostTournamentParam } from '../post-tournament-route.js';
import {
  leaveResultCard, openPostKeyHand, openTournamentReview, ratePostTournamentResult, requestPostMessage,
} from '../post-tournament-state.js';
import { buildResultCardModel } from '../result-card-model.js';
import { onDataClick } from '../ui/dom.js';
import { scrollToPart, scrollTopOf, setScrollTop } from '../ui/post-tournament-view.js';
import { buildResultCardFrame, CARD_PART_ID, renderResultCardPage } from '../ui/result-card-view.js';

const SECTION_ID = 'screen-result-card';
const SECTION_CLASS = 'screen screen-post';

/** The controls of P19 and their transitions. Each gets the state after the tap and the time of the tap. */
const CONTROLS = Object.freeze({
  generate: requestPostMessage,
  retry: requestPostMessage,
  regenerate: requestPostMessage,
  'tournament-review': (state) => openTournamentReview(state),
});

export const P19_PAGE = Object.freeze({
  id: PAGE_ID.RESULT_CARD,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    buildResultCardFrame(section);
    const onTap = (transition) => context.safely((value) => tap(context, (state) => transition(state, value)));
    onDataClick(section, 'control', context.safely((control) => tapControl(context, control)));
    onDataClick(section, 'keyHand', onTap((state, handNumber) => openPostKeyHand(state, Number(handNumber))));
    onDataClick(section, 'rating', onTap((state, rating) => ratePostTournamentResult(state, POST_RESULT_KIND.MESSAGE, rating)));
  },

  render(context, { route, isEntering }) {
    const state = context.getState();
    const tournament = endedTournamentOf(state.data, readPostTournamentParam(route.param).tournamentId);
    if (!tournament) {
      return;
    }
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const scrollTop = scrollTopOf(section, CARD_PART_ID.BODY);
    const model = buildResultCardModel({ tournament, isNetworkOn: readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON });
    const previousKind = section.dataset.aiKind;
    renderResultCardPage(section, model);
    section.dataset.aiKind = model.message.kind;
    // With a request or a message, the page shows the lower part of the card and the message (P19-B, P19-D to P19-G,
    // P19-I). After "Generate message", the page shows the wait.
    const isChanged = !isEntering && previousKind !== model.message.kind;
    if ((isEntering || isChanged) && model.scrollsToMessage) {
      scrollToPart(section, CARD_PART_ID.BODY, CARD_PART_ID.STAGES);
    } else {
      setScrollTop(section, CARD_PART_ID.BODY, isEntering ? 0 : scrollTop);
    }
  },

  /** The back control and the back control of the browser (post-tournament-state.js). */
  back(state, nowMs) {
    return leaveResultCard(state, nowMs);
  },
});

function tapControl(context, control) {
  if (control === 'card-back') {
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
