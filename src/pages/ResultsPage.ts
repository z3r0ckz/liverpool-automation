import { expect, Locator, Page, Request } from '@playwright/test';
import { SearchResponse } from '../api/searchResponse';
import { SELECTORS } from '../config/selectors';
import { Product } from '../utils/crossValidate';
import { parsePrice } from '../utils/priceParser';

/** Listado de resultados: filtro de color, orden y lectura de productos. */
export class ResultsPage {
  readonly productGrid: Locator;
  readonly productCards: Locator;
  readonly filterPanel: Locator;
  readonly sortButton: Locator;

  constructor(private readonly page: Page) {
    const { productGridId, cardTestIdSuffix, filterPanelTestId, sortButtonTestId } = SELECTORS.results;
    this.productGrid = page.locator(`#${productGridId}`);
    this.productCards = this.productGrid
      .locator(`a[data-testid$="${cardTestIdSuffix}"]`)
      .filter({ visible: true });
    this.filterPanel = page.getByTestId(filterPanelTestId);
    this.sortButton = page.getByTestId(sortButtonTestId);
  }

  async waitForResults(): Promise<void> {
    await expect(this.productCards.first()).toBeVisible();
  }

  colorCheckbox(color: string): Locator {
    // El nombre accesible incluye el contador: "Blanco(79)".
    return this.page.getByRole('checkbox', { name: new RegExp(`^${color}\\s*\\(`) });
  }

  /** Marca el color y devuelve la respuesta de red que produjo. */
  async filterByColor(color: string): Promise<SearchResponse> {
    const checkbox = this.colorCheckbox(color);
    const response = await this.captureSearch(async () => {
      // click() y no check(): el sitio marca la casilla hasta que llega la respuesta.
      if (!(await checkbox.isChecked())) await checkbox.click();
    });
    await expect(checkbox).toBeChecked();
    return response;
  }

  /** Ordena de menor a mayor precio y devuelve la respuesta de red que produjo. */
  async sortByPriceAscending(): Promise<SearchResponse> {
    const { sortAscendingLabel } = SELECTORS.results;
    const option = this.page.getByRole('option', { name: sortAscendingLabel });
    const response = await this.captureSearch(
      async () => {
        if (!(await option.isVisible())) await this.sortButton.click();
        await option.click();
      },
      (request) => request.postDataJSON()?.sortOption === SELECTORS.api.sortAscendingValue,
    );
    await expect(this.sortButton).toContainText(sortAscendingLabel);
    return response;
  }

  /** Nombre y precio de los primeros `count` productos, en el orden en que se ven. */
  async firstProducts(count: number): Promise<Product[]> {
    const { cardTestIdSuffix, priceTestIdSuffix } = SELECTORS.results;
    const cards = (await this.productCards.all()).slice(0, count);
    return Promise.all(
      cards.map(async (card) => ({
        id: ((await card.getAttribute('data-testid')) ?? '').replace(cardTestIdSuffix, ''),
        name: (await card.getByRole('heading', { level: 3 }).innerText()).trim(),
        price: parsePrice(
          (await card.locator(`[data-testid$="${priceTestIdSuffix}"]`).first().textContent()) ?? '',
        ),
      })),
    );
  }

  /**
   * Ejecuta `action` y devuelve la respuesta de búsqueda que provoca, ya pintada en el listado.
   * Si el clic cae antes de que React hidrate el control no hay petición: por eso se reintenta la acción
   * completa hasta ver la respuesta, en lugar de esperar un tiempo fijo.
   */
  private async captureSearch(
    action: () => Promise<void>,
    matches: (request: Request) => boolean = () => true,
  ): Promise<SearchResponse> {
    let body: SearchResponse | undefined;

    await expect(async () => {
      const [response] = await Promise.all([
        this.page.waitForResponse(
          (res) => new URL(res.url()).pathname === SELECTORS.api.searchPath && matches(res.request()),
          { timeout: 10_000 },
        ),
        action(),
      ]);
      expect(response.status(), `${SELECTORS.api.searchPath} respondió ${response.status()}`).toBe(200);
      body = (await response.json()) as SearchResponse;
    }).toPass({ timeout: 40_000 });

    const firstRecord = body!.data.records[0];
    expect(firstRecord, 'la búsqueda no devolvió productos').toBeDefined();
    await expect(this.productCards.first()).toHaveAttribute(
      'data-testid',
      firstRecord.productId + SELECTORS.results.cardTestIdSuffix,
    );
    return body!;
  }
}
