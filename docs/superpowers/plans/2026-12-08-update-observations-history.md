# Historial de Observaciones en Actualizaciones (`registros`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist update metadata in the new `registros` columns (`fecha_actualizacion`, `observacion_actualizacion`) by duplicating the base event row on every `ACTUALIZACION`/`FINALIZACION` without overwriting initial or prior observations, and display both initial and update observations whenever an event is consulted.

**Architecture:** `SchemaInspector` auto-detects `fecha_actualizacion` and `observacion_actualizacion` in MySQL so the backend remains backward-compatible with base schemas. On follow-up creation (`ACTUALIZACION`/`FINALIZACION`), `RegistroRepository::create` duplicates base/latest event fields from the existing correlativo, preserves the `INICIO` row's `observacion` untouched, sets `fecha_actualizacion`, and appends a timestamped entry to `observacion_actualizacion` (carrying forward prior updates, including legacy ones). The frontend maps these fields in `RecordMapper`/`records.js`, formats both observation sections in `formatTicketText`, exports them in CSV/JSON, and displays them in `#ticketModal` and `#sheet`.

**Tech Stack:** PHP 8.2 (PDO MySQL/MariaDB + SQLite test suite), Vanilla ES Modules JS (Node `node --test`), HTML5/CSS3.

**Spec:** User request + live MySQL schema inspection of `registros_noc.registros` (`fecha_actualizacion timestamp NULL DEFAULT NULL ON UPDATE current_timestamp()`, `observacion_actualizacion text DEFAULT NULL`).

## Global Constraints

- Exact live MySQL column names in `registros`: `fecha_actualizacion` (`timestamp NULL DEFAULT NULL ON UPDATE current_timestamp()`) and `observacion_actualizacion` (`text DEFAULT NULL`).
- Must remain backward-compatible with databases that do NOT yet have `fecha_actualizacion` / `observacion_actualizacion` (gated via `SchemaInspector` capabilities `hasFechaActualizacion` and `hasObservacionActualizacion`).
- Must preserve compatibility with historical rows (IDs 1..407) where `observacion_actualizacion` is `NULL` and previous updates were saved directly in `observacion`.
- Never delete or overwrite the initial `INICIO` observation or previous update observations when creating a new `ACTUALIZACION` or `FINALIZACION`.
- Run JS tests with `node --test` (not `npm test`, blocked by PowerShell execution policy) and PHP tests with `C:\xampp\php\php.exe tests/php/run.php`.
- Bump frontend cache-busting version `?v=44` -> `?v=45` when modifying frontend assets (`index.html`, `js/config.js`, `js/version.js`).

## Review Focus

1. **Multiple consecutive updates (`INICIO` -> `ACTUALIZACION 1` -> `ACTUALIZACION 2` -> `FINALIZACION`):** every new row must keep the exact `INICIO` `observacion` and chronologically accumulate all prior entries in `observacion_actualizacion` without duplicating or dropping earlier entries.
2. **Updating a legacy event (existing rows with `observacion_actualizacion IS NULL`):** adding a new update to an old event must preserve the original `INICIO` `observacion` and migrate prior legacy `EV-A` rows' observations into `observacion_actualizacion` before appending the new entry.
3. **Server-side duplication on partial follow-up payloads:** if `POST /registros` receives a follow-up referencing an existing correlativo with omitted optional fields (`tarjeta`, `pon`, `cajaNap`, `coordenadasNap`, `usuarios`, `ticket`), the server must duplicate them from the existing event instead of storing `NULL`.
4. **Databases without the new columns (`hasFechaActualizacion=false`, `hasObservacionActualizacion=false`):** `RegistroRepository::list` and `RegistroRepository::create` must not reference missing columns and all base-schema PHP tests must continue passing.
5. **Fallback timestamp & `acciones` without `hasAcciones`:** when `fechaAccion` is omitted on a follow-up, `fecha_actualizacion` must derive cleanly from `fecha_inicio` + `hora_accion` (with midnight rollover) or current time; when `hasAcciones=false`, `acciones` on a follow-up must attach to the new update entry inside `observacion_actualizacion`, never mutate the original `INICIO` `observacion`.

---

### Task 1: Schema Detection, Migration Script, and RecordMapper Support

**Files:**
- Create: `database/migrations/003_update_tracking_columns.sql`
- Modify: `api/src/SchemaInspector.php:10-66`
- Modify: `api/src/RecordMapper.php:94-203`
- Test: `tests/php/RecordMapperTest.php`

**Interfaces:**
- Produces:
  - `SchemaInspector::inspect(PDO $pdo): array` adding boolean keys `'hasFechaActualizacion'` and `'hasObservacionActualizacion'`.
  - `RecordMapper::deriveTimestamp(array $row, string $timezone = 'America/Caracas'): string` checking `fecha_actualizacion` (for non-`INICIO` rows when `created_at` is absent).
  - `RecordMapper::mapRowToFrontend(array $row, string $timezone = 'America/Caracas'): array` adding `'fechaActualizacion' => string` and `'observacionActualizacion' => string`.

- [ ] **Step 1: Write failing PHP tests in `tests/php/RecordMapperTest.php`**

Add tests asserting:
1. `RecordMapper::deriveTimestamp` uses `fecha_actualizacion` (`'2026-12-08 16:45:00'`) on `ACTUALIZACION`/`FINALIZACION` when `created_at` is absent -> returns `'2026-12-08T16:45:00-04:00'`.
2. `RecordMapper::mapRowToFrontend` returns `'fechaActualizacion'` and `'observacionActualizacion'` (defaulting to `''` when null/absent, preserving exact string values when present).

- [ ] **Step 2: Run PHP tests to verify failure**

Run: `C:\xampp\php\php.exe tests/php/run.php RecordMapperTest`
Expected: FAIL (missing `fechaActualizacion` / `observacionActualizacion` keys and `fecha_actualizacion` not used in `deriveTimestamp`).

- [ ] **Step 3: Implement migration SQL, `SchemaInspector`, and `RecordMapper` changes**

1. Create `database/migrations/003_update_tracking_columns.sql` adding `fecha_actualizacion TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP` and `observacion_actualizacion TEXT DEFAULT NULL` to `registros` using `ADD COLUMN IF NOT EXISTS` (MariaDB 10.4+ compatible).
2. In `api/src/SchemaInspector.php`: initialize `'hasFechaActualizacion' => false` and `'hasObservacionActualizacion' => false` in `$capabilities`, and set them to `true` when `INFORMATION_SCHEMA.COLUMNS` reports `fecha_actualizacion` or `observacion_actualizacion` on `registros`.
3. In `api/src/RecordMapper.php`:
   - In `deriveTimestamp`: after checking `created_at` and `$estado === 'INICIO'`, if `$row['fecha_actualizacion']` is non-empty and parses via `parseTimestampString`, return `$dt->format(DateTimeInterface::ATOM)`.
   - In `mapRowToFrontend`: add `'fechaActualizacion' => (string) ($row['fecha_actualizacion'] ?? '')` and `'observacionActualizacion' => (string) ($row['observacion_actualizacion'] ?? '')`.

- [ ] **Step 4: Run PHP tests to verify pass**

Run: `C:\xampp\php\php.exe tests/php/run.php RecordMapperTest`
Expected: PASS (all `RecordMapperTest.php` tests pass).

- [ ] **Step 5: Commit**

```bash
git add database/migrations/003_update_tracking_columns.sql api/src/SchemaInspector.php api/src/RecordMapper.php tests/php/RecordMapperTest.php
git commit -m "feat(api): detect and map fecha_actualizacion and observacion_actualizacion"
```

---

### Task 2: Server-Side Item Duplication and Observation Accumulation in `RegistroRepository`

**Files:**
- Modify: `api/src/RegistroRepository.php:52-77, 169-311, 557-741`
- Test: `tests/php/RepositoriesTest.php`
- Test: `tests/php/RouterTest.php`

**Interfaces:**
- Consumes: `SchemaInspector` keys `hasFechaActualizacion`, `hasObservacionActualizacion`; `RecordMapper::mapRowToFrontend`.
- Produces:
  - `RegistroRepository::create(PDO $pdo, array $input, array $capabilities, string $timezone = 'America/Caracas'): array` supporting optional `observacionActualizacion` / `observacion_actualizacion` and `fechaActualizacion` / `fecha_actualizacion` inputs, duplicating base/latest event fields on follow-ups, preserving `INICIO` `observacion`, setting `fecha_actualizacion`, and accumulating formatted entries in `observacion_actualizacion`:
    - Entry format: `"[YYYY-MM-DD HH:MM · ESTADO · Analista] <texto>"` (omitting `" · Analista"` when analyst is unassigned/empty).
  - `RegistroRepository::list` searching `COALESCE(r.observacion_actualizacion, '')` when `hasObservacionActualizacion` is true.

- [ ] **Step 1: Write failing PHP tests in `tests/php/RepositoriesTest.php` and `tests/php/RouterTest.php`**

Add a SQLite test helper `repoTest_createTrackingSqlitePdo()` (base schema + `fecha_actualizacion TEXT DEFAULT NULL`, `observacion_actualizacion TEXT DEFAULT NULL`) and `repoTest_trackingCapabilities()` (`hasFechaActualizacion => true`, `hasObservacionActualizacion => true`), and test all 5 Review Focus cases:
1. **Consecutive updates:** `INICIO` (`observacion: "Falla eléctrica inicial"`) -> `ACTUALIZACION 1` (`"Cuadrilla en camino"`) -> `ACTUALIZACION 2` (`"Planta encendida"`) -> `FINALIZACION` (`"Servicio restablecido"`). Assert every follow-up row keeps `observacion === "Falla eléctrica inicial"`, has non-empty `fechaActualizacion`, and `observacionActualizacion` contains all previous entries in chronological order.
2. **Legacy event transition:** Seed an event with legacy `INICIO` (`observacion: "Inicio legacy"`, `observacion_actualizacion: NULL`) and legacy `ACTUALIZACION` (`observacion: "Seguimiento legacy"`, `observacion_actualizacion: NULL`), then post a new `ACTUALIZACION` (`"Nueva nota"`). Assert new row has `observacion === "Inicio legacy"` and `observacionActualizacion` contains both `"Seguimiento legacy"` and `"Nueva nota"`.
3. **Server-side duplication on partial payload:** Post `ACTUALIZACION` referencing an existing correlativo with `tarjeta`, `pon`, `cajaNap`, `coordenadasNap`, `usuarios`, `ticket` omitted/empty; assert the inserted row duplicates all of them from the existing event.
4. **Base schema fallback (`hasFechaActualizacion=false`, `hasObservacionActualizacion=false`):** Ensure existing `RegistroRepository::create` and `list` tests remain green without SQL errors.
5. **Search & `acciones` attachment:** `RegistroRepository::list` with `q` matching text inside `observacion_actualizacion` returns the updated row; when `hasAcciones=false` and `acciones` is supplied on a follow-up, `"Acciones implementadas: ..."` appears inside `observacionActualizacion` and NOT appended to the initial `observacion`.
6. **Router dispatch (`tests/php/RouterTest.php`):** `POST /registros` with tracking capabilities returns `observacion`, `fechaActualizacion`, and `observacionActualizacion` in `body.data`, and `GET /registros/{corr}` returns the full history with preserved initial observation.

- [ ] **Step 2: Run PHP tests to verify failure**

Run: `C:\xampp\php\php.exe tests/php/run.php`
Expected: FAIL on the new tracking tests.

- [ ] **Step 3: Implement duplication and observation accumulation in `api/src/RegistroRepository.php`**

1. In `list()`: when `!empty($capabilities['hasObservacionActualizacion'])`, add `"COALESCE(r.observacion_actualizacion, '') LIKE :q_obs_act ESCAPE '!'"` to `$searchCols`.
2. In `validateAndNormalizeCreateInput()`:
   - Read optional `observacionActualizacion` (`$input['observacionActualizacion'] ?? $input['observacion_actualizacion'] ?? null`) and `fechaActualizacion` (`$input['fechaActualizacion'] ?? $input['fecha_actualizacion'] ?? null`).
   - Treat `observacion` as satisfied if either `observacion` or `observacionActualizacion` is non-empty (for `ACTUALIZACION`/`FINALIZACION`, if only `observacionActualizacion` is sent, allow it).
   - Defer appending `"Acciones implementadas: ..."` when `hasAcciones=false` so that for follow-ups with `hasObservacionActualizacion=true`, `acciones` attaches to the new update entry instead of mutating the initial `observacion`.
3. In `create()`:
   - When `$validated['estado'] !== 'INICIO'` and `$existingRows !== []`:
     - Identify `$inicioRow` (first row in `$existingRows` with `estado === 'INICIO'`, fallback `$existingRows[0]`) and `$latestRow` (last row in `$existingRows`).
     - Duplicate omitted optional fields (`tarjeta`, `pon`, `caja_nap`, `coordenadas`, `usuarios`, `ticket`) from `$latestRow` / `$inicioRow`, and fallback `tipo_falla_id` / `equipo_id` if unset.
     - Compute `$fechaActualizacion`: explicit `fechaActualizacion` (normalized to `Y-m-d H:i:s`), else `fechaAccion + horaAccion`, else derived from `fecha_inicio + hora_accion` (handling midnight rollover), else `$validated['createdAt']`.
     - If `!empty($capabilities['hasObservacionActualizacion'])`:
       - Set `observacion` on the new row to `$inicioRow['observacion']` (fallback `$validated['observacion']` if `$inicioRow['observacion']` is empty).
       - Determine new update text: `$validated['observacionActualizacion'] !== '' ? $validated['observacionActualizacion'] : $validated['observacion']`. Append `"\nAcciones implementadas: " . $validated['acciones']` if `empty($capabilities['hasAcciones']) && $validated['acciones'] !== null`.
       - Build entry `"[YYYY-MM-DD HH:MM · ESTADO · Analista] <text>"` using `$fechaActualizacion` (sliced to `YYYY-MM-DD HH:MM`), resolved analyst name (queried by `$analistaId` or `$validated['analistaNombre']`), and `$validated['estado']`.
       - Accumulate prior updates: if `$latestRow['observacion_actualizacion']` is non-empty, prepend it; otherwise synthesize prior entries from any legacy follow-up rows in `$existingRows` (`estado !== 'INICIO'`) whose `observacion` is non-empty and differs from `$inicioRow['observacion']`.
       - Set `$columns['observacion_actualizacion']`.
     - If `!empty($capabilities['hasFechaActualizacion'])`: set `$columns['fecha_actualizacion'] = $fechaActualizacion`.
   - For `INICIO` rows: when `hasFechaActualizacion` / `hasObservacionActualizacion` are enabled, explicitly leave them `null`.

- [ ] **Step 4: Run PHP tests to verify pass**

Run: `C:\xampp\php\php.exe tests/php/run.php`
Expected: PASS (all PHP tests pass with 0 failures).

- [ ] **Step 5: Commit**

```bash
git add api/src/RegistroRepository.php tests/php/RepositoriesTest.php tests/php/RouterTest.php
git commit -m "feat(api): duplicate event info and accumulate update observations in registros"
```

---

### Task 3: Frontend Domain Logic (Records Consolidation, Ticket Formatter, CSV/JSON Export)

**Files:**
- Modify: `js/domain/records.js:42-135, 345-363`
- Modify: `js/domain/formatters.js:55-90`
- Modify: `js/domain/export.js:1-20`
- Test: `tests/records.test.js`
- Test: `tests/formatters.test.js`
- Test: `tests/export.test.js`

**Interfaces:**
- Consumes: API record shape `{ observacion, fechaActualizacion, observacionActualizacion }`.
- Produces:
  - `normalizeRecord(raw)` preserving `fechaActualizacion: string` and `observacionActualizacion: string`.
  - `consolidateEvents(rows)` returning consolidated event with:
    - `observacionInicial`: initial `base.observacion`
    - `fechaActualizacion`: `last.fechaActualizacion || ''`
    - `observacionActualizacion`: `last.observacionActualizacion` (or synthesized from legacy follow-up rows when `sorted.length > 1` and none have `observacionActualizacion`)
    - `observacion`: `base.observacion || last.observacion` when any row has `observacionActualizacion`; otherwise `last.observacion` (preserving existing legacy test assertions).
  - `filterTicketEvents(events, query)` also matching `ev.observacionInicial` and `ev.observacionActualizacion`.
  - `formatTicketText(record)`: when `record.observacionActualizacion` is non-empty, emits `🔹 *FECHA ACTUALIZACIÓN:*` (if `fechaActualizacion` is present), `🔹 *OBSERVACIÓN INICIAL:*\n_${initialObs}_`, and `🔹 *OBSERVACIONES DE ACTUALIZACIÓN:*\n_${record.observacionActualizacion}_`. When `observacionActualizacion` is empty, keeps existing `🔹 *OBSERVACIÓN:*` output unchanged.
  - `EXPORT_COLUMNS`: adds `{ key: 'fechaActualizacion', label: 'Fecha Actualización' }` and `{ key: 'observacionActualizacion', label: 'Observación Actualización' }` after `Observación`.

- [ ] **Step 1: Write failing JS domain tests in `tests/records.test.js`, `tests/formatters.test.js`, and `tests/export.test.js`**

1. In `tests/records.test.js`:
   - Test `normalizeRecord` defaults and preserves `fechaActualizacion` and `observacionActualizacion`.
   - Test `consolidateEvents` with new-format rows (`INICIO` + `ACTUALIZACION 1` + `ACTUALIZACION 2`) preserves `observacionInicial`, `observacion`, `fechaActualizacion`, and `observacionActualizacion`.
   - Test `consolidateEvents` with legacy rows (no `observacionActualizacion`) populates `observacionInicial` from `INICIO` and synthesizes `observacionActualizacion` from follow-up rows while keeping existing line 244 assertion intact.
   - Test `filterTicketEvents` matches queries inside `observacionActualizacion` and `observacionInicial`.
2. In `tests/formatters.test.js`:
   - Test `formatTicketText` with `observacionActualizacion` and `fechaActualizacion` includes `*FECHA ACTUALIZACIÓN:*`, `*OBSERVACIÓN INICIAL:*`, and `*OBSERVACIONES DE ACTUALIZACIÓN:*` with both initial and update observations visible.
3. In `tests/export.test.js`:
   - Update expected `EXPORT_COLUMNS` headers to include `'Fecha Actualización'` and `'Observación Actualización'`, and verify `buildCsv` outputs those columns.

- [ ] **Step 2: Run JS tests to verify failure**

Run: `node --test tests/records.test.js tests/formatters.test.js tests/export.test.js`
Expected: FAIL on the new assertions.

- [ ] **Step 3: Implement changes in `js/domain/records.js`, `js/domain/formatters.js`, and `js/domain/export.js`**

Apply the interfaces defined above with minimal, clean helper logic.

- [ ] **Step 4: Run JS domain tests to verify pass**

Run: `node --test tests/records.test.js tests/formatters.test.js tests/export.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/domain/records.js js/domain/formatters.js js/domain/export.js tests/records.test.js tests/formatters.test.js tests/export.test.js
git commit -m "feat(domain): preserve initial and update observations in consolidation, tickets, and export"
```

---

### Task 4: UI Consultation Views & Update Forms (`index.html`, `css/components.css`, `sheetModal.js`, `registerView.js`, `ticketView.js`)

**Files:**
- Modify: `index.html` (`#sheet`, `#ticketModal`, cache-busting `?v=45`)
- Modify: `css/components.css` (observation history box styles, light/dark theme compatible)
- Modify: `js/config.js` (`APP_VERSION = '45'`)
- Modify: `js/version.js` (`VERSION = '45'`)
- Modify: `js/ui/sheetModal.js`
- Modify: `js/ui/registerView.js`
- Modify: `js/ui/ticketView.js`
- Test: `tests/ui.test.js`

**Interfaces:**
- Consumes: `normalizeRecord`, `consolidateEvents`, `formatTicketText` from Task 3; `POST /registros` contract from Task 2.
- Produces:
  - In `#sheet` (`sheetModal.js`):
    - Read-only history container `#sHistoryBox` displaying `#sPrevObs` (Observación inicial) and `#sPrevUpdatesWrap` / `#sPrevUpdates` (Actualizaciones previas, hidden when empty).
    - `handleSaveSheet` sends `observacion: base.observacionInicial || base.observacion || $('sObs').value.trim()`, `observacionActualizacion: $('sObs').value.trim()`, and `fechaActualizacion: "${fechaAccion} ${horaAccion}:00"`.
  - In `#pNew` (`registerView.js`):
    - When `refCheck.mode === 'existing'` (`ACTUALIZACION`/`FINALIZACION` referencing an existing event), sends `observacion: base.observacionInicial || base.observacion || $('obs').value.trim()`, `observacionActualizacion: $('obs').value.trim()`, and `fechaActualizacion` (`"${fechaAccion} ${horaAccion}:00"` when `horaAccion` is present).
  - In `#ticketModal` (`ticketView.js`):
    - Read-only structured history block `#tmHistory` (shown whenever `record` has initial/update observations) with `#tmInitObs` (Observación inicial), `#tmUpdateDate` (`fechaActualizacion`), and `#tmUpdateObs` (Observaciones de actualización), placed above `#mPrev` (WhatsApp/email preview, which also includes both sections).

- [ ] **Step 1: Write failing UI tests in `tests/ui.test.js`**

1. Register new mock DOM IDs (`sHistoryBox`, `sPrevObs`, `sPrevUpdatesWrap`, `sPrevUpdates`, `tmHistory`, `tmInitObs`, `tmUpdateDate`, `tmUpdateObs`) in `createMockDocument()`.
2. Update `index.html` integration assertions to expect `?v=45` (and `doesNotMatch` `?v=44`) plus `#sHistoryBox` and `#tmHistory`.
3. Add tests in `sheetModal` suite asserting:
   - `openSheet` populates `#sPrevObs` with the event's initial observation and `#sPrevUpdates` with prior updates.
   - `btnGuardarCambio` sends `observacion` equal to the initial observation, `observacionActualizacion` equal to the new `#sObs` text, and `fechaActualizacion` (`YYYY-MM-DD HH:MM:00`).
4. Add test in `registerView` suite asserting a follow-up from `#pNew` for an existing event sends `observacion` preserved from `base` plus `observacionActualizacion` and `fechaActualizacion`.
5. Add test for `openTicketFor` in `ticketView` asserting `#tmHistory` shows both `#tmInitObs` and `#tmUpdateObs` and `#mPrev` contains both sections.

- [ ] **Step 2: Run JS UI tests to verify failure**

Run: `node --test tests/ui.test.js`
Expected: FAIL on the new UI assertions.

- [ ] **Step 3: Implement HTML, CSS, and JS UI updates**

1. Update `index.html` (`#sHistoryBox` inside `#sheet`, `#tmHistory` inside `#ticketModal`, bump `?v=44` -> `?v=45`), `js/config.js` (`'45'`), and `js/version.js` (`'45'`).
2. Add `.obs-history-box`, `.obs-history-section`, `.obs-history-title`, `.obs-history-text` styles in `css/components.css` using existing CSS variables (`--bg-elevated`, `--border-subtle`, `--text-primary`, `--text-secondary`) with `white-space: pre-wrap` and comfortable max-height scrolling.
3. Update `js/ui/sheetModal.js`, `js/ui/registerView.js`, and `js/ui/ticketView.js` to populate history blocks and send `observacion`, `observacionActualizacion`, and `fechaActualizacion` cleanly.

- [ ] **Step 4: Run JS UI tests to verify pass**

Run: `node --test tests/ui.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add index.html css/components.css js/config.js js/version.js js/ui/sheetModal.js js/ui/registerView.js js/ui/ticketView.js tests/ui.test.js
git commit -m "feat(ui): display initial and update observations and send update tracking fields"
```

---

### Task 5: Full End-to-End Verification & Dist Build

**Files:**
- Verify all modified files and `dist/` build output.

- [ ] **Step 1: Run full JS test suite**

Run: `node --test`
Expected: 100% pass, 0 failures.

- [ ] **Step 2: Run full PHP test suite**

Run: `C:\xampp\php\php.exe tests/php/run.php`
Expected: 100% pass, 0 failures.

- [ ] **Step 3: Run live MySQL smoke test against `registros_noc`**

Run with env `TEST_MYSQL_DSN=mysql:host=127.0.0.1;port=3306;dbname=registros_noc;charset=utf8mb4` (read-only smoke test in `RepositoriesTest.php`) and verify `SchemaInspector::inspect($pdo)` returns `hasFechaActualizacion === true` and `hasObservacionActualizacion === true`.

- [ ] **Step 4: Rebuild static assets**

Run: `node scripts/build-dist.mjs`
Expected: `Built dist/ with ... static asset files.` without errors.
