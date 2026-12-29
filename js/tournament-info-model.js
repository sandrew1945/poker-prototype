/**
 * The content of the page P03 (Tournament information): the model that
 * ui/tournament-info-page-view.js shows. P03 has three kinds of content: the
 * new tournament (P03-A), the edit (P03-H), and the information of a
 * tournament in progress or ended (P03-B, P03-C) with its panels (P03-D,
 * P03-F, the later change of the prize) and the confirmation of the delete (P03-G).
 *
 * Sources: "Poker PRD Part 1", M1-01 to M1-04, and the drafts
 * P03-tournament-info-v2-1 to -3. All functions are pure.
 */
import {
  buyInRowText, buyInTitleText, dateGameText, deleteHandsText, INFO_TEXT, moneyText, netText, numberInputText,
  recordedAtText, startChipsText, withCurrencyText,
} from './part1-labels.js';
import { handNumberOf } from './hand-numbers.js';
import { FORM_FIELD, PANEL_KIND, tournamentInfoViewOf } from './part1-views.js';
import { currentDraftOf, currentInputOf, inputRecordId } from './quick-input.js';
import {
  buyInTotalOf, CURRENCIES, defaultCurrency, defaultTournamentName, firstBigBlindOf, GAME, handCountOf,
  isInProgress, netResultOf, TOURNAMENT_RESULT, TOURNAMENT_RESULTS,
} from './tournaments.js';

/** The kinds of the content of P03. */
export const INFO_PAGE_KIND = Object.freeze({ NEW: 'new', EDIT: 'edit', INFO: 'info' });

/** The controls of the rows of the basic record. */
export const INFO_ROW_CONTROL = Object.freeze({ EDIT: 'edit', PRIZE: 'prize' });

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
 * @returns {{ name: string, date: string, currency: string, buyIn: string, startChips: string }} the texts
 */
export function defaultNewForm(data, today) {
  return { name: defaultTournamentName(today), date: today, currency: defaultCurrency(data), buyIn: '', startChips: '' };
}

/**
 * Gives the texts of the edit with the values of a tournament (P03-H).
 * @param {object} tournament - the tournament
 * @returns {{ name: string, date: string, currency: string, buyIn: string, startChips: string }} the texts
 */
export function editFormOf(tournament) {
  return {
    name: tournament.name,
    date: tournament.date,
    currency: tournament.currency,
    buyIn: '',
    startChips: numberInputText(tournament.startChips ?? null),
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
  return infoView.isEditing ? buildEditModel(infoView.form ?? editFormOf(tournament), infoView) : buildInfoModel(tournament, infoView);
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

/** The edit of the tournament (P03-H): name, date, starting chips, and currency. */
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

// ---- Information of a tournament (P03-B, P03-C) --------------------------------------

function buildInfoModel(tournament, view) {
  const isActive = isInProgress(tournament);
  return {
    kind: INFO_PAGE_KIND.INFO,
    title: tournament.name,
    editText: INFO_TEXT.EDIT,
    isInProgress: isActive,
    currentHand: isActive ? buildCurrentHand(tournament) : null,
    basicLabel: INFO_TEXT.BASIC_RECORD,
    basicRows: buildBasicRows(tournament, isActive),
    buyIns: buildBuyIns(tournament),
    prizeRow: { label: INFO_TEXT.PRIZE, value: prizeText(tournament), control: INFO_ROW_CONTROL.PRIZE },
    financialLabel: INFO_TEXT.FINANCIAL_SUMMARY,
    financial: buildFinancial(tournament),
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

/** The basic record (M1-04-R1). "Entries" shows only when the clock sync brought it (P1-C20). */
function buildBasicRows(tournament, isActive) {
  const rows = [
    { label: INFO_TEXT.DATE_GAME, value: dateGameText(tournament.date, tournament.game), control: null },
    { label: INFO_TEXT.STATUS, value: isActive ? INFO_TEXT.IN_PROGRESS : INFO_TEXT.ENDED, control: null },
    { label: INFO_TEXT.START_TIME, value: tournament.startTime ?? UNKNOWN_VALUE, control: null },
    { label: INFO_TEXT.HANDS, value: String(handCountOf(tournament)), control: null },
  ];
  if (Number.isInteger(tournament.entries)) {
    rows.push({ label: INFO_TEXT.ENTRIES, value: String(tournament.entries), control: null });
  }
  const startChips = tournament.startChips ?? null;
  rows.push({ label: INFO_TEXT.STARTING_CHIPS, value: startChipsText(startChips, firstBigBlindOf(tournament)), control: INFO_ROW_CONTROL.EDIT });
  if (!isActive) {
    rows.push({ label: INFO_TEXT.RESULT, value: tournament.result ?? TOURNAMENT_RESULT.NO_FINAL_TABLE, control: INFO_ROW_CONTROL.PRIZE });
  }
  return rows;
}

/** The Buy-ins: one row for each Buy-in with its time and its amount (M1-02-R3, R8). */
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
  const total = buyInTotalOf(tournament);
  const net = netResultOf(tournament);
  return [
    { value: total === null ? INFO_TEXT.NOT_RECORDED : moneyText(tournament.currency, total), label: INFO_TEXT.BUY_IN_TOTAL },
    { value: prizeText(tournament), label: INFO_TEXT.PRIZE },
    { value: net === null ? INFO_TEXT.UNKNOWN : netText(tournament.currency, net), label: INFO_TEXT.NET_RESULT },
  ];
}

function prizeText(tournament) {
  return tournament.prize === null ? INFO_TEXT.NOT_RECORDED : moneyText(tournament.currency, tournament.prize);
}

/**
 * A tournament in progress: "End tournament", "Stage review", and "Delete tournament" (P03-B). The control "Stage
 * review" is a temporary entry of P12, because the quick input page has none (O3). The card POKER-69 replaces it with
 * the review section of the draft P03-J. The control "Export" is not in the product (card POKER-47).
 */
function buildActiveActions() {
  return {
    main: [{ control: 'end', label: INFO_TEXT.END_TOURNAMENT, isMain: true }],
    pairs: [[{ control: 'stage-review', label: INFO_TEXT.STAGE_REVIEW }, { control: 'delete', label: INFO_TEXT.DELETE_TOURNAMENT }]],
    link: null,
  };
}

/**
 * An ended tournament: the entries to P18 and P19, "Open again", and the delete (P03-C, M1-01-R16). The control
 * "Export" is not in the product (card POKER-47), so "Open again" is alone in its row.
 */
function buildEndedActions() {
  return {
    main: [],
    pairs: [
      [{ control: 'review', label: INFO_TEXT.TOURNAMENT_REVIEW, isMain: true }, { control: 'result-card', label: INFO_TEXT.RESULT_CARD }],
      [{ control: 'open-again', label: INFO_TEXT.OPEN_AGAIN }],
    ],
    link: { control: 'delete', label: INFO_TEXT.DELETE_TOURNAMENT },
  };
}

// ---- Panels and the confirmation -------------------------------------------------------

function buildPanel(tournament, panel) {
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
    results: hasResult ? TOURNAMENT_RESULTS.map((value) => ({ value, isSelected: value === panel.result })) : [],
    skipText: isEnd ? INFO_TEXT.SKIP : null,
    saveText: isEnd ? INFO_TEXT.END_TOURNAMENT : INFO_TEXT.SAVE,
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
