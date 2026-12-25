import { expect, test } from '../src/fixtures/test';

/**
 * Compara la estructura de la página. Productos y contadores del filtro cambian a diario, así que se ocultan.
 * Los baselines son por navegador y sistema operativo (ver README para regenerarlos).
 */
test('apariencia de los resultados', async ({ page, sortedResults }) => {
  await expect(page).toHaveScreenshot('search-results.png', {
    mask: [sortedResults.productGrid, sortedResults.filterPanel],
    maxDiffPixelRatio: 0.03,
  });
});
