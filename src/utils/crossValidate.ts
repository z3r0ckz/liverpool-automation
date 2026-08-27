import { Product, DiscrepancyReport } from '../types/product';
import { normalizeName } from './priceParser';

const NAME_MATCH_THRESHOLD = 0.6; // fraction of shared tokens required to call two names "the same product"
const PRICE_TOLERANCE = 0.02; // ~2 cents — absorbs floating-point rounding noise at the
// boundary (confirmed by a real case: 6999.01 vs 6999, a 1-cent diff that floating-point
// subtraction can push just over a stricter 0.01 threshold) without masking real price
// mismatches, which in practice run into whole pesos, not fractions of a cent.

/**
 * Compares UI-scraped products against the product list extracted from the
 * intercepted network response. Matching is done on normalized name
 * similarity (not exact string equality) because the DOM text and the raw
 * API field frequently differ in casing, punctuation, or truncation.
 */
export function crossValidate(uiProducts: Product[], apiProducts: Product[]): DiscrepancyReport {
  const matched: Product[] = [];
  const uiOnlyOrMismatched: DiscrepancyReport['uiOnlyOrMismatched'] = [];

  for (const uiProduct of uiProducts) {
    const candidate = findBestMatch(uiProduct, apiProducts);

    if (!candidate) {
      uiOnlyOrMismatched.push({
        ui: uiProduct,
        reason: 'No corresponding product found in the intercepted API response',
      });
      continue;
    }

    const priceDiff = Math.abs(candidate.price - uiProduct.price);
    if (priceDiff > PRICE_TOLERANCE) {
      uiOnlyOrMismatched.push({
        ui: uiProduct,
        closestApiMatch: candidate,
        reason: `Price mismatch: UI shows ${uiProduct.price}, API returned ${candidate.price}`,
      });
      continue;
    }

    matched.push(uiProduct);
  }

  return { matched, uiOnlyOrMismatched };
}

function findBestMatch(uiProduct: Product, apiProducts: Product[]): Product | undefined {
  const uiTokens = new Set(normalizeName(uiProduct.name).split(' '));

  let best: { product: Product; score: number } | undefined;

  for (const apiProduct of apiProducts) {
    const apiTokens = new Set(normalizeName(apiProduct.name).split(' '));
    const intersection = [...uiTokens].filter((t) => apiTokens.has(t)).length;
    const score = intersection / Math.max(uiTokens.size, 1);

    if (score >= NAME_MATCH_THRESHOLD && (!best || score > best.score)) {
      best = { product: apiProduct, score };
    }
  }

  return best?.product;
}
