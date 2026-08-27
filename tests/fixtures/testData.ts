/**
 * Shared test data. Search terms and the color filter appear identically
 * across `search.spec.ts`, `accessibility.spec.ts`, `visual.spec.ts`, and
 * `performance.spec.ts` — defining them once here means changing a term
 * (or adding a new one for the data-driven suite) happens in exactly one
 * place, instead of hunting through every spec file for a matching string.
 */
export const SEARCH_TERMS = ['playstation 5', 'xbox series x', 'nintendo switch'] as const;

/** The primary term used by single-scenario bonus checks (a11y, visual, perf). */
export const DEFAULT_SEARCH_TERM = SEARCH_TERMS[0];

/** "White" — the site's UI and filter labels are in Spanish (es-MX). */
export const DEFAULT_COLOR_FILTER = 'Blanco';
