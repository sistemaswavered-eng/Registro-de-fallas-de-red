# IDs Atómicos Anti-Colisión, Bloqueo Doble Clic y KPI Ocultos en Móvil (`v=35`)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminar colisiones de correlativos (`DUP`) en registros simultáneos `INICIO` mediante reserva atómica en Google Apps Script + consumo en frontend con fallback seguro, bloquear dobles clics al guardar y ocultar las tarjetas KPI (`.kpi-grid`) en dispositivos móviles (`<= 768px`).

**Architecture:**
- `apps-script/Code.gs` expone `doGet(e)` con `?action=next_id` bajo `LockService.getScriptLock()` + `PropertiesService` (`LAST_CORR`) sincronizado con `Hoja 1`, y en `doPost(e)` reasigna correlativo si detecta colisión de `INICIO`.
- `js/services/api.js` expone `requestNextEventId()` y `resolveNewEventId()` (con prioridad `atomicUrl || feedUrl` y fallback seguro a `getNextCorrelativo(rows)`).
- `js/ui/registerView.js` y `js/ui/sheetModal.js` bloquean re-envíos mientras guardan.
- `css/components.css` estiliza `.btn:disabled` y oculta `.kpi-grid` en `@media (max-width: 768px)`.

**Tech Stack:** Google Apps Script, Vanilla JS ES Modules, CSS3, Node.js Test Runner (`node --test`), Cloudflare Workers Static Assets.

---

### Task 1: Reserva atómica de IDs en `js/services/api.js` (TDD)
- [ ] Crear `tests/api.test.js` validando `requestNextEventId` y `resolveNewEventId` (normalización de `corr`, prioridad `atomicUrl`, rechazo de array legacy y fallback seguro).
- [ ] Ejecutar `node --test tests/api.test.js` y confirmar fallo (RED).
- [ ] Implementar `requestNextEventId` y `resolveNewEventId` en `js/services/api.js`.
- [ ] Ejecutar `node --test tests/api.test.js` y confirmar éxito (GREEN).

### Task 2: Bloqueo anti doble clic y consumo atómico en UI
- [ ] Actualizar `js/ui/registerView.js` con `isSubmitting`, `#btnRegistrar.disabled` y `resolveNewEventId`.
- [ ] Actualizar `js/ui/sheetModal.js` con `isSaving` y `#btnGuardarCambio.disabled`.

### Task 3: Reserva atómica y red de seguridad en `apps-script/Code.gs`
- [ ] Agregar `?action=next_id` en `doGet(e)` con `LockService` + `PropertiesService` (`LAST_CORR`) y detección/reasignación de colisión `INICIO` en `doPost(e)`.
- [ ] Verificar sintaxis de `apps-script/Code.gs` con `node --check`.

### Task 4: Ocultar `.kpi-grid` en móvil, `.btn:disabled`, `v=35` y despliegue
- [ ] Actualizar `css/components.css` (`.btn:disabled`, `@media (max-width: 768px) { .kpi-grid { display: none; } }`).
- [ ] Subir versión `v=34` → `v=35` en `index.html`, `js/version.js` y `js/config.js`.
- [ ] Ejecutar `node --test`, `verify_icons.mjs`, `verify_static.mjs`, `node --check`, `node scripts/build-dist.mjs`, `cf.cmd deploy dist` y verificación HTTP 200 en producción.
