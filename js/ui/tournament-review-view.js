/**
 * Shows the page P18 (Tournament review) from its model
 * (tournament-review-model.js): the data of the full tournament, the clock
 * sync, the key hands, the AI part, the saved stage reviews, and the fixed bar
 * with "Generate review". It also shows a saved stage review (P18-J). Layout:
 * the drafts P18-tournament-review-v2-1 to -4 of "Poker PRD Part 3".
 *
 * Text goes into the page only as text. Each control has a data attribute that
 * pages/p18-tournament-review.js reads: data-control for a tap, data-key-hand
 * for a key hand, data-stage-review for a saved stage review, and data-rating.
 */
import { POST_AI_KIND } from '../post-tournament-model.js';
import { buildAccentButton, buildConditionsBox, buildGeneratedLine, buildRatingRow } from './ai-result-view.js';
import { buildElement } from './dom.js';
import { buildChangedBar, buildKeyHandList, buildPostStatus, buildTournamentCurveSvg } from './post-tournament-view.js';
import { buildDataTable, buildResult } from './stage-review-view.js';

/** The IDs of the parts of the page. */
export const REVIEW_PART_ID = Object.freeze({
  TITLE: 'post-review-title',
  SIDE: 'post-review-side',
  BODY: 'post-review-body',
  BAR: 'post-review-bar',
  CLOCK_SYNC: 'post-review-clock-sync',
  AI: 'post-review-ai',
});

/**
 * Makes the fixed parts of the page one time: the title bar, the body, and the bar at the bottom.
 * @param {HTMLElement} section - the section of the page
 */
export function buildTournamentReviewFrame(section) {
  section.replaceChildren(
    buildElement('div', { className: 'title-bar post-title-bar' }, [
      buildElement('button', {
        className: 'title-back',
        text: '‹',
        attributes: { type: 'button', 'aria-label': 'Back' },
        data: { control: 'review-back' },
      }),
      buildElement('h1', { className: 'title-text', attributes: { id: REVIEW_PART_ID.TITLE } }),
      buildElement('span', { className: 'title-side post-title-side', attributes: { id: REVIEW_PART_ID.SIDE } }),
    ]),
    buildElement('div', { className: 'post-body', attributes: { id: REVIEW_PART_ID.BODY } }),
    buildElement('div', { className: 'post-bar', attributes: { id: REVIEW_PART_ID.BAR, hidden: '' } }),
  );
}

/**
 * Shows the model of P18.
 * @param {HTMLElement} section - the section of the page
 * @param {object} model - the model of buildTournamentReviewModel
 */
export function renderTournamentReviewPage(section, model) {
  section.querySelector(`#${REVIEW_PART_ID.TITLE}`).textContent = model.title;
  section.querySelector(`#${REVIEW_PART_ID.SIDE}`).replaceChildren(
    buildElement('button', { className: 'button post-side-button', text: model.resultCardText, attributes: { type: 'button' }, data: { control: 'result-card' } }),
  );
  const parts = [
    buildElement('h2', { className: 'post-name', text: model.name }),
    buildSummaryBox(model.summary),
    buildElement('h3', { className: 'post-section-title', text: model.curveTitle }),
    model.curve
      ? buildElement('div', { className: 'post-curve' }, [buildTournamentCurveSvg(model.curve, model.curveTitle)])
      : buildElement('div', { className: 'post-curve is-empty', text: model.curveEmptyText }),
    buildStatsBox(model.stats),
    model.unexplained ? buildUnexplainedBox(model.unexplained) : null,
    ...(model.milestones ? buildMilestones(model.milestones) : []),
    buildClockSync(model.clockSync),
    buildElement('h3', { className: 'post-section-title', text: model.keyHands.title }),
    buildKeyHandList(model.keyHands.rows, model.keyHands.emptyText, { isCompact: false }),
    buildAiPart(model.aiTitle, model.ai),
    ...buildStageReviews(model.stageReviews),
  ];
  section.querySelector(`#${REVIEW_PART_ID.BODY}`).replaceChildren(...parts.filter((part) => part !== null));
  renderBar(section.querySelector(`#${REVIEW_PART_ID.BAR}`), model.generateBar);
}

/**
 * Shows a saved stage review that P18 opened (P18-J): the read-only strip, the saved data, and the result.
 * @param {HTMLElement} section - the section of the page
 * @param {object} model - the model of buildSavedStageReviewModel
 */
export function renderSavedStageReview(section, model) {
  section.querySelector(`#${REVIEW_PART_ID.TITLE}`).textContent = model.title;
  section.querySelector(`#${REVIEW_PART_ID.SIDE}`).replaceChildren();
  section.querySelector(`#${REVIEW_PART_ID.BODY}`).replaceChildren(
    buildElement('div', { className: 'post-read-only' }, [
      buildElement('div', { className: 'post-read-only-text' }, [
        buildElement('div', { className: 'post-read-only-title', text: model.readOnlyBar.title }),
        buildElement('div', { className: 'post-read-only-line', text: model.readOnlyBar.line }),
      ]),
      buildElement('span', { className: 'post-tag', text: model.readOnlyBar.tag }),
    ]),
    buildDataTable(model.rows),
    ...buildResult(model.ai),
  );
  renderBar(section.querySelector(`#${REVIEW_PART_ID.BAR}`), null);
}

// ---- Data part ---------------------------------------------------------------

/** The result, the duration, and the Levels played in one box (draft P18-A). */
function buildSummaryBox(items) {
  return buildElement(
    'div',
    { className: 'post-summary-box' },
    items.map((item) =>
      buildElement('div', { className: 'post-summary-cell' }, [
        buildElement('div', { className: 'post-summary-value', text: item.value }),
        buildElement('div', { className: 'post-summary-label', text: item.label }),
      ]),
    ),
  );
}

function buildStatsBox(stats) {
  const cell = (label, value, line) =>
    buildElement('div', { className: 'post-stats-cell' }, [
      buildElement('div', { className: 'post-stats-label', text: label }),
      buildElement('div', { className: 'post-stats-value', text: value }),
      buildElement('div', { className: 'post-stats-line', text: line }),
    ]);
  return buildElement('div', { className: 'post-stats' }, [
    buildElement('div', { className: 'post-stats-row' }, [
      cell(stats.coverageLabel, stats.coverage, stats.recordedLine),
      cell(stats.completenessLabel, stats.completeness, stats.completenessLine),
    ]),
    buildElement('div', { className: 'post-stats-kinds', text: stats.kindsLine }),
  ]);
}

function buildUnexplainedBox(unexplained) {
  return buildElement('div', { className: 'post-unexplained' }, [
    buildElement('div', { className: 'post-unexplained-row' }, [
      buildElement('span', { className: 'post-unexplained-label', text: unexplained.label }),
      buildElement('span', { className: 'post-unexplained-total', text: unexplained.total }),
    ]),
    buildElement('div', { className: 'post-unexplained-row is-detail' }, [
      buildElement('span', { text: unexplained.largest }),
      buildElement('span', { text: unexplained.count }),
    ]),
  ]);
}

function buildMilestones(milestones) {
  return [
    buildElement('h3', { className: 'post-section-title', text: milestones.title }),
    buildElement(
      'dl',
      { className: 'post-rows' },
      milestones.rows.flatMap((row) => [
        buildElement('dt', { className: 'post-row-label', text: row.label }),
        buildElement('dd', { className: 'post-row-value', text: row.value }),
      ]),
    ),
  ];
}

function buildClockSync(sync) {
  return buildElement('div', { className: 'post-sync', attributes: { id: REVIEW_PART_ID.CLOCK_SYNC } }, [
    buildElement('div', { className: 'post-section-head' }, [
      buildElement('h3', { className: 'post-section-title', text: sync.title }),
      buildElement('span', { className: 'post-section-side', text: sync.side }),
    ]),
    buildElement(
      'div',
      { className: 'post-sync-box' },
      sync.cells.map((cell) =>
        buildElement('div', { className: 'post-sync-cell' }, [
          buildElement('div', { className: 'post-sync-value', text: cell.value }),
          buildElement('div', { className: 'post-sync-label', text: cell.label }),
        ]),
      ),
    ),
  ]);
}

// ---- AI part ---------------------------------------------------------------

function buildAiPart(title, ai) {
  if (ai.kind !== POST_AI_KIND.RESULT) {
    return buildElement('div', { className: 'post-ai', attributes: { id: REVIEW_PART_ID.AI } }, [
      buildElement('h3', { className: 'post-section-title', text: title }),
      buildPostStatus(ai, { hasInlineKey: false }),
    ]);
  }
  return buildElement('div', { className: 'post-ai', attributes: { id: REVIEW_PART_ID.AI } }, [
    ai.changed ? buildChangedBar(ai.changed) : null,
    buildElement('div', { className: 'post-section-head' }, [
      buildElement('h3', { className: 'post-section-title', text: ai.title }),
      buildGeneratedLine(ai.generatedText),
    ]),
    ...ai.stages.map((stage) =>
      buildElement('div', { className: 'post-ai-stage' }, [
        buildElement('h4', { className: 'post-ai-stage-title', text: stage.title }),
        buildElement('p', { className: 'post-ai-stage-line', text: stage.line }),
        buildElement('p', { className: 'post-ai-text', text: stage.text }),
      ]),
    ),
    ai.noSampleText ? buildElement('p', { className: 'post-ai-text', text: ai.noSampleText }) : null,
    ...[ai.repeatedProblem, ai.nextTournament]
      .filter((item) => item !== null)
      .map((item) =>
        buildElement('div', { className: 'post-ai-stage' }, [
          buildElement('h4', { className: 'post-ai-stage-title', text: item.title }),
          buildElement('p', { className: 'post-ai-text', text: item.text }),
        ]),
      ),
    buildConditionsBox(ai),
    buildRatingRow(ai.rating),
  ]);
}

function buildStageReviews(reviews) {
  const title = buildElement('h3', { className: 'post-section-title', text: reviews.title });
  if (reviews.rows.length === 0) {
    return [title, buildElement('p', { className: 'post-empty', text: reviews.emptyText })];
  }
  return [
    title,
    ...reviews.rows.map((row) =>
      buildElement('button', { className: 'post-stage-review', attributes: { type: 'button' }, data: { stageReview: row.reviewId } }, [
        buildElement('span', { className: 'post-stage-review-text' }, [
          buildElement('span', { className: 'post-stage-review-title', text: row.title }),
          buildElement('span', { className: 'post-stage-review-range', text: row.range }),
        ]),
        buildElement('span', { className: 'post-chevron', text: '›', attributes: { 'aria-hidden': 'true' } }),
      ]),
    ),
  ];
}

/** The fixed bar with "Generate review" while the tournament has no saved summary (P3-Q39). */
function renderBar(bar, generateBar) {
  bar.hidden = generateBar === null;
  bar.replaceChildren(...(generateBar ? [buildAccentButton(generateBar.text, 'generate', 'post-bar-action')] : []));
}
