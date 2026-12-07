# Plan de Implementación: Todos los Eventos del Día y Activos en Cierre de Jornada (`v=32`)

> **Para implementación:** Ejecutar paso a paso con TDD (`node --test`), manteniendo 0 emojis en UI y desplegando al final mediante `cf.cmd deploy dist`.

**Objetivo:** Permitir que la vista **Cierre de jornada** (`#pCierre`) liste y permita seleccionar no solo los eventos actualmente activos, sino todos los eventos del día (creados, actualizados o finalizados hoy) además de los activos de cualquier fecha, reflejando tanto activos como finalizados en el reporte generado.

**Arquitectura:**
- Función pura `getCierreCandidateEvents({ rows, consolidated, nowDate })` en `js/domain/records.js` que determina candidatos del cierre por estado activo o actividad registrada hoy en filas crudas (`timestamp`/`fecha`) o resumen consolidado (`fecha`/`fechaFinal`/`timestamp`), ordenados primero activos y luego finalizados del día (más recientes primero).
- `formatCierreReport()` en `js/domain/formatters.js` separa los eventos seleccionados en `*EVENTOS ACTIVOS / PENDIENTES POR FINALIZAR:*` y `*EVENTOS FINALIZADOS DEL DÍA:*` (omitiendo la sección de finalizados cuando no hay ninguno seleccionado).
- `js/ui/cierreView.js` agrupa la lista `#cList` por `Activos / pendientes` y `Finalizados hoy`, incorpora botones rápidos (`Todos`, `Solo activos`, `Ninguno`) y preserva selecciones durante actualizaciones en vivo desde `sync()`.

**Archivos afectados:**
- Modificar: `js/domain/records.js`, `js/domain/formatters.js`, `js/ui/cierreView.js`, `js/main.js`, `index.html`, `css/components.css`, `js/version.js`, `js/config.js`
- Pruebas: `tests/records.test.js`, `tests/formatters.test.js`

---

### Tarea 1: Pruebas unitarias de dominio (TDD RED)

**Archivos:**
- Modificar: `tests/records.test.js`
- Modificar: `tests/formatters.test.js`

1. Agregar pruebas en `tests/records.test.js` para `getCierreCandidateEvents` cubriendo:
   - Eventos activos de días anteriores (`estado !== 'FINALIZACION'`).
   - Eventos creados hoy (`INICIO` hoy).
   - Eventos iniciados ayer y actualizados hoy (`ACTUALIZACION`/`MONITOREO` con `timestamp` hoy).
   - Eventos iniciados ayer o hoy y finalizados hoy (`FINALIZACION` hoy).
   - Exclusión de eventos finalizados en días previos sin actividad hoy.
   - Ordenación: activos primero (más recientes primero), luego finalizados hoy (más recientes primero).
   - Uso directo de `{ rows, nowDate }` sin pasar `consolidated`, y fallback por `fechaFinal` cuando no hay `timestamp`.
2. Actualizar `tests/formatters.test.js` para validar que `formatCierreReport` incluye tanto activos como finalizados en secciones diferenciadas sin imprimir `undefined`, mantiene la nota de ausencia de activos cuando solo hay finalizados y omite la sección de finalizados cuando no hay ninguno seleccionado.
3. Ejecutar `node --test` y confirmar fallo inicial (RED).

### Tarea 2: Implementación en dominio (TDD GREEN)

**Archivos:**
- Modificar: `js/domain/records.js`
- Modificar: `js/domain/formatters.js`

1. Exportar `getCierreCandidateEvents({ rows = [], consolidated = null, nowDate = new Date() } = {})` en `js/domain/records.js`.
2. Actualizar `formatCierreReport` en `js/domain/formatters.js` usando un helper `formatCierreEventItem(r)` compartido para activos y finalizados.
3. Ejecutar `node --test` y verificar que todas las pruebas pasan (GREEN).

### Tarea 3: Vista Cierre de Jornada, estilos y versión `v=32`

**Archivos:**
- Modificar: `index.html`
- Modificar: `css/components.css`
- Modificar: `js/ui/cierreView.js`
- Modificar: `js/main.js`
- Modificar: `js/version.js`
- Modificar: `js/config.js`

1. En `index.html`, actualizar la cabecera sobre `#cList` con título descriptivo y botones rápidos `#btnCierreAll`, `#btnCierreActive`, `#btnCierreNone`, además de subir `?v=31` a `?v=32`.
2. En `css/components.css`, estilizar `.cierre-list-head`, `.cierre-list-tools`, `.btn-chip`, `.ev-group-label`, `.ev-item-body` y `.ev-status.*`.
3. En `js/ui/cierreView.js`, usar `getCierreCandidateEvents`, renderizar encabezados de grupo y badges de estado, cablear los botones rápidos y exportar `refreshCierreEvents()` preservando selecciones en vivo.
4. En `js/main.js`, llamar `refreshCierreEvents()` en `sync()` cuando `#pCierre` esté visible.
5. Actualizar `APP_VERSION` / `VERSION` a `'32'` en `js/config.js` y `js/version.js`.

### Tarea 4: Verificación integral y despliegue en Cloudflare Workers

1. Ejecutar `node --test`, `verify_icons.mjs`, `verify_static.mjs`, `node --check` sobre `js/`, `tests/`, `scripts/` y `node scripts/build-dist.mjs`.
2. Desplegar con `cf.cmd deploy dist` (`BypassSandbox: true`).
3. Verificar HTTP 200 y contenido `v=32` en `https://noc-wave-fallas.sistemaswavered.workers.dev/`, `/js/ui/cierreView.js` y `/js/domain/formatters.js`.
4. Actualizar `walkthrough.md`.
