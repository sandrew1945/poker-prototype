/**
 * The page states of P01 (Account), P02 (Tournament list), and P03
 * (Tournament information) in the state of the prototype. The browser keeps
 * them, so they are not trusted: each has a check.
 *
 * A typed text stays in its box on the page. A tap on a control of the page
 * puts the typed texts into the page state, so the page can show them again.
 *
 * Shape of "accountView" (P01):
 * { segment, nicknameText, error, isEditing, editText, editError, rejectedText }
 * - segment: "signUp" or "signIn" (drafts P01-A and P01-C).
 * - error: the message of the sign-up or the sign-in: null, "notValid", "taken", or "signInFailed".
 * - isEditing, editText, editError: the edit of the nickname (P01-D, P01-E).
 *   editError is null, "notValid", "taken", or "noNetwork".
 * - rejectedText: the nickname of the last error. "Save" is not available
 *   until the text changes (draft P01-E).
 *
 * Shape of "tournamentListView" (P02):
 * { period, sheet, isSecondDialogOpen }
 * - period: null for all tournaments, or { from, to } (M1-04-R10).
 * - sheet: the selection of the period (P02-C), or null: { option, fromText, toText, hasError }.
 * - isSecondDialogOpen: the question for a second tournament in progress (P02-F).
 *
 * Shape of "tournamentInfoView" (P03):
 * { form, formErrors, isEditing, isCurrencyListOpen, panel, isDeleteDialogOpen, endThenNew }
 * - form: the texts of the new tournament (P03-A) or of the edit (P03-H), or null for the default values.
 * - formErrors: the IDs of the fields with an error.
 * - panel: null, or { kind, index, text, result, hasError, isFromMoney }: "money" (P03-L, the
 *   Buy-ins and the prize), "buyIn" (P03-D and "+ Add a Buy-in"; index null adds), "end" (P03-M), or
 *   "prize" (the later change of the prize and the result; the result is null when it is not recorded).
 *   isFromMoney: the panel opened from P03-L, and P03-L shows again after it.
 * - isDeleteDialogOpen: the confirmation of the delete (P03-G).
 * - endThenNew: after the end, the App shows P03-A (P02-F, P1-Q31).
 *
 * All functions are pure.
 */
import { isObject } from './data-utils.js';
import { ANTE_TYPE } from './forced-bets.js';
import { CURRENCIES, TOURNAMENT_RESULT, TOURNAMENT_RESULTS } from './tournaments.js';

export const ACCOUNT_SEGMENT = Object.freeze({ SIGN_UP: 'signUp', SIGN_IN: 'signIn' });
export const ACCOUNT_ERROR = Object.freeze({
  NOT_VALID: 'notValid',
  TAKEN: 'taken',
  SIGN_IN_FAILED: 'signInFailed',
  NO_NETWORK: 'noNetwork',
});
export const PERIOD_OPTION = Object.freeze({ ALL: 'all', RANGE: 'range' });
export const PANEL_KIND = Object.freeze({ MONEY: 'money', BUY_IN: 'buyIn', END: 'end', PRIZE: 'prize' });
/** The IDs of the fields of the forms of P03-A and P03-N. */
export const FORM_FIELD = Object.freeze({
  NAME: 'name',
  DATE: 'date',
  CURRENCY: 'currency',
  BUY_IN: 'buyIn',
  START_CHIPS: 'startChips',
  ANTE_TYPE: 'anteType',
});

/** The maximum length of a text that the page state keeps. */
export const MAX_TEXT_LENGTH = 100;

const EMPTY_ACCOUNT_VIEW = Object.freeze({
  segment: ACCOUNT_SEGMENT.SIGN_UP,
  nicknameText: '',
  error: null,
  isEditing: false,
  editText: '',
  editError: null,
  rejectedText: null,
});

const EMPTY_LIST_VIEW = Object.freeze({ period: null, sheet: null, isSecondDialogOpen: false });

const EMPTY_INFO_VIEW = Object.freeze({
  form: null,
  formErrors: Object.freeze([]),
  isEditing: false,
  isCurrencyListOpen: false,
  panel: null,
  isDeleteDialogOpen: false,
  endThenNew: false,
});

// ---- Values with defaults -------------------------------------------------------

/**
 * Gives the page state of P01 with a value for each field.
 * @param {object | null} view - the page state, or null
 * @returns {object} the page state
 */
export function accountViewOf(view) {
  return isObject(view) ? { ...EMPTY_ACCOUNT_VIEW, ...view } : { ...EMPTY_ACCOUNT_VIEW };
}

/**
 * Gives the page state of P02 with a value for each field.
 * @param {object | null} view - the page state, or null
 * @returns {object} the page state
 */
export function tournamentListViewOf(view) {
  return isObject(view) ? { ...EMPTY_LIST_VIEW, ...view } : { ...EMPTY_LIST_VIEW };
}

/**
 * Gives the page state of P03 with a value for each field.
 * @param {object | null} view - the page state, or null
 * @returns {object} the page state
 */
export function tournamentInfoViewOf(view) {
  return isObject(view) ? { ...EMPTY_INFO_VIEW, ...view } : { ...EMPTY_INFO_VIEW };
}

/**
 * Makes a panel of P03 with a value for each field.
 * @param {string} kind - a PANEL_KIND value
 * @param {object} [fields] - the fields that are not the default values
 * @returns {object} the panel
 */
export function createInfoPanel(kind, fields = {}) {
  return { kind, index: null, text: '', result: DEFAULT_RESULT, hasError: false, isFromMoney: false, ...fields };
}

/**
 * Gives the page states after the player opens a page or goes back: the edit
 * of the nickname, the panels, and the dialogs close. The period of the summary stays.
 * @param {object} state - the state of the prototype
 * @returns {object} the new state
 */
export function withPartOneViewsClosed(state) {
  const listView = state.tournamentListView;
  const period = isObject(listView) ? listView.period ?? null : null;
  return {
    ...state,
    accountView: null,
    tournamentInfoView: null,
    tournamentListView: period === null ? null : { ...EMPTY_LIST_VIEW, period },
  };
}

/**
 * Gives the page states of a listed state of the tool "State list".
 * @param {{ accountView?: object, tournamentListView?: object, tournamentInfoView?: object }} listedState - the listed state
 * @returns {{ accountView: object | null, tournamentListView: object | null, tournamentInfoView: object | null }} the page states
 */
export function listedPartOneViews(listedState) {
  return {
    accountView: listedState.accountView ? accountViewOf(listedState.accountView) : null,
    tournamentListView: listedState.tournamentListView ? tournamentListViewOf(listedState.tournamentListView) : null,
    tournamentInfoView: listedState.tournamentInfoView ? tournamentInfoViewOf(listedState.tournamentInfoView) : null,
  };
}

// ---- Checks of the values from the browser storage --------------------------------

/**
 * Makes sure that the page states of P01, P02, and P03 from the browser storage have the expected shape.
 * @param {object} state - the state from the storage
 * @returns {boolean} true if the page states can be used
 */
export function isValidPartOneViews(state) {
  return (
    (state.accountView === null || isValidAccountView(state.accountView)) &&
    (state.tournamentListView === null || isValidListView(state.tournamentListView)) &&
    (state.tournamentInfoView === null || isValidInfoView(state.tournamentInfoView))
  );
}

function isValidAccountView(view) {
  if (!isObject(view) || !Object.values(ACCOUNT_SEGMENT).includes(view.segment)) {
    return false;
  }
  const errors = [null, ...Object.values(ACCOUNT_ERROR)];
  return (
    isText(view.nicknameText) &&
    isText(view.editText) &&
    errors.includes(view.error) &&
    errors.includes(view.editError) &&
    typeof view.isEditing === 'boolean' &&
    (view.rejectedText === null || isText(view.rejectedText))
  );
}

function isValidListView(view) {
  if (!isObject(view) || typeof view.isSecondDialogOpen !== 'boolean') {
    return false;
  }
  const isPeriodValid = view.period === null || (isObject(view.period) && isText(view.period.from) && isText(view.period.to));
  return isPeriodValid && (view.sheet === null || isValidSheet(view.sheet));
}

function isValidSheet(sheet) {
  return (
    isObject(sheet) &&
    Object.values(PERIOD_OPTION).includes(sheet.option) &&
    isText(sheet.fromText) &&
    isText(sheet.toText) &&
    typeof sheet.hasError === 'boolean'
  );
}

function isValidInfoView(view) {
  if (!isObject(view) || !Array.isArray(view.formErrors) || !view.formErrors.every((field) => Object.values(FORM_FIELD).includes(field))) {
    return false;
  }
  const flags = [view.isEditing, view.isCurrencyListOpen, view.isDeleteDialogOpen, view.endThenNew];
  if (!flags.every((flag) => typeof flag === 'boolean')) {
    return false;
  }
  return (view.form === null || isValidForm(view.form)) && (view.panel === null || isValidPanel(view.panel));
}

function isValidForm(form) {
  return (
    isObject(form) &&
    [form.name, form.date, form.startChips, form.buyIn].every(isText) &&
    CURRENCIES.includes(form.currency) &&
    Object.values(ANTE_TYPE).includes(form.anteType)
  );
}

function isValidPanel(panel) {
  if (!isObject(panel) || !Object.values(PANEL_KIND).includes(panel.kind) || !isText(panel.text)) {
    return false;
  }
  if (typeof panel.hasError !== 'boolean' || typeof panel.isFromMoney !== 'boolean') {
    return false;
  }
  if (panel.kind === PANEL_KIND.BUY_IN) {
    return panel.index === null || (Number.isInteger(panel.index) && panel.index >= 0);
  }
  return TOURNAMENT_RESULTS.includes(panel.result) || (panel.kind === PANEL_KIND.PRIZE && panel.result === null);
}

function isText(value) {
  return typeof value === 'string' && value.length <= MAX_TEXT_LENGTH;
}

/** The default result of the end of a tournament (M1-03-R7). */
export const DEFAULT_RESULT = TOURNAMENT_RESULT.NO_FINAL_TABLE;
