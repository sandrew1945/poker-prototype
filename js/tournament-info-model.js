/**
 * The content of the page P03 (Tournament information): the model that
 * ui/tournament-info-page-view.js shows. P03 has three kinds of content: the
 * new tournament (P03-A), the edit (P03-N), and the information of a
 * tournament in progress or ended (P03-J, P03-K, P03-O) with its panels (P03-L,
 * P03-D, P03-M, the later change of the prize) and the confirmation of the delete (P03-G).
 *
 * Sources: "Poker PRD Part 1", M1-01 to M1-04, and the drafts
 * P03-tournament-info-v2-1 to -5. All functions are pure.
 */
import { ANTE_TYPE, anteTypeOf, DEFAULT_ANTE_TYPE } from './forced-bets.js';
import {
  anteTypeText, buyInRowText, buyInTitleText, dateGameText, deleteHandsText, handCountText, INFO_TEXT, moneyText, netText,
  numberInputText, recordedAtText, stageToNowText, startChipsText, withCurrencyText,
} from './part1-labels.js';
import { handNumberOf } from './hand-numbers.js';
import { FORM_FIELD, PANEL_KIND, tournamentInfoViewOf } from './part1-views.js';
import { currentDraftOf, currentInputOf, inputRecordId } from './quick-input.js';
import { stageLevels } from './stage-data.js';
import { DEFAULT_STAGE_SELECTION, stageFocus } from './stage-review.js';
import {
  buyInTotalOf, CURRENCIES, defaultCurrency, defaultTournamentName, firstBigBlindOf, GAME, handCountOf,
  isInProgress, netResultOf, TOURNAMENT_RESULTS,
} from './tournaments.js';

/** The kinds of the content of P03. */
export const INFO_PAGE_KIND = Object.freeze({ NEW: 'new', EDIT: 'edit', INFO: 'info' });

/** The controls of the rows of P03. */
export const INFO_ROW_CONTROL = Object.freeze({
  STAGE_REVIEW: 'stage-review',
  TOURNAMENT_REVIEW: 'review',
  RESULT_CARD: 'result-card',
  HISTORY: 'history',
  EDIT: 'edit',
  BUY_INS: 'buy-ins',
  PRIZE: 'prize',
});

const UNKNOWN_VALUE = '—';

const FIELD_ERRORS = Object.freeze({
  [FORM_FIELD.DATE]: INFO_TEXT.DATE_NOT_VALID,
  [FORM_FIELD.BUY_IN]: INFO_TEXT.AMOUNT_NOT_VALID,
  [FORM_FIELD.START_CHIPS]: INFO_TEXT.START_CHIPS_NOT_VALID,
});

/**
 * Gives the texts of the new tournament with the default values (M1-01-R2, M1-02-R7).
 * @param {object | null} data - the session data
 * @param {string} today - the date of today, for example "2026-11-28"
 * @returns {{ name: string, date: string, currency: string, buyIn: string, startChips: string, anteType: string }} the texts
 */
export function defaultNewForm(data, today) {
  return {
    name: defaultTournamentName(today),
    date: today,
    currency: defaultCurrency(data),
    buyIn: '',
    startChips: '',
    anteType: DEFAULT_ANTE_TYPE,
  };
}

/**
 * Gives the texts of the edit with the values of a tournament (P03-N).
 * @param {object} tournament - the tournament
 * @returns {{ name: string, date: string, currency: string, buyIn: string, startChips: string, anteType: string }} the texts
 */
export function editFormOf(tournament) {
  return {
    name: tournament.name,
    date: tournament.date,
    currency: tournament.currency,
    buyIn: '',
    startChips: numberInputText(tournament.startChips ?? null),
    anteType: anteTypeOf(tournament),
  };
}

/**
 * Builds the content of P03.
 * @param {{ data: object, tournament: object | null, isNew: boolean, view: object | null, today: string }} input -
 *   the session data, the tournament of the route (null for a new tournament), the page state, and the date of today
 * @returns {object | null} the model; null if the tournament does not exist
 */
export function buildTournamentInfoModel({ data, tournament, isNew, view, today }) {
  const infoView = tournamentInfoViewOf(view);
  if (isNew) {
    return buildNewModel(infoView.form ?? defaultNewForm(data, today), infoView);
  }
  if (!tournament) {
    return null;
  }
  if (infoView.isEditing) {
    return buildEditModel(infoView.form ?? editFormOf(tournament), infoView);
  }
  return buildInfoModel(tournament, infoView, data.tournament !== null && data.tournament.id === tournament.id);
}

// ---- New tournament and edit ----------------------------------------------------------

/** The new tournament (P03-A): name, date, game, currency, Buy-in, and starting chips. */
function buildNewModel(form, view) {
  return {
    kind: INFO_PAGE_KIND.NEW,
    title: INFO_TEXT.NEW_TOURNAMENT,
    fields: {
      name: textField(FORM_FIELD.NAME, INFO_TEXT.NAME, form.name, view),
      date: { ...textField(FORM_FIELD.DATE, INFO_TEXT.DATE, form.date, view), type: 'date' },
      game: { label: INFO_TEXT.GAME, text: GAME },
      currency: currencyField(form.currency, view.isCurrencyListOpen),
      buyIn: { ...textField(FORM_FIELD.BUY_IN, INFO_TEXT.BUY_IN_OPTIONAL, form.buyIn, view), placeholder: INFO_TEXT.AMOUNT, inputMode: 'decimal' },
      startChips: {
        ...textField(FORM_FIELD.START_CHIPS, INFO_TEXT.STARTING_CHIPS_OPTIONAL, form.startChips, view),
        placeholder: INFO_TEXT.START_CHIPS_PLACEHOLDER,
        inputMode: 'numeric',
      },
    },
    startText: INFO_TEXT.START_TOURNAMENT,
  };
}

/** The edit of the tournament (P03-N): name, date, starting chips, currency, and the type of the Ante. */
function buildEditModel(form, view) {
  return {
    kind: INFO_PAGE_KIND.EDIT,
    title: INFO_TEXT.EDIT_TOURNAMENT,
    fields: {
      name: textField(FORM_FIELD.NAME, INFO_TEXT.NAME, form.name, view),
      date: { ...textField(FORM_FIELD.DATE, INFO_TEXT.DATE, form.date, view), type: 'date' },
      startChips: {
        ...textField(FORM_FIELD.START_CHIPS, INFO_TEXT.STARTING_CHIPS_OPTIONAL, form.startChips, view),
        placeholder: INFO_TEXT.START_CHIPS_PLACEHOLDER,
        inputMode: 'numeric',
      },
      currency: currencyField(form.currency, view.isCurrencyListOpen),
    },
    currencyNote: INFO_TEXT.CURRENCY_NOTE,
    anteType: {
      label: INFO_TEXT.ANTE_TYPE,
      options: Object.values(ANTE_TYPE).map((value) => ({ value, label: anteTypeText(value), isSelected: value === form.anteType })),
      notes: [INFO_TEXT.BB_ANTE_NOTE, INFO_TEXT.EACH_PLAYER_NOTE, INFO_TEXT.ANTE_CHANGE_NOTE],
    },
    cancelText: INFO_TEXT.CANCEL,
    saveText: INFO_TEXT.SAVE,
  };
}

function textField(id, label, text, view) {
  return { id, label, text, type: 'text', placeholder: '', inputMode: 'text', errorText: view.formErrors.includes(id) ? FIELD_ERRORS[id] ?? null : null };
}

function currencyField(currency, isOpen) {
  return {
    id: FORM_FIELD.CURRENCY,
    label: INFO_TEXT.CURRENCY,
    value: currency,
    isOpen,
    options: CURRENCIES.map((value) => ({ value, isSelected: value === currency })),
  };
}

// ---- Information of a tournament (P03-J, P03-K, P03-O) --------------------------------

/** The content of a tournament. "isOfSession": P09 can show its hands (the App pages use one tournament). */
function buildInfoModel(tournament, view, isOfSession) {
  const isActive = isInProgress(tournament);
  return {
    kind: INFO_PAGE_KIND.INFO,
    title: tournament.name,
    editText: INFO_TEXT.EDIT,
    isInProgress: isActive,
    currentHand: isActive ? buildCurrentHand(tournament) : null,
    review: { label: INFO_TEXT.REVIEW, rows: buildReviewRows(tournament, isActive) },
    historyRow: {
      label: INFO_TEXT.HISTORY,
      value: handCountText(handCountOf(tournament)),
      control: isOfSession ? INFO_ROW_CONTROL.HISTORY : null,
    },
    basicLabel: INFO_TEXT.BASIC_RECORD,
    basicRows: buildBasicRows(tournament, isActive),
    financial: isActive ? null : buildFinancial(tournament),
    actions: isActive ? buildActiveActions() : buildEndedActions(),
    panel: view.panel ? buildPanel(tournament, view.panel) : null,
    deleteDialog: view.isDeleteDialogOpen ? buildDeleteDialog(tournament) : null,
  };
}

/**
 * The row of the current hand at the top of a tournament in progress (M1-01-R17): the current Draft with its mark and
 * its text, or the number of the current hand. "Continue" opens the quick input page.
 */
function buildCurrentHand(tournament) {
  const draft = currentDraftOf(tournament);
  const handNumber = handNumberOf(tournament, inputRecordId(tournament, currentInputOf(tournament)));
  return { title: `Hand ${handNumber}`, isDraft: draft !== null, text: draft ? draft.text : '', continueText: INFO_TEXT.CONTINUE };
}

/**
 * The section "Review" (M1-01-R16, R18). During the tournament, "Stage review" has the default stage, and the other
 * two rows do not open. After the end, "Stage review" does not show: P18 has all the stage reviews (M6-02-R15).
 */
function buildReviewRows(tournament, isActive) {
  if (!isActive) {
    return [
      { label: INFO_TEXT.TOURNAMENT_REVIEW, value: '', control: INFO_ROW_CONTROL.TOURNAMENT_REVIEW },
      { label: INFO_TEXT.RESULT_CARD, value: '', control: INFO_ROW_CONTROL.RESULT_CARD },
    ];
  }
  return [
    { label: INFO_TEXT.STAGE_REVIEW, value: defaultStageText(tournament), control: INFO_ROW_CONTROL.STAGE_REVIEW },
    { label: INFO_TEXT.TOURNAMENT_REVIEW, value: INFO_TEXT.AFTER_THE_END, control: null, isUnavailable: true },
    { label: INFO_TEXT.RESULT_CARD, value: INFO_TEXT.AFTER_THE_END, control: null, isUnavailable: true },
  ];
}

/** The stage that P12 shows first, for example "L4 to now". */
function defaultStageText(tournament) {
  const { stage } = stageFocus(tournament, DEFAULT_STAGE_SELECTION);
  return stageToNowText(stageLevels(tournament, stage)[0]?.id ?? null);
}

/**
 * The basic record (M1-04-R1). "Entries" shows only when the clock sync brought it (P1-C20). The row "Buy-ins" opens
 * the panel of the Buy-ins and the prize (P03-L).
 */
function buildBasicRows(tournament, isActive) {
  const total = buyInTotalOf(tournament);
  const rows = [
    { label: INFO_TEXT.DATE_GAME, value: dateGameText(tournament.date, tournament.game), control: null },
    { label: INFO_TEXT.STATUS, value: isActive ? INFO_TEXT.IN_PROGRESS : INFO_TEXT.ENDED, control: null },
    { label: INFO_TEXT.START_TIME, value: tournament.startTime ?? UNKNOWN_VALUE, control: null },
  ];
  if (Number.isInteger(tournament.entries)) {
    rows.push({ label: INFO_TEXT.ENTRIES, value: String(tournament.entries), control: null });
  }
  const startChips = startChipsText(tournament.startChips ?? null, firstBigBlindOf(tournament));
  rows.push(
    { label: INFO_TEXT.STARTING_CHIPS, value: startChips, control: INFO_ROW_CONTROL.EDIT },
    { label: INFO_TEXT.ANTE_TYPE, value: anteTypeText(anteTypeOf(tournament)), control: INFO_ROW_CONTROL.EDIT },
    { label: INFO_TEXT.BUY_INS, value: moneyOrNotRecordedText(tournament.currency, total), control: INFO_ROW_CONTROL.BUY_INS },
  );
  if (!isActive) {
    rows.push(
      { label: INFO_TEXT.RESULT, value: tournament.result ?? INFO_TEXT.NOT_RECORDED, control: INFO_ROW_CONTROL.PRIZE },
      { label: INFO_TEXT.PRIZE, value: prizeText(tournament), control: INFO_ROW_CONTROL.PRIZE },
    );
  }
  return rows;
}

/** The Buy-ins of P03-L: one row for each Buy-in with its time and its amount (M1-02-R3, R8). */
function buildBuyIns(tournament) {
  return {
    label: INFO_TEXT.BUY_INS,
    addText: INFO_TEXT.ADD_BUY_IN,
    rows: tournament.buyIns.map((buyIn, index) => ({
      index,
      label: buyInRowText(index, buyIn.time),
      value: moneyText(tournament.currency, buyIn.amount),
    })),
    emptyText: tournament.buyIns.length === 0 ? INFO_TEXT.NOT_RECORDED : null,
  };
}

/** The financial summary (M1-04-R2, M1-03-R4). */
function buildFinancial(tournament) {
  const net = netResultOf(tournament);
  return {
    label: INFO_TEXT.FINANCIAL_SUMMARY,
    cells: [
      { value: moneyOrNotRecordedText(tournament.currency, buyInTotalOf(tournament)), label: INFO_TEXT.BUY_IN_TOTAL },
      { value: prizeText(tournament), label: INFO_TEXT.PRIZE },
      { value: net === null ? INFO_TEXT.UNKNOWN : netText(tournament.currency, net), label: INFO_TEXT.NET_RESULT },
    ],
  };
}

function prizeText(tournament) {
  return moneyOrNotRecordedText(tournament.currency, tournament.prize);
}

function moneyOrNotRecordedText(currency, amount) {
  return amount === null ? INFO_TEXT.NOT_RECORDED : moneyText(currency, amount);
}

/** A tournament in progress: "End tournament" and "Delete tournament" (P03-J). */
function buildActiveActions() {
  return {
    main: { control: 'end', label: INFO_TEXT.END_TOURNAMENT, isMain: true },
    link: { control: 'delete', label: INFO_TEXT.DELETE_TOURNAMENT },
  };
}

/** An ended tournament: "Open again" and the delete (P03-O). The product has no "Export" (card POKER-47). */
function buildEndedActions() {
  return {
    main: { control: 'open-again', label: INFO_TEXT.OPEN_AGAIN, isMain: false },
    link: { control: 'delete', label: INFO_TEXT.DELETE_TOURNAMENT },
  };
}

// ---- Panels and the confirmation -------------------------------------------------------

function buildPanel(tournament, panel) {
  if (panel.kind === PANEL_KIND.MONEY) {
    return buildMoneyPanel(tournament);
  }
  const errorText = panel.hasError ? INFO_TEXT.AMOUNT_NOT_VALID : null;
  if (panel.kind === PANEL_KIND.BUY_IN) {
    const buyIn = panel.index === null ? null : tournament.buyIns[panel.index] ?? null;
    return {
      kind: PANEL_KIND.BUY_IN,
      title: buyInTitleText(buyIn ? panel.index : tournament.buyIns.length),
      label: withCurrencyText(INFO_TEXT.AMOUNT, tournament.currency),
      placeholder: INFO_TEXT.AMOUNT,
      text: panel.text,
      note: buyIn ? recordedAtText(buyIn.time) : null,
      errorText,
      deleteText: buyIn ? INFO_TEXT.DELETE_THIS_BUY_IN : null,
      saveText: INFO_TEXT.SAVE,
      closeText: INFO_TEXT.CLOSE,
    };
  }
  const isEnd = panel.kind === PANEL_KIND.END;
  const hasResult = isEnd || !isInProgress(tournament);
  return {
    kind: panel.kind,
    title: isEnd ? INFO_TEXT.END_TOURNAMENT : prizePanelTitle(hasResult),
    label: withCurrencyText(INFO_TEXT.PRIZE, tournament.currency),
    placeholder: INFO_TEXT.AMOUNT,
    text: panel.text,
    note: INFO_TEXT.PRIZE_HINT,
    errorText,
    resultLabel: hasResult ? INFO_TEXT.RESULT : null,
    endNote: isEnd ? INFO_TEXT.END_NOTE : null,
    results: hasResult ? TOURNAMENT_RESULTS.map((value) => ({ value, isSelected: value === panel.result })) : [],
    skipText: isEnd ? INFO_TEXT.SKIP : null,
    saveText: isEnd ? INFO_TEXT.END_TOURNAMENT : INFO_TEXT.SAVE,
    closeText: INFO_TEXT.CLOSE,
  };
}

/** The Buy-ins, the prize, and the financial summary of the tournament (P03-L; M1-02-R2, M1-03-R3). */
function buildMoneyPanel(tournament) {
  return {
    kind: PANEL_KIND.MONEY,
    title: INFO_TEXT.BUY_INS_AND_PRIZE,
    buyIns: buildBuyIns(tournament),
    prizeRow: { label: INFO_TEXT.PRIZE, value: prizeText(tournament), control: INFO_ROW_CONTROL.PRIZE },
    financial: buildFinancial(tournament),
    closeText: INFO_TEXT.CLOSE,
  };
}

function prizePanelTitle(hasResult) {
  return hasResult ? INFO_TEXT.PRIZE_AND_RESULT : INFO_TEXT.PRIZE;
}

/** The confirmation of the delete (P03-G, M1-01-R14). */
function buildDeleteDialog(tournament) {
  return {
    title: INFO_TEXT.DELETE_QUESTION,
    strongLines: [deleteHandsText(handCountOf(tournament)), INFO_TEXT.CANNOT_RESTORE],
    lines: [INFO_TEXT.SHARE_LINKS_STOP, INFO_TEXT.HAND_CARDS_STAY],
    deleteText: INFO_TEXT.DELETE,
    cancelText: INFO_TEXT.CANCEL,
  };
}
