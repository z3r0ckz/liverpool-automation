import fs from 'node:fs';
import path from 'node:path';
import defaults from './selectors.json';

export type SelectorsConfig = typeof defaults;
type Overrides = { [Section in keyof SelectorsConfig]?: Partial<SelectorsConfig[Section]> };

/**
 * Único lugar con testids, etiquetas y rutas del sitio (`selectors.json`).
 * Para otro ambiente: SELECTORS_CONFIG_PATH=./staging.json, solo con las claves que cambian.
 * Si el archivo no existe o es inválido falla de inmediato: seguir con los valores por defecto
 * ocultaría que se está probando con la configuración equivocada.
 */
function loadSelectors(): SelectorsConfig {
  const overridePath = process.env.SELECTORS_CONFIG_PATH;
  if (!overridePath) return defaults;

  const overrides = JSON.parse(fs.readFileSync(path.resolve(overridePath), 'utf-8')) as Overrides;
  return {
    header: { ...defaults.header, ...overrides.header },
    results: { ...defaults.results, ...overrides.results },
    api: { ...defaults.api, ...overrides.api },
    urls: { ...defaults.urls, ...overrides.urls },
  };
}

export const SELECTORS = loadSelectors();
