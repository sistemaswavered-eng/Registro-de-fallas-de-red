# Update Modal Editable Fields + Remove "Origen de la falla" and "Monitoreo" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow editing update date (`sFecha` / `fechaAcc`), update time (`sHora` / `horaAcc`), and analyst (`sAna`) when updating or finalizing a report, and completely remove "Origen de la falla" (`origen`) and `"MONITOREO"` from all sections while keeping Google Sheets `Hoja 1` 19-column alignment intact.

**Architecture:** Preserve `Hoja 1`'s 19-column structure in `apps-script/Code.gs` by writing `''` at column 9 (`eventRow[8]`) while dropping `origen` from `doGet()` JSON, `normalizeRecord()`, `EXPORT_COLUMNS`, and UI forms. Add pure date/time validation and duration helpers (`buildActionDate`, `isActionBeforeStart`, 4-arg `calculateDuration`) in `js/domain/records.js`, wire analyst/date/time editing into `js/ui/sheetModal.js` and `js/ui/registerView.js`, and remove `MONITOREO` across HTML, CSS, domain stats, and UI controllers.

**Tech Stack:** Google Apps Script, Vanilla JavaScript ES Modules, HTML5, CSS3, Node.js Test Runner (`node --test`), Cloudflare Workers Static Assets (`scripts/build-dist.mjs`).

**Spec:** User request (2026-12-08): "Necesito que a la hora de acrualizar un reporte, me permita cambiar los datos de la hora y fecha de actualizacio y el analista. Elimina en todas las secciones la parte de "Origen de la falla", asi como el estado de "Monitoreo""

## Global Constraints

- Never shift Google Sheets `Hoja 1` columns 10–19 (`Tarjeta` through `Timestamp`): keep `EVENTS_HEADERS` length 19 and write `''` in `eventRow[8]`.
- Preserve original event start `fecha` and `hora` when updating/finalizing; use the user-chosen update date/time for `horaAccion`, `tiempoAfectacion`, and `timestamp`.
- Keep zero inline CSS/JS/handlers in `index.html` and keep `apps-script/Code.gs` excluded from `dist/`.

## Review Focus

- Rejecting updates where `(sFecha, sHora)` / `(fechaAcc, horaAcc)` is earlier than the event's `(fecha, hora)` start.
- Preserving seconds/milliseconds from `new Date()` in `buildActionDate` so rapid successive edits do not collide on `timestamp` / `recordKey`.
- Matching `#sAna` in `#sheet` case- and accent-insensitively (`'Lucia Silva'` -> `'Lucía Silva'`) and cleaning up temporary `data-dynamic="true"` options across repeated opens.
- Updating `sFecha` or `sHora` in `#sheet` live-recomputes `#sTiempo` (`calculateElapsedSinceStart`).
- Zero remaining `"MONITOREO"` or UI/export `"origen"` references across HTML, CSS, JS, and tests.

---

### Task 1: Domain helpers & tests in `js/domain/records.js`

**Files:**
- Modify: `tests/records.test.js`
- Modify: `js/domain/records.js`

**Interfaces:**
- Produces: `buildActionDate(actionFecha, actionHora, fallbackDate)`, `isActionBeforeStart(startFecha, startHora, actionDate)`, updated `calculateDuration(fecha, horaInicio, horaAccion, fechaAccion)`, `normalizeRecord`, `getStatusClass`, `computeEventStats`.

- [ ] **Step 1: Update and add tests in `tests/records.test.js`** (remove `origen` & `MONITOREO` assertions; add tests for `buildActionDate`, `isActionBeforeStart`, and 4-arg `calculateDuration`).
- [ ] **Step 2: Run `node --test tests/records.test.js`** and verify FAIL.
- [ ] **Step 3: Implement changes in `js/domain/records.js`**.
- [ ] **Step 4: Run `node --test tests/records.test.js`** and verify PASS.

### Task 2: Export & formatters cleanup

**Files:**
- Modify: `tests/export.test.js`
- Modify: `js/domain/export.js`
- Modify: `js/domain/formatters.js`

- [ ] **Step 1: Update `tests/export.test.js`** (remove `'Origen'` header expectation and replace `'MONITOREO'` fixture status with `'INICIO'`).
- [ ] **Step 2: Run `node --test tests/export.test.js`** and verify FAIL.
- [ ] **Step 3: Remove `{ key: 'origen', label: 'Origen' }` in `js/domain/export.js` and `'🟣'` fallback in `js/domain/formatters.js`**.
- [ ] **Step 4: Run `node --test tests/export.test.js tests/formatters.test.js`** and verify PASS.

### Task 3: Apps Script output cleanup

**Files:**
- Modify: `tests/apps-script.test.js`
- Modify: `apps-script/Code.gs`

- [ ] **Step 1: Add test in `tests/apps-script.test.js`** confirming `doPost` writes `''` at column index 8 while keeping `tarjeta` at index 9 and `timestamp` at index 18, and `doGet()` omits `origen`.
- [ ] **Step 2: Run `node --test tests/apps-script.test.js`** and verify FAIL.
- [ ] **Step 3: Update `apps-script/Code.gs`** (`doGet` omits `origen`; `doPost` writes `''` at `eventRow[8]`).
- [ ] **Step 4: Run `node --test tests/apps-script.test.js`** and verify PASS.

### Task 4: Markup and CSS updates

**Files:**
- Modify: `index.html`, `css/components.css`, `css/variables.css`

- [ ] **Step 1: Update `index.html`** (remove `MONITOREO` tabs/options, remove `#origen`, widen `#cat`, add `#fechaAcc` in `#dAcc`, add `#sAna`, `#sFecha`, `#sHora`, `#sTiempo` to `#sheet`).
- [ ] **Step 2: Remove `.monitoreo` rules in `css/components.css` and `--status-monitoreo` in `css/variables.css`**.

### Task 5: UI controllers (`sheetModal.js`, `registerView.js`, `liveView.js`, `ticketView.js`)

**Files:**
- Modify: `js/ui/sheetModal.js`, `js/ui/registerView.js`, `js/ui/liveView.js`, `js/ui/ticketView.js`

**Interfaces:**
- Consumes: `normalizeSearchText` from `js/domain/olt.js`; `buildActionDate`, `calculateElapsedSinceStart`, `calculateDuration`, `formatEventId`, `getLocalDateKey`, `isActionBeforeStart`, `normalizeTimeString` from `js/domain/records.js`.

- [ ] **Step 1: Update `js/ui/sheetModal.js`** (analyst pre-selection & dynamic option cleanup, editable `sFecha` & `sHora`, live `sTiempo` preview, validation against event start, payload without `origen`).
- [ ] **Step 2: Update `js/ui/registerView.js`** (remove `#origen`, support `#fechaAcc` in duration/validation/timestamp/reset).
- [ ] **Step 3: Remove `MONITOREO` mappings in `js/ui/liveView.js` and `js/ui/ticketView.js`**.

### Task 6: Bump version (`41` -> `42`), build `dist/`, and verify

**Files:**
- Modify: `js/version.js`, `js/config.js`, `index.html`
- Generated: `dist/`

- [ ] **Step 1: Bump cache version `41` -> `42`** in `js/version.js`, `js/config.js`, and `index.html`.
- [ ] **Step 2: Run syntax checks, `Select-String` verification, `npm.cmd test`, and `npm.cmd run build`**.
