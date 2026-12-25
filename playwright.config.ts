import { defineConfig, devices, ReporterDescription } from '@playwright/test';

const isCI = !!process.env.CI;
const desktop = { viewport: { width: 1440, height: 900 } }; // el filtro lateral solo existe en escritorio
const ciReporters: ReporterDescription[] = isCI ? [['github']] : [];

export default defineConfig({
  testDir: './tests',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0, // en local un fallo debe verse a la primera
  workers: 2, // más navegadores a la vez saturan el equipo y cargan de más un sitio real
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
    ...ciReporters,
  ],
  // Headless por defecto; `--headed` para ver el navegador.
  use: {
    baseURL: process.env.BASE_URL ?? 'https://www.liverpool.com.mx',
    locale: 'es-MX',
    timezoneId: 'America/Mexico_City',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'unit', testMatch: 'unit/**/*.spec.ts' },
    { name: 'chromium', testIgnore: 'unit/**', use: { ...devices['Desktop Chrome'], ...desktop } },
    { name: 'firefox', testIgnore: 'unit/**', use: { ...devices['Desktop Firefox'], ...desktop } },
    { name: 'webkit', testIgnore: 'unit/**', use: { ...devices['Desktop Safari'], ...desktop } },
  ],
});
