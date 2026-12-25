import { expect, Locator, Page } from '@playwright/test';
import { SELECTORS } from '../config/selectors';
import { assertNotBlocked } from '../utils/botProtection';

/** Encabezado del sitio: entrada, banner de cookies y buscador. */
export class SearchPage {
  readonly searchInput: Locator;
  private readonly cookieBannerClose: Locator;

  constructor(private readonly page: Page) {
    // Por rol: existe un segundo buscador (móvil, oculto) con el mismo testid.
    this.searchInput = page.getByRole('textbox', {
      name: new RegExp(SELECTORS.header.searchInputLabelPattern),
    });
    this.cookieBannerClose = page.getByTestId(SELECTORS.header.cookieBannerCloseTestId);
  }

  async goto(): Promise<void> {
    // El banner aparece en cualquier momento: Playwright lo cierra solo cuando estorba a una acción.
    await this.page.addLocatorHandler(this.cookieBannerClose, (close) => close.click());
    // `load` puede no llegar nunca por los scripts de terceros.
    await this.page.goto('/', { waitUntil: 'domcontentloaded' });
    await assertNotBlocked(this.page);
  }

  /**
   * Escribe el término y envía con Enter. Al hidratarse, React puede vaciar el campo o ignorar el Enter sin
   * dar error, así que se repite hasta que la URL confirme que se buscó exactamente `term`.
   */
  async search(term: string): Promise<void> {
    const isResultsUrl = (url: URL) =>
      url.pathname.startsWith(SELECTORS.urls.resultsPath) && url.searchParams.get('s') === term;

    await expect(async () => {
      await this.searchInput.fill('');
      await this.searchInput.pressSequentially(term);
      await expect(this.searchInput).toHaveValue(term, { timeout: 1_000 });
      await this.searchInput.press('Enter');
      await this.page.waitForURL(isResultsUrl, { waitUntil: 'commit', timeout: 8_000 });
    }).toPass({ timeout: 45_000 });

    await this.page.waitForLoadState('domcontentloaded');
    await assertNotBlocked(this.page);
  }
}
