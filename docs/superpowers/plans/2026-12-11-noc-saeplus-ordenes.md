# Sección NOC — Órdenes Técnicas de SaePlus (Asignar/Imprimir Orden) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Omit ALL Git commands (`git add`, `git commit`, etc.) per `.agents/rules/no-git-actions.md`.

**Goal:** Add a new **NOC** section to Registro-NOC that pulls the read-only technical orders list from SaePlus (`Operaciones / Órdenes Técnicas / Asignar/Imprimir Orden`), displays it using Registro-NOC's native visual design system (light and dark modes, KPIs, SLA tabs, filters, detail modal), and refreshes automatically every 60 seconds.

**Architecture:** Implement a server-side read-only SaePlus HTTP adapter in both backends — `worker/saePlusClient.js` for Cloudflare Workers (using `nodejs_compat` `node:crypto` MD5/SHA-1, in-memory cookie jar, single-flight session mutex, and 45 s in-memory snapshot cache) and `api/src/SaePlusClient.php` for XAMPP/PHP parity — exposed via `GET /api/noc/ordenes`. On the frontend, add `fetchNocOrdenes` (`js/services/api.js`), pure filter/stat helpers (`js/domain/nocOrders.js`), and a dedicated `NOC` view (`#pNoc` + `js/ui/nocView.js`) wired into `index.html`, `css/components.css`, and `js/main.js` with a visibility-aware 60-second polling interval (`NOC_POLL_INTERVAL_MS = 60000`).

**Tech Stack:** Cloudflare Workers (`cloudflare.config.ts`, `nodejs_compat`), Vanilla ES Modules JS, HTML5, CSS3 design tokens (`css/variables.css`), PHP 8+ cURL (`api/`), Node test runner (`node --test`), Vite + `@cloudflare/vite-plugin` (`cf build`).

**Spec:** User request (`/writing-plans`) + verified live SaePlus contract (`INFORME-SAEPlus.md` & `AGENTS.md`):
1. Connect server-side to `https://fibextelecom.saeplus.com` (tenant `wave`) using credentials supplied strictly via secrets/local ignored config (NEVER committed).
2. Read-only contract verified live against `imprimir_ordenes_tecnicos`:
   - `GET /` → `PHPSESSID`
   - `POST /Seguridad/cargador.php` (`data[accion]=cargar_formulario`, `data[form]=login`) → `XSRF-TOKEN`
   - `POST /controlador.php` `Seguridad.iniciar_sesion` (`pass_key = sha1(md5(pass))`, `key_to_sms = md5(pass)`, `empresa = 'wave'`) → `id_dispositivo` cookie
   - `POST /controlador.php` `ordenes_tecnicos.cargar_campos_listado` (`{ reporte: 'ASIGNAR_IMPRIMIR_ORDEN' }`) → 16 column defs (13 with `mostrar === 't'`)
   - `POST /controlador_datatable.php` (`datos = JSON.stringify({ clase: 'ordenes_tecnicos', accion: 'LitsdoAsiganrImprimirOrden_new', tipo_fecha: 'ORDEN', desde: '', hasta: '', id_tipo_orden: '', id_det_orden: '', id_gt: '', id_franq: '', id_ciudad: '', id_sector: '', observacion: '', nro_orden: '', id_contrato: '', datos_tabla_c, draw: 1, start: 0, length: 500, search: { value: '', regex: false }, order: [], columns: [] })`) → `{ draw, recordsTotal, recordsFiltered, data }`
   - SLA legend (`panel_leyenda_asignar`): `#A9D86E` = `Con tiempo` (`ok`), `#FCB322` = `Por vencer` (`warning`), `#FF6C60` = `Vencida` (`danger`).
3. Add a new sidebar section named **NOC** displaying the orders list in Registro-NOC's visual style.
4. Auto-refresh the list every minute (`60000` ms) with a manual refresh button.

## Global Constraints

- **Strictly read-only SaePlus allowlist:** ONLY `GET /`, `POST /Seguridad/cargador.php` (`login`), `POST /controlador.php` (`Seguridad.iniciar_sesion`, `Seguridad.session_activa`, `ordenes_tecnicos.cargar_campos_listado`, `Seguridad.destruir_sesion`), and `POST /controlador_datatable.php` (`ordenes_tecnicos.LitsdoAsiganrImprimirOrden_new`). No write actions.
- **Zero credentials in tracked files:** Never put real SaePlus usernames, passwords, cookies, or customer PII in source code, tests, fixtures, plans, or `.example` files. Use `.dev.vars` (gitignored) / Cloudflare Secrets for Worker and env vars / `api/config.local.php` (gitignored) for PHP.
- **No PII persisted to disk or unencrypted KV:** Session cookies and short-TTL snapshots stay strictly in isolate memory; logs record only `{ level, action, status, ok, count, durationMs }` without cookies, tokens, or PII.
- **No Git commands:** Omit all `git` steps per `.agents/rules/no-git-actions.md`.
- **Single-flight serialized SaePlus session:** Never execute concurrent requests on the same `PHPSESSID`; never auto-retry a failed password login (5-attempt lockout guard).
- **XSS safety:** Strip raw HTML `color` from SaePlus server-side into enum `sla` (`ok | warning | danger | unknown`); escape every rendered field on the frontend via `escapeHtml()`.
- **Visual parity:** Reuse Registro-NOC CSS variables (`css/variables.css`) so light and dark themes and mobile breakpoints (`1120px`, `768px`, `560px`) match `Vista general` and `Tickets`.
- **Cache-busting & build:** Bump `APP_VERSION` `46` → `47` in `js/config.js`, `js/version.js`, and `index.html`; run JS tests with `node --test` and build verification with `.\node_modules\.bin\cf.cmd build`.

## Review Focus

1. **Expired SaePlus session / missing `id_dispositivo` (`retorno: false`):** The adapter must clear the cached session and perform **at most one** re-login + retry on a read call, while NEVER auto-retrying when `iniciar_sesion` itself fails with invalid credentials (lockout prevention). (Pinned in Task 1.)
2. **SaePlus PHP Fatal Error HTML instead of JSON (`SAE_CONTRACT_ERROR`):** Non-JSON HTML responses from `controlador.php` or `controlador_datatable.php` must map to HTTP `502` `{ ok: false, code: 'SAE_CONTRACT_ERROR' }` without leaking PHP file paths, stack traces, or cookies. (Pinned in Task 1 & Task 2.)
3. **XSS and unsafe raw HTML from SaePlus fields:** `<i style='color:#FF6C60;'>` in `color` and `<script>`/`<img onerror>` payloads in `cliente`, `detalle_orden`, or `nombre_sector` must never execute or inject HTML; `color` is parsed server-side into `sla`, and all frontend text passes through `escapeHtml()`. (Pinned in Task 1 & Task 4.)
4. **Concurrent requests & 45 s snapshot coalescing:** Simultaneous requests to `GET /api/noc/ordenes` must coalesce onto one in-flight upstream fetch (zero parallel calls on one `PHPSESSID`), serve cached results within 45 s, and bypass cache only when `?refresh=1` is passed. (Pinned in Task 1 & Task 2.)
5. **Graceful degradation on transient SaePlus errors or missing credentials:** When orders are already displayed and a 60-second background poll fails (`502`/`503`/network), `#pNoc` must keep showing the last loaded orders with a non-destructive warning banner (`#nocBanner`) showing the last sync time; if no orders are loaded yet, it renders a clean error state with a "Reintentar" action. (Pinned in Task 4.)

---

### Task 1: SaePlus Read-Only Client & Normalization Module (Cloudflare Worker)

**Files:**
- Create: `worker/saePlusClient.js`
- Modify: `cloudflare.config.ts:20-35`
- Modify: `.gitignore:1-15`
- Test: `tests/worker-saeplus.test.js`

**Interfaces:**
- Consumes: `HttpError` from `worker/errors.js`; `createHash` from `node:crypto`.
- Produces in `worker/saePlusClient.js`:
  - `parseSlaFromColor(colorHtml: unknown): { code: 'ok' | 'warning' | 'danger' | 'unknown', label: string }`
    - `#A9D86E` → `{ code: 'ok', label: 'Con tiempo' }`
    - `#FCB322` → `{ code: 'warning', label: 'Por vencer' }`
    - `#FF6C60` → `{ code: 'danger', label: 'Vencida' }`
    - anything else → `{ code: 'unknown', label: 'Sin indicador' }`
  - `normalizeSaeOrder(raw: Record<string, unknown>): NocOrder` returning:
    `{ idOrden, nroOrden, nroContrato, cliente, statusOrden, tipoOrden, detalleTipoOrden, fechaOrden, fechaCompromiso, observacion, franquicia, ciudad, sector, grupoTrabajo, razon, tiempoAtencion, tiempoTranscurrido, sla, slaLabel, hasRejections }`
  - `createSaePlusClient(options): { fetchAsignarImprimirOrdenes({ forceRefresh?: boolean }): Promise<{ orders: NocOrder[], totalCount: number, returnedCount: number, truncated: boolean, fetchedAt: string, fromCache: boolean }>, clearState(): void }`
    - `options`: `{ baseUrl, empresa, user, password, fetchImpl = globalThis.fetch, now = () => Date.now(), sessionTtlMs = 3300_000, camposTtlMs = 600_000, cacheTtlMs = 45_000, timeoutMs = 20_000, maxLength = 500 }`
  - `getSaePlusClient(env, overrides?): SaePlusClient` — caches one client instance per `(baseUrl, empresa, user)` key in module memory.
  - `resetSaePlusClients(): void` — clears module cache for tests.
- Produces in `cloudflare.config.ts`:
  - `env.SAE_BASE_URL: bindings.text('https://fibextelecom.saeplus.com')`
  - `env.SAE_EMPRESA: bindings.text('wave')`
  - `env.SAE_USER: bindings.secret()`
  - `env.SAE_PASSWORD: bindings.secret()`

- [ ] **Step 1: Write failing tests in `tests/worker-saeplus.test.js`**

Cover all contract behaviors with a deterministic mock `fetchImpl` (using synthetic anonymized fixtures — zero real credentials or PII):
1. `parseSlaFromColor` maps `#A9D86E` → `ok` (`Con tiempo`), `#FCB322` → `warning` (`Por vencer`), `#FF6C60` → `danger` (`Vencida`), and malformed/XSS strings → `unknown` (`Sin indicador`).
2. `normalizeSaeOrder` trims string fields, maps `histrech === 't'` to `hasRejections: true`, strips raw `color` HTML, and falls back to empty strings for `null`/missing fields (Review Focus #3).
3. Missing `user` or `password` throws `HttpError` with `status: 503`, `code: 'SAE_NOT_CONFIGURED'` before calling `fetchImpl`.
4. Full login + `cargar_campos_listado` (`ASIGNAR_IMPRIMIR_ORDEN`) + `LitsdoAsiganrImprimirOrden_new` flow:
   - Verifies exact sequence: `GET /` → `POST /Seguridad/cargador.php` (`login`) → `POST /controlador.php` (`iniciar_sesion` with `sha1(md5(pass))` and `md5(pass)`, uppercase `login`) → `POST /controlador.php` (`cargar_campos_listado`) → `POST /controlador_datatable.php` (`LitsdoAsiganrImprimirOrden_new` with `datos_tabla_c` built only from `mostrar === 't'`).
   - Ignores malformed nameless `Set-Cookie: Secure; HttpOnly; SameSite=Strict` while persisting `PHPSESSID`, `XSRF-TOKEN`, and `id_dispositivo`.
   - Returns `{ orders, totalCount, returnedCount, truncated, fetchedAt, fromCache: false }`.
5. Caching & single-flight coalescing (Review Focus #4):
   - Two simultaneous `fetchAsignarImprimirOrdenes()` calls trigger only ONE upstream datatable request and zero overlapping PHP session requests.
   - A second call within `cacheTtlMs` returns `fromCache: true` without hitting `fetchImpl`.
   - Calling with `{ forceRefresh: true }` bypasses the 45 s cache, reuses the existing session + cached `datos_tabla_c`, and calls only `controlador_datatable.php`.
6. Session expiry & lockout protection (Review Focus #1):
   - When `cargar_campos_listado` or `controlador_datatable.php` returns `retorno: false` or session failure, client clears session and re-logins **once** then succeeds.
   - When `iniciar_sesion` itself returns `{ success: false, error: 'Credenciales inválidas' }`, client throws `HttpError` (`502` / `SAE_AUTH_ERROR`) after **1** login attempt (never retries login).
7. Contract error handling (Review Focus #2):
   - When SaePlus returns PHP Fatal Error HTML (`Fatal error: Uncaught Exception ... /var/www/html/saeplus/controlador.php`), throws `HttpError(502, ..., 'SAE_CONTRACT_ERROR')` whose message does NOT include `/var/www/html`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/worker-saeplus.test.js`
Expected: FAIL with module not found (`worker/saePlusClient.js`).

- [ ] **Step 3: Implement `worker/saePlusClient.js`, update `cloudflare.config.ts` and `.gitignore`**

1. Create `worker/saePlusClient.js` implementing `parseSlaFromColor`, `normalizeSaeOrder`, `createSaePlusClient`, `getSaePlusClient`, and `resetSaePlusClients` with:
   - Strict path/action allowlist (`GET /`, `/Seguridad/cargador.php`, `/controlador.php` [`iniciar_sesion`, `cargar_campos_listado`, `session_activa`], `/controlador_datatable.php` [`LitsdoAsiganrImprimirOrden_new`]).
   - `AbortController` timeout (`timeoutMs`) on every `fetchImpl` call.
   - Promise-chain mutex (`inFlight` + `queue`) so no two HTTP requests execute concurrently on the same session.
   - Safe JSON parser detecting HTML/non-JSON responses → `HttpError(502, 'SaePlus devolvió una respuesta inesperada', 'SAE_CONTRACT_ERROR')`.
   - Structured `console.log` / `console.error` JSON telemetry omitting credentials, cookies, tokens, and PII.
2. In `cloudflare.config.ts`, add `SAE_BASE_URL`, `SAE_EMPRESA`, `SAE_USER: bindings.secret()`, and `SAE_PASSWORD: bindings.secret()` inside `worker.env`.
3. In `.gitignore`, add `.dev.vars` and `.dev.vars.*` under `# Configuración local con credenciales`.

- [ ] **Step 4: Run tests to verify pass**

Run: `node --test tests/worker-saeplus.test.js`
Expected: PASS (all assertions green).

---

### Task 2: Expose `GET /api/noc/ordenes` in Cloudflare Worker Router & PHP Backend Parity

**Files:**
- Modify: `worker/router.js:30-135, 315-330`
- Create: `api/src/SaePlusClient.php`
- Modify: `api/src/Config.php:10-95`
- Modify: `api/config.example.php:30-35`
- Modify: `api/src/Router.php:10-25, 185-235, 445-465`
- Modify: `api/index.php:6-18, 70-78`
- Test: `tests/worker-router.test.js`
- Test: `tests/php/RouterTest.php`

**Interfaces:**
- Consumes: `getSaePlusClient` from `worker/saePlusClient.js`; `HttpError`, `readScalarString` from `worker/errors.js` / `worker/catalogRepository.js`.
- Produces HTTP contract `GET /api/noc/ordenes[?refresh=1]`:
  - `200 OK`: `{ ok: true, data: NocOrder[], totalCount: number, returnedCount: number, truncated: boolean, fetchedAt: string, fromCache: boolean }`
  - `503 Service Unavailable`: `{ ok: false, error: string, code: 'SAE_NOT_CONFIGURED' }`
  - `502 Bad Gateway`: `{ ok: false, error: string, code: 'SAE_CONTRACT_ERROR' | 'SAE_UPSTREAM_ERROR' | 'SAE_AUTH_ERROR' }`
  - `405 Method Not Allowed` on `POST`/`PUT`/`DELETE`.
- Produces in `worker/router.js`:
  - Supports optional `env.SAE_CLIENT` injection (falling back to `getSaePlusClient(env)`) so Worker router tests never touch live networks.
  - Handles `/noc/ordenes` before checking `env.DB` so NOC orders work independently of D1.
- Produces in `api/src/SaePlusClient.php`:
  - `SaePlusClient::parseSlaFromColor(mixed $colorHtml): array{code: string, label: string}`
  - `SaePlusClient::normalizeOrder(array $raw): array<string, mixed>`
  - `SaePlusClient::fetchAsignarImprimirOrdenes(array $config, bool $forceRefresh = false): array<string, mixed>` (in-memory cURL cookie jar `CURLOPT_COOKIEFILE => ''`, MD5+SHA1 login, `cargar_campos_listado`, `LitsdoAsiganrImprimirOrden_new`, `destruir_sesion` in `finally`).
- Produces in `api/src/Router.php`:
  - `Router::dispatch(..., ?callable $saeFetcher = null)` — optional injectable fetcher for `GET /noc/ordenes` tests.

- [ ] **Step 1: Write failing tests in `tests/worker-router.test.js` and `tests/php/RouterTest.php`**

1. In `tests/worker-router.test.js`: add test block verifying:
   - `GET /api/noc/ordenes` with mocked `env.SAE_CLIENT` returns `200` with `{ ok: true, data, totalCount, returnedCount, truncated, fetchedAt, fromCache }` and passes `forceRefresh: false`.
   - `GET /api/noc/ordenes?refresh=1` passes `forceRefresh: true` (Review Focus #4).
   - `GET /api/noc/ordenes` works even when `env.DB` is `undefined`.
   - `POST /api/noc/ordenes` returns `405 METHOD_NOT_ALLOWED`.
   - When credentials are absent (no `env.SAE_CLIENT`, no `SAE_USER`/`SAE_PASSWORD`), returns `503 SAE_NOT_CONFIGURED`.
   - When `env.SAE_CLIENT` throws `HttpError(502, ..., 'SAE_CONTRACT_ERROR')`, returns `502` JSON with `code: 'SAE_CONTRACT_ERROR'` (Review Focus #2).
2. In `tests/php/RouterTest.php`: add test assertions for `GET /noc/ordenes` (with injected mock `$saeFetcher`), `POST /noc/ordenes` → `405`, and missing credentials → `503 SAE_NOT_CONFIGURED`, plus `SaePlusClient::parseSlaFromColor` & `SaePlusClient::normalizeOrder`.

- [ ] **Step 2: Run Worker router test to verify failure**

Run: `node --test tests/worker-router.test.js`
Expected: FAIL with `404 NOT_FOUND` on `/api/noc/ordenes`.

- [ ] **Step 3: Implement Worker route and PHP parity files**

1. In `worker/router.js`: import `getSaePlusClient` from `./saePlusClient.js`, add `'/noc/ordenes': ['GET']` to `STATIC_ROUTES`, and handle `routePath === '/noc/ordenes'` prior to the `if (!db)` guard.
2. In `api/src/Config.php` and `api/config.example.php`: add `sae_base_url`, `sae_empresa`, `sae_user`, and `sae_password` (reading `SAE_BASE_URL`, `SAE_EMPRESA`, `SAE_USER`, `SAE_PASSWORD` env vars with precedence over `config.local.php` and safe empty defaults for credentials).
3. Create `api/src/SaePlusClient.php` implementing the exact read-only SaePlus protocol via PHP cURL with strict timeouts (`20s`), in-memory cookie jar (`CURLOPT_COOKIEFILE => ''`), and `destruir_sesion` cleanup in `finally`.
4. In `api/src/Router.php` and `api/index.php`: wire `'/noc/ordenes' => ['GET']`, `require_once $srcDir . '/SaePlusClient.php'`, and dispatch `GET /noc/ordenes` cleanly (without requiring MySQL PDO when calling `/noc/ordenes` in `api/index.php` if possible, or cleanly inside `Router::dispatch`).

- [ ] **Step 4: Run tests to verify pass**

Run: `node --test tests/worker-router.test.js tests/worker-saeplus.test.js`
Expected: PASS. (If PHP CLI is available in environment, also run `php tests/php/run.php`.)

---

### Task 3: Frontend API Client & Pure NOC Orders Domain Logic

**Files:**
- Modify: `js/config.js:1-12`
- Modify: `js/services/api.js:300-325`
- Create: `js/domain/nocOrders.js`
- Test: `tests/api.test.js`
- Test: `tests/nocOrders.test.js`

**Interfaces:**
- Consumes: `buildApiUrl`, `requestJson` in `js/services/api.js`; `normalizeSearchText` in `js/domain/olt.js`.
- Produces in `js/config.js`:
  - `export const NOC_POLL_INTERVAL_MS = 60000;`
- Produces in `js/services/api.js`:
  - `fetchNocOrdenes(apiBase, { refresh = false } = {}, fetchImpl = globalThis.fetch): Promise<{ data: NocOrder[], totalCount: number, returnedCount: number, truncated: boolean, fetchedAt: string, fromCache: boolean }>`
- Produces in `js/domain/nocOrders.js`:
  - `computeNocOrderStats(orders = []): { total: number, ok: number, warning: number, danger: number, unknown: number }`
  - `extractNocFilterOptions(orders = []): { franquicias: string[], tipos: string[] }`
  - `filterNocOrders(orders = [], { sla = '', franquicia = '', tipo = '', query = '' } = {}): NocOrder[]`
  - `formatNocOrderSummary(order): string`

- [ ] **Step 1: Write failing tests in `tests/api.test.js` and `tests/nocOrders.test.js`**

1. In `tests/api.test.js`: add `fetchNocOrdenes` suite testing:
   - Calls `GET /noc/ordenes?t=...` with `cache: 'no-store'` and returns normalized `{ data, totalCount, returnedCount, truncated, fetchedAt, fromCache }`.
   - Passes `refresh=1` query param when `{ refresh: true }`.
   - Propagates `ApiError` with `status: 503, code: 'SAE_NOT_CONFIGURED'` and `status: 502, code: 'SAE_CONTRACT_ERROR'`.
2. Create `tests/nocOrders.test.js` testing:
   - `computeNocOrderStats` counts `total`, `ok`, `warning`, `danger`, `unknown` accurately.
   - `extractNocFilterOptions` deduplicates, trims, ignores empty strings, and sorts `franquicias` and `tipos` alphabetically (`es`).
   - `filterNocOrders` filters by `sla`, `franquicia`, `tipo`, and accent-/case-insensitive `query` matching `nroOrden`, `nroContrato`, `cliente`, `tipoOrden`, `detalleTipoOrden`, `observacion`, `ciudad`, `sector`, `grupoTrabajo`, `razon`.
   - `formatNocOrderSummary` produces clean plain text containing order number, subscriber, SLA label, type, location, and observation without HTML tags.

- [ ] **Step 2: Run tests to verify failure**

Run: `node --test tests/api.test.js tests/nocOrders.test.js`
Expected: FAIL (`fetchNocOrdenes` not exported, `js/domain/nocOrders.js` not found).

- [ ] **Step 3: Implement `NOC_POLL_INTERVAL_MS`, `fetchNocOrdenes`, and `js/domain/nocOrders.js`**

1. In `js/config.js`, export `NOC_POLL_INTERVAL_MS = 60000`.
2. In `js/services/api.js`, implement `fetchNocOrdenes` using `buildApiUrl(apiBase, '/noc/ordenes', { refresh: refresh ? '1' : undefined, t: Date.now() })` and `requestJson`.
3. Create `js/domain/nocOrders.js` implementing `computeNocOrderStats`, `extractNocFilterOptions`, `filterNocOrders`, and `formatNocOrderSummary`.

- [ ] **Step 4: Run tests to verify pass**

Run: `node --test tests/api.test.js tests/nocOrders.test.js`
Expected: PASS.

---

### Task 4: NOC Section UI, Visual Styling, 60-Second Auto-Refresh, and Detail Modal

**Files:**
- Modify: `index.html:160-215, 298-306, 820-831`
- Modify: `css/components.css:435-535, 1435-1497`
- Create: `js/ui/nocView.js`
- Modify: `js/main.js:1-105, 240-305`
- Test: `tests/ui.test.js`

**Interfaces:**
- Consumes: `NOC_POLL_INTERVAL_MS` (`js/config.js`), `fetchNocOrdenes` (`js/services/api.js`), `computeNocOrderStats`, `extractNocFilterOptions`, `filterNocOrders`, `formatNocOrderSummary` (`js/domain/nocOrders.js`), `escapeHtml` (`js/domain/formatters.js`), `store` (`js/state/store.js`), `$`, `copyText`, `showToast` (`js/ui/dom.js`), `renderIcon` (`js/ui/icons.js`).
- Produces in `index.html`:
  - SVG symbol `#icon-refresh`.
  - Sidebar button `<button type="button" class="nav-item" data-go="noc">` with `#icon-radio` and label `NOC` placed right after `Vista general`.
  - Page section `<section class="page" id="pNoc">` containing:
    - `#nocBanner` (`.banner`),
    - `.status-strip` with `#nocFranq`, `#nocTipo`, `#nocSyncInfo`, and `#btnNocRefresh`,
    - `#nocKpiGrid` (`.kpi-grid`),
    - `.panel-card` with `#nocChips` (`.tab-bar`: `Todas`, `Con tiempo`, `Por vencer`, `Vencidas` with `[data-noc-count]`), `.panel-toolbar` (`Órdenes Técnicas · Asignar / Imprimir`, `#nocSubtitle`, `#nocSearch`), and `#nocList`.
  - Read-only modal `#nocDetailModal` (`.sheet` / `.sbox.sbox--ticket`) with `#nocModalTitle`, `#nocModalSubtitle`, `#nocModalMeta`, `#nocModalObs`, `#btnCopyNocOrder`, `#btnCloseNocModal`, `#btnCloseNocModalFooter`.
- Produces in `js/ui/nocView.js`:
  - `initNocView({ fetchOrdersImpl, pollIntervalMs } = {}): void`
  - `loadNocOrders({ manual = false, forceRefresh = false } = {}): Promise<boolean>`
  - `renderNocOrders(): void`
  - `startNocPolling(): void` — loads immediately if never synced or stale (`>= pollIntervalMs`), schedules single `setInterval` at `NOC_POLL_INTERVAL_MS` (`60000` ms), pauses ticks when `document.visibilityState === 'hidden'`, and refreshes on `visibilitychange` back to visible when stale.
  - `stopNocPolling(): void` — clears active `setInterval` when leaving `#pNoc`.
  - `openNocOrderDetail(orderId: string): boolean`
  - `closeNocOrderDetail(): void`
  - `resetNocViewState(): void`
- Produces in `js/main.js`:
  - `PAGE_TITLES.noc = 'NOC · Órdenes técnicas'`
  - `navigateTo('noc')` calls `startNocPolling()`; navigating to any other page calls `stopNocPolling()`.

- [ ] **Step 1: Write failing UI tests in `tests/ui.test.js`**

Add a dedicated `NOC section (SaePlus Asignar/Imprimir Orden)` describe block covering:
1. Mock DOM includes `#pNoc`, `#nocBanner`, `#nocFranq`, `#nocTipo`, `#nocSyncInfo`, `#btnNocRefresh`, `#nocKpiGrid`, `#nocChips`, `#nocSubtitle`, `#nocSearch`, `#nocList`, `#nocDetailModal`, `#nocModalTitle`, `#nocModalSubtitle`, `#nocModalMeta`, `#nocModalObs`, `#btnCopyNocOrder`, `#btnCloseNocModal`, `#btnCloseNocModalFooter`, and sidebar `[data-go="noc"]`.
2. Loading orders populates `#nocKpiGrid` (Total, Con tiempo, Por vencer, Vencidas), updates `#nocChips` counts, populates `#nocFranq` and `#nocTipo` select options while preserving active selections across refreshes, and renders `.noc-row` items.
3. Filtering by SLA tab (`danger`), KPI card click (`warning`), franchise select, order type select, and search query (`#nocSearch`) filters `#nocList` accurately and updates `#nocSubtitle`.
4. Clicking a row / detail button opens `#nocDetailModal` with escaped fields (Review Focus #3 — verify `<script>alert(1)</script>` in `cliente`/`observacion` renders escaped as `&lt;script&gt;`).
5. Auto-refresh every 60 seconds (`startNocPolling` / `stopNocPolling`): verify interval is registered with `NOC_POLL_INTERVAL_MS` (`60000`), triggers periodic `loadNocOrders()`, prevents overlapping calls while in flight, and clears timer on `stopNocPolling()`.
6. Error resilience (Review Focus #5):
   - Initial load failure (`503 SAE_NOT_CONFIGURED` or `502`) renders a styled error state in `#nocList` with a `Reintentar` button (`data-action="noc-retry"`).
   - Subsequent background poll failure after orders were already loaded preserves the existing `#nocList` rows and displays `#nocBanner` with warning text (never wiping the operator's table).

- [ ] **Step 2: Run UI tests to verify failure**

Run: `node --test tests/ui.test.js`
Expected: FAIL (`js/ui/nocView.js` not found).

- [ ] **Step 3: Implement `index.html`, `css/components.css`, `js/ui/nocView.js`, and `js/main.js`**

1. In `index.html`: add `#icon-refresh`, sidebar nav item `NOC` (`data-go="noc"`), `<section class="page" id="pNoc">`, and `#nocDetailModal`.
2. In `css/components.css`: add styles for `.report-icon-box.danger`, `.status-pill.danger .status-dot`, `.noc-head` / `.noc-row` (matching `.report-head` / `.report-row` grid & dark-mode tokens), `.noc-obs-preview`, `.noc-meta-grid`, `.noc-status-sub`, `.banner.warn`, and responsive rules under `@media (max-width: 1120px)`.
3. Create `js/ui/nocView.js` implementing all exported functions, 25-row incremental pagination (`Ver más`), XSS-safe `escapeHtml()` rendering, non-destructive error banner when stale data exists, and 60-second visibility-aware polling.
4. In `js/main.js`: import and initialize `nocView.js`, add `PAGE_TITLES.noc`, and invoke `startNocPolling()` / `stopNocPolling()` in `navigateTo`.

- [ ] **Step 4: Run UI tests to verify pass**

Run: `node --test tests/ui.test.js`
Expected: PASS.

---

### Task 5: Version Bump, Local Secrets Setup, Docs, and Full End-to-End Verification

**Files:**
- Modify: `js/config.js:1` (`APP_VERSION = '47'`)
- Modify: `js/version.js:2` (`VERSION = '47'`)
- Modify: `index.html:13-15, 829` (`?v=46` → `?v=47`)
- Modify: `docs/CLOUDFLARE_DEPLOY.md` (add section explaining how to configure `SAE_USER` and `SAE_PASSWORD` secrets locally via `.dev.vars` and in Cloudflare production via `npx wrangler secret put` or `cf deploy --secrets-file`)
- Create (local ignored ONLY — NEVER committed): `.dev.vars` containing `SAE_USER` and `SAE_PASSWORD` provided by the user for local `cf dev` testing.

- [ ] **Step 1: Bump frontend cache-busting version to `47` and update `docs/CLOUDFLARE_DEPLOY.md`**

Update `APP_VERSION` in `js/config.js`, `VERSION` in `js/version.js`, `?v=47` in `index.html`, and add the SaePlus secrets deployment instructions to `docs/CLOUDFLARE_DEPLOY.md` (using placeholder values `<USUARIO_SAEPLUS>` and `<CONTRASENA_SAEPLUS>` — zero real credentials).

- [ ] **Step 2: Configure gitignored `.dev.vars` locally**

Create `.dev.vars` in the workspace root (covered by `.gitignore` from Task 1) with `SAE_USER` and `SAE_PASSWORD` supplied by the user so `cf dev` works immediately.

- [ ] **Step 3: Run full test suite and Cloudflare build checks**

1. Run: `node --test`
   Expected: 100% PASS (all existing 132 tests + all new Worker, API, domain, and UI tests).
2. Run: `.\node_modules\.bin\cf.cmd build`
   Expected: Exit code 0, client assets + Worker bundle built cleanly.
3. Run: `.\node_modules\.bin\cf.cmd deploy --dry-run`
   Expected: Exit code 0, valid Worker config with `SAE_BASE_URL`, `SAE_EMPRESA`, `SAE_USER`, `SAE_PASSWORD`.

- [ ] **Step 4: Run read-only live integration verification against SaePlus**

Run a short read-only Node verification script importing `createSaePlusClient` from `worker/saePlusClient.js` using `.dev.vars` (printing ONLY `ok`, `totalCount`, `returnedCount`, `sla` breakdown counts, `fromCache` on second call, and verifying zero raw `<i` HTML tags in normalized fields — zero PII or credentials printed).
Expected: `returnedCount > 0`, valid `sla` values (`ok`/`warning`/`danger`), second call returns `fromCache: true`.

- [ ] **Step 5: Verify no credentials leaked into tracked files**

Search tracked project files (`worker/`, `api/`, `js/`, `css/`, `tests/`, `docs/`, `index.html`, `cloudflare.config.ts`) to confirm neither the username nor the password appears anywhere outside `.dev.vars` / `api/config.local.php`.
Expected: 0 matches.
