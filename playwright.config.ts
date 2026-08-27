import { defineConfig, devices } from '@playwright/test';

/**
 * Central configuration.
 * - Headless by default (CI requirement). Override with `--headed` or PW_HEADED=1.
 * - HTML report is the required reporter for Part 3. `list` is added for readable CI logs.
 * - screenshot/video/trace are captured automatically ONLY on failure/retry,
 *   so no manual capture code is needed inside tests (framework-level, as required).
 * - fullyParallel + multiple `projects` gives us cross-browser parallel execution (bonus).
 */
export default defineConfig({
  testDir: './tests',
  timeout: 45_000,
  expect: {
    timeout: 8_000,
    // Bonus: visual regression tolerance
    toHaveScreenshot: { maxDiffPixelRatio: 0.02 },
  },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0, // retries absorb transient flakiness in CI, none locally so failures are obvious
  // Capped to 2 concurrent browser windows everywhere (local and CI), not
  // just CI. Even 4 concurrent real browser instances against a live
  // production site on a personal machine was enough to starve some of
  // them of CPU in practice (confirmed: correlated click timeouts and an
  // inflated, falsely-failing page-load measurement). 2 keeps some
  // parallelism — e.g. two of the three browser projects running side by
  // side — without oversubscribing typical dev hardware.
  workers: 2,

  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['junit', { outputFile: 'test-results/junit.xml' }], // easy to plug into a shared CI dashboard later
  ],

  use: {
    baseURL: process.env.BASE_URL ?? 'https://www.liverpool.com.mx',
    headless: process.env.PW_HEADED ? false : true,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    locale: 'es-MX',
    viewport: { width: 1440, height: 900 },
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],
});
