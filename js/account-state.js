/**
 * The state transitions of the page P01 (Account): sign-up, sign-in, and the
 * edit of the nickname. All functions are pure: each takes the state of the
 * prototype and returns a new state. The page code counts each tap as a user
 * action before it calls them.
 *
 * The prototype has no account server. The account is only the nickname, and
 * it stays in the browser (card POKER-30). The sign-in method has no decision
 * (decisions.md, POKER-6, O2): the page shows only the box "Sign-in method".
 *
 * Sources: "Poker PRD Part 1", M10-01, M10-02, M10-03, and the drafts
 * P01-account-v2-1 and -2.
 */
import { checkNickname, NICKNAME_CHECK, nicknameOf, sampleAccount } from './account.js';
import { readCondition } from './app-state.js';
import { CONDITION_ID, NETWORK, SIGN_IN } from './conditions.js';
import { createRoute } from './navigation.js';
import { PAGE_ID } from './page-map.js';
import { ACCOUNT_ERROR, ACCOUNT_SEGMENT, accountViewOf, MAX_TEXT_LENGTH } from './part1-views.js';

const TOURNAMENT_LIST_ROUTE = createRoute(PAGE_ID.TOURNAMENTS);

const CHECK_ERRORS = Object.freeze({
  [NICKNAME_CHECK.NOT_VALID]: ACCOUNT_ERROR.NOT_VALID,
  [NICKNAME_CHECK.TAKEN]: ACCOUNT_ERROR.TAKEN,
});

/**
 * Tells if the simulated phone has a network connection. Sign-up, sign-in, and
 * the change of the nickname need it (M10-01-R4, M10-02-R5, M10-03-R5).
 * @param {object} state - the state
 * @returns {boolean} true if the condition "Network" is on
 */
export function isAccountNetworkOn(state) {
  return readCondition(state, CONDITION_ID.NETWORK) === NETWORK.ON;
}

/**
 * Shows the segment "Sign up" or "Sign in" (P01-A, P01-C). A message goes.
 * @param {object} state - the state
 * @param {string} segment - an ACCOUNT_SEGMENT value
 * @param {string} nicknameText - the typed nickname, which stays
 * @returns {object} the new state; the same state if the segment is not known
 */
export function selectAccountSegment(state, segment, nicknameText) {
  if (!Object.values(ACCOUNT_SEGMENT).includes(segment)) {
    return state;
  }
  const view = accountViewOf(state.accountView);
  return { ...state, accountView: { ...view, segment, nicknameText: keptText(nicknameText), error: null } };
}

/**
 * "Sign up" (M10-01): with a valid nickname that no other account uses, the
 * App makes the account and shows P02 (M10-01-R3, R7). Else the page shows the
 * message and keeps the text (M10-01-A4, M10-03-R3).
 * @param {object} state - the state
 * @param {string} nicknameText - the typed nickname
 * @returns {object} the new state; the same state without a network (the control is not available, P01-F)
 */
export function signUp(state, nicknameText) {
  if (!isAccountNetworkOn(state) || state.data.account) {
    return state;
  }
  const check = checkNickname(nicknameText);
  if (check !== NICKNAME_CHECK.VALID) {
    const view = accountViewOf(state.accountView);
    return { ...state, accountView: { ...view, nicknameText: keptText(nicknameText), error: CHECK_ERRORS[check] } };
  }
  return signedIn(state, { nickname: nicknameOf(nicknameText) });
}

/**
 * "Sign in" (M10-02). With the condition "Sign-in: Fails", the page shows
 * "Sign-in failed" (M10-02-R6, A4). Else the App shows P02 with the account.
 * @param {object} state - the state
 * @returns {object} the new state; the same state without a network (the control is not available)
 */
export function signIn(state) {
  if (!isAccountNetworkOn(state) || state.data.account) {
    return state;
  }
  if (readCondition(state, CONDITION_ID.SIGN_IN) === SIGN_IN.FAILS) {
    const view = accountViewOf(state.accountView);
    return { ...state, accountView: { ...view, segment: ACCOUNT_SEGMENT.SIGN_IN, error: ACCOUNT_ERROR.SIGN_IN_FAILED } };
  }
  return signedIn(state, sampleAccount());
}

/**
 * "Edit" of the nickname card (P01-D). The box has the nickname now.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function openNicknameEdit(state) {
  if (!state.data.account) {
    return state;
  }
  const view = accountViewOf(state.accountView);
  const editText = state.data.account.nickname;
  return { ...state, accountView: { ...view, isEditing: true, editText, editError: null, rejectedText: null } };
}

/**
 * "Cancel" or the back control of the edit: the nickname does not change.
 * @param {object} state - the state
 * @returns {object} the new state
 */
export function closeNicknameEdit(state) {
  return { ...state, accountView: null };
}

/**
 * "Save" of the edit (M10-03-R1). A nickname that does not obey the rule, or
 * that a different account uses, is not saved (P01-E, M10-03-A3, A4). Without a
 * network, the nickname does not change (M10-03-R5, A5).
 * @param {object} state - the state
 * @param {string} editText - the typed nickname
 * @returns {object} the new state
 */
export function saveNickname(state, editText) {
  const { account } = state.data;
  if (!account) {
    return state;
  }
  const view = { ...accountViewOf(state.accountView), isEditing: true, editText: keptText(editText) };
  if (!isAccountNetworkOn(state)) {
    return { ...state, accountView: { ...view, editError: ACCOUNT_ERROR.NO_NETWORK, rejectedText: null } };
  }
  const check = checkNickname(editText, { ownNickname: account.nickname });
  if (check !== NICKNAME_CHECK.VALID) {
    return { ...state, accountView: { ...view, editError: CHECK_ERRORS[check], rejectedText: view.editText } };
  }
  const data = { ...state.data, account: { ...account, nickname: nicknameOf(editText) } };
  return { ...state, data, accountView: null };
}

/** After the sign-up or the sign-in, the App shows the tournament list (M10-01-R3). */
function signedIn(state, account) {
  return { ...state, data: { ...state.data, account }, accountView: null, trail: [TOURNAMENT_LIST_ROUTE] };
}

function keptText(text) {
  return String(text ?? '').slice(0, MAX_TEXT_LENGTH);
}
