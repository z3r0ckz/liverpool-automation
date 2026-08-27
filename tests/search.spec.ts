import { test, expect } from '@playwright/test';
import { SearchPage } from '../src/pages/SearchPage';
import { ResultsPage } from '../src/pages/ResultsPage';
import { Product } from '../src/types/product';
import { parsePrice } from '../src/utils/priceParser';
import { crossValidate } from '../src/utils/crossValidate';
import { logDiscrepancies } from '../src/utils/logger';
import { ProductResponseCapture } from '../src/utils/networkCapture';
import { SEARCH_TERMS, DEFAULT_COLOR_FILTER } from './fixtures/testData';


const COLOR_FILTER = DEFAULT_COLOR_FILTER;
const RESULTS_TO_EXTRACT = 5;
const MIN_CROSS_VALIDATED_MATCHES = 3;

test.describe.parallel('Liverpool search flow', () => {
  for (const term of SEARCH_TERMS) {
    test(`search "${term}" → filter White → sort price asc → extract top ${RESULTS_TO_EXTRACT}`, async ({
      page,
    }, testInfo) => {
      const searchPage = new SearchPage(page);
      const resultsPage = new ResultsPage(page);

      const capture = new ProductResponseCapture(page);
      capture.start();

      // --- Part 1: E2E UI automation ---------------------------------
      await test.step('Navigate to Liverpool', async () => {
        await searchPage.goto();
      });

      await test.step(`Search for "${term}"`, async () => {
        await searchPage.search(term);
      });

      await test.step(`Filter by color: ${COLOR_FILTER}`, async () => {
        await resultsPage.filterByColor(COLOR_FILTER);
      });

      await test.step('Sort by price: lowest to highest', async () => {
        await resultsPage.sortByPrice('asc');
      });

      capture.stop();

      let uiProducts: Product[] = [];
      await test.step(`Extract first ${RESULTS_TO_EXTRACT} results`, async () => {
        uiProducts = await resultsPage.extractFirstNProducts(RESULTS_TO_EXTRACT);

        console.log(`\nTop ${RESULTS_TO_EXTRACT} results for "${term}":`);
        uiProducts.forEach((p, i) => console.log(`  ${i + 1}. ${p.name} — $${p.price}`));

        expect(uiProducts.length).toBeGreaterThan(0);
      });

      // --- Part 2: Service interception & cross-validation -----------
      await test.step('Cross-validate UI results against intercepted response', async () => {
        const captured = capture.getLatest();
        console.log(
          `Captured product data from ${captured.source} at ${captured.url} ` +
          `(${captured.payload.products.length} candidate products)`
        );

        const apiProducts: Product[] = captured.payload.products
          .map((p) => {
            try {
              return { name: p.name, price: parsePrice(p.price as string | number) };
            } catch {
              return null;
            }
          })
          .filter((p): p is Product => p !== null);

        expect(
          apiProducts.length,
          `Auto-detected payload from ${captured.url} yielded no parsable products — ` +
          'inspect that response manually and adjust src/utils/responsePayloadFinder.ts'
        ).toBeGreaterThan(0);

        const report = crossValidate(uiProducts, apiProducts);
        await logDiscrepancies(report, testInfo);

        expect(
          report.matched.length,
          `Expected at least ${MIN_CROSS_VALIDATED_MATCHES} of ${uiProducts.length} UI results to match the API response`
        ).toBeGreaterThanOrEqual(MIN_CROSS_VALIDATED_MATCHES);
      });
    });
  }
});
