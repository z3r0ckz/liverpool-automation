import { Page, Locator } from '@playwright/test';
import { clickWithRetry, settleAfterHydration } from '../utils/interactionHelpers';
import { SELECTORS } from '../config/selectors';


async function isBlockedByBotProtection(page: Page): Promise<boolean> {
  const bodyText = await page.locator('body').innerText().catch(() => '');
  return /access denied/i.test(bodyText) && /edgesuite\.net|akamai/i.test(bodyText);
}

export class SearchPage {
  readonly page: Page;
  readonly searchInput: Locator;

  constructor(page: Page) {
    this.page = page;

    this.searchInput = page.locator(`[data-testid="${SELECTORS.header.searchInputTestId}"]`);
  }

  async goto(): Promise<void> {
    await this.gotoWithBotProtectionRetry('/');
    await this.dismissCookieBannerIfPresent();
    await settleAfterHydration(this.page);
  }

  
  private async gotoWithBotProtectionRetry(path: string, attempts = 3): Promise<void> {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      await this.page.goto(path, { waitUntil: 'domcontentloaded' });

      if (!(await isBlockedByBotProtection(this.page))) return;

      if (attempt === attempts) {
        throw new Error(
          `Blocked by Akamai bot protection ("Access Denied") after ${attempts} attempts. ` +
          'This is an infrastructure-level block on the automated browser, not a bug in this ' +
          'framework — see TEST_STRATEGY.md §2. Options: reduce test frequency/parallelism, ' +
          'retry later or from a different network/IP, or (for a real engagement) request an ' +
          'IP allowlist from the site owner, or run against a staging environment instead.'
        );
      }

      const backoffMs = attempt * 5_000;
      console.warn(
        `[bot-protection] Blocked on attempt ${attempt}/${attempts}, retrying in ${backoffMs}ms...`
      );
      await this.page.waitForTimeout(backoffMs);
    }
  }

  async dismissCookieBannerIfPresent(): Promise<void> {
    const closeButton = this.page.getByTestId(SELECTORS.header.cookieBannerCloseButtonTestId);
    if (await closeButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await closeButton.click().catch(() => {});
    }
  }

  
  async search(term: string): Promise<void> {
    await clickWithRetry(this.page, this.searchInput.first());
    await this.searchInput.first().fill(term);

    const suggestionSlug = term.trim().toLowerCase().replace(/\s+/g, '_');
    const namedSuggestion = this.page.getByTestId(
      `${SELECTORS.header.searchSuggestionTestIdPrefix}${suggestionSlug}`
    );
    const anySuggestion = this.page.locator(
      `[data-testid^="${SELECTORS.header.searchSuggestionTestIdPrefix}"]`
    );

    let suggestionToClick: Locator | null = null;
    if (await namedSuggestion.first().isVisible({ timeout: 4_000 }).catch(() => false)) {
      suggestionToClick = namedSuggestion.first();
    } else if (await anySuggestion.first().isVisible({ timeout: 2_000 }).catch(() => false)) {
      console.warn(
        `[search] No suggestion testid matching "${suggestionSlug}" for term "${term}" — ` +
        'falling back to the first available suggestion instead.'
      );
      suggestionToClick = anySuggestion.first();
    } else {
      console.warn(
        `[search] No autocomplete suggestion appeared for "${term}" — falling back to Enter. ` +
        'This may land on a different results view than the suggestion-driven flow; verify ' +
        'sorting behaves correctly for this term if results look off.'
      );
    }

    await Promise.all([
      this.page.waitForURL(new RegExp(SELECTORS.urls.searchResultsPathPattern), {
        timeout: 20_000,
        waitUntil: 'domcontentloaded',
      }),
      suggestionToClick ? suggestionToClick.click() : this.page.keyboard.press('Enter'),
    ]);

    if (await isBlockedByBotProtection(this.page)) {
      throw new Error(
        'Blocked by Akamai bot protection ("Access Denied") mid-flow, right after searching. ' +
        'See TEST_STRATEGY.md §2 — this is an infrastructure-level block, not a framework bug.'
      );
    }

    await settleAfterHydration(this.page);
  }
}
