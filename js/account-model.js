/**
 * The content of the page P01 (Account): the model that
 * ui/account-page-view.js shows. Without an account, P01 shows the sign-up
 * or the sign-in (drafts P01-A, P01-C, P01-F). With an account, it shows the
 * profile (P01-B) or the edit of the nickname (P01-D, P01-E).
 *
 * Sources: "Poker PRD Part 1", M10-01 to M10-03, and the drafts
 * P01-account-v2-1 and -2. All functions are pure.
 */
import { ACCOUNT_TEXT } from './part1-labels.js';
import { ACCOUNT_ERROR, ACCOUNT_SEGMENT, accountViewOf } from './part1-views.js';

/** The kinds of the content of P01. */
export const ACCOUNT_PAGE_KIND = Object.freeze({ SIGN_UP: 'signUp', SIGN_IN: 'signIn', PROFILE: 'profile', EDIT: 'edit' });

const ERROR_TEXTS = Object.freeze({
  [ACCOUNT_ERROR.NOT_VALID]: ACCOUNT_TEXT.NICKNAME_NOT_VALID,
  [ACCOUNT_ERROR.TAKEN]: ACCOUNT_TEXT.NICKNAME_TAKEN,
  [ACCOUNT_ERROR.NO_NETWORK]: ACCOUNT_TEXT.NICKNAME_NO_NETWORK,
});

/**
 * Builds the content of P01.
 * @param {{ account: { nickname: string } | null, view: object | null, isNetworkOn: boolean }} input - the
 *   account, the page state (part1-views.js), and the condition "Network"
 * @returns {object} the model; "kind" is an ACCOUNT_PAGE_KIND value
 */
export function buildAccountModel({ account, view, isNetworkOn }) {
  const accountView = accountViewOf(view);
  if (!account) {
    return buildSignModel(accountView, isNetworkOn);
  }
  return accountView.isEditing ? buildEditModel(accountView) : buildProfileModel(account);
}

/** Sign-up (P01-A, P01-F) and sign-in (P01-C). Without a network, the main control is not available. */
function buildSignModel(view, isNetworkOn) {
  const isSignUp = view.segment === ACCOUNT_SEGMENT.SIGN_UP;
  return {
    kind: isSignUp ? ACCOUNT_PAGE_KIND.SIGN_UP : ACCOUNT_PAGE_KIND.SIGN_IN,
    title: ACCOUNT_TEXT.TITLE,
    appName: ACCOUNT_TEXT.APP_NAME,
    offline: isNetworkOn ? null : { title: ACCOUNT_TEXT.NO_NETWORK, line: ACCOUNT_TEXT.NO_NETWORK_LINE },
    segments: [
      { id: ACCOUNT_SEGMENT.SIGN_UP, label: ACCOUNT_TEXT.SIGN_UP, isSelected: isSignUp },
      { id: ACCOUNT_SEGMENT.SIGN_IN, label: ACCOUNT_TEXT.SIGN_IN, isSelected: !isSignUp },
    ],
    methodLabel: ACCOUNT_TEXT.SIGN_IN_METHOD,
    nickname: isSignUp
      ? {
          label: ACCOUNT_TEXT.NICKNAME,
          placeholder: ACCOUNT_TEXT.NICKNAME_PLACEHOLDER,
          text: view.nicknameText,
          rule: ACCOUNT_TEXT.NICKNAME_RULE,
          errorText: ERROR_TEXTS[view.error] ?? null,
        }
      : null,
    privacyText: isSignUp ? ACCOUNT_TEXT.PRIVACY_NOTICE : null,
    notice:
      !isSignUp && view.error === ACCOUNT_ERROR.SIGN_IN_FAILED
        ? { title: ACCOUNT_TEXT.SIGN_IN_FAILED, line: ACCOUNT_TEXT.SIGN_IN_FAILED_LINE }
        : null,
    mainButton: { label: isSignUp ? ACCOUNT_TEXT.SIGN_UP : ACCOUNT_TEXT.SIGN_IN, isDisabled: !isNetworkOn },
    switchLink: isNetworkOn
      ? {
          label: isSignUp ? ACCOUNT_TEXT.HAVE_ACCOUNT : ACCOUNT_TEXT.NO_ACCOUNT,
          segment: isSignUp ? ACCOUNT_SEGMENT.SIGN_IN : ACCOUNT_SEGMENT.SIGN_UP,
        }
      : null,
  };
}

/** The profile with the nickname (P01-B). "Sign out" and "Delete account" have no decision (Q6). */
function buildProfileModel(account) {
  return {
    kind: ACCOUNT_PAGE_KIND.PROFILE,
    title: ACCOUNT_TEXT.TITLE,
    profileLabel: ACCOUNT_TEXT.PROFILE,
    nicknameLabel: ACCOUNT_TEXT.NICKNAME,
    nickname: account.nickname,
    editText: ACCOUNT_TEXT.EDIT,
    aboutLabel: ACCOUNT_TEXT.ABOUT,
    privacyText: ACCOUNT_TEXT.PRIVACY_NOTICE,
  };
}

/** The edit of the nickname (P01-D) and its message (P01-E). */
function buildEditModel(view) {
  return {
    kind: ACCOUNT_PAGE_KIND.EDIT,
    title: ACCOUNT_TEXT.EDIT_NICKNAME,
    label: ACCOUNT_TEXT.NEW_NICKNAME,
    text: view.editText,
    rule: ACCOUNT_TEXT.NICKNAME_RULE,
    errorText: ERROR_TEXTS[view.editError] ?? null,
    rejectedText: view.rejectedText,
    cancelText: ACCOUNT_TEXT.CANCEL,
    saveText: ACCOUNT_TEXT.SAVE,
  };
}
