/**
 * Normalized product shape used to compare UI-scraped data
 * against the intercepted network response, regardless of
 * which layer it came from.
 */
export interface Product {
  name: string;
  price: number;
}

export interface DiscrepancyReport {
  matched: Product[];
  uiOnlyOrMismatched: Array<{
    ui: Product;
    closestApiMatch?: Product;
    reason: string;
  }>;
}
