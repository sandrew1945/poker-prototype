/**
 * Shows the page P12 (Stage review) from its model (stage-review-model.js):
 * the bar of new data or of an earlier review, the stage control, the data of
 * the stage, the notable hands, the AI part, the keys, the earlier reviews, and
 * the sheet "Select a stage". Layout: the drafts P12-stage-review-v2-1 to -6
 * of "Poker PRD Part 3".
 *
 * Text goes into the page only as text. Each control has a data attribute
 * that pages/p12-stage-review.js reads: data-control for a tap, data-segment
 * for the stage control, data-stage-level and data-stage-node for the sheet,
 * data-key-hand for a notable hand, data-review for "View", and data-rating.
 */
import { STAGE_AI_KIND } from '../stage-review-model.js';
import {
  buildAccentButton, buildConditionsBox, buildGeneratedLine, buildRatingRow, buildStatusBox, STATUS_BOX_KIND,
} from './ai-result-view.js';
import { buildCurveSvg } from './chips-page-view.js';
import { buildElement } from './dom.js';
import { buildHandMark } from './tag-sheet-view.js';

/**
 * The chip curve of P12 is as low as the chart of the draft P12-C (about 104 units), so that the key of the AI part
 * shows on the first screen (Part 3, section 5.3: the frequent controls are in the lower half of the phone frame).
 */
const STAGE_CURVE = Object.freeze({ width: 343, height: 108, left: 28, right: 28, top: 36, bottom: 42, levelLabelY: 14, depthLabelY: 102 });

/**
 * Makes the fixed parts of the page one time: the title bar, the bars, the body, and the layer of the sheet.
 * @param {HTMLElement} section - the section of the page
 */
export function buildStageReviewFrame(section) {
  section.replaceChildren(
    buildElement('div', { className: 'title-bar' }, [
      buildElement('button', {
        className: 'title-back',
        text: '‹',
        attributes: { type: 'button', 'aria-label': 'Back' },
        data: { control: 'stage-back' },
      }),
      buildElement('h1', { className: 'title-text', attributes: { id: 'stage-title' } }),
      buildElement('span', { className: 'title-side' }),
    ]),
    buildElement('div', { className: 'stage-bar', attributes: { id: 'stage-bar', hidden: '' } }),
    buildElement('div', { className: 'stage-body', attributes: { id: 'stage-body' } }),
    buildElement('div', { className: 'detail-layer stage-layer', attributes: { id: 'stage-layer', hidden: '' } }),
  );
}

/**
 * Shows the model of the page.
 * @param {HTMLElement} section - the section of the page
 * @param {object} model - the model of stage-review-model.js
 */
export function renderStageReviewPage(section, model) {
  section.querySelector('#stage-title').textContent = model.title;
  renderBar(section.querySelector('#stage-bar'), model);
  section.querySelector('#stage-body').replaceChildren(
    ...(model.segments ? [buildSegments(model.segments), buildElement('p', { className: 'stage-line', text: model.stageLine })] : []),
    ...(model.curve ? [buildElement('div', { className: 'chips-curve stage-curve' }, [buildCurveSvg(model.curve, STAGE_CURVE)])] : []),
    buildDataTable(model.rows),
    ...(model.keyHands ? buildKeyHands(model.keyHands) : []),
    ...(model.chipsPrompt ? [buildChipsPrompt(model.chipsPrompt)] : []),
    ...buildAiPart(model.ai),
    ...(model.recordKeys ? [buildRecordKeys(model.recordKeys)] : []),
    ...(model.earlierReviews ? buildEarlierReviews(model.earlierReviews) : []),
    buildBackToMain(model.backToMain),
  );
  renderSheet(section.querySelector('#stage-layer'), model.sheet);
}

/** The bar "New data" with "Regenerate" (P12-Q), or the title strip of an earlier review (P12-K). */
function renderBar(bar, model) {
  bar.hidden = !model.newDataBar && !model.readOnlyBar;
  bar.className = model.readOnlyBar ? 'stage-bar is-read-only' : 'stage-bar';
  if (model.newDataBar) {
    bar.replaceChildren(
      buildElement('div', { className: 'stage-bar-text' }, [
        buildElement('div', { className: 'stage-bar-title', text: model.newDataBar.title }),
        buildElement('div', { className: 'stage-bar-line', text: model.newDataBar.text }),
      ]),
      buildAccentButton(model.newDataBar.actionText, 'regenerate', 'stage-bar-action'),
    );
    return;
  }
  bar.replaceChildren(
    ...(model.readOnlyBar
      ? [
          buildElement('span', { className: 'stage-bar-title', text: model.readOnlyBar.title }),
          buildElement('span', { className: 'stage-bar-tag', text: model.readOnlyBar.tag }),
        ]
      : []),
  );
}

/** The stage control: "Since last review", "Tournament so far", and "Other stage" (M6-02-R2, R18). */
function buildSegments(segments) {
  return buildElement(
    'div',
    { className: 'stage-segments', attributes: { role: 'group' } },
    segments.map((segment) =>
      buildElement('button', {
        className: segment.isSelected ? 'stage-segment is-selected' : 'stage-segment',
        text: segment.text,
        attributes: { type: 'button', 'aria-pressed': String(segment.isSelected) },
        data: { segment: segment.id },
      }),
    ),
  );
}

/**
 * The rows of the data of a stage, for example "Balance now", "Blinds", and "Hands" (P12, P18-P).
 * @param {{ label: string, value: string, detail?: string | null, isPending?: boolean }[]} rows - the rows; "detail" is
 *   a second line, for example the last confirmed balance
 * @returns {HTMLElement} the list
 */
export function buildDataTable(rows) {
  return buildElement(
    'dl',
    { className: 'stage-data' },
    rows.flatMap((row) => [
      buildElement('dt', { className: 'stage-data-label', text: row.label }),
      buildElement('dd', { className: row.isPending ? 'stage-data-value is-pending' : 'stage-data-value' }, [
        buildElement('span', { text: row.value }),
        row.detail ? buildElement('span', { className: 'stage-data-detail', text: row.detail }) : null,
      ]),
    ]),
  );
}

/** The notable hands (M6-02-R6): the number, the cards and the position, the marks, and the status. A tap opens P08. */
function buildKeyHands(keyHands) {
  const title = buildElement('h3', { className: 'stage-section-title', text: keyHands.title });
  if (keyHands.rows.length === 0) {
    return [title, buildElement('p', { className: 'stage-empty', text: keyHands.emptyText })];
  }
  const rows = keyHands.rows.map((row) =>
    buildElement('button', { className: 'stage-key-hand', attributes: { type: 'button' }, data: { keyHand: String(row.recordId) } }, [
      buildElement('span', { className: 'stage-key-number', text: row.numberText }),
      buildElement('span', { className: 'stage-key-line', text: row.line }),
      buildElement('span', { className: 'stage-key-marks' }, row.marks.map(buildHandMark)),
      buildElement('span', { className: 'stage-key-status', text: row.status }),
      buildElement('span', { className: 'stage-chevron', text: '›', attributes: { 'aria-hidden': 'true' } }),
    ]),
  );
  return [title, buildElement('div', { className: 'stage-key-hands' }, rows)];
}

// ---- AI part ---------------------------------------------------------------

function buildAiPart(ai) {
  if (ai.kind === STAGE_AI_KIND.NOT_MADE) {
    return [
      buildElement('div', { className: 'stage-ai-box' }, [
        buildElement('div', { className: 'stage-ai-title', text: ai.title }),
        buildElement('p', { className: 'stage-ai-text', text: ai.text }),
        ai.network ? buildNetworkNote(ai.network) : null,
        buildAccentButton(ai.action.text, ai.action.control, 'stage-ai-action'),
      ]),
    ];
  }
  if (ai.kind === STAGE_AI_KIND.PROGRESS) {
    return [buildStatusBox({ kind: STATUS_BOX_KIND.PROGRESS, title: ai.title, lines: ai.lines })];
  }
  if (ai.kind === STAGE_AI_KIND.NOTICE) {
    return [buildStatusBox({ kind: STATUS_BOX_KIND.NOTICE, title: ai.title, lines: ai.lines, action: ai.action })];
  }
  return buildResult(ai);
}

/**
 * With no network, before the tap: the AI part needs the network, and the data do not (the table of the draft
 * P12-stage-review-v2-3). "Generate review" stays below it.
 */
function buildNetworkNote(note) {
  return buildElement('div', { className: 'stage-ai-network', attributes: { role: 'status' } }, [
    buildElement('span', { className: 'ai-notice-mark', text: '!', attributes: { 'aria-hidden': 'true' } }),
    buildElement('div', { className: 'stage-ai-network-text' }, [
      buildElement('div', { className: 'stage-ai-network-title', text: note.title }),
      buildElement('div', { className: 'stage-ai-network-line', text: note.text }),
    ]),
  ]);
}

/**
 * The result (P12-O, P12-Q, P12-K, P12-L, and P18-P): the AI summary, the advice, the conditions and limits, the
 * time, and the rating.
 * @param {object} result - the AI part of a model with a result
 * @returns {HTMLElement[]} the elements
 */
export function buildResult(result) {
  return [
    result.head ? buildElement('p', { className: 'stage-result-head', text: result.head }) : null,
    buildElement('h3', { className: 'stage-section-title', text: result.summaryTitle }),
    buildElement(
      'div',
      { className: 'stage-summary' },
      result.summary.map((line) => buildElement('p', { className: 'stage-summary-line', text: line })),
    ),
    buildElement('h3', { className: 'stage-section-title', text: result.adviceTitle }),
    buildNextLevel(result.nextLevel),
    result.chipsPrompt ? buildChipsPrompt(result.chipsPrompt) : null,
    ...result.advice.map((item) =>
      buildElement('div', { className: 'stage-advice' }, [
        buildElement('p', { className: 'stage-advice-text', text: item.text }),
        buildElement('p', { className: 'stage-advice-basis', text: item.basis }),
      ]),
    ),
    buildConditionsBox(result),
    result.generatedText ? buildGeneratedLine(result.generatedText) : null,
    // A stage review that P18 opens (P18-P) shows its saved rating as text (card POKER-36).
    result.ratingText
      ? buildElement('p', { className: 'stage-rating-text', text: result.ratingText })
      : buildElement('div', { attributes: { 'data-review-id': result.reviewId } }, [buildRatingRow(result.rating)]),
  ].filter((element) => element !== null);
}

/** The next Level with the BB depth (M6-03-R3), or "Next level: unknown" (M6-03-R4, P12-L). */
function buildNextLevel(next) {
  return buildElement('div', { className: next.isUnknown ? 'stage-next-level is-unknown' : 'stage-next-level' }, [
    buildElement('span', { className: 'stage-next-level-text', text: next.text }),
    next.detail ? buildElement('span', { className: 'stage-next-level-detail', text: next.detail }) : null,
  ]);
}

/** The prompt "You can record chips first." (M6-03-R9, P12-P, P12-L). It does not block the page. */
function buildChipsPrompt(part) {
  return buildElement('div', { className: 'stage-no-snapshot' }, [
    buildElement('div', { className: 'stage-no-snapshot-text' }, [
      buildElement('div', { className: 'stage-no-snapshot-title', text: part.title }),
      part.lastText ? buildElement('div', { className: 'stage-no-snapshot-line', text: part.lastText }) : null,
      buildElement('div', { className: 'stage-no-snapshot-line', text: part.text }),
    ]),
    buildAccentButton(part.actionText, 'record-chips', 'stage-no-snapshot-action'),
  ]);
}

function buildRecordKeys(keys) {
  const key = (text, control) => buildElement('button', { className: 'button', text, attributes: { type: 'button' }, data: { control } });
  return buildElement('div', { className: 'stage-record-keys' }, [key(keys.recordChipsText, 'record-chips'), key(keys.completeText, 'complete')]);
}

function buildEarlierReviews(earlier) {
  return [
    buildElement('h3', { className: 'stage-section-title', text: earlier.title }),
    ...earlier.rows.map((row) =>
      buildElement('button', { className: 'stage-earlier', attributes: { type: 'button' }, data: { review: row.reviewId } }, [
        buildElement('span', { className: 'stage-earlier-text', text: row.text }),
        buildElement('span', { className: 'stage-earlier-view', text: row.viewText }),
        buildElement('span', { className: 'stage-chevron', text: '›', attributes: { 'aria-hidden': 'true' } }),
      ]),
    ),
  ];
}

function buildBackToMain(key) {
  const button = buildElement('button', {
    className: key.isAccent ? 'button button-accent stage-back-main' : 'button stage-back-main',
    text: key.text,
    attributes: { type: 'button' },
    data: { control: 'back-to-main' },
  });
  button.disabled = !key.isEnabled;
  return button;
}

// ---- Sheet "Select a stage" (P12-D, P12-E) ---------------------------------

function renderSheet(layer, sheet) {
  layer.hidden = sheet === null;
  if (!sheet) {
    layer.replaceChildren();
    return;
  }
  layer.replaceChildren(
    buildElement('div', { className: 'detail-sheet stage-sheet', attributes: { role: 'dialog', 'aria-label': sheet.title } }, [
      buildElement('div', { className: 'stage-sheet-head' }, [
        buildElement('h2', { className: 'stage-sheet-title', text: sheet.title }),
        buildElement('button', {
          className: 'stage-sheet-close',
          text: '×',
          attributes: { type: 'button', 'aria-label': sheet.closeText },
          data: { control: 'sheet-close' },
        }),
      ]),
      buildElement('h3', { className: 'stage-section-title', text: sheet.levelTitle }),
      buildElement(
        'div',
        { className: 'stage-sheet-levels' },
        sheet.levels.map((level) =>
          buildElement('button', {
            className: level.isSelected ? 'chip is-selected' : 'chip',
            text: level.levelId,
            attributes: { type: 'button', 'aria-pressed': String(level.isSelected) },
            data: { stageLevel: level.levelId },
          }),
        ),
      ),
      ...sheet.nodes.map((node) =>
        buildElement(
          'button',
          {
            className: node.isSelected ? 'stage-node is-selected' : 'stage-node',
            attributes: { type: 'button', 'aria-pressed': String(node.isSelected) },
            data: { stageNode: node.kind },
          },
          [
            buildElement('span', { className: 'stage-node-label', text: node.label }),
            buildElement('span', { className: 'stage-node-detail', text: node.detail }),
          ],
        ),
      ),
    ]),
  );
}
