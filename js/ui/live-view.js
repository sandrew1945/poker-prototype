/**
 * Shows the page P06 (On-site main screen). The shell shows the status bar (shell-view.js).
 * Layout: the drafts P06-live-main-v2-1 to -4 of "Poker PRD Part 2", section 4.4.
 * Typed text goes into the page only as text.
 */
import { CARD_KEYS } from '../card-keys.js';
import {
  continuationTitleText, countsText, firstToCompleteText, handsButtonText, lastSnapshotTexts, LIVE_TEXT,
  nextHandContextText, nextHandTitleText, recentRecordText, resultBarText, toCompleteTitleText,
} from '../labels.js';
import { canAddFoldCards, draftQueue, findRecord, lastChipSnapshot, recentRecords } from '../tournament.js';
import { CLOCK_STATUS } from '../tournament-status.js';
import { renderResultStrip } from './chip-notice-view.js';
import { buildElement, getElement, setText, setVisible } from './dom.js';

/**
 * Shows the page P06.
 * @param {object} tournament - the tournament
 * @param {{ isNetworkOn: boolean, chipStripLines?: string[] | null }} options - the simulated conditions that the
 *   page shows, and the lines of the result strip of a snapshot (draft P10-C), or null
 */
export function renderLiveScreen(tournament, { isNetworkOn, chipStripLines = null }) {
  setText(getElement('live-title'), tournament.name);
  setText(getElement('live-offline'), LIVE_TEXT.OFFLINE);
  setVisible(getElement('live-offline'), !isNetworkOn);
  renderContinuationBar(tournament);
  renderBreakCards(tournament);
  setText(getElement('next-hand-title'), nextHandTitleText(tournament.nextHandNumber));
  setText(getElement('next-hand-context'), nextHandContextText(tournament));
  renderRecords(tournament);
  renderResultBar(tournament, isNetworkOn, chipStripLines !== null);
  renderResultStrip(getElement('chip-result-bar'), chipStripLines);
  renderCardKeys(tournament);
  setText(getElement('hands-button'), handsButtonText(tournament.counts.pending));
}

/** Builds the card keys one time: two rows of eight keys (draft P06-E). */
export function buildCardKeys() {
  const keys = CARD_KEYS.map((key) =>
    buildElement('button', {
      className: 'key card-key',
      text: key.label,
      attributes: { type: 'button', 'aria-label': key.hint ? `${key.label} ${key.hint}` : key.label },
      data: { cardKey: key.id },
    }),
  );
  getElement('card-keys').replaceChildren(...keys);
}

function renderContinuationBar(tournament) {
  const record =
    tournament.continuationHandNumber === null ? null : findRecord(tournament, tournament.continuationHandNumber);
  setVisible(getElement('continuation-bar'), record !== null);
  if (!record) {
    return;
  }
  setText(getElement('continuation-title'), continuationTitleText(record.handNumber));
  setText(getElement('continuation-raw'), record.text);
}

/** During a break, the hands to complete and the last snapshot come first (section 4.1, S3). */
function renderBreakCards(tournament) {
  const isBreak = tournament.clock.status === CLOCK_STATUS.BREAK;
  setVisible(getElement('break-cards'), isBreak);
  if (!isBreak) {
    return;
  }
  const [first] = draftQueue(tournament);
  setText(getElement('to-complete-title'), toCompleteTitleText(tournament.counts.pending));
  setText(getElement('to-complete-first'), first ? firstToCompleteText(first) : '');
  const snapshot = lastChipSnapshot(tournament);
  setVisible(getElement('snapshot-card'), snapshot !== null);
  if (snapshot) {
    const texts = lastSnapshotTexts(snapshot, tournament.structure);
    setText(getElement('snapshot-title'), texts.title);
    setText(getElement('snapshot-detail'), texts.detail);
  }
}

function renderRecords(tournament) {
  const hasRecords = tournament.records.length > 0;
  setVisible(getElement('records-summary'), hasRecords);
  setVisible(getElement('no-records'), !hasRecords);
  if (!hasRecords) {
    return;
  }
  setText(getElement('session-counts'), countsText(tournament.counts));
  getElement('recent-records').replaceChildren(...recentRecords(tournament).map(buildRecordRow));
}

/** A row of the last records is one control: a Draft opens P07, a different record opens P08 (M4-04-R12). */
function buildRecordRow(record) {
  const { head, main, tag } = recentRecordText(record);
  const tagElement = tag ? buildElement('span', { className: tagClassName(tag), text: tag }) : null;
  const row = buildElement(
    'button',
    { className: 'recent-record', attributes: { type: 'button' }, data: { record: String(record.handNumber) } },
    [
      buildElement('span', { className: 'recent-record-head', text: head }),
      buildElement('span', { className: 'recent-record-main', text: main }),
      tagElement,
      buildElement('span', { className: 'recent-record-arrow', text: '›', attributes: { 'aria-hidden': 'true' } }),
    ],
  );
  return buildElement('li', {}, [row]);
}

function tagClassName(tag) {
  return tag === LIVE_TEXT.DRAFT ? 'tag tag-draft' : 'tag tag-parse';
}

/** The result strip of the last record. The strip of a new snapshot shows in its place (draft P10-C). */
function renderResultBar(tournament, isNetworkOn, isSnapshotStripShown) {
  const { lastResult } = tournament;
  setVisible(getElement('record-result-bar'), lastResult !== null && !isSnapshotStripShown);
  if (!lastResult || isSnapshotStripShown) {
    return;
  }
  setText(getElement('record-result-text'), resultBarText(lastResult, isNetworkOn));
  setVisible(getElement('undo-button'), lastResult.canUndo);
  const addCardsButton = getElement('add-cards-button');
  setVisible(addCardsButton, canAddFoldCards(tournament));
  addCardsButton.setAttribute('aria-pressed', String(tournament.cardKeysHandNumber !== null));
}

/** The card keys show above the lower half. The keys of the saved hole cards are marked (draft P06-E). */
function renderCardKeys(tournament) {
  const handNumber = tournament.cardKeysHandNumber;
  const record = handNumber === null ? null : findRecord(tournament, handNumber);
  const keys = getElement('card-keys');
  setVisible(keys, record !== null);
  if (!record) {
    return;
  }
  const chosen = Array.from(record.holeCards ?? '');
  for (const keyButton of keys.children) {
    keyButton.classList.toggle('is-selected', chosen.includes(keyButton.dataset.cardKey));
  }
}
