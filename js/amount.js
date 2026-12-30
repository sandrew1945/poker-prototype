/**
 * The conversion bar of the quick input page (P06): the amount in chips and in BB.
 *
 * Source: "Poker PRD Part 2", M4-06. A number with "bb" is a BB multiple.
 * A number without "bb" is an amount of chips. "k" multiplies by 1,000.
 * All functions are pure.
 */

export const AMOUNT_UNIT = Object.freeze({ CHIPS: 'chips', BIG_BLINDS: 'bigBlinds' });

/** The text of the conversion bar with no amount (draft P06-I). */
export const EMPTY_CONVERSION_TEXT = 'Chips and BB of the last amount show here';

const UNKNOWN_VALUE = '—';
const THOUSAND = 1000;

/**
 * An action letter, then a number, then an optional unit. The action must not
 * follow a letter, so the "c" of "abc12" is not an action.
 */
const AMOUNT_PATTERN = /(?<![A-Za-z])(r\+|ai|b|r|c)(\d+(?:\.\d+)?|\.\d+)(k|bb)?/g;

/**
 * Finds the last amount in the shorthand text.
 * @param {string} text - the shorthand text
 * @returns {{ token: string, number: number, unit: string } | null}
 *   the token as typed, the number in its unit, and the unit; null if the text has no amount
 */
export function findLatestAmount(text) {
  let latest = null;
  for (const match of text.matchAll(AMOUNT_PATTERN)) {
    const [, action, digits, suffix = ''] = match;
    const isBigBlinds = suffix === 'bb';
    const multiplier = suffix === 'k' ? THOUSAND : 1;
    latest = {
      token: `${action}${digits}${suffix}`,
      number: Number(digits) * multiplier,
      unit: isBigBlinds ? AMOUNT_UNIT.BIG_BLINDS : AMOUNT_UNIT.CHIPS,
    };
  }
  return latest;
}

/**
 * Converts an amount to chips and to BB.
 * @param {{ number: number, unit: string }} amount - the amount
 * @param {number | null} bigBlind - the BB of the hand; null if it is not known
 * @returns {{ chips: number | null, bigBlinds: number | null }} null for a value that is not known
 */
export function convertAmount(amount, bigBlind) {
  const isBigBlindKnown = isKnownBigBlind(bigBlind);
  if (amount.unit === AMOUNT_UNIT.BIG_BLINDS) {
    return { chips: isBigBlindKnown ? Math.round(amount.number * bigBlind) : null, bigBlinds: amount.number };
  }
  return { chips: Math.round(amount.number), bigBlinds: isBigBlindKnown ? amount.number / bigBlind : null };
}

/**
 * Gives the text of the conversion bar for the last amount of the shorthand text
 * (P07-C6; drafts P06-J, P06-O, and P06-W).
 * Examples: "b1200 = 1,200 chips = 3BB (BB 400)" and "b4000 = 4,000 chips = — BB (BB unknown)".
 * @param {string} text - the shorthand text
 * @param {number | null} bigBlind - the BB of the hand; null if it is not known
 * @returns {string} the text of the conversion bar
 */
export function conversionText(text, bigBlind) {
  const amount = findLatestAmount(text);
  if (!amount) {
    return EMPTY_CONVERSION_TEXT;
  }
  const { chips, bigBlinds } = convertAmount(amount, bigBlind);
  const chipsText = `${chips === null ? UNKNOWN_VALUE : formatChips(chips)} chips`;
  const bigBlindsText = bigBlinds === null ? `${UNKNOWN_VALUE} BB` : `${formatBigBlinds(bigBlinds)}BB`;
  const values =
    amount.unit === AMOUNT_UNIT.BIG_BLINDS ? `${bigBlindsText} = ${chipsText}` : `${chipsText} = ${bigBlindsText}`;
  const bigBlindNote = isKnownBigBlind(bigBlind) ? `(BB ${formatChips(bigBlind)})` : '(BB unknown)';
  return `${amount.token} = ${values} ${bigBlindNote}`;
}

/**
 * Formats a chip count as an absolute value and as a number of BB (M5-02-R11),
 * for example "24,000 (60BB)". With an unknown BB: "24,000 (—)" (M5-02-A9).
 * The BB number of a chip count is a whole number, as the drafts of Part 2
 * show it: "18,400 (61BB)" at BB 300 (P08-J) and "21,300 (53BB)" at BB 400 (P10).
 * @param {number} chips - the number of chips
 * @param {number | null} bigBlind - the BB; null if it is not known
 * @returns {string} the text
 */
export function formatChipsWithBigBlinds(chips, bigBlind) {
  const bigBlindsText = isKnownBigBlind(bigBlind) ? `${Math.round(chips / bigBlind)}BB` : UNKNOWN_VALUE;
  return `${formatChips(chips)} (${bigBlindsText})`;
}

/**
 * Formats a number of chips with thousands separators, for example 24,000.
 * @param {number} chips - the number of chips
 * @returns {string} the formatted number
 */
export function formatChips(chips) {
  return Math.round(chips).toLocaleString('en-US');
}

/**
 * Formats the blinds of a Level, for example "800/1,600/1,600". An Ante that is not known (P1-Q38) shows "—".
 * @param {{ smallBlind: number, bigBlind: number, ante: number | null }} blinds - the blinds
 * @returns {string} the text
 */
export function formatBlinds(blinds) {
  return [blinds.smallBlind, blinds.bigBlind, blinds.ante]
    .map((value) => (Number.isFinite(value) ? formatChips(value) : UNKNOWN_VALUE))
    .join('/');
}

/**
 * Formats a BB multiple with a maximum of two decimals, for example 2.5 or 46.25.
 * @param {number} bigBlinds - the BB multiple
 * @returns {string} the formatted number
 */
export function formatBigBlinds(bigBlinds) {
  return String(Number(bigBlinds.toFixed(2)));
}

function isKnownBigBlind(bigBlind) {
  return Number.isFinite(bigBlind) && bigBlind > 0;
}

const TYPED_SEPARATORS = /[\s,]/g;
const TYPED_AMOUNT_PATTERN = /^(\d+(\.\d+)?|\.\d+)$/;
const TYPED_WHOLE_PATTERN = /^\d+$/;
const TYPED_SIGNED_WHOLE_PATTERN = /^[+-]?\d+$/;

/**
 * Reads an amount that the player typed in a box of P08 (P08-F). Spaces and
 * thousands separators are allowed. The text is not trusted.
 * @param {string} text - the typed text, for example "1,250" or "2.5"
 * @returns {{ isEmpty: boolean, isValid: boolean, value: number | null }} the value; null for an empty or a wrong text
 */
export function readTypedAmount(text) {
  const compact = String(text ?? '').replace(TYPED_SEPARATORS, '');
  if (compact === '') {
    return { isEmpty: true, isValid: true, value: null };
  }
  const isValid = TYPED_AMOUNT_PATTERN.test(compact);
  return { isEmpty: false, isValid, value: isValid ? Number(compact) : null };
}

/**
 * Reads a whole number that the player typed, for example a blind of P08-X.
 * @param {string} text - the typed text, for example "400"
 * @returns {number | null} the number, or null for an empty or a wrong text
 */
export function readTypedWholeNumber(text) {
  const compact = String(text ?? '').replace(TYPED_SEPARATORS, '');
  return TYPED_WHOLE_PATTERN.test(compact) ? Number(compact) : null;
}

/**
 * Reads a net result that the player typed (M4-12-R8): a whole number of chips
 * with an optional sign. The minus sign "−" is also accepted.
 * @param {string} text - the typed text, for example "-1000" or "+6,200"
 * @returns {number | null} the net result, or null for an empty or a wrong text
 */
export function readTypedNet(text) {
  const compact = String(text ?? '').replace(TYPED_SEPARATORS, '').replace('−', '-');
  return TYPED_SIGNED_WHOLE_PATTERN.test(compact) ? Number(compact) : null;
}
