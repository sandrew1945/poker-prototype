/**
 * The page P19 (Result card) of "Poker PRD Part 3" (M6-05, M6-07): the result
 * card of the ended tournament, the post-tournament message after "Generate
 * message", and the key "Tournament review". The player can change the text of
 * the message, copy it, and generate it again. The page opens by itself after
 * the end panel of P03 (M6-05-R1). The route has the ID of the
 * tournament, for example "#/P19/tournament-2026-11-28". P19 is a page after
 * the tournament: it has no status bar and no share control (M6-05-R7, R8).
 */
import { readCondition, registerTap } from '../app-state.js';
import { CONDITION_ID, NETWORK } from '../conditions.js';
import { PAGE_ID } from '../page-map.js';
import { POST_RESULT_KIND } from '../post-tournament-ai.js';
import { endedTournamentOf, readPostTournamentParam } from '../post-tournament-route.js';
import { POST_AI_KIND } from '../post-tournament-model.js';
import {
  cancelReplace, editMessageText, generateMessageAgain, leaveResultCard, openPostKeyHand, openTournamentReview,
  ratePostTournamentResult, reportMessageCopy, requestPostMessage,
} from '../post-tournament-state.js';
import { buildResultCardModel } from '../result-card-model.js';
import { copyText } from '../ui/clipboard.js';
import { onDataClick } from '../ui/dom.js';
import { scrollToPart, scrollTopOf, setScrollTop } from '../ui/post-tournament-view.js';
import {
  buildResultCardFrame, CARD_PART_ID, readMessageText, renderResultCardPage, updateMessageInPlace,
} from '../ui/result-card-view.js';

const SECTION_ID = 'screen-result-card';
const SECTION_CLASS = 'screen screen-post';

/** The controls of P19 and their transitions. Each gets the state after the tap and the time of the tap. */
const CONTROLS = Object.freeze({
  generate: requestPostMessage,
  retry: requestPostMessage,
  'generate-again': generateMessageAgain,
  replace: requestPostMessage,
  'replace-cancel': (state) => cancelReplace(state),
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
    onDataClick(section, 'keyHand', onTap((state, recordId) => openPostKeyHand(state, Number(recordId))));
    onDataClick(section, 'rating', onTap((state, rating) => ratePostTournamentResult(state, POST_RESULT_KIND.MESSAGE, rating)));
    section.addEventListener('input', context.safely((event) => keepMessageText(context, event.target)));
  },

  render(context, { route, isEntering }) {
    const state = context.getState();
    const tournament = endedTournamentOf(state.data, readPostTournamentParam(route.param).tournamentId);
    if (!tournament) {
      return;
    }
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const scrollTop = scrollTopOf(section, CARD_PART_ID.BODY);
    const isNetworkOn = readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON;
    const model = buildResultCardModel({ tournament, isNetworkOn, view: state.postView });
    const layoutKey = layoutKeyOf(model);
    if (!isEntering && section.dataset.layoutKey === layoutKey) {
      if (model.message.kind === POST_AI_KIND.RESULT) {
        updateMessageInPlace(section, model.message);
      }
      return;
    }
    section.dataset.layoutKey = layoutKey;
    const previousKind = section.dataset.aiKind;
    renderResultCardPage(section, model);
    section.dataset.aiKind = model.message.kind;
    // With a request or a message, the page shows the lower part of the card and the message (P19-K to P19-O,
    // P19-Q, P19-R). After "Generate message", the page shows the wait.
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

/** The parts of the model that need a new layout: all but the text of the message and the result of "Copy". */
function layoutKeyOf(model) {
  return JSON.stringify({ ...model, message: { ...model.message, text: null, copy: null } });
}

/** Each change in the text box is saved at once (M6-07-R11). */
function keepMessageText(context, target) {
  if (target.id === CARD_PART_ID.MESSAGE_TEXT) {
    context.commit(editMessageText(context.getState(), target.value, context.now()));
  }
}

/** "Copy" copies only the text of the box to the clipboard of the phone (M6-07-R12). The App sends nothing. */
async function copyMessage(context) {
  const nowMs = context.now();
  context.commit(registerTap(context.getState(), nowMs));
  const route = context.getState().trail.at(-1);
  const isCopied = await copyText(readMessageText(context.ensureSection(SECTION_ID, SECTION_CLASS)));
  // The player can leave the page before the phone gives its answer.
  if (context.getState().trail.at(-1) === route) {
    context.commit(reportMessageCopy(context.getState(), isCopied));
  }
}

function tapControl(context, control) {
  if (control === 'card-back') {
    context.goBackFromPage();
    return;
  }
  if (control === 'copy') {
    copyMessage(context);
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
