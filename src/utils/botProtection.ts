import { Page } from '@playwright/test';

/**
 * Convierte la página "Access Denied" de Akamai en un error claro, en vez de un timeout confuso más adelante.
 * Solo la reconoce: el framework no intenta evadirla (ver TEST_STRATEGY.md §2).
 */
export async function assertNotBlocked(page: Page): Promise<void> {
  if (/access denied/i.test(await page.title())) {
    throw new Error(`Bloqueado por Akamai ("Access Denied") en ${page.url()}. No es un fallo del flujo.`);
  }
}
