import { MAIN_SCENARIO } from '../src/data/searchScenarios';
import { expect, test } from '../src/fixtures/test';
import { assertNotBlocked } from '../src/utils/botProtection';

/** Detecta una degradación grave, no milisegundos: el tiempo depende también de la red y del runner. */
const BUDGET_MS = Number(process.env.PERF_BUDGET_MS ?? 10_000);

test('los resultados cargan dentro del presupuesto', async ({ page, resultsPage }, testInfo) => {
  const start = Date.now();
  await page.goto(`/tienda?s=${encodeURIComponent(MAIN_SCENARIO.term)}`, { waitUntil: 'domcontentloaded' });
  await assertNotBlocked(page);
  await resultsPage.waitForResults();
  const elapsed = Date.now() - start;

  testInfo.annotations.push({ type: 'tiempo de carga', description: `${elapsed} ms` });
  console.log(`[${testInfo.project.name}] resultados visibles en ${elapsed} ms (máximo ${BUDGET_MS} ms)`);
  expect(elapsed).toBeLessThan(BUDGET_MS);
});
