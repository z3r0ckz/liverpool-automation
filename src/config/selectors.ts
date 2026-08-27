import * as fs from 'fs';
import * as path from 'path';
import defaultSelectors from './selectors.json';

export interface SelectorsConfig {
  header: {
    searchInputTestId: string;
    searchSuggestionTestIdPrefix: string;
    cookieBannerCloseButtonTestId: string;
  };
  results: {
    productListContainerId: string;
    productCardLinkTestIdSuffix: string;
    priceTestIdSuffix: string;
    sortButtonTestId: string;
    sortAscendingPriceLabelPattern: string;
    sortDescendingPriceLabelPattern: string;
  };
  urls: {
    searchResultsPathPattern: string;
  };
}


function loadSelectors(): SelectorsConfig {
  const overridePath = process.env.SELECTORS_CONFIG_PATH;
  if (!overridePath) {
    return defaultSelectors as SelectorsConfig;
  }

  try {
    const resolvedPath = path.resolve(overridePath);
    const raw = fs.readFileSync(resolvedPath, 'utf-8');
    const overrides = JSON.parse(raw) as Partial<SelectorsConfig>;
    return deepMerge(defaultSelectors as SelectorsConfig, overrides);
  } catch (error) {
    console.warn(
      `[selectors] Could not load SELECTORS_CONFIG_PATH="${overridePath}": ${
        error instanceof Error ? error.message : error
      }. Falling back to defaults in src/config/selectors.json.`
    );
    return defaultSelectors as SelectorsConfig;
  }
}

function deepMerge<T>(base: T, overrides: Partial<T>): T {
  return deepMergeUnknown(base as Record<string, unknown>, overrides as Record<string, unknown>) as T;
}

function deepMergeUnknown(
  base: Record<string, unknown>,
  overrides: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };

  for (const key of Object.keys(overrides)) {
    const overrideValue = overrides[key];
    const baseValue = base[key];

    if (isPlainObject(overrideValue) && isPlainObject(baseValue)) {
      result[key] = deepMergeUnknown(baseValue, overrideValue);
    } else {
      result[key] = overrideValue;
    }
  }

  return result;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const SELECTORS: SelectorsConfig = loadSelectors();
