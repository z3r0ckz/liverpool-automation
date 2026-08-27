

const NOISE_DOMAINS =
  /evergage\.com|medallia\.com|doubleclick\.net|google-analytics\.com|googletagmanager\.com|facebook\.com|hotjar\.com|segment\.io|adobedtm\.com|omtrdc\.net|criteo\.com|newrelic\.com|nr-data\.net/i;

const PRICE_KEY_PATTERN =
  /^(price|precio|sellingprice|currentprice|listprice|sortprice|saleprice|promoprice)$/i;
const NAME_KEY_PATTERN = /^(name|title|productname|nombre|displayname|recordtitle)$/i;

export interface ScoredPayload {
  score: number;
  products: Array<{ name: string; price: unknown }>;
}

export function isNoiseUrl(url: string): boolean {
  return NOISE_DOMAINS.test(url);
}


export function scoreProductPayload(payload: unknown): ScoredPayload {
  let best: ScoredPayload = { score: 0, products: [] };

  const visit = (node: unknown, depth: number): void => {
    // Next.js RSC element trees nest the actual product list very deep
    // (each wrapping React element/provider adds a level) — a shallow
    // limit like 6-8 would miss it entirely. 60 is generous but still
    // bounded to avoid pathological payloads.
    if (depth > 60 || node === null || typeof node !== 'object') return;

    if (Array.isArray(node)) {
      const extracted = extractProductLikeItems(node);
      if (extracted.length > best.score) {
        best = { score: extracted.length, products: extracted };
      }
      for (const item of node) visit(item, depth + 1);
      return;
    }

    for (const value of Object.values(node as Record<string, unknown>)) {
      visit(value, depth + 1);
    }
  };

  visit(payload, 0);
  return best;
}

function extractProductLikeItems(arr: unknown[]): Array<{ name: string; price: unknown }> {
  const results: Array<{ name: string; price: unknown }> = [];

  for (const entry of arr) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;

    const nameKey = Object.keys(obj).find((k) => NAME_KEY_PATTERN.test(k));
    if (!nameKey || !obj[nameKey]) continue;

    const price = findNestedPrice(obj, 4);
    if (price !== undefined) {
      results.push({ name: String(obj[nameKey]), price });
    }
  }

  // Require at least 2 matches so a single coincidental object (e.g. a
  // breadcrumb) doesn't get mistaken for the product grid.
  return results.length >= 2 ? results : [];
}

function findNestedPrice(root: unknown, maxDepth: number): unknown {
  const queue: Array<{ node: unknown; depth: number }> = [{ node: root, depth: 0 }];

  while (queue.length > 0) {
    const { node, depth } = queue.shift()!;
    if (depth > maxDepth || node === null || typeof node !== 'object') continue;

    if (Array.isArray(node)) {
      for (const item of node) queue.push({ node: item, depth: depth + 1 });
      continue;
    }

    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (
        PRICE_KEY_PATTERN.test(key) &&
        (typeof value === 'string' || typeof value === 'number') &&
        String(value).trim() !== ''
      ) {
        return value;
      }
      queue.push({ node: value, depth: depth + 1 });
    }
  }

  return undefined;
}

/**
 * Extracts the first JSON blob embedded in an HTML document via common
 * SSR state-hydration patterns (older-style SPA hydration). Tried first
 * since it's cheap; falls through to the Next.js flight-payload parser
 * below, which is what Liverpool.com.mx actually uses.
 */
export function extractEmbeddedJson(html: string): unknown | null {
  const patterns = [
    /__INITIAL_STATE__\s*=\s*({.*?});?\s*<\/script>/s,
    /__NEXT_DATA__"[^>]*>\s*({.*?})\s*<\/script>/s,
    /__PRELOADED_STATE__\s*=\s*({.*?});?\s*<\/script>/s,
    /window\.__STATE__\s*=\s*({.*?});?\s*<\/script>/s,
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) {
      try {
        return JSON.parse(match[1]);
      } catch {
        // try next pattern
      }
    }
  }

  const flightPayloads = extractNextFlightPayloads(html);
  return flightPayloads.length > 0 ? flightPayloads : null;
}

/**
 * Parses Next.js App Router's React Server Component "flight" streaming
 * format: `<script>self.__next_f.push([1, "<escaped-string>"])</script>`.
 * Each pushed string, once unescaped, is itself a sequence of lines
 * `HEXID:<value>\n`, where `<value>` is syntactically valid JSON in the
 * majority of cases (React just uses "$"-prefixed strings as internal
 * reference markers — still valid JSON string values). Lines that aren't
 * valid JSON (e.g. text-chunk or module-import markers) are skipped.
 *
 * Confirmed against a real Liverpool.com.mx search response: the parsed
 * line values include the full `initialResults.products[]` array used to
 * render the page, nested inside a React element tree object.
 */
export function extractNextFlightPayloads(html: string): unknown[] {
  const payloads: unknown[] = [];
  const pushCallPattern = /self\.__next_f\.push\(\[1,\s*(".*?")\]\)/gs;

  let match: RegExpExecArray | null;
  while ((match = pushCallPattern.exec(html)) !== null) {
    let raw: string;
    try {
      // match[1] is itself a JS/JSON string literal (double-quoted, with
      // escaped internal quotes) — JSON.parse unescapes it in one step.
      raw = JSON.parse(match[1]);
    } catch {
      continue;
    }

    for (const line of raw.split('\n')) {
      const separatorIndex = line.indexOf(':');
      if (separatorIndex === -1) continue;
      const value = line.slice(separatorIndex + 1);
      try {
        payloads.push(JSON.parse(value));
      } catch {
        // Not a JSON line (text chunk / module reference marker) — skip.
      }
    }
  }

  return payloads;
}
