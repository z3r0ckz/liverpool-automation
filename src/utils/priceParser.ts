/**
 * Liverpool renders prices as strings like "$12,999.00", "$12,999", or "12999.00".
 * This normalizes any of those into a plain number so UI and API values
 * (which are often typed numbers already) can be compared apples-to-apples.
 */
export function parsePrice(raw: string | number): number {
  if (typeof raw === 'number') return roundToCents(raw);

  const cleaned = raw
    .replace(/\s/g, '')
    .replace(/[^\d.,]/g, '') // strip currency symbols, "MXN", etc.
    .replace(/,/g, ''); // remove thousands separators

  const value = parseFloat(cleaned);
  if (Number.isNaN(value)) {
    throw new Error(`Unable to parse price from raw value: "${raw}"`);
  }
  return roundToCents(value);
}

function roundToCents(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Normalizes product names for fuzzy comparison between UI and API:
 * lowercases, trims, collapses whitespace, strips accents/punctuation noise
 * that commonly differs between a rendered <span> and a raw API title field.
 */
export function normalizeName(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip accents
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
