/**
 * The account of the player (M10): the nickname rule and the nicknames that
 * other accounts use. The prototype has no account server: the account is
 * only the nickname, and it stays in the browser. It has no personal data.
 *
 * Sources: "Poker PRD Part 1", M10-01, M10-03, and the drafts
 * P01-account-v2-1 and -2. The rule "2 to 16 characters. Letters and digits."
 * is the example of the drafts (P1-Q12 has no decision). All functions are pure.
 */
import { SAMPLE_DATA } from './sample-data/index.js';

/** The result of a check of a nickname. */
export const NICKNAME_CHECK = Object.freeze({ VALID: 'valid', NOT_VALID: 'notValid', TAKEN: 'taken' });

const NICKNAME_PATTERN = /^[A-Za-z0-9]{2,16}$/;

/**
 * Gives the nicknames of the other accounts of the sample data: the friends,
 * the friend request, and the player of the search example (Part 3).
 * @returns {string[]} the nicknames
 */
export function takenNicknames() {
  const { friends, friendRequests, friendSearch } = SAMPLE_DATA.part3;
  return [...friends.map((friend) => friend.nickname), ...friendRequests, friendSearch.notFriend];
}

/**
 * Examines a nickname: the rule of the drafts (M10-03-R2), then the nicknames
 * of the other accounts (M10-03-R3). The text is not trusted.
 * @param {string} text - the typed nickname
 * @param {{ ownNickname?: string | null }} [options] - the nickname of the player now: it is not taken
 * @returns {string} a NICKNAME_CHECK value
 */
export function checkNickname(text, { ownNickname = null } = {}) {
  const nickname = String(text ?? '').trim();
  if (!NICKNAME_PATTERN.test(nickname)) {
    return NICKNAME_CHECK.NOT_VALID;
  }
  const lower = nickname.toLowerCase();
  const isOwn = ownNickname !== null && ownNickname.toLowerCase() === lower;
  const isTaken = !isOwn && takenNicknames().some((taken) => taken.toLowerCase() === lower);
  return isTaken ? NICKNAME_CHECK.TAKEN : NICKNAME_CHECK.VALID;
}

/**
 * Gives the nickname that the App saves: the typed text without spaces at the start and at the end.
 * @param {string} text - the typed nickname
 * @returns {string} the nickname
 */
export function nicknameOf(text) {
  return String(text ?? '').trim();
}

/**
 * Gives the account after a sign-in. The prototype has no account server: the
 * account of a sign-in is the sample account "Jay" (M10-02).
 * @returns {{ nickname: string }} the account
 */
export function sampleAccount() {
  return { nickname: SAMPLE_DATA.part1.hero.nickname };
}
