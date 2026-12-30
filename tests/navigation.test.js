import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  createRoute, formatRoute, isValidTrail, parseRoute, planHistorySync, popRoute, previousRoute, pushRoute, routesEqual,
} from '../js/navigation.js';

const P06 = createRoute('P06');
const P09 = createRoute('P09');
const P08_HAND = createRoute('P08', 19);

describe('routes and addresses', () => {
  test('each page of the page map has a route with its page ID; P07 and P16 have none', () => {
    for (let number = 1; number <= 19; number += 1) {
      const pageId = `P${String(number).padStart(2, '0')}`;
      const expected = ['P07', 'P16'].includes(pageId) ? null : createRoute(pageId);
      assert.deepEqual(parseRoute(`#/${pageId}`), expected, pageId);
    }
  });

  test('P16 has no route: the export is not in the product (card POKER-47)', () => {
    assert.equal(parseRoute('#/P16'), null);
    assert.equal(parseRoute('#/P16/tournament-2026-11-28'), null);
    assert.equal(isValidTrail([createRoute('P06'), createRoute('P16', 'tournament-2026-11-28')]), false);
  });

  test('a route can have a parameter, for example the number of a hand', () => {
    assert.equal(formatRoute(P08_HAND), '#/P08/19');
    assert.deepEqual(parseRoute('#/P08/19'), P08_HAND);
  });

  test('the tool pages have routes too', () => {
    assert.deepEqual(parseRoute('#/home'), createRoute('home'));
    assert.deepEqual(parseRoute('#/states'), createRoute('states'));
  });

  test('an address that is not a route gives null', () => {
    for (const hash of ['', '#', '#P06', '#/P20', '#/P08/19/2', '#/P08/<b>', '#/p06', null]) {
      assert.equal(parseRoute(hash), null, `hash ${hash}`);
    }
  });

  test('routes are equal when the page and the parameter are equal', () => {
    assert.equal(routesEqual(createRoute('P08', '19'), P08_HAND), true);
    assert.equal(routesEqual(createRoute('P08', '20'), P08_HAND), false);
    assert.equal(routesEqual(null, P06), false);
  });
});

describe('the trail', () => {
  test('a push adds a route, and the same route adds nothing', () => {
    assert.deepEqual(pushRoute([P06], P09), [P06, P09]);
    const trail = [P06];
    assert.equal(pushRoute(trail, createRoute('P06')), trail);
  });

  test('a pop removes the current route, but not the last one', () => {
    assert.deepEqual(popRoute([P06, P09]), [P06]);
    assert.deepEqual(popRoute([P06]), [P06]);
    assert.equal(previousRoute([P06, P09]), P06);
    assert.equal(previousRoute([P06]), null);
  });

  test('a trail from the storage must have valid routes', () => {
    assert.equal(isValidTrail([P06, P08_HAND]), true);
    assert.equal(isValidTrail([]), false);
    assert.equal(isValidTrail([{ page: 'P06' }]), false);
    assert.equal(isValidTrail('P06'), false);
  });
});

describe('the browser history agrees with the trail', () => {
  test('a new page adds an entry', () => {
    assert.deepEqual(planHistorySync([P06], [P06, P09]), { action: 'push', routes: [P09] });
  });

  test('the back control goes one entry back', () => {
    assert.deepEqual(planHistorySync([P06, P09], [P06]), { action: 'back', routes: [P06] });
  });

  test('a new session replaces the current entry and adds the entries of its start trail', () => {
    const P02 = createRoute('P02');
    assert.deepEqual(planHistorySync([createRoute('home')], [P02, P06]), { action: 'replace', routes: [P02, P06] });
    assert.deepEqual(planHistorySync([P06, P09], [createRoute('task')]), { action: 'replace', routes: [createRoute('task')] });
  });

  test('a back over two pages replaces the current entry', () => {
    assert.deepEqual(planHistorySync([P06, P09, P08_HAND], [P06]), { action: 'replace', routes: [P06] });
  });

  test('after the back control of the browser, a page that opens next gets a new entry (P10, then the set-up of P05)', () => {
    const P10 = createRoute('P10');
    const P05 = createRoute('P05');
    const historyTrail = popRoute([P06, P10]);
    assert.deepEqual(planHistorySync(historyTrail, [P06, P05]), { action: 'push', routes: [P05] });
    assert.deepEqual(planHistorySync(historyTrail, [P06, P10]), { action: 'push', routes: [P10] }, 'the page did not close');
    assert.deepEqual(planHistorySync(historyTrail, [P06]), { action: 'none' }, 'the page closed');
  });

  test('no change gives no action', () => {
    assert.deepEqual(planHistorySync([P06], [createRoute('P06')]), { action: 'none' });
  });
});
