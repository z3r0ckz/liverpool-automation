import { test, expect } from '@playwright/test';
import { SearchPage } from '../src/pages/SearchPage';
import { ResultsPage } from '../src/pages/ResultsPage';
import { DEFAULT_SEARCH_TERM, DEFAULT_COLOR_FILTER } from './fixtures/testData';

test('search results page visual baseline', async ({ page }) => {
  const searchPage = new SearchPage(page);
  const resultsPage = new ResultsPage(page);

  await searchPage.goto();
  await searchPage.search(DEFAULT_SEARCH_TERM);
  await resultsPage.filterByColor(DEFAULT_COLOR_FILTER);
  await resultsPage.sortByPrice('asc');

  await expect(page).toHaveScreenshot('search-results.png', {
    fullPage: false,
    mask: [resultsPage.productCard],
    maxDiffPixelRatio: 0.02,
  });
});
