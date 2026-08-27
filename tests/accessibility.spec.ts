import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { SearchPage } from '../src/pages/SearchPage';
import { ResultsPage } from '../src/pages/ResultsPage';
import { DEFAULT_SEARCH_TERM, DEFAULT_COLOR_FILTER } from './fixtures/testData';


test('search results page accessibility scan (report-only)', async ({ page }, testInfo) => {
  const searchPage = new SearchPage(page);
  const resultsPage = new ResultsPage(page);

  await searchPage.goto();
  await searchPage.search(DEFAULT_SEARCH_TERM);
  await resultsPage.filterByColor(DEFAULT_COLOR_FILTER);
  await resultsPage.sortByPrice('asc');

  const results = await new AxeBuilder({ page })
    .include('body')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();

  await testInfo.attach('axe-results.json', {
    body: JSON.stringify(results.violations, null, 2),
    contentType: 'application/json',
  });

  const blocking = results.violations.filter((v) => ['critical', 'serious'].includes(v.impact ?? ''));

  if (results.violations.length > 0) {
    console.warn(`Accessibility violations found: ${results.violations.length} total, ${blocking.length} critical/serious.`);
    results.violations.forEach((v) => console.warn(`  [${v.impact}] ${v.id}: ${v.description}`));

    testInfo.annotations.push({
      type: blocking.length > 0 ? 'warning' : 'note',
      description:
        `${results.violations.length} a11y violation(s) found (${blocking.length} critical/serious). ` +
        'See attached axe-results.json for details. This check is report-only and does not fail the build.',
    });
  }
});
