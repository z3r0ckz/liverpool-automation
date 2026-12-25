import { test as base } from '@playwright/test';
import { MAIN_SCENARIO } from '../data/searchScenarios';
import { ResultsPage } from '../pages/ResultsPage';
import { SearchPage } from '../pages/SearchPage';

interface Fixtures {
  searchPage: SearchPage;
  resultsPage: ResultsPage;
  /** Resultados del escenario principal ya filtrados y ordenados, para pruebas que parten de ahí. */
  sortedResults: ResultsPage;
}

export const test = base.extend<Fixtures>({
  searchPage: async ({ page }, use) => use(new SearchPage(page)),
  resultsPage: async ({ page }, use) => use(new ResultsPage(page)),
  sortedResults: async ({ searchPage, resultsPage }, use) => {
    await searchPage.goto();
    await searchPage.search(MAIN_SCENARIO.term);
    await resultsPage.filterByColor(MAIN_SCENARIO.color);
    await resultsPage.sortByPriceAscending();
    await use(resultsPage);
  },
});

export { expect } from '@playwright/test';
