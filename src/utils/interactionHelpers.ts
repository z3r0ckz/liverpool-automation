import { Locator, Page } from '@playwright/test';

/**
 * Clicks a locator with retries specifically aimed at recovering from
 * two related, observed-in-practice flakiness patterns on this site:
 *
 *   1. "element was detached from the DOM" — React hydration replaces a
 *      server-rendered node with a live one mid-click.
 *   2. "waiting for element to be ... stable" — a banner/overlay causes a
 *      layout shift near the target element while Playwright is trying to
 *      confirm its position hasn't changed between two animation frames.
 *
 * Playwright locators are lazy, so simply retrying `.click()` re-queries
 * the DOM from scratch each time rather than reusing a stale handle.
 */
export async function clickWithRetry(
  page: Page,
  locator: Locator,
  options: { attempts?: number; timeoutMs?: number; settleMs?: number } = {}
): Promise<void> {
  const attempts = options.attempts ?? 3;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const settleMs = options.settleMs ?? 500;

  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await locator.click({ timeout: timeoutMs });
      return;
    } catch (error) {
      lastError = error;
      await page.waitForTimeout(settleMs);
    }
  }
  throw lastError;
}

/**
 * Waits past the point where React hydration is likely to still be
 * mutating the DOM. `waitForLoadState('load')` (or even 'networkidle')
 * doesn't guarantee a synchronous client-side hydration pass has
 * finished, since hydration isn't a network event — it can still be
 * running after the network goes quiet. A short fixed buffer after load
 * gives it room to settle before the first interactive click.
 */
export async function settleAfterHydration(page: Page, bufferMs = 750): Promise<void> {
  await page.waitForLoadState('load').catch(() => {});
  await page.waitForTimeout(bufferMs);
}
