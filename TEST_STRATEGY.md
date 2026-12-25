# Estrategia de pruebas

## 1. Qué no automatizaría en este flujo

- **Pago y checkout en producción.** Crean pedidos reales; van en staging con tarjetas de prueba.
- **Relevancia de la búsqueda.** Que "playstation 5" devuelva un control de PS3 es un tema de negocio. La suite valida que la UI muestre lo que el servicio respondió, no si la respuesta es buena.
- **Productos y precios concretos.** Cambian a diario. Se validan reglas: orden ascendente y coincidencia entre UI y respuesta.
- **Todas las combinaciones de filtros.** Son combinatorias y prueban el mismo mecanismo; tres búsquedas bastan en E2E y el resto corresponde a pruebas del servicio.

## 2. Si Liverpool agregara un CAPTCHA

No intentaría resolverlo ni evadirlo: existe para detener automatizaciones. En orden de preferencia:

1. Acordar con el dueño del sitio un ambiente de pruebas con llaves de CAPTCHA de prueba, o autorizar la IP del CI.
2. Sin ese acuerdo, probar la UI con respuestas grabadas y dejar en producción una sola prueba que confirme que el CAPTCHA aparece.

Ya ocurre algo parecido: Akamai responde "Access Denied" a Chromium automatizado. La suite lo reconoce y falla con un mensaje explícito, y Chromium corre en CI como informativo. El costo es real: **el navegador más usado no protege el pipeline**, y eso solo lo resuelve la opción 1.

## 3. Riesgos de flakiness

| Riesgo observado | Mitigación |
| --- | --- |
| React vacía el buscador o ignora clics mientras se hidrata | Se repite la acción hasta ver su efecto (la URL o la respuesta de red), sin esperas fijas |
| Leer el listado antes de que se actualice | Se espera a que la primera tarjeta sea el primer producto de la respuesta |
| Comparar contra una respuesta vieja | Cada acción captura la respuesta que ella misma provoca |
| Productos con nombres casi iguales | Se comparan por ID, no por parecido de texto |
| El catálogo cambia ("nintendo switch" ya no ofrece Blanco) | Cada búsqueda define su color en un solo archivo de datos |
| El banner de cookies aparece en cualquier momento | `addLocatorHandler` lo cierra cuando estorba |

**Riesgo que acepto:** la suite depende de un sitio en vivo que no controlo. Un rediseño la rompe, como pasó cuando el filtro de color dejó de ser un botón. Los reintentos en CI (2) absorben fallas de red, no cambios del sitio; una prueba marcada *flaky* se investiga.

## 4. En un pipeline con 50+ suites

- **No bloquearía los PR con producción.** En cada PR: pruebas unitarias y UI con respuestas grabadas. Contra el sitio real: una corrida programada que avisa al equipo dueño.
- **Menos navegadores por PR:** uno en cada PR y los tres en la corrida nocturna.
- **Sharding y límite global de concurrencia,** para no saturar runners ni parecer un ataque al sitio.
- **Reporte central con historial de flakiness.** Lo inestable va a cuarentena con responsable y fecha límite, para que no bloquee a otros equipos ni se olvide.
- **Paquete compartido** con fixtures, configuración y lint, para no mantener 50 copias.
