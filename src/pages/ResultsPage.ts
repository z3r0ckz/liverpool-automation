import { Page, Locator, expect } from '@playwright/test';
import { Product } from '../types/product';
import { parsePrice } from '../utils/priceParser';
import { clickWithRetry, settleAfterHydration } from '../utils/interactionHelpers';
import { SELECTORS } from '../config/selectors';


export class ResultsPage {
  readonly page: Page;
  readonly productCard: Locator;
  readonly sortButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.productCard = page.locator(
      `#${SELECTORS.results.productListContainerId} a[data-testid$="${SELECTORS.results.productCardLinkTestIdSuffix}"]`
    );
    this.sortButton = page.getByTestId(SELECTORS.results.sortButtonTestId);
  }

  async filterByColor(color: string): Promise<void> {
    await settleAfterHydration(this.page);

    const colorButton = this.page.getByRole('button', { name: color, exact: true });
    await clickWithRetry(this.page, colorButton);
    await this.waitForResultsRefresh();
  }

  async sortByPrice(direction: 'asc' | 'desc', attempts = 3): Promise<void> {
    const labelPattern =
      direction === 'asc'
        ? SELECTORS.results.sortAscendingPriceLabelPattern
        : SELECTORS.results.sortDescendingPriceLabelPattern;

    for (let attempt = 1; attempt <= attempts; attempt++) {
      await settleAfterHydration(this.page);
      await clickWithRetry(this.page, this.sortButton);
      const option = this.page.getByRole('option', { name: new RegExp(labelPattern, 'i') });
      await clickWithRetry(this.page, option);

      const sortApplied = await this.page
        .waitForURL(/[?&]sort=sortPrice/i, { timeout: 8_000 })
        .then(() => true)
        .catch(() => false);

      if (sortApplied) {
        await this.waitForResultsRefresh();
        return;
      }

      console.warn(
        `[sort] Attempt ${attempt}/${attempts}: clicking "${direction}" price sort didn't update ` +
        'the URL\'s sort param — likely the hydration-timing race described above. Retrying...'
      );
    }

    throw new Error(
      `Sort by price (${direction}) did not take effect after ${attempts} attempts — the URL's ` +
      "sort query param never appeared, meaning the click never actually registered with the " +
      'page\'s sort handler. This is a known hydration-timing race on this site, not a selector ' +
      'problem — see TEST_STRATEGY.md for details.'
    );
  }

  private async waitForResultsRefresh(): Promise<void> {
    // Filtering/sorting re-renders the grid client-side after the initial
    // SSR paint. networkidle is used only as a soft settle signal here
    // (the site has continuous background beacon traffic that can prevent
    // it from ever fully resolving), with product-grid visibility as the
    // real completion signal.
    await this.page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {});
    await expect(this.productCard.first()).toBeVisible({ timeout: 15_000 });
  }

  async extractFirstNProducts(n: number): Promise<Product[]> {
    await expect(this.productCard.first()).toBeVisible({ timeout: 15_000 });

    const cards = this.productCard;
    const totalCount = await cards.count();
    const products: Product[] = [];
    const seenProductIds = new Set<string>();

    for (let i = 0; i < totalCount && products.length < n; i++) {
      const card = cards.nth(i);

      const testId = await card.getAttribute('data-testid');
      const productId =
        testId?.slice(0, -SELECTORS.results.productCardLinkTestIdSuffix.length) ?? `__index-${i}`;

      if (seenProductIds.has(productId)) continue; // duplicate DOM render of the same product — skip
      seenProductIds.add(productId);

      const nameLocator = card.locator('h3').first();
      const priceLocator = card.locator(`[data-testid$="${SELECTORS.results.priceTestIdSuffix}"]`).first();

      const name = (await nameLocator.textContent())?.trim() ?? '';
      const rawPrice = (await priceLocator.textContent())?.trim() ?? '';

      if (!name || !rawPrice) {
        throw new Error(
          `Could not extract product #${products.length + 1} (card index ${i}): name="${name}" rawPrice="${rawPrice}". ` +
          `Verify selectors in src/config/selectors.json.`
        );
      }

      products.push({ name, price: parsePrice(rawPrice) });
    }

    return products;
  }
}
