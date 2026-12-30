/**
 * The two pages of P15 (Hand card and share): "Send to friend" and "Share outside" (answer O18, layout L15). Both are pages
 * of P15. The parameter of the route has the internal number of the hand and, for "Share outside", a suffix:
 * "#/P15/26" is "Send to friend", and "#/P15/26-outside" is "Share outside".
 *
 * Sources: "Poker PRD Part 3", M7-04-R1 and M7-05-R1. All functions are pure.
 */

/** A share channel. Each channel keeps its own selection of the shown fields (M7-07-R3). */
export const SHARE_CHANNEL = Object.freeze({ FRIEND: 'friend', OUTSIDE: 'outside' });

const OUTSIDE_SUFFIX = '-outside';
const SHARE_PARAM_PATTERN = /^(\d{1,9})(-outside)?$/;

/**
 * Gives the parameter of the route of a page of P15.
 * @param {number} recordId - the internal number of the hand
 * @param {string} channel - a SHARE_CHANNEL value
 * @returns {string} for example "26" or "26-outside"
 */
export function shareRouteParam(recordId, channel) {
  return `${recordId}${channel === SHARE_CHANNEL.OUTSIDE ? OUTSIDE_SUFFIX : ''}`;
}

/**
 * Reads the parameter of a route of P15. The route can come from the address of the browser, so it is not trusted.
 * @param {unknown} param - the parameter
 * @returns {{ recordId: number, channel: string } | null} the hand and the channel, or null for a different parameter
 */
export function readShareRouteParam(param) {
  const match = SHARE_PARAM_PATTERN.exec(String(param ?? ''));
  return match ? { recordId: Number(match[1]), channel: match[2] ? SHARE_CHANNEL.OUTSIDE : SHARE_CHANNEL.FRIEND } : null;
}
