import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, mock, test } from 'node:test';

import { createInitialAppState, navigateTo } from '../js/app-state.js';
import { createRoute } from '../js/navigation.js';
import {
  deleteAllSessions, isBrowserStorageAvailable, loadAppState, loadSessions, saveAppState, saveSession,
} from '../js/storage.js';

/** A browser storage in memory. "isWriteBlocked" simulates a browser that does not keep a value. */
function createFakeStorage() {
  const values = new Map();
  return {
    isWriteBlocked: false,
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem(key, value) {
      if (this.isWriteBlocked) {
        throw new Error('QuotaExceededError');
      }
      values.set(key, String(value));
    },
    removeItem: (key) => values.delete(key),
    values,
  };
}

/** A browser that does not let a file:// page use the storage: each access throws. */
function useBlockedStorage() {
  globalThis.window = {
    get localStorage() {
      throw new Error('SecurityError: the access is denied for this document.');
    },
  };
}

function useStorage(storage) {
  globalThis.window = { localStorage: storage };
}

function sampleSession(id) {
  return { id, label: `Session ${id}`, startedAtMs: 1000, rows: [] };
}

describe('browser storage', () => {
  beforeEach(() => {
    // The storage module writes a warning for each failure. The tests cause these failures on purpose.
    mock.method(console, 'warn', () => {});
  });

  afterEach(() => {
    mock.restoreAll();
    delete globalThis.window;
  });

  test('the browser keeps the data when the storage is available', () => {
    const storage = createFakeStorage();
    useStorage(storage);
    const state = navigateTo(createInitialAppState(), createRoute('P06'));
    assert.equal(isBrowserStorageAvailable(), true);
    assert.equal(saveAppState(state), true);
    assert.deepEqual(loadAppState(), state);
    assert.ok(storage.values.has('pokerPrototype.appState.v2'));
    assert.ok(!storage.values.has('pokerPrototype.storageProbe'), 'The probe value must not stay in the storage.');
  });

  test('a blocked storage is not available, and the data stay in memory until the page closes', () => {
    useBlockedStorage();
    const state = navigateTo(createInitialAppState(), createRoute('P06'));
    assert.equal(isBrowserStorageAvailable(), false);
    assert.equal(saveAppState(state), false);
    assert.deepEqual(loadAppState(), state);
    saveSession(sampleSession('blocked-1'));
    saveSession(sampleSession('blocked-2'));
    assert.deepEqual(loadSessions().map((session) => session.id), ['blocked-1', 'blocked-2']);
  });

  test('the results in memory can be deleted', () => {
    useBlockedStorage();
    saveSession(sampleSession('to-delete'));
    deleteAllSessions();
    assert.deepEqual(loadSessions(), []);
  });

  test('a value in memory does not hide a newer value that the browser keeps', () => {
    const storage = createFakeStorage();
    useStorage(storage);
    deleteAllSessions();
    storage.isWriteBlocked = true;
    saveSession(sampleSession('in-memory'));
    assert.deepEqual(loadSessions().map((session) => session.id), ['in-memory']);
    storage.isWriteBlocked = false;
    saveSession(sampleSession('in-browser'));
    assert.deepEqual(loadSessions().map((session) => session.id), ['in-memory', 'in-browser']);
    assert.deepEqual(JSON.parse(storage.values.get('pokerPrototype.results.v2')).map((session) => session.id), [
      'in-memory',
      'in-browser',
    ]);
  });
});
