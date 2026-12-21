import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  APP_PAGES, availableLinks, findAppPage, isAppPageId, isKnownPageId, pageName, showsStatusBar, showsTabBar, TAB_ENTRIES,
} from '../js/page-map.js';

describe('page map (section 8 of the main page)', () => {
  test('has the 18 pages P01 to P15 and P17 to P19 with English names: P16 is not in the product (POKER-47)', () => {
    assert.deepEqual(
      APP_PAGES.map((page) => page.id),
      Array.from({ length: 19 }, (_, index) => `P${String(index + 1).padStart(2, '0')}`).filter((pageId) => pageId !== 'P16'),
    );
    assert.equal(isAppPageId('P16'), false);
    assert.equal(isKnownPageId('P16'), false);
    assert.equal(pageName('P06'), 'On-site main screen');
    assert.equal(pageName('P07'), 'Hand input');
    assert.equal(pageName('home'), 'Prototype home');
  });

  test('each parent page and each link goes to a page of the map', () => {
    for (const page of APP_PAGES) {
      assert.ok(page.parentId === null || isAppPageId(page.parentId), `parent of ${page.id}`);
      for (const link of page.links) {
        assert.ok(isAppPageId(link.to), `link of ${page.id} to ${link.to}`);
      }
    }
    assert.equal(isKnownPageId('P20'), false);
  });

  test('the three first-level entries are Tournaments (P02), Friends (P13), and Account (P01)', () => {
    assert.deepEqual(TAB_ENTRIES.map((entry) => [entry.label, entry.pageId]), [
      ['Tournaments', 'P02'], ['Friends', 'P13'], ['Account', 'P01'],
    ]);
  });

  test('P02, P13, and the profile of P01 show the tab bar', () => {
    const withTabBar = APP_PAGES.filter((page) => showsTabBar(page.id, true)).map((page) => page.id);
    assert.deepEqual(withTabBar, ['P01', 'P02', 'P13']);
    assert.equal(showsTabBar('P01', false), false);
    assert.equal(showsTabBar('home', true), false);
  });

  test('the pages of on-site use show the status bar while a tournament is in progress', () => {
    const withStatusBar = APP_PAGES.filter((page) => showsStatusBar(page.id, true)).map((page) => page.id);
    assert.deepEqual(withStatusBar, ['P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10', 'P11', 'P12', 'P14', 'P15']);
    assert.equal(showsStatusBar('P06', false), false);
  });

  test('with a tournament in progress, P02 leads to P06 through "Continue" (rule R1)', () => {
    const inProgress = availableLinks('P02', { hasTournament: true, isTournamentInProgress: true });
    assert.deepEqual(inProgress.map((link) => [link.to, link.label]), [['P06', 'Continue'], ['P03', 'Tournament information']]);
    const ended = availableLinks('P02', { hasTournament: true, isTournamentInProgress: false });
    assert.deepEqual(ended.map((link) => link.to), ['P03']);
  });

  test('an ended tournament leads from P03 to P18 and P19', () => {
    const ended = availableLinks('P03', { hasTournament: true, isTournamentInProgress: false });
    assert.deepEqual(ended.map((link) => link.to), ['P18', 'P19']);
    assert.throws(() => findAppPage('P99'), RangeError);
  });
});
