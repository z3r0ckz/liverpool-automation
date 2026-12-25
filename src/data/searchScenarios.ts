export interface SearchScenario {
  term: string;
  /** Color tal como lo muestra el sitio. No todos los catálogos tienen "Blanco". */
  color: string;
}

/** Flujo pedido por el reto; también lo usan las pruebas visual, a11y y de performance. */
export const MAIN_SCENARIO: SearchScenario = { term: 'playstation 5', color: 'Blanco' };

/** Agregar un término es agregar una línea. */
export const SEARCH_SCENARIOS: SearchScenario[] = [
  MAIN_SCENARIO,
  { term: 'xbox series x', color: 'Blanco' },
  { term: 'nintendo switch', color: 'Negro' }, // el sitio no ofrece "Blanco" para este término
];
