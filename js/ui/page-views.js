/**
 * Builds the content of two pages of the prototype tools: the card of a test
 * task and the list of the test results. They are not pages of the App.
 */
import { formatDateTime, formatSeconds, formatYesNo, limitText, medianTimedTaskMs, sessionStatus } from '../results.js';
import { timingNote } from '../session-plan.js';
import { buildElement } from './dom.js';

/**
 * Builds the card of a test task: the instruction before the task.
 * @param {{ task: object, taskNumber: number, taskCount: number, previousRow: object | null }} card - the task
 * @returns {HTMLElement[]} the elements of the card
 */
export function buildTaskCard({ task, taskNumber, taskCount, previousRow }) {
  return [
    buildElement('p', { className: 'page-note', text: `Test ${taskNumber}/${taskCount}` }),
    buildElement('h1', { className: 'page-title', text: `${task.taskId} ${task.name} · ${task.variant}` }),
    buildElement('div', { className: 'test-hand' }, [
      buildElement('div', { className: 'test-hand-label', text: 'Instruction' }),
      buildElement('p', { className: 'test-hand-text', text: task.instruction }),
      task.reference === null ? null : buildReference(task.reference),
    ]),
    buildElement('p', { className: 'page-note', text: timingNote(task) }),
    previousRow ? buildElement('p', { className: 'page-note', text: previousRowText(previousRow) }) : null,
  ].filter((element) => element !== null);
}

function buildReference(reference) {
  return buildElement('div', {}, [
    buildElement('div', { className: 'test-hand-label', text: 'Reference input' }),
    buildElement('p', { className: 'test-hand-reference', text: reference }),
    buildElement('p', {
      className: 'page-note',
      text: 'Use the poker keyboard. BB and BTN are position keys. bb is the unit key.',
    }),
  ]);
}

function previousRowText(row) {
  return `Previous task: ${row.result}, time ${formatSeconds(row.timeMs)} s.`;
}

/**
 * Builds the list of the test results: one block for each session, one row for each task.
 * @param {object[]} sessions - the sessions, the oldest first
 * @returns {HTMLElement[]} the blocks
 */
export function buildResultSessions(sessions) {
  if (sessions.length === 0) {
    return [buildElement('p', { className: 'page-note', text: 'No test results yet.' })];
  }
  return sessions.map((session, index) => buildSessionBlock(session, index + 1));
}

function buildSessionBlock(session, sessionNumber) {
  const label = session.label || '(no label)';
  const median = formatSeconds(medianTimedTaskMs(session.rows));
  return buildElement('section', { className: 'result-session' }, [
    buildElement('h2', { className: 'result-session-title', text: `Session ${sessionNumber}: ${label}` }),
    buildElement('p', {
      className: 'page-note',
      text: `${formatDateTime(session.startedAtMs)} · ${session.setName || '-'} · ${sessionStatus(session)}`,
    }),
    buildElement('p', { className: 'page-note', text: `Median time of T09 (completed tasks): ${median} s` }),
    ...session.rows.map(buildRowBlock),
  ]);
}

function buildRowBlock(row) {
  const limit = limitText(row);
  const head = `${row.taskId} ${row.name} · ${row.variant} — ${formatSeconds(row.timeMs)} s${limit ? ` · ${limit}` : ''}`;
  const numbers = `User actions ${row.userActions} · Typed fields ${row.typedFields} · Key presses ${row.keyPresses}`;
  const result = `Result: ${row.result} · Expected result: ${formatYesNo(row.matchesExpected)}`;
  return buildElement('div', { className: 'result-row' }, [
    buildElement('div', { className: 'result-row-head', text: head }),
    buildElement('div', { className: 'result-row-line', text: numbers }),
    buildElement('div', { className: 'result-row-line', text: result }),
    buildElement('div', { className: 'result-row-line', text: `Saved text: ${row.resultText || '—'}` }),
  ]);
}
