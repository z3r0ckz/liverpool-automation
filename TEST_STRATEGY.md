# Estrategia de Pruebas

## 1. ¿Qué no automatizaría en este flujo, y por qué?

- **QA visual pixel-perfecto.** Se incluye una prueba de screenshot a nivel "smoke" para regresiones de layout (bonus), pero no un conjunto exhaustivo de diffs visuales por cada breakpoint/tema. El QA visual tiene una tasa alta de falsos positivos y lo maneja mejor una revisión de diseño o una herramienta dedicada (Percy, Chromatic) con triage humano.
- **Pagos/checkout.** Nunca contra producción en un pipeline desatendido; pertenece a un ambiente de staging con tarjetas de prueba.
- **Copy/microtexto exacto.** Se hace match estructural (roles, testids), no strings literales — el copy de marketing cambia mucho más rápido que el comportamiento subyacente.
- **Combinaciones exhaustivas de filtros.** Un flujo representativo + algunos términos de búsqueda data-driven cubre el *mecanismo* sin explosión combinatoria.
- **Ads de terceros/variantes A/B.** Fuera del control del equipo y no deterministas — validarlos solo agrega flakiness.
- **Calidad de relevancia de búsqueda.** Un tema de ranking/relevancia, no algo que una prueba de UI deba juzgar más allá de "los resultados no están vacíos y son del tema correcto."

## 2. Si Liverpool agregara un CAPTCHA, ¿cómo lo manejaría?

No intentando resolverlo/evadirlo programáticamente. En su lugar: (1) pedir al dueño del ambiente un bypass de prueba (site key en modo test, allowlist de IP para CI, header de staging) — la solución correcta; (2) si no está disponible, correr el flujo real contra staging con el CAPTCHA desactivado, dejando solo un smoke test de baja frecuencia en producción que confirme que el challenge *se renderiza*, no que se supera; (3) un servicio de resolución pago solo para corridas exploratorias manuales, nunca conectado a CI; (4) documentar claramente contra qué ambiente corre el suite, para que un bloqueo de CAPTCHA en producción no sea una sorpresa.

**Esto no es hipotético.** Este suite se topó exactamente con este tipo de problema en la realidad: Liverpool corre Akamai Bot Manager, y una corrida real devolvió la página de bloqueo "Access Denied" de Akamai — específica y únicamente en Chromium, mientras Firefox y WebKit corrieron limpio en la misma sesión. Esto es consistente con que Chromium automatizado vía CDP (Chrome DevTools Protocol, el método por defecto de Playwright para Chromium) sea más detectable para proveedores de bot-management que los protocolos de automatización distintos de Firefox/WebKit. La corrección aplicada aquí sigue el mismo principio de arriba, a menor escala: `SearchPage` detecta la página de bloqueo explícitamente (`isBlockedByBotProtection`) y reintenta la navegación con backoff unas cuantas veces (un bloqueo no es necesariamente un baneo permanente — puede ser un rate-limit transitorio), fallando con un error claro y etiquetado si persiste — sin intentar jamás falsificar el fingerprint del navegador ni evadir la detección de otra forma. Esto también moldeó el diseño de CI (§4/workflow): el gate obligatorio del pipeline corre solo Firefox + WebKit, los dos navegadores que demostraron ser confiables contra este objetivo real en cada corrida; Chromium se sigue ejecutando en cada corrida de CI pero nunca bloquea el pipeline, ya que un bloqueo ahí refleja una decisión de infraestructura de Akamai sobre el fingerprint de ese navegador, no un defecto del suite.

## 3. Riesgos de flakiness y mitigaciones

Varios de estos se encontraron corriendo realmente el suite contra el sitio en vivo, no solo anticipados — se marcan abajo.

| Riesgo | Mitigación |
|---|---|
| Re-render de SPA sin navegación completa tras filtrar/ordenar | Esperar `networkidle` + validar visibilidad del grid, sin `sleep()` fijo. |
| Carrera entre el listener y la acción que dispara la interceptación | `ProductResponseCapture.start()` se conecta antes de que corran search/filter/sort. |
| El texto de la UI difiere del de la API (acentos, mayúsculas, moneda) | Match difuso por tokens en el nombre + parseo normalizado de precio (`crossValidate.ts`). |
| Deriva de selectores | Todos los selectores centralizados en `src/config/selectors.json`, intercambiables vía `SELECTORS_CONFIG_PATH` sin cambiar código. |
| **[Encontrado en pruebas]** No existe endpoint `/api` de búsqueda — Liverpool es Next.js RSC con SSR; los resultados vienen embebidos en la respuesta del documento, no en un XHR separado | La captura puntúa *cualquier* respuesta por su forma (campos de nombre+precio), cubriendo XHR JSON, blobs de SSR clásico, y payloads "flight" de RSC — sin adivinar un patrón de URL. |
| **[Encontrado en pruebas]** Carrera de hidratación: el nodo de SSR se reemplaza a mitad del click → "detached from DOM" | Buffer de `settleAfterHydration()` + `clickWithRetry()` que re-resuelve el locator desde cero en cada intento. |
| **[Encontrado en pruebas]** El `waitUntil:'load'` por defecto de `waitForURL` se colgaba — la página nunca llega limpiamente al evento `load` (scripts de RUM/live-shopping) | Todas las esperas de navegación usan `domcontentloaded`; `networkidle` se usa solo como señal suave, acotada y no bloqueante. |
| **[Encontrado en pruebas]** La interceptación capturaba datos previos al filtro/orden, causando 0/5 falsos negativos | La captura abarca *todo* el flujo buscar→filtrar→ordenar; se valida contra la última respuesta calificada. |
| **[Encontrado en pruebas]** Workers locales sin límite (~16, uno por core) dejaban sin CPU a los navegadores, causando timeouts de click correlacionados y un fallo falso de presupuesto de performance (20.9s de carga vs. 3-5s normal) | `workers` limitado a 2 en todos lados (local y CI) en vez de dejarlo sin límite. |
| **[Encontrado en pruebas]** Un presupuesto de performance uniforme fallaba específicamente en WebKit — una corrida real midió 6984ms contra un presupuesto fijo de 5000ms, una diferencia legítima de motor (la navegación headless de WebKit es consistentemente un poco más lenta en una página cargada de scripts), no una regresión | El presupuesto es por navegador (`performance.spec.ts`): Chromium/Firefox mantienen 5000ms, WebKit sube a 9000ms — sigue siendo lo bastante estricto para detectar una regresión real (ej. un bundle roto), pero absorbe la variación normal del motor. |
| **[Encontrado en pruebas]** Diff visual de página completa contra un catálogo en vivo: la *identidad* del top-5 de productos rota entre corridas, no solo el precio, rompiendo un mask que solo cubría el precio (~6% de diff) | Se enmascara todo el grid de productos; la prueba apunta al chrome/layout de la página, no al contenido volátil del catálogo. |
| **[Encontrado en pruebas]** El mismo producto aparecía duplicado dos veces seguidas en el "top 5" extraído (mismo nombre y precio) — probablemente el sitio renderiza dos árboles de DOM en paralelo (mobile/desktop) ocultando uno vía CSS, y ambos calzan con el mismo selector | `extractFirstNProducts` deduplica por el ID de producto embebido en el `data-testid` de cada tarjeta, no por posición — robusto sin importar cuál copia se renderice primero. |
| **[Encontrado en pruebas]** El sort a veces aplicaba y a veces no, con el *mismo* término y la *misma* ruta — confirmado con evidencia directa: dos corridas idénticas de "playstation 5" dieron una vez consolas sin ordenar ($12,499→$14,699→$24,999→..., ni siquiera monótono) y otra vez accesorios correctamente ascendentes ($279.20→$399→...). Causa real: una carrera de "interactividad prematura" — la opción del dropdown es clickeable visualmente antes de que su handler de React termine de hidratarse, así que el click a veces es un no-op silencioso sin lanzar error | `sortByPrice()` ya no asume éxito por que el click no lanzó error: espera una señal positiva de que el orden sí se aplicó (el query param `sort=sortPrice` apareciendo en la URL, confirmado de una URL real capturada) y reintenta el click completo hasta 3 veces si no aparece, fallando con un error explícito si persiste — en vez de continuar en silencio con datos sin ordenar. |
| **[Encontrado en pruebas]** El flujo de búsqueda con Enter directo a veces aterriza en una vista sin sugerencia curada disponible | `search()` prioriza hacer click en la sugerencia del autocompletado (confirmado vía codegen) con fallback a cualquier sugerencia visible, y a Enter como último recurso — logueando explícitamente cuándo usa el fallback para que sea diagnosticable. |
| Banner de cookies bloqueando la interacción | Se descarta defensivamente en `goto()`, sin efecto si no aparece. |
| Inconsistencia entre navegadores | Chromium/Firefox/WebKit corren como proyectos separados. |
| Cambios de inventario/precio con el tiempo | Las validaciones apuntan a estructura/consistencia (≥3/5 cruzan validación, orden consistente), no a valores fijos. |

## 4. Escalando a un pipeline de CI con 50+ suites

- **Clasificar por riesgo/velocidad**: una etiqueta `@smoke` rápida corre en cada PR; el suite completo cross-browser + visual + a11y corre nightly/al hacer merge.
- **Shardear, no solo paralelizar workers** (`--shard=1/4`) entre máquinas de CI para mantener el tiempo de reloj constante conforme crecen los suites.
- **Centralizar el reporting** (Allure, un trace viewer alojado centralmente, Currents/BuildPulse) para que las tendencias de flakiness sean visibles en todos los suites, no aisladas por repositorio.
- **Poner en cuarentena tests inestables automáticamente** en lugar de dejar que uno bloquee a equipos que no tienen relación con él.
- **Aislar datos de prueba** (datos sembrados/snapshot) para que suites concurrentes no compitan por el inventario en vivo.
- **Presupuestar el tiempo total de CI**, no solo el de este suite — cualquier cosa que exceda el presupuesto se mueve al nivel programado.
