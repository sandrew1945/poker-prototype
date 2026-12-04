import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import {
  advanceAiRequest, AI_REQUEST_STATUS, AI_WAIT_MS, createAiRequest, isAiRequestPending, isOptionalRating, isRating,
  isValidAiRequest, needsRetry, RATING,
} from '../js/ai-request.js';
import { AI_RESULT } from '../js/conditions.js';

const NOW = 1_700_000_000_000;
const ON = { isNetworkOn: true, outcome: AI_RESULT.RESULT };

describe('the request of an AI result (shared by P11 and P12)', () => {
  test('a tap starts a request with the short wait of the prototype', () => {
    const request = createAiRequest({ nowMs: NOW, isNetworkOn: true, hasEnoughData: true });
    assert.deepEqual(request, { status: AI_REQUEST_STATUS.IN_PROGRESS, waitMs: AI_WAIT_MS, endsAtMs: NOW + AI_WAIT_MS, completedAtMs: null });
    assert.equal(isAiRequestPending(request), true);
  });

  test('the result comes only after the wait (M6-01-R10)', () => {
    const request = createAiRequest({ nowMs: NOW, isNetworkOn: true, hasEnoughData: true });
    assert.equal(advanceAiRequest(request, { ...ON, nowMs: NOW + AI_WAIT_MS - 1 }), request);
    const done = advanceAiRequest(request, { ...ON, nowMs: NOW + AI_WAIT_MS + 400 });
    assert.equal(done.status, AI_REQUEST_STATUS.READY);
    assert.equal(done.completedAtMs, NOW + AI_WAIT_MS);
    assert.equal(isAiRequestPending(done), false);
  });

  test('each value of the condition "AI result" gives its state at the end of the wait', () => {
    const request = createAiRequest({ nowMs: NOW, isNetworkOn: true, hasEnoughData: true });
    const statusOf = (outcome) => advanceAiRequest(request, { nowMs: NOW + AI_WAIT_MS, isNetworkOn: true, outcome }).status;
    assert.deepEqual(Object.values(AI_RESULT).map(statusOf), [
      AI_REQUEST_STATUS.READY,
      AI_REQUEST_STATUS.NOT_ENOUGH_DATA,
      AI_REQUEST_STATUS.FAILED,
      AI_REQUEST_STATUS.TIMED_OUT,
    ]);
  });

  test('without network the App keeps the request; the wait starts when the network is back (M6-01-R12)', () => {
    const request = createAiRequest({ nowMs: NOW, isNetworkOn: false, hasEnoughData: true });
    assert.equal(request.status, AI_REQUEST_STATUS.WAITING_NETWORK);
    assert.equal(advanceAiRequest(request, { nowMs: NOW + 60_000, isNetworkOn: false, outcome: AI_RESULT.RESULT }), request);
    const back = advanceAiRequest(request, { ...ON, nowMs: NOW + 60_000 });
    assert.deepEqual([back.status, back.endsAtMs], [AI_REQUEST_STATUS.IN_PROGRESS, NOW + 60_000 + AI_WAIT_MS]);
  });

  test('the network that goes off during the wait keeps the request (Part 3, section 5.2, interruptions)', () => {
    const request = createAiRequest({ nowMs: NOW, isNetworkOn: true, hasEnoughData: true });
    const kept = advanceAiRequest(request, { nowMs: NOW + 1000, isNetworkOn: false, outcome: AI_RESULT.RESULT });
    assert.deepEqual([kept.status, kept.endsAtMs], [AI_REQUEST_STATUS.WAITING_NETWORK, null]);
  });

  test('data that are not sufficient give no request and no wait (M6-01-R8, M6-02-R11)', () => {
    const request = createAiRequest({ nowMs: NOW, isNetworkOn: true, hasEnoughData: false });
    assert.equal(request.status, AI_REQUEST_STATUS.NOT_ENOUGH_DATA);
    assert.equal(isAiRequestPending(request), false);
  });

  test('a request of a listed state starts its wait when the App shows it first', () => {
    const listed = { status: AI_REQUEST_STATUS.IN_PROGRESS, waitMs: 60_000, endsAtMs: null, completedAtMs: null };
    assert.equal(advanceAiRequest(listed, { ...ON, nowMs: NOW }).endsAtMs, NOW + 60_000);
  });

  test('"Retry" is necessary after a failure or a time-out; the App does not try again by itself (M6-01-R13, R22)', () => {
    const request = createAiRequest({ nowMs: NOW, isNetworkOn: true, hasEnoughData: true });
    const failed = advanceAiRequest(request, { nowMs: NOW + AI_WAIT_MS, isNetworkOn: true, outcome: AI_RESULT.FAILURE });
    const timedOut = advanceAiRequest(request, { nowMs: NOW + AI_WAIT_MS, isNetworkOn: true, outcome: AI_RESULT.TIME_OUT });
    assert.equal(needsRetry(failed), true);
    assert.equal(needsRetry(timedOut), true);
    assert.equal(advanceAiRequest(failed, { ...ON, nowMs: NOW + 120_000 }), failed);
    assert.equal(needsRetry(advanceAiRequest(request, { ...ON, nowMs: NOW + AI_WAIT_MS })), false);
  });

  test('a request and a rating from the browser storage are not trusted', () => {
    assert.equal(isValidAiRequest(createAiRequest({ nowMs: NOW, isNetworkOn: true, hasEnoughData: true })), true);
    assert.equal(isValidAiRequest({ status: 'done', waitMs: 1, endsAtMs: null, completedAtMs: null }), false);
    assert.equal(isValidAiRequest({ status: AI_REQUEST_STATUS.READY, waitMs: 'x', endsAtMs: null, completedAtMs: null }), false);
    assert.equal(isRating(RATING.USEFUL), true);
    assert.equal(isRating('maybe'), false);
    assert.equal(isOptionalRating(null), true);
  });
});

describe('the prototype has no AI service and no network call', () => {
  test('no module of js/ uses a network interface of the browser', () => {
    const files = listFiles(new URL('../js/', import.meta.url).pathname);
    const networkCall = /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|import\s*\(/;
    for (const file of files) {
      assert.doesNotMatch(readFileSync(file, 'utf8'), networkCall, file);
    }
    assert.ok(files.some((file) => file.endsWith('ai-request.js')));
  });
});

function listFiles(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? listFiles(join(folder, entry.name)) : entry.name.endsWith('.js') ? [join(folder, entry.name)] : [],
  );
}
