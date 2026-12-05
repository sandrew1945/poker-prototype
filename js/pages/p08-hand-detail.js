/**
 * The page P08 (Hand detail): the drafts P08-hand-detail-v2-1 to -6 of "Poker
 * PRD Part 2", section 4.4. The route has the number of the hand, for example
 * "#/P08/19".
 *
 * Entries: a record of the last records of P06 that is not a Draft, and the
 * links of P09, P14, P18, and P19. "Complete" and "Edit text" open P07; "Save"
 * in P07 goes back to P08. "AI review" opens P11 and starts the review of a
 * hand that has none; its key shows the state of the review (P11-J, P11-K).
 * "Share" opens P15. After a send or a system share, P15 goes back to P08 with
 * the result strip "Sent to Mika" and "Go to chat", or "Shared" (P15-N, P15-O).
 *
 * Each tap on a control is a user action. A typed value stays in its box until
 * the player taps "Done" or "Save".
 */
import { readTypedAmount } from '../amount.js';
import { openRecordInput, readCondition, registerTap } from '../app-state.js';
import { CONDITION_ID, NETWORK } from '../conditions.js';
import { amountConversionText } from '../hand-detail-labels.js';
import { buildHandDetailModel } from '../hand-detail-model.js';
import {
  addResult, closePanel, confirmDelete, confirmHandOver, enterDifferentValue, openContextPanel, openDeleteDialog,
  openField, openMissingItem, openNetInput, openPlayerResult, requestReview, retryParse, saveActionPanel,
  saveCardPanel, saveContextPanel, saveNet, selectReading, setContextPosition, setPanelActionType, setPanelAmountUnit,
  setPanelCardPart, stopCompleting, toggleRecordImportant,
} from '../hand-detail-state.js';
import { detailViewFor, OPEN_ITEM, PANEL_KIND, REVIEW_TARGET, SCROLL_TARGET } from '../hand-detail-view.js';
import { currentRoute } from '../navigation.js';
import { PAGE_ID } from '../page-map.js';
import { buildShareStripModel } from '../share-model.js';
import { goToChatFromStrip } from '../share-state.js';
import { findRecord } from '../tournament.js';
import { onDataClick } from '../ui/dom.js';
import { PANEL_INPUT_ID, renderDetailPanel } from '../ui/detail-panels.js';
import { buildDetailFrame, NET_INPUT_ID, renderDetailPage } from '../ui/detail-view.js';
import { GO_TO_CHAT_CONTROL, renderShareStrip } from '../ui/share-strip-view.js';

const SECTION_ID = 'screen-detail';
const SECTION_CLASS = 'screen screen-detail';
const CONTEXT_FIELDS = Object.freeze(['levelText', 'smallBlindText', 'bigBlindText', 'anteText']);
/** The space above the river when the page shows it first (P08-J to P08-N). */
const SCROLL_MARGIN_PX = 8;

/**
 * The controls of P08 and their transitions. Each gets the state after the tap, the number of the hand, and
 * the time of the tap.
 */
const CONTROLS = Object.freeze({
  important: toggleRecordImportant,
  'context-edit': openContextPanel,
  'stop-completing': stopCompleting,
  delete: openDeleteDialog,
  'ai-review': (state, handNumber, nowMs) => requestReview(state, handNumber, REVIEW_TARGET.AI_REVIEW, nowMs),
  share: (state, handNumber, nowMs) => requestReview(state, handNumber, REVIEW_TARGET.SHARE, nowMs),
  retry: retryParse,
  'net-edit': openNetInput,
  'net-save': (state, handNumber) => saveNet(state, handNumber, readValue(NET_INPUT_ID)),
  'player-result-edit': openPlayerResult,
  'panel-close': closePanel,
  'readings-different': enterDifferentValue,
  'action-done': (state, handNumber) => saveActionPanel(state, handNumber, readValue(PANEL_INPUT_ID.AMOUNT)),
  'card-done': saveCardPanel,
  'context-save': (state, handNumber) => saveContextPanel(state, handNumber, readContextTexts()),
  'delete-confirm': confirmDelete,
  'hand-over-confirm': confirmHandOver,
  [GO_TO_CHAT_CONTROL]: goToChatFromStrip,
});

export const P08_PAGE = Object.freeze({
  id: PAGE_ID.HAND_DETAIL,
  sectionId: SECTION_ID,

  bind(context) {
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    buildDetailFrame(section);
    const onTap = (transition) => context.safely((value) => tap(context, (state, handNumber) => transition(state, handNumber, value)));
    onDataClick(section, 'control', context.safely((control) => handleControl(context, control)));
    onDataClick(section, 'field', onTap(openField));
    onDataClick(section, 'missing', onTap(openMissingItem));
    onDataClick(section, 'outcome', context.safely((outcome) => tapOutcome(context, outcome)));
    onDataClick(section, 'reading', onTap((state, handNumber, index) => selectReading(state, handNumber, Number(index))));
    onDataClick(section, 'actionType', onTap((state, handNumber, type) =>
      setPanelActionType(state, handNumber, type, readValue(PANEL_INPUT_ID.AMOUNT))));
    onDataClick(section, 'unit', onTap((state, handNumber, unit) =>
      setPanelAmountUnit(state, handNumber, unit, readValue(PANEL_INPUT_ID.AMOUNT))));
    onDataClick(section, 'rank', onTap((state, handNumber, rank) => setPanelCardPart(state, handNumber, { rank })));
    onDataClick(section, 'suit', onTap((state, handNumber, suit) => setPanelCardPart(state, handNumber, { suit })));
    onDataClick(section, 'position', onTap((state, handNumber, position) =>
      setContextPosition(state, handNumber, position, readContextTexts())));
    bindLayer(context, section);
    bindInputs(context, section);
  },

  render(context, { route, isEntering }) {
    const state = context.getState();
    const section = context.ensureSection(SECTION_ID, SECTION_CLASS);
    const handNumber = Number(route.param);
    const tournament = state.data ? state.data.tournament : null;
    const record = tournament ? findRecord(tournament, handNumber) : null;
    if (!record) {
      return;
    }
    const view = detailViewFor(state.handDetail, handNumber);
    const isNetworkOn = readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON;
    const model = buildHandDetailModel({ record, tournament, isNetworkOn, view });
    const body = section.querySelector('#detail-body');
    const scrollTop = body.scrollTop;
    renderDetailPage(section, model);
    renderShareStrip(section, buildShareStripModel(state.shareView ?? null, handNumber));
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
});

/** Runs a transition after the tap counts as a user action. */
function tap(context, transition) {
  const nowMs = context.now();
  const state = registerTap(context.getState(), nowMs);
  context.commit(transition(state, handNumberOf(state), nowMs));
}

/** A value of "+ Result" saves at once and reports the event of the result (M4-10-A4). */
function tapOutcome(context, outcome) {
  const nowMs = context.now();
  const state = registerTap(context.getState(), nowMs);
  context.commit(addResult(state, handNumberOf(state), outcome, nowMs));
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

/** "Complete" or "Edit text" opens P07. After the end of the tournament, P07 cannot show. */
function openInput(context) {
  const nowMs = context.now();
  const state = registerTap(context.getState(), nowMs);
  const opened = openRecordInput(state, handNumberOf(state));
  context.commit(opened);
  if (opened === state) {
    context.showNotInPrototype();
  }
}

/** A tap on the dark page outside a panel closes it, as "Cancel" does. */
function bindLayer(context, section) {
  const layer = section.querySelector('#detail-layer');
  layer.addEventListener(
    'click',
    context.safely((event) => {
      if (event.target === layer) {
        tap(context, closePanel);
      }
    }),
  );
}

/** The line below the amount follows the typed number (P08-F). The key Enter saves the box. */
function bindInputs(context, section) {
  section.addEventListener(
    'input',
    context.safely((event) => {
      if (event.target.id === PANEL_INPUT_ID.AMOUNT) {
        updateConversion(event.target);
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
  return input.id.startsWith(PANEL_INPUT_ID.CONTEXT_PREFIX) ? 'context-save' : null;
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

function handNumberOf(state) {
  return Number(currentRoute(state.trail).param);
}

function readValue(id) {
  const input = document.getElementById(id);
  return input ? input.value : '';
}

function readContextTexts() {
  return Object.fromEntries(CONTEXT_FIELDS.map((field) => [field, readValue(`${PANEL_INPUT_ID.CONTEXT_PREFIX}${field}`)]));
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
 * (the draft shows the number pad), and in the box of the net result after "Edit".
 * The caret goes to the end of the text.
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
  if (view.panel && view.panel.kind === PANEL_KIND.ACTION) {
    return PANEL_INPUT_ID.AMOUNT;
  }
  return !view.panel && view.openItem === OPEN_ITEM.NET ? NET_INPUT_ID : null;
}
