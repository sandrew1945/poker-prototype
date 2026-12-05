/**
 * The content of the page P17 (Read-only share page): the browser page that
 * shows one shared hand to a person who does not have the App (drafts
 * P17-share-page-v2-1 and -2 of "Poker PRD Part 3"). The route has the ID of
 * the link, for example "#/P17/7Fq2x9".
 *
 * The page shows only the card of the share: the fields that the player did
 * not hide (M7-06-R4, R5). Below the card, it tells the visitor about the App
 * with "Get the app". It does not force an install (M7-06-R11). For a share
 * that stopped, a deleted hand, or a link that is not correct, it shows
 * "Sharing has stopped" with no hand data (P17-B, M7-06-R8).
 *
 * The route "#/P17/preview-<ID>" is the example of the link preview in a chat
 * application (P17-D). It is not a page of the App or of the browser: the tool
 * "State list" opens it. All functions are pure.
 */
import { buildShareCardModel } from './hand-card-model.js';
import { shareContextText } from './hand-card-labels.js';
import { shareAddressText, sharedCardOf } from './share-data.js';
import { SHARE_PAGE_TEXT } from './share-labels.js';

/** The start of the route parameter of the link preview (P17-D). */
export const LINK_PREVIEW_PREFIX = 'preview-';

export const SHARED_PAGE_KIND = Object.freeze({ HAND: 'hand', STOPPED: 'stopped', LINK_PREVIEW: 'linkPreview' });

/**
 * Builds the content of P17.
 * @param {object} data - the session data
 * @param {string} param - the parameter of the route: the ID of the link, or "preview-" and the ID
 * @returns {object} the model: { kind, linkId, addressText, ... }
 */
export function buildSharedHandModel(data, param) {
  const isLinkPreview = param.startsWith(LINK_PREVIEW_PREFIX);
  const linkId = isLinkPreview ? param.slice(LINK_PREVIEW_PREFIX.length) : param;
  const found = sharedCardOf(data, linkId);
  const base = { linkId, addressText: shareAddressText(linkId), introduction: introductionOf() };
  if (isLinkPreview) {
    return { ...base, kind: SHARED_PAGE_KIND.LINK_PREVIEW, preview: linkPreviewOf(found) };
  }
  if (!found) {
    return { ...base, kind: SHARED_PAGE_KIND.STOPPED, title: SHARE_PAGE_TEXT.STOPPED_TITLE, line: SHARE_PAGE_TEXT.STOPPED_LINE };
  }
  return {
    ...base,
    kind: SHARED_PAGE_KIND.HAND,
    card: buildShareCardModel(found.card),
    legend: SHARE_PAGE_TEXT.LEGEND,
    readOnlyText: SHARE_PAGE_TEXT.READ_ONLY,
  };
}

function introductionOf() {
  return { productName: SHARE_PAGE_TEXT.PRODUCT_NAME, sentence: SHARE_PAGE_TEXT.INTRODUCTION, linkText: SHARE_PAGE_TEXT.GET_THE_APP };
}

/** The link preview shows only the shown fields (M7-06-R10): the name of the tournament and the context line. */
function linkPreviewOf(found) {
  const lines = found ? [found.card.tournamentName, shareContextText(found.card.context)].filter((line) => line) : [];
  return {
    title: SHARE_PAGE_TEXT.TAB_TITLE,
    lines,
    domain: SHARE_PAGE_TEXT.PREVIEW_DOMAIN,
    time: found ? found.link.madeAt : null,
    imageText: SHARE_PAGE_TEXT.IMAGE_CARD,
    reply: SHARE_PAGE_TEXT.CHAT_REPLY,
    applicationName: SHARE_PAGE_TEXT.CHAT_APPLICATION,
    hasCard: Boolean(found),
  };
}
