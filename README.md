# Liverpool E2E Automation

Framework de Playwright + TypeScript que automatiza el flujo de búsqueda de
Liverpool.com.mx: buscar → filtrar por color → ordenar por precio → extraer
resultados, validados cruzadamente contra la respuesta de red interceptada.

> **Procedencia de los selectores**: los locators en `src/pages/SearchPage.ts` y
> `src/pages/ResultsPage.ts` fueron verificados contra una respuesta HTML real
> capturada de `www.liverpool.com.mx` (no adivinados), lo cual también confirmó
> la arquitectura del sitio: una app Next.js App Router renderizada vía React
> Server Components — la página de resultados de búsqueda es completamente
> server-rendered, con el listado de productos embebido inline en la respuesta
> del documento en vez de obtenerse vía una llamada `/api` separada.
> `src/utils/responsePayloadFinder.ts` parsea ese payload de React Flight
> inline para la Parte 2. Quedan dos rutas sin confirmar, marcadas `TODO`: el
> banner de consentimiento de cookies, y el fallback del panel completo de
> filtros (el filtrado por color usa principalmente la fila de chips de
> filtro rápido, que *sí* fue confirmada). Una pasada de `npm run codegen`
> sobre esos dos puntos cierra el hueco.

## Instalación

```bash
npm install
npm run install:browsers   # instala Chromium, Firefox, WebKit + dependencias del SO
```

## Ejecución

```bash
# Headless (por defecto — usado en CI)
npm test

# Headed (navegador visible)
npm run test:headed

# Modo UI interactivo (ideal para depurar/escribir tests)
npm run test:ui

# Solo el flujo requerido (Parte 1 + 2)
npm run test:search

# Un solo navegador
npm run test:chromium

# Suites bonus
npm run test:visual   # regresión visual (correr una vez con --update-snapshots primero)
npm run test:a11y     # scan de accesibilidad con axe-core
npm run test:perf     # presupuesto de tiempo de carga
```

Ver el reporte HTML después de cualquier corrida:

```bash
npm run report
```

## Headed vs headless

Headless es el modo por defecto (`playwright.config.ts` → `use.headless: true`),
cumpliendo con el requisito de CI. Pasa `--headed` a cualquier invocación de
`playwright test`, o usa el script `npm run test:headed`, para ver el navegador.

## CI / GitHub Actions

`.github/workflows/test.yml` corre en cada push/PR a `main`:
instala dependencias → instala navegadores → corre el suite en headless →
sube el reporte HTML (y los resultados JUnit, y los artifacts de fallos) como
artifacts del workflow.

**Estrategia de navegadores en dos niveles — Firefox + WebKit es el gate
obligatorio, Chromium es informativo.** Esto no es arbitrario: cada corrida
real de este suite contra Liverpool mostró que su Akamai Bot Manager
bloqueaba específica y consistentemente a Chromium (automatizado vía CDP —
más detectable para proveedores de bot-management) mientras Firefox y WebKit
corrían limpio cada vez. Las IPs de datacenter compartidas de los runners de
GitHub son exactamente el tipo de tráfico que el bot-management vigila más
agresivamente, así que hacer que el pipeline obligatorio dependa de los dos
navegadores que demostraron ser confiables contra este objetivo real evita
un pipeline en rojo por infraestructura de terceros fuera del control de este
framework. Chromium igual corre en cada ejecución del workflow
(`continue-on-error: true`) y su propio reporte HTML se sube por separado
(artifact `playwright-report-chromium`) para que siempre sea inspeccionable —
simplemente no puede hacer fallar el gate obligatorio. Ver `TEST_STRATEGY.md`
§2 para el razonamiento completo, incluyendo el bloqueo real "Access Denied"
encontrado.

**Corrida exitosa:** _agrega tu badge/link aquí después del primer push, ej._
`https://github.com/z3r0ckz/liverpool-automation/actions/workflows/test.yml`

```md
![E2E Tests](https://github.com/z3r0ckz/liverpool-automation/actions/workflows/test.yml/badge.svg)
```

## Estructura del proyecto

```
├── src/
│   ├── pages/           # Page Objects (todos los selectores específicos del sitio viven aquí)
│   │   ├── SearchPage.ts
│   │   └── ResultsPage.ts
│   ├── config/
│   │   ├── selectors.json     # única fuente de verdad de todos los selectores/labels
│   │   └── selectors.ts       # capa tipada + soporte de override por env var
│   ├── types/
│   │   └── product.ts
│   └── utils/
│       ├── priceParser.ts         # string de precio MXN → número, normalización de nombres
│       ├── crossValidate.ts       # matching difuso UI vs API (Parte 2)
│       ├── networkCapture.ts      # captura de red a lo largo de todo el flujo (Parte 2)
│       ├── responsePayloadFinder.ts # detecta/parsea payloads de producto (JSON, RSC "flight")
│       ├── interactionHelpers.ts  # clickWithRetry, settleAfterHydration (mitigación de flakiness)
│       └── logger.ts              # logging de discrepancias + adjunto al reporte HTML
├── tests/
│   ├── fixtures/testData.ts   # términos de búsqueda y filtro de color compartidos, un solo lugar
│   ├── search.spec.ts         # Parte 1 + Parte 2, data-driven por término de búsqueda
│   ├── visual.spec.ts         # Bonus: regresión visual
│   ├── accessibility.spec.ts  # Bonus: scan con axe-core (report-only)
│   └── performance.spec.ts    # Bonus: presupuesto de tiempo de carga (por navegador)
├── .github/workflows/test.yml # Parte 3: pipeline de CI
├── playwright.config.ts       # headless por defecto, reporters HTML+JUnit, screenshot en fallo
└── TEST_STRATEGY.md           # Parte 4
```

> **Sobre que `test:visual` "falle" en la primera corrida**: la comparación
> de screenshots de Playwright trata intencionalmente "no existe baseline
> todavía" como un fallo — no es un bug, así es como debes revisar y aceptar
> el primer screenshot. El error `A snapshot doesn't exist at .../search-results-*.png,
> writing actual` significa que simplemente *escribió* esa imagen baseline
> para que la revises. Corre una vez con `--update-snapshots` para aceptar
> los baselines de los tres navegadores; las corridas siguientes solo
> fallarán ante diferencias visuales reales:
> ```bash
> npx playwright test tests/visual.spec.ts --update-snapshots
> ```

## Notas de diseño

- **Cero selectores hardcodeados**: cada `data-testid`, patrón de label, y
  patrón de URL específico del sitio vive en `src/config/selectors.json`
  (tipado vía `src/config/selectors.ts`), nunca como string literal inline
  en un Page Object o spec. Esto significa:
  - Actualizar un selector es un cambio de una línea en un archivo JSON,
    no un grep-and-replace por todo el código.
  - Los valores pueden intercambiarse en tiempo de ejecución para un
    ambiente distinto sin tocar código ni recompilar:
    ```bash
    SELECTORS_CONFIG_PATH=./staging-selectors.json npx playwright test
    ```
    El archivo de override solo necesita las claves que quiere cambiar (deep merge).
  - Los datos de prueba compartidos (términos de búsqueda, filtro de color)
    viven igualmente en un solo lugar: `tests/fixtures/testData.ts`,
    importado por cada spec en vez de retipearse como literal en cada archivo.
- **El scan de accesibilidad es solo-reporte**: `accessibility.spec.ts`
  nunca hace fallar el build. Un scan real contra Liverpool encontró
  violaciones críticas/serias genuinas que este suite no puede arreglar
  (son del sitio, no del framework) — hacer fallar CI por hallazgos de un
  tercero permanentemente en rojo solo enseña al equipo a ignorar el check.
  Los hallazgos igual se loguean, se adjuntan completos (`axe-results.json`),
  y se muestran como una anotación de Playwright visible directamente en el
  reporte HTML. Un equipo que quiera que esto bloquee CI (ej. una vez que
  los hallazgos estén arreglados o explícitamente aceptados como baseline)
  puede convertirlo en una aserción dura en una línea.
- **Page Object Model** mantiene los selectores completamente fuera de los
  archivos de test — un cambio de DOM toca dos archivos, nunca los specs.
- **Screenshots/video/trace en fallo** están configurados a nivel de
  framework (`playwright.config.ts`), no capturados manualmente en el
  código de las pruebas, según el requisito.
- **La validación cruzada es difusa, no de string exacto**, porque el texto
  renderizado en la UI y los campos crudos de la API difieren rutinariamente
  en mayúsculas/acentos/formato — ver `src/utils/crossValidate.ts`.
- **Data-driven**: el mismo flujo corre para `playstation 5`, `xbox series x`,
  y `nintendo switch` editando un solo arreglo (`SEARCH_TERMS` en
  `tests/fixtures/testData.ts`) — sin duplicación de código.
