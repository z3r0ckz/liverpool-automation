import { test, expect } from '@playwright/test';
import { SearchPage } from '../src/pages/SearchPage';
import { DEFAULT_SEARCH_TERM } from './fixtures/testData';


const MAX_LOAD_TIME_MS: Record<string, number> = {
  chromium: 5_000,
  firefox: 5_000,
  webkit: 9_000,
};
const DEFAULT_MAX_LOAD_TIME_MS = 5_000;

test('search results page loads within acceptable time', async ({ page }, testInfo) => {
  const budget = MAX_LOAD_TIME_MS[testInfo.project.name] ?? DEFAULT_MAX_LOAD_TIME_MS;

  const searchPage = new SearchPage(page);
  await searchPage.goto();

  const start = Date.now();
  await searchPage.search(DEFAULT_SEARCH_TERM);
  await page.waitForLoadState('domcontentloaded');
  const elapsed = Date.now() - start;

  console.log(`[${testInfo.project.name}] Search results loaded in ${elapsed}ms (budget: ${budget}ms)`);
  expect(
    elapsed,
    `[${testInfo.project.name}] Search results took ${elapsed}ms, exceeding the ${budget}ms budget`
  ).toBeLessThan(budget);
});
