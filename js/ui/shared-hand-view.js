/**
 * Shows the page P17 (Read-only share page) from its model
 * (shared-hand-model.js): the address bar of the browser, the name of the
 * product, the card of the share, the legend of the highlight, and the part
 * that tells the visitor about the App (P17-A, P17-C), or "Sharing has
 * stopped" (P17-B). On a wide screen, the page has the layout of the desktop
 * browser (P17-C): the CSS of ".share-browser" changes it.
 *
 * The page has no status bar, no tab bar, and no control of the App. A strip
 * of the prototype tools gives a back control. The link preview in a chat
 * application (P17-D) is an example of a different application: it has the
 * mark "System screen (example)". Text goes into the page only as text.
 */
import { SHARE_PAGE_TEXT } from '../share-labels.js';
import { SHARED_PAGE_KIND } from '../shared-hand-model.js';
import { buildButton, buildElement } from './dom.js';
import { buildShareCard } from './hand-card-view.js';

/** The controls of P17. pages/p17-share-page.js maps them to their actions. */
export const SHARED_PAGE_CONTROL = Object.freeze({
  BACK: 'shared-back',
  GET_THE_APP: 'shared-get-app',
  OPEN_LINK: 'shared-open-link',
});

const SYSTEM_SCREEN_MARK = 'System screen (example)';

/**
 * Makes the parts of P17.
 * @param {object} model - the model of buildSharedHandModel()
 * @returns {HTMLElement[]} the parts
 */
export function buildSharedHandPage(model) {
  const toolStrip = buildToolStrip(model.kind === SHARED_PAGE_KIND.LINK_PREVIEW ? SYSTEM_SCREEN_MARK : SHARE_PAGE_TEXT.BROWSER_MARK);
  if (model.kind === SHARED_PAGE_KIND.LINK_PREVIEW) {
    return [toolStrip, buildLinkPreview(model.preview)];
  }
  return [
    toolStrip,
    buildElement('div', { className: 'share-browser' }, [
      buildElement('div', { className: 'browser-tab', text: SHARE_PAGE_TEXT.TAB_TITLE }),
      buildElement('div', { className: 'browser-address', text: model.addressText }),
      buildElement('div', { className: 'share-page' }, [
        buildElement('div', { className: 'share-page-head' }, [
          buildElement('span', { className: 'share-page-product', text: SHARE_PAGE_TEXT.PRODUCT_NAME }),
          buildElement('span', { className: 'muted', text: SHARE_PAGE_TEXT.PAGE_TITLE }),
        ]),
        ...(model.kind === SHARED_PAGE_KIND.HAND ? buildSharedHand(model) : buildStopped(model)),
        buildIntroduction(model.introduction),
      ]),
    ]),
  ];
}

function buildToolStrip(markText) {
  return buildElement('div', { className: 'shared-tool-strip' }, [
    buildElement('span', { className: 'tool-mark', text: markText }),
    buildButton(SHARE_PAGE_TEXT.BACK, { className: 'tools-strip-button', data: { control: SHARED_PAGE_CONTROL.BACK } }),
  ]);
}

function buildSharedHand(model) {
  return [
    buildShareCard(model.card, { className: 'share-card-page' }),
    buildElement('div', { className: 'share-page-legend' }, [
      buildElement('span', { className: 'detail-legend-swatch is-unsure', attributes: { 'aria-hidden': 'true' } }),
      buildElement('span', { text: model.legend }),
    ]),
    buildElement('p', { className: 'share-page-read-only', text: model.readOnlyText }),
  ];
}

function buildStopped(model) {
  return [
    buildElement('div', { className: 'share-page-stopped', attributes: { role: 'status' } }, [
      buildElement('h1', { className: 'share-page-stopped-title', text: model.title }),
      buildElement('p', { className: 'muted', text: model.line }),
    ]),
  ];
}

/** The part about the App below the hand content (M7-06-R11). "Get the app" is not the main action: no accent color. */
function buildIntroduction(introduction) {
  return buildElement('div', { className: 'share-page-intro' }, [
    buildElement('div', { className: 'share-page-intro-text' }, [
      buildElement('span', { className: 'share-page-intro-name', text: introduction.productName }),
      buildElement('span', { className: 'muted', text: introduction.sentence }),
    ]),
    buildButton(introduction.linkText, { className: 'button share-page-get-app', data: { control: SHARED_PAGE_CONTROL.GET_THE_APP } }),
  ]);
}

/** P17-D: the image card and the link preview in a chat application. A tap on the preview opens the link. */
function buildLinkPreview(preview) {
  return buildElement('div', { className: 'chat-application system-screen' }, [
    buildElement('div', { className: 'chat-application-head', text: preview.applicationName }),
    buildElement('div', { className: 'chat-application-body' }, [
      buildElement('div', { className: 'chat-application-bubble is-own' }, [
        buildElement('div', { className: 'chat-application-image', text: preview.imageText }),
        buildElement('button', {
          className: 'chat-application-preview',
          attributes: { type: 'button' },
          data: { control: SHARED_PAGE_CONTROL.OPEN_LINK },
        }, [
          buildElement('span', { className: 'chat-application-preview-title', text: preview.title }),
          ...preview.lines.map((line) => buildElement('span', { className: 'muted', text: line })),
          buildElement('span', { className: 'chat-application-domain', text: preview.domain }),
        ]),
        preview.time ? buildElement('span', { className: 'chat-application-time', text: preview.time }) : null,
      ]),
      buildElement('div', { className: 'chat-application-bubble', text: preview.reply }),
    ]),
  ]);
}
