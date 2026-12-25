import { toProducts } from '../src/api/searchResponse';
import { SEARCH_SCENARIOS } from '../src/data/searchScenarios';
import { expect, test } from '../src/fixtures/test';
import { crossValidate } from '../src/utils/crossValidate';

const RESULTS_TO_EXTRACT = 5;
const MIN_MATCHES = 3;

for (const { term, color } of SEARCH_SCENARIOS) {
  test(`"${term}" en ${color}, de menor a mayor precio`, async ({ searchPage, resultsPage }, testInfo) => {
    await test.step('Entrar a Liverpool y buscar', async () => {
      await searchPage.goto();
      await searchPage.search(term);
    });

    await test.step(`Filtrar por color ${color}`, () => resultsPage.filterByColor(color));

    const response = await test.step('Ordenar por menor precio', () => resultsPage.sortByPriceAscending());

    const products = await test.step(`Extraer los primeros ${RESULTS_TO_EXTRACT}`, () =>
      resultsPage.firstProducts(RESULTS_TO_EXTRACT));

    const lines = products.map(({ name, price }, i) => `  ${i + 1}. ${name} - $${price.toFixed(2)}`);
    console.log([`Primeros resultados de "${term}" (${color}):`, ...lines].join('\n'));

    expect(products).toHaveLength(RESULTS_TO_EXTRACT);
    const prices = products.map(({ price }) => price);
    expect(prices, 'los precios visibles van de menor a mayor').toEqual([...prices].sort((a, b) => a - b));

    await test.step('Validar la UI contra la respuesta de red', async () => {
      const { found, discrepancies } = crossValidate(products, toProducts(response));
      console.log(
        `Validación UI / red: ${found.length} de ${products.length} encontrados, ${discrepancies.length} diferencias`,
      );
      discrepancies.forEach((discrepancy) => console.warn(`  ${discrepancy}`));
      await testInfo.attach('validacion-ui-vs-red.json', {
        body: JSON.stringify({ products, discrepancies }, null, 2),
        contentType: 'application/json',
      });
      expect(found.length, 'productos de la UI presentes en la respuesta').toBeGreaterThanOrEqual(
        MIN_MATCHES,
      );
    });
  });
}
