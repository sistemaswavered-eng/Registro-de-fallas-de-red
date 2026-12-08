# Fix Order Overwrite Bug Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate every path where creating or updating a report (e.g. a node failure report) can overwrite or hijack another order across Google Apps Script, API ID reservation/submission, local/remote state reconciliation, and the registration/update UI.

**Architecture:** Harden `apps-script/Code.gs` with `SpreadsheetApp.flush()` before releasing `LockService`, full correlativo collision detection across all estados (`hasAnyRowForCorr`), prefix normalization, and `(timestamp, estado)` deduplication. Upgrade `js/services/api.js` with a fresh-feed fallback before local correlativo calculation and CORS-first `POST` response parsing, reconcile authoritative server rows in `js/domain/records.js` + `js/state/store.js`, and harden reference validation, form reset, OLT preservation, and modal state capture in `js/ui/*` and `index.html`.

**Tech Stack:** Google Apps Script, Vanilla JavaScript ES Modules, HTML5, Node.js Test Runner (`node --test`), Cloudflare Workers Static Assets (`scripts/build-dist.mjs`).

**Spec:** User report (2026-12-08): "Hay un error en la pagina, ayer al crear un reporte de un nodo, sobrescribio otra orden. Necesito que revises y soluciones esa falla." Live `Hoja 1` evidence from 2026-12-07 confirmed missing `INICIO` rows (`EV-F-0000276`), wrong prefix on standalone `FINALIZACION` (`EV-I-0000278`), and blank `tipoFalla` on `EV-I-0000277`.

## Global Constraints

- Preserve existing `mergeRecords` and `buildSignature` signatures and behavior in `js/domain/records.js`.
- Keep `resolveNewEventId` return object shape `{ corr, id, atomic }` compatible with existing `assert.deepEqual` tests in `tests/api.test.js`.
- Never execute destructive `gsheets mutate` commands or invoke `?action=next_id` against the production Apps Script URL.
- Keep `apps-script/Code.gs` out of `dist/` and maintain zero inline CSS/JS/handlers in `index.html`.

## Review Focus

- Creating a new `INICIO` when a correlativo only has `FINALIZACION` or `ACTUALIZACION` in the sheet must not reuse that correlativo.
- Concurrent `doPost` calls must flush spreadsheet writes before releasing `LockService` so `getLastRow()` is never stale.
- Submitting `resolveNewEventId` offline with empty local cache (`rows = []`) must throw rather than silently issuing `EV-I-0000001`.
- Creating a standalone `FINALIZACION` or `ACTUALIZACION` without an existing `idEvento` must receive an `EV-F-` or `EV-A-` ID, never `EV-I-`.
- Updating an existing ID with a mismatched `olt` must prompt for confirmation, and background 8-second `sync()` must preserve checked OLT checkboxes and discard phantom local IDs reassigned by the server.

---

### Task 1: Domain helpers & sync reconciliation in `js/domain/records.js`

**Files:**
- Modify: `tests/records.test.js`
- Modify: `js/domain/records.js`

**Interfaces:**
- Produces: `extractCorrelativo(rawId)`, `formatEventId(estado, corr)`, `validateExistingEventReference({ estado, rawId, consolidated })`, `reconcileSyncedRows(existingRows, incomingRows, { pendingKeys, maxPendingAgeMs, nowMs })`.

- [ ] **Step 1: Write failing tests in `tests/records.test.js`** for `extractCorrelativo`, `formatEventId`, `validateExistingEventReference`, and `reconcileSyncedRows`.
- [ ] **Step 2: Run `node --test tests/records.test.js`** and verify FAIL.
- [ ] **Step 3: Implement the four functions in `js/domain/records.js`** while keeping `mergeRecords` and `buildSignature` intact.
- [ ] **Step 4: Run `node --test tests/records.test.js`** and verify PASS.

### Task 2: Fresh-feed fallback & CORS-first POST in `js/services/api.js`

**Files:**
- Modify: `tests/api.test.js`
- Modify: `js/services/api.js`

**Interfaces:**
- Consumes: `getNextCorrelativo` from `js/domain/records.js`.
- Produces: `resolveNewEventId({ atomicUrl, feedUrl, rows, requestIdFn, fetchFeedFn })`, `sendEventPayload(feedUrl, payload, fetchImpl)`.

- [ ] **Step 1: Write failing tests in `tests/api.test.js`** for fresh-feed fallback, offline empty-cache rejection, and CORS-first POST with `no-cors` fallback.
- [ ] **Step 2: Run `node --test tests/api.test.js`** and verify FAIL.
- [ ] **Step 3: Implement updates in `js/services/api.js`**.
- [ ] **Step 4: Run `node --test tests/api.test.js`** and verify PASS.

### Task 3: Server-side protection in `apps-script/Code.gs`

**Files:**
- Create: `tests/apps-script.test.js`
- Modify: `apps-script/Code.gs`

**Interfaces:**
- Produces: `padCorr`, `formatEventIdForEstado`, `hasAnyRowForCorr`, `findExistingSubmission`, hardened `doPost(e)` calling `SpreadsheetApp.flush()` before releasing `LockService`.

- [ ] **Step 1: Write failing VM tests in `tests/apps-script.test.js`** covering `next_id`, `INICIO` collision with `INICIO` and `FINALIZACION`-only rows, `FINALIZACION` with empty `id` or `EV-I-` prefix, `(timestamp, estado)` deduplication, and `flush()` ordering before `releaseLock()`.
- [ ] **Step 2: Run `node --test tests/apps-script.test.js`** and verify FAIL.
- [ ] **Step 3: Implement hardening in `apps-script/Code.gs`**.
- [ ] **Step 4: Run `node --check apps-script/Code.gs` and `node --test tests/apps-script.test.js`** and verify PASS.

### Task 4: Wire authoritative reconciliation into `js/state/store.js`

**Files:**
- Modify: `js/state/store.js`

**Interfaces:**
- Consumes: `reconcileSyncedRows` from `js/domain/records.js`.
- Produces: `store.pendingKeys` tracking and reconciled `applySyncedRows` / `addLocalRecord` / `setConfig`.

- [ ] **Step 1: Update `js/state/store.js`** to track `pendingKeys` on `addLocalRecord`, reconcile via `reconcileSyncedRows` in `applySyncedRows`, detect sequence changes, and clear `pendingKeys` in `setConfig`.
- [ ] **Step 2: Run `node --check js/state/store.js` and `node --test`**.

### Task 5: Harden UI views & markup (`registerView.js`, `sheetModal.js`, `multiselect.js`, `index.html`)

**Files:**
- Modify: `js/ui/registerView.js`
- Modify: `js/ui/sheetModal.js`
- Modify: `js/ui/multiselect.js`
- Modify: `index.html`

**Interfaces:**
- Consumes: `extractCorrelativo`, `formatEventId`, `validateExistingEventReference` from `js/domain/records.js`, `fetchFeed` from `js/services/api.js`.

- [ ] **Step 1: Update `js/ui/registerView.js`** (reference validation, mismatched OLT confirmation, fresh-feed fallback & error handling, `formatEventId`, server-reassigned ID adoption, full form reset, clear `field-invalid` on `idEvento` input).
- [ ] **Step 2: Update `js/ui/sheetModal.js`** (capture `targetCorr`, `formatEventId`, adopt `sendResult?.id`).
- [ ] **Step 3: Update `js/ui/multiselect.js`** (preserve checked OLT checkboxes across `populateOlts`).
- [ ] **Step 4: Update `index.html`** (add `autocomplete="off"` to `#idEvento`).

### Task 6: Bump version (`40` -> `41`), build `dist/`, and verify

**Files:**
- Modify: `js/version.js`, `js/config.js`, `index.html`
- Generated: `dist/`

- [ ] **Step 1: Bump version `40` -> `41`** in `js/version.js`, `js/config.js`, and `index.html`.
- [ ] **Step 2: Run `node --check` on all modified JS/GS files, `npm.cmd test`, and `npm.cmd run build`**.
