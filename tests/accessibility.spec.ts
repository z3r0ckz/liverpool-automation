import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../src/fixtures/test';

/**
 * Solo reporta: las violaciones son del sitio y este repositorio no puede corregirlas.
 * Quedan en el reporte HTML como anotación y como `axe-results.json`.
 */
test('accesibilidad de los resultados (solo reporte)', async ({ page, sortedResults }, testInfo) => {
  await expect(sortedResults.productCards.first()).toBeVisible();
  const { violations, passes } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

  await testInfo.attach('axe-results.json', {
    body: JSON.stringify(violations, null, 2),
    contentType: 'application/json',
  });
  for (const { id, impact, nodes, help } of violations) {
    testInfo.annotations.push({ type: `a11y ${impact}`, description: `${id} (${nodes.length}): ${help}` });
    console.warn(`[a11y ${impact}] ${id} (${nodes.length}): ${help}`);
  }
  expect(passes.length, 'axe analizó la página').toBeGreaterThan(0);
});
