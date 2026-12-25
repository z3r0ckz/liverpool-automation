# Liverpool E2E Automation

[![E2E Tests](https://github.com/z3r0ckz/liverpool-automation/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/z3r0ckz/liverpool-automation/actions/workflows/test.yml)

Playwright + TypeScript. Busca un producto en [Liverpool](https://www.liverpool.com.mx/), filtra por color, ordena de menor a mayor precio, extrae los primeros 5 resultados y los valida contra la respuesta de red que los generó.

Las decisiones de diseño están en [TEST_STRATEGY.md](TEST_STRATEGY.md).

## Instalación

Requiere Node.js 20.11 o superior.

```bash
npm ci
npm run install:browsers
```

## Ejecución

| Comando | Qué hace |
| --- | --- |
| `npm test` | Todo, en modo **headless** (por defecto) |
| `npm run test:headed` | Todo, con el navegador visible (**headed**) |
| `npm run test:ui` | Modo interactivo de Playwright |
| `npm run test:search` | Solo el flujo principal y su validación de red |
| `npm run test:firefox` | Un navegador (`test:webkit`, `test:chromium`) |
| `npm run test:visual` | Regresión visual (`test:a11y`, `test:perf` para las otras) |
| `npm run test:unit` | Pruebas unitarias, sin navegador ni red |
| `npm run check` | Tipos, lint y formato |
| `npm run report` | Abre el último reporte HTML |

Chromium suele recibir "Access Denied" de Akamai, también en local. Firefox y WebKit son los navegadores de referencia.

## Estructura

```
src/
  api/searchResponse.ts      Forma de la respuesta de /api/plp/search y su precio visible
  config/selectors.json      Testids, etiquetas y rutas del sitio
  data/searchScenarios.ts    Búsquedas: término y color
  fixtures/test.ts           `test` con los page objects ya creados
  pages/                     SearchPage (buscador) y ResultsPage (filtro, orden, productos)
  utils/                     Validación UI / red, precios, detección de bloqueo
tests/
  search.spec.ts             Flujo principal, una prueba por búsqueda
  visual | accessibility | performance .spec.ts
  unit/                      Pruebas de la lógica de validación
```

- **Agregar una búsqueda:** una línea en `src/data/searchScenarios.ts`.
- **Cambió un selector:** `src/config/selectors.json`.
- **Otro ambiente:** `BASE_URL` y, si cambian los selectores, `SELECTORS_CONFIG_PATH=./staging.json` con solo las claves distintas.

## CI

[`test.yml`](.github/workflows/test.yml) corre en cada push y pull request a `main`:

1. **Calidad:** tipos, lint, formato y pruebas unitarias.
2. **E2E:** un job por navegador, en paralelo. Firefox y WebKit deciden el resultado; Chromium es informativo por el bloqueo de Akamai.

Cada job publica su reporte HTML y su JUnit como artifacts. Las capturas, el video y el trace de los fallos se configuran en `playwright.config.ts` y van dentro del reporte.

## Capturas de referencia

Son distintas por navegador y sistema operativo. Si el sitio cambia de apariencia:

- **Windows:** `npx playwright test tests/visual.spec.ts --project=firefox --project=webkit --update-snapshots`
- **Linux (CI):** ejecutar el workflow a mano con `update_snapshots`, descargar los artifacts `baselines-*` y guardar las imágenes en `tests/visual.spec.ts-snapshots/`.

Revisa las imágenes antes de subirlas.
