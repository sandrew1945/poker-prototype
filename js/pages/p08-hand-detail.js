/**
 * The page P08 (Hand detail): the drafts P08-hand-detail-v2-1 to -10 of "Poker
 * PRD Part 2", section 4.4. The route has the internal number of the hand, for example
 * "#/P08/19".
 *
 * Entries: "Check" on the last-hand strip of P06, and the
 * links of P09, P14, P18, and P19. "Complete" and "Edit text" open P06 with the text of the hand; "Save"
 * there goes back to P08. "AI review" opens P11 and starts the review of a
 * hand that has none; its key shows the state of the review (P11-J, P11-K).
 * "Send to friend" and "Share outside" open P15 (the card POKER-71 divides it).
 * A hand with missing items shows the pop-up "Missing information" first (P08-U,
 * P08-V). After a send or a system share, P15 goes back to P08 with
 * the result strip "Sent to Mika" and "Go to chat", or "Shared" (P15-N, P15-O).
 *
 * Each tap on a control is a user action. A typed value stays in its box until
 * the player taps "Done" or "Save".
 */
import { readTypedAmount } from '../amount.js';
import { readCondition, registerTap } from '../app-state.js';
import { CONDITION_ID, NETWORK } from '../conditions.js';
import { amountConversionText } from '../hand-detail-labels.js';
import { buildHandDetailModel } from '../hand-detail-model.js';
import { buildContextPositions, netConversionText, startChipsBigBlindsText } from '../hand-detail-panels.js';
import {
  closePanel, confirmDelete, enterDifferentValue, openContextPanel, openDeleteDialog, openField,
  openResultPanel, openTagPanel, retryParse, saveActionPanel, saveCardPanel, saveContextPanel, saveNet, saveResultPanel,
  selectReading, setContextPosition, setContextScope, setPanelActionType, setPanelAmountUnit, setPanelCardPart,
  setPanelOutcome, stopCompleting, toggleRecordTag,
} from '../hand-detail-state.js';
import { CONTEXT_TEXT_FIELDS, detailViewFor, PANEL_KIND, REVIEW_TARGET, SCROLL_TARGET } from '../hand-detail-view.js';
import {
  addOpponent, addResult, cancelRequest, leaveHandDetail, requestReview, shareAnyway, toggleMissingItem,
} from '../hand-request-state.js';
import { currentRoute } from '../navigation.js';
import { PAGE_ID } from '../page-map.js';
import { openRecordInput } from '../quick-input-state.js';
import { buildShareStripModel } from '../share-model.js';
import { goToChatFromStrip } from '../share-state.js';
import { findRecord } from '../tournament.js';
import { onDataClick } from '../ui/dom.js';
import { PANEL_INPUT_ID, renderDetailPanel, renderPositionKeys } from '../ui/detail-panels.js';
import { buildDetailFrame, NET_INPUT_ID, renderDetailPage } from '../ui/detail-view.js';
import { GO_TO_CHAT_CONTROL, renderShareStrip } from '../ui/share-strip-view.js';

const SECTION_ID = 'screen-detail';
const SECTION_CLASS = 'screen screen-detail';
const START_CHIPS_INPUT_ID = `${PANEL_INPUT_ID.CONTEXT_PREFIX}startChipsText`;
/** The space above the river when the page shows it first (P08-J to P08-N). */
const SCROLL_MARGIN_PX = 8;

/**
 * The controls of P08 and their transitions. Each gets the state after the tap, the internal number of the hand, and
 * the time of the tap.
 */
const CONTROLS = Object.freeze({
  tags: openTagPanel,
  'context-edit': openContextPanel,
  'stop-completing': stopCompleting,
  delete: openDeleteDialog,
  'ai-review': (state, recordId, nowMs) => requestReview(state, recordId, REVIEW_TARGET.AI_REVIEW, nowMs),
  'send-to-friend': (state, recordId, nowMs) => requestReview(state, recordId, REVIEW_TARGET.SEND_TO_FRIEND, nowMs),
  'share-outside': (state, recordId, nowMs) => requestReview(state, recordId, REVIEW_TARGET.SHARE_OUTSIDE, nowMs),
  'missing-cancel': cancelRequest,
  'share-anyway': shareAnyway,
  retry: retryParse,
  'net-save': (state, recordId) => saveNet(state, recordId, readValue(NET_INPUT_ID)),
  'result-edit': openResultPanel,
  'result-save': (state, recordId) => saveResultPanel(state, recordId, readValue(PANEL_INPUT_ID.NET)),
  'panel-close': closePanel,
  'readings-different': enterDifferentValue,
  'action-done': (state, recordId) => saveActionPanel(state, recordId, readValue(PANEL_INPUT_ID.AMOUNT)),
  'card-done': saveCardPanel,
  'context-save': (state, recordId) => saveContextPanel(state, recordId, readContextTexts()),
  'delete-confirm': confirmDelete,
  [GO_TO_CHAT_CONTROL]: goToChatFromStrip,
});

export const P08_PAGE = Object.freeze({
  id: PAGE_ID.HAND_DETAIL,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    buildDetailFrame(section);
    const onTap = (transition) => context.safely((value) => tap(context, (state, recordId) => transition(state, recordId, value)));
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'field', onTap(openField));
    onDataClick(section, 'missing', onTap(toggleMissingItem));
    // A value of a missing item saves at once. After the last item of the pop-up, the request continues.
    onDataClick(section, 'opponent', context.safely((position) =>
      tap(context, (state, recordId, nowMs) => addOpponent(state, recordId, position, nowMs))));
    onDataClick(section, 'outcome', context.safely((outcome) =>
      tap(context, (state, recordId, nowMs) => addResult(state, recordId, outcome, nowMs))));
    onDataClick(section, 'tag', onTap(toggleRecordTag));
    onDataClick(section, 'resultOption', onTap((state, recordId, outcome) =>
      setPanelOutcome(state, recordId, outcome, readValue(PANEL_INPUT_ID.NET))));
    onDataClick(section, 'reading', onTap((state, recordId, index) => selectReading(state, recordId, Number(index))));
    onDataClick(section, 'actionType', onTap((state, recordId, type) =>
      setPanelActionType(state, recordId, type, readValue(PANEL_INPUT_ID.AMOUNT))));
    onDataClick(section, 'unit', onTap((state, recordId, unit) =>
      setPanelAmountUnit(state, recordId, unit, readValue(PANEL_INPUT_ID.AMOUNT))));
    onDataClick(section, 'rank', onTap((state, recordId, rank) => setPanelCardPart(state, recordId, { rank })));
    onDataClick(section, 'suit', onTap((state, recordId, suit) => setPanelCardPart(state, recordId, { suit })));
    onDataClick(section, 'position', onTap((state, recordId, position) =>
      setContextPosition(state, recordId, position, readContextTexts())));
    onDataClick(section, 'scope', onTap((state, recordId, scope) =>
      setContextScope(state, recordId, scope === 'later', readContextTexts())));
    bindLayer(context, section);
    bindInputs(context, section);
  },

  render(context, { route, isEntering }) {
    const state = context.getState();
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const recordId = Number(route.param);
    const tournament = state.data ? state.data.tournament : null;
    const record = tournament ? findRecord(tournament, recordId) : null;
    if (!record) {
      return;
    }
    const view = detailViewFor(state.handDetail, recordId);
    const isNetworkOn = readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON;
    const model = buildHandDetailModel({ record, tournament, isNetworkOn, view });
    const body = section.querySelector('#detail-body');
    const scrollTop = body.scrollTop;
    renderDetailPage(section, model);
    renderShareStrip(section, buildShareStripModel(state.shareView ?? null, recordId));
    const bigBlind = record.context.blinds ? record.context.blinds.bigBlind : null;
    renderDetailPanel(section.querySelector('#detail-layer'), model.panel, { bigBlind });
    body.scrollTop = isEntering ? scrollTargetOf(body, view.scrollTo) : scrollTop;
    focusInput(view);
  },

  leave() {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  },

  /** The back control of the phone closes the open pop-up, dialog, or panel before it leaves the page (M7-03-R16). */
  back(state, nowMs) {
    return leaveHandDetail(state, routeRecordId(state), nowMs);
  },
});

/** Runs a transition after the tap counts as a user action. */
function tap(context, transition) {
  const nowMs = context.now();
  const state = registerTap(context.getState(), nowMs);
  context.commit(transition(state, routeRecordId(state), nowMs));
}

function handleControl(context, control) {
  if (control === 'detail-back') {
    context.goBackFromPage();
    return;
  }
  if (control === 'complete') {
    openInput(context);
    return;
  }
  const transition = CONTROLS[control];
  if (transition) {
    tap(context, transition);
  } else {
    tap(context, (state) => state);
    context.showNotInPrototype();
  }
}

/** "Complete" or "Edit text" opens P06 with the text of the hand. After the end of the tournament, P06 cannot show. */
function openInput(context) {
  const nowMs = context.now();
  const state = registerTap(context.getState(), nowMs);
  const opened = openRecordInput(state, routeRecordId(state));
  context.commit(opened);
  if (opened === state) {
    context.showNotInPrototype();
  }
}

/** A tap on the dark page outside a panel closes it, as "Cancel" does. This is also the rule of the pop-up (M7-03-R16). */
function bindLayer(context, section) {
  const layer = section.querySelector('#detail-layer');
  layer.addEventListener(
    'click',
    context.safely((event) => {
      if (event.target === layer) {
        tap(context, cancelRequest);
      }
    }),
  );
}

/**
 * The number of BB follows the typed number (P08-F, P08-X, P08-Z), and the positions follow the number of players (P08-X).
 * The key Enter saves the box.
 */
function bindInputs(context, section) {
  section.addEventListener(
    'input',
    context.safely((event) => {
      if (event.target.id === PANEL_INPUT_ID.AMOUNT) {
        updateConversion(event.target);
      } else {
        updatePanelConversions(context);
      }
    }),
  );
  section.addEventListener(
    'keydown',
    context.safely((event) => {
      if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) {
        return;
      }
      event.preventDefault();
      const control = enterControlOf(event.target);
      if (control) {
        handleControl(context, control);
      }
    }),
  );
}

function enterControlOf(input) {
  if (input.id === NET_INPUT_ID) {
    return 'net-save';
  }
  if (input.id === PANEL_INPUT_ID.AMOUNT) {
    return 'action-done';
  }
  if (input.id === PANEL_INPUT_ID.NET) {
    return 'result-save';
  }
  return input.id.startsWith(PANEL_INPUT_ID.CONTEXT_PREFIX) ? 'context-save' : null;
}

/**
 * The numbers of BB next to the start chips and the net result, and the positions of a new number of players. The page does
 * not commit a state here: a new panel between the touch and the click would lose the tap on "Save".
 */
function updatePanelConversions(context) {
  const state = context.getState();
  const { panel } = state.handDetail ?? {};
  if (!panel) {
    return;
  }
  const { tournament } = state.data;
  const record = findRecord(tournament, routeRecordId(state));
  if (panel.kind === PANEL_KIND.CONTEXT) {
    const texts = readContextTexts();
    document.getElementById(PANEL_INPUT_ID.START_CHIPS_BB).textContent = startChipsBigBlindsText(texts.startChipsText, texts.bigBlindText);
    renderPositionKeys(document.getElementById(PANEL_INPUT_ID.POSITIONS), buildContextPositions({ ...panel, ...texts }, record, tournament));
  } else if (panel.kind === PANEL_KIND.RESULT) {
    const bigBlind = record.context.blinds ? record.context.blinds.bigBlind : null;
    document.getElementById(PANEL_INPUT_ID.NET_CONVERSION).textContent = netConversionText(readValue(PANEL_INPUT_ID.NET), panel.outcome, bigBlind);
  }
}

function updateConversion(input) {
  const line = document.getElementById(PANEL_INPUT_ID.CONVERSION);
  if (!line) {
    return;
  }
  const bigBlind = input.dataset.bigBlind ? Number(input.dataset.bigBlind) : null;
  const amount = readTypedAmount(input.value).value;
  line.textContent = amountConversionText(amount, input.dataset.inputUnit, input.dataset.inputType, bigBlind);
}

function routeRecordId(state) {
  return Number(currentRoute(state.trail).param);
}

function readValue(id) {
  const input = document.getElementById(id);
  return input ? input.value : '';
}

function readContextTexts() {
  return Object.fromEntries(CONTEXT_TEXT_FIELDS.map((field) => [field, readValue(`${PANEL_INPUT_ID.CONTEXT_PREFIX}${field}`)]));
}

function scrollTargetOf(body, scrollTo) {
  if (scrollTo !== SCROLL_TARGET.RIVER) {
    return 0;
  }
  const river = body.querySelector('[data-street="river"]');
  return river ? Math.max(river.offsetTop - SCROLL_MARGIN_PX, 0) : 0;
}

/**
 * Keeps the input focus in the box of the amount while the panel of P08-F shows
 * (the draft shows the number pad), in the box of the net result (P08-Z), and in
 * an empty box "Start chips" (P08-Y). The caret goes to the end of the text.
 */
function focusInput(view) {
  const inputId = inputToFocus(view);
  const input = inputId ? document.getElementById(inputId) : null;
  if (!input || document.activeElement === input) {
    return;
  }
  input.focus({ preventScroll: true });
  input.setSelectionRange(input.value.length, input.value.length);
}

function inputToFocus(view) {
  switch (view.panel?.kind) {
    case PANEL_KIND.ACTION:
      return PANEL_INPUT_ID.AMOUNT;
    case PANEL_KIND.RESULT:
      return PANEL_INPUT_ID.NET;
    case PANEL_KIND.CONTEXT:
      return view.panel.startChipsText === '' ? START_CHIPS_INPUT_ID : null;
    default:
      return null;
  }
}
