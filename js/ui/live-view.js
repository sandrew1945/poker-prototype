/**
 * Shows the page P06 (现场主屏). The shell shows the status bar (shell-view.js).
 * Layout: page drafts P06-A and P06-B of "Poker PRD Part 2", section 4.4.
 */
import {
  continuationTitleText, countsText, handsButtonText, nextHandContextText, recentRecordText, resultBarText,
} from '../labels.js';
import { findRecord, recentRecords } from '../tournament.js';
import { createElement, getElement, setText, setVisible } from './dom.js';

/**
 * Shows the page P06.
 * @param {object} tournament - the tournament
 */
export function renderLiveScreen(tournament) {
  setText(getElement('live-title'), tournament.name);
  renderContinuationBar(tournament);
  setText(getElement('next-hand-title'), `下一手：第 ${tournament.nextHandNumber} 手`);
  setText(getElement('next-hand-context'), nextHandContextText(tournament));
  setText(getElement('session-counts'), countsText(tournament.counts));
  renderRecentRecords(tournament);
  renderResultBar(tournament.lastResult);
  setText(getElement('hands-button'), handsButtonText(tournament.counts.pending));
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

function renderRecentRecords(tournament) {
  const items = recentRecords(tournament).map((record) => {
    const { main, tag } = recentRecordText(record);
    const item = createElement('li', { className: 'recent-record' });
    item.append(createElement('span', { className: 'recent-record-main', text: main }));
    item.append(createElement('span', { className: 'recent-record-tag', text: tag }));
    return item;
  });
  getElement('recent-records').replaceChildren(...items);
}

function renderResultBar(lastResult) {
  setVisible(getElement('record-result-bar'), lastResult !== null);
  if (!lastResult) {
    return;
  }
  setText(getElement('record-result-text'), resultBarText(lastResult));
  setVisible(getElement('undo-button'), lastResult.canUndo);
}
