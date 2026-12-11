# Unificación de Filtro de Fecha en Tickets y Nueva Pestaña de Agregar en Gestión Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify the two date filters in Tickets into a single date selector and remove the "Tickets generados automáticamente" section; in Gestión, replace the inline add bar with the search bar (removing it from the panel toolbar) and open a dedicated full-page form (`#pGestionNew`, like creating a new report) when clicking "Agregar".

**Architecture:** Extend `prepareTicketEvents` in `js/domain/records.js` so `period` accepts `'today'`, `'7d'`, or a `YYYY-MM` month key, and extend `syncMonthSelectOptions` in `js/ui/dom.js` with `extraOptions` so `#tPeriod` renders `"Todas las fechas"`, `"Hoy"`, `"Últimos 7 días"`, and dynamic months in one `<select>`. Remove `#tMonth` and the `#autoList` card (`"Tickets generados automáticamente"`) from `index.html`, `ticketView.js`, and `main.js`. In Gestión, relocate `#gSearch` into a `.gestion-search-bar` beside `#btnGestionAdd`, add a `<section class="page" id="pGestionNew">` wired through `navigateTo('gestionNew')` in `main.js`, and manage its dynamic catalog form state inside `gestionView.js`.

**Tech Stack:** Vanilla ES Modules JS (`node --test`), HTML5, CSS3, Node static packager (`scripts/build-dist.mjs`).

**Spec:** User request (`/writing-plans`):
1. In the Tickets tab, unify the two date filters into a single filter.
2. In the Tickets tab, remove the "Tickets generados automáticamente" section.
3. In the Gestión section, replace the add bar with the search bar and remove the search bar from its current position.
4. Clicking "Agregar" in Gestión opens a dedicated page/tab (just like creating a new report) to enter and save the new catalog item.

## Global Constraints

- Base branch state: current HEAD `e4220ee` on branch `sql` (`index.html`, `js/config.js`, and `js/version.js` are at `v=45`).
- Keep `prepareTicketEvents({ month })` backward-compatible alongside unified `period` (`'' | 'today' | '7d' | 'YYYY-MM'`).
- Keep `store.bandeja` / `pushInboxEntry` intact in `store.js` and `storage.js` so `registerView.js`, `sheetModal.js`, and `tests/store.test.js` remain unaffected while the `#autoList` UI section and `renderAutoInbox` are removed.
- Use flat `<option>` elements inside `#tPeriod` (no `<optgroup>`) for full compatibility with native selects and `tests/ui.test.js` mock DOM.
- Keep `"Gestión"` (`[data-go="gestion"]`) highlighted as `active` in the sidebar while on `#pGestionNew`.
- Run JS tests with `node --test` (not `npm test`, blocked by PowerShell execution policy) and PHP tests with `C:\xampp\php\php.exe tests/php/run.php`.
- Bump frontend cache-busting version `?v=45` -> `?v=46` in `index.html`, `js/config.js`, and `js/version.js`, and rebuild `dist/` via `node scripts/build-dist.mjs`.

## Review Focus

1. **Unified `#tPeriod` selection preserved across live syncs:** When `renderTicketTable()` runs during background sync while the user has `'today'`, `'7d'`, or a past month `'2026-10'` selected, `syncMonthSelectOptions` must preserve that selection without snapping back to `''`. (Pinned in Task 1.)
2. **`#tChips` counts match unified date filter for `'today'`, `'7d'`, and `'YYYY-MM'`:** Tab counts (`Todos`, `Activos`, `Iniciados`, `Actualizados`, `Finalizados`) must reflect whichever option is active in `#tPeriod`, never stale all-time counts. (Pinned in Task 1.)
3. **Switching catalog type inside `#pGestionNew` before saving:** Opening `#pGestionNew` from `Analistas`, switching `#gNewType` to `equipos`, and submitting must send `POST /catalogs/equipos` with `{ descripcion }` (not `{ nombre }`), enforce `maxLength = 150`, switch `activeTab` to `'equipos'`, and return to Gestión showing `Equipos`. (Pinned in Task 2.)
4. **Validation or server `409`/`400` error stays on `#pGestionNew`:** Submitting an empty value or receiving `409 DUPLICATE_CATALOG_ITEM` / `400` must show the error toast, keep the user on `#pGestionNew` (never calling `onCloseAddPage`), and preserve `#gNewValue` so they can correct it. (Pinned in Task 2.)
5. **Re-opening `#pGestionNew` resets cleanly & removing `#autoList` breaks no callers:** Canceling/returning to Gestión and reopening `#pGestionNew` clears `#gNewValue` and syncs `#gNewType` to the active tab; `bootstrap()`, `sync()`, `registerView`, and `sheetModal` must run with zero errors after `renderAutoInbox` and `#autoList` are removed. (Pinned in Tasks 1 & 2.)

---

### Task 1: Unified Ticket Date Filter and Removal of Auto-Generated Tickets Section

**Files:**
- Modify: `js/domain/records.js:522-565`
- Modify: `js/ui/dom.js:56-102`
- Modify: `index.html:480-507`
- Modify: `js/ui/ticketView.js:1-319`
- Modify: `js/main.js:30-37, 185-195, 254-298`
- Test: `tests/records.test.js`
- Test: `tests/ui.test.js`

**Interfaces:**
- Produces in `js/domain/records.js`:
  - `prepareTicketEvents(events, { query = '', status = '', period = '', month = '', nowDate = new Date() } = {}): Array` — recognizes `period` matching `/^\d{4}-(0[1-9]|1[0-2])$/` as a month filter via `filterRecordsByMonth`, while preserving `'today'`, `'7d'`, and explicit `month`.
- Produces in `js/ui/dom.js`:
  - `syncMonthSelectOptions(selectEl, months = [], { selectedValue = '', allLabel = 'Todos los meses', allPosition = 'first', currentMonth = '', extraOptions = [] } = {}): string` — inserts `extraOptions` (`Array<{ value: string, label: string }>`) immediately after `allLabel` when `allPosition === 'first'`, and treats their values as valid selections to preserve.
- Produces in `index.html` & `js/ui/ticketView.js`:
  - Single `#tPeriod` `<select>` in `#pTicket` (no `#tMonth`), containing `""` (`Todas las fechas`), `"today"` (`Hoy`), `"7d"` (`Últimos 7 días`), and dynamic `YYYY-MM` months sorted descending.
  - `#tChips` counts computed from `prepareTicketEvents(all, { period: ticketPeriod })` (date-scoped, before `status`/`query`).
  - No `#autoList` container in `index.html`; `renderAutoInbox` and `#autoList` click listener removed from `ticketView.js` and `main.js`.

- [ ] **Step 1: Write failing tests in `tests/records.test.js` and `tests/ui.test.js`**

1. In `tests/records.test.js`: add assertion that `prepareTicketEvents(events, { period: '2026-11' })` returns only November events (matching `month: '2026-11'`), while `period: 'today'`, `period: '7d'`, and `period: ''` continue working.
2. In `tests/ui.test.js`:
   - Remove `['tMonth', 'select']` and `['autoList', 'div']` from `createMockDocument()`.
   - Update the Tickets monthly filter test to use ONLY `#tPeriod`:
     - Verify `#tPeriod` defaults to `''` and exposes options `['', 'today', '7d', currentMonth, prevMonth]`.
     - Selecting `prevMonth` in `#tPeriod` updates `#tChips` counts to `1`, renders only the previous-month event in `#tTable`, and preserves `prevMonth` across a subsequent `renderTicketTable()` re-render (Review Focus #1 & #2).
     - Selecting `'today'` in `#tPeriod` updates `#tChips` counts to `1` and renders only today's event (Review Focus #2).
     - Selecting `''` restores all events and counts.
   - Verify `bootstrap()` / `sync()` still pass in `main.js` test without `#autoList` (Review Focus #5).

- [ ] **Step 2: Run JS tests to verify failure**

Run: `node --test tests/records.test.js tests/ui.test.js`
Expected: FAIL on `prepareTicketEvents({ period: '2026-11' })` and `#tPeriod` monthly option/count assertions.

- [ ] **Step 3: Implement unified date filter and remove auto-generated tickets UI**

1. In `js/domain/records.js`: in `prepareTicketEvents`, compute `const effectiveMonth = month || (isValidMonthKey(period) ? period : '');` and filter via `filterRecordsByMonth(list, effectiveMonth)` when non-empty.
2. In `js/ui/dom.js`: add `extraOptions = []` support to `syncMonthSelectOptions`, rendering them after `allLabel` when `allPosition === 'first'` and adding their values to `validValues`.
3. In `index.html`: remove `<select id="tMonth">` from `#pTicket`, keeping `<select id="tPeriod" class="select-compact" aria-label="Filtrar por fecha">`; remove the `<div class="panel-card panel-card--padded mt-lg">` block containing `"Tickets generados automáticamente"` and `#autoList`.
4. In `js/ui/ticketView.js`: remove `ticketMonth`, `renderAutoInbox`, and `#autoList` listener; in `renderTicketTable()`, populate `#tPeriod` via `syncMonthSelectOptions($('tPeriod'), months, { selectedValue: ticketPeriod, allLabel: 'Todas las fechas', allPosition: 'first', currentMonth, extraOptions: [{ value: 'today', label: 'Hoy' }, { value: '7d', label: 'Últimos 7 días' }] })`, update `#tChips` using `computeEventStats(prepareTicketEvents(all, { period: ticketPeriod }))`, and filter table rows with `prepareTicketEvents(all, { query, status: ticketStatus, period: ticketPeriod })`.
5. In `js/main.js`: remove `renderAutoInbox` import and all calls to `renderAutoInbox()`.

- [ ] **Step 4: Run JS tests to verify pass**

Run: `node --test tests/records.test.js tests/ui.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/domain/records.js js/ui/dom.js index.html js/ui/ticketView.js js/main.js tests/records.test.js tests/ui.test.js
git commit -m "feat(tickets): unify date filter into single selector and remove auto-generated tickets section"
```

---

### Task 2: Gestión Search Bar Relocation and Dedicated Add Page (`#pGestionNew`)

**Files:**
- Modify: `index.html:623-668`
- Modify: `css/components.css:42-52, 1365-1400, 1515-1535`
- Modify: `js/ui/gestionView.js:1-369`
- Modify: `js/main.js:38-100, 268-285`
- Test: `tests/ui.test.js`

**Interfaces:**
- Produces in `index.html`:
  - Inside `#pGestion`: `.panel-toolbar` contains only `#gSectionTitle` and `#gSectionSubtitle` (no `#gSearch`); `.gestion-search-bar` (replacing `.gestion-add-bar`) contains `.search-field.search-field--full` wrapping `#gSearch` + `#btnGestionAdd` (`Agregar`).
  - New page `<section class="page" id="pGestionNew">` with `.page-header.page-header--split` (`#gNewPageTitle`, `#gNewPageSubtitle`, `#btnGestionBack`), and `.panel-card.panel-card--padded` containing `#gNewType` (`analistas`, `equipos`, `tipos-falla`), `#gNewLabel`, `#gNewValue`, `#btnGestionSaveNew` (`#gNewSubmitLabel`), and `#btnGestionCancelNew`.
- Produces in `js/ui/gestionView.js`:
  - `prepareGestionNewPage(resource = activeTab): void` — sets `#gNewType.value` to valid `resource`, clears `#gNewValue.value = ''`, updates `#gNewPageTitle` (`Agregar analista` / `Agregar equipo` / `Agregar tipo de falla`), `#gNewPageSubtitle` (`Catálogo: ...`), `#gNewLabel`, `#gNewValue.placeholder`/`maxLength`, `#gNewSubmitLabel` (`GUARDAR ...`), and focuses `#gNewValue`.
  - `initGestionView({ onCatalogMutated, onOpenAddPage, onCloseAddPage } = {}): void`:
    - `#btnGestionAdd` click calls `prepareGestionNewPage(activeTab)` and invokes `onOpenAddPage?.(activeTab)`.
    - `#gNewType` `change` updates the form labels, placeholder, `maxLength`, and submit label without wiping `#gNewValue`.
    - `#btnGestionSaveNew` click and `Enter` in `#gNewValue` validate non-empty value, call `createCatalogItem(store.apiBaseUrl, selectedResource, { [meta.field]: rawValue })`, and on success clear `#gNewValue`, set `activeTab = selectedResource`, call `onCatalogMutated({ shouldResyncRows: false })`, and invoke `onCloseAddPage?.(selectedResource)`. On validation or API error, stay on `#pGestionNew` (do NOT invoke `onCloseAddPage`) and preserve `#gNewValue`.
    - `#btnGestionBack` and `#btnGestionCancelNew` invoke `onCloseAddPage?.(activeTab)`.
  - `renderGestionView()` also updates `#gSearch.placeholder` to match the active catalog (`Buscar analista...`, `Buscar equipo HUB / OLT...`, `Buscar tipo de falla...`).
- Produces in `js/main.js`:
  - `PAGE_TITLES.gestionNew = 'Agregar elemento'`
  - `navigateTo('gestionNew')` activates `#pGestionNew`, keeps `[data-go="gestion"]` active in sidebar, and calls `prepareGestionNewPage()`.
  - `initGestionView` receives `onOpenAddPage: () => navigateTo('gestionNew')` and `onCloseAddPage: () => navigateTo('gestion')`.

- [ ] **Step 1: Write failing UI tests in `tests/ui.test.js`**

Register `#pGestionNew` (with class `'page'`), `#gNewPageTitle`, `#gNewPageSubtitle`, `#btnGestionBack`, `#gNewType` (with options `'analistas'`, `'equipos'`, `'tipos-falla'`), `#gNewLabel`, `#btnGestionSaveNew`, `#gNewSubmitLabel`, and `#btnGestionCancelNew` in `createMockDocument()`. Import `prepareGestionNewPage` from `../js/ui/gestionView.js`.
Update `describe('gestionView catalog management CRUD')` to verify:
1. Clicking `#btnGestionAdd` prepares `#pGestionNew` for the active tab (`analistas` -> title `'Agregar analista'`, `#gNewType.value === 'analistas'`, empty `#gNewValue`) and invokes `onOpenAddPage`.
2. Empty `#gNewValue` on `#btnGestionSaveNew` shows toast `'Ingresa un nombre'` and does NOT invoke `onCloseAddPage` (Review Focus #4).
3. Valid creation via `#btnGestionSaveNew` calls `POST /catalogs/analistas` with `{ nombre: 'Lucía Silva' }`, clears `#gNewValue`, invokes `onCatalogMutated({ shouldResyncRows: false })`, and invokes `onCloseAddPage` (returning to Gestión).
4. Switching `#gNewType` from `'analistas'` to `'equipos'` inside `#pGestionNew` updates title/label/maxLength (`150`), submits `POST /catalogs/equipos` with `{ descripcion }`, updates `getActiveGestionTab() === 'equipos'`, and invokes `onCloseAddPage` (Review Focus #3).
5. Clicking `#btnGestionCancelNew` / `#btnGestionBack` invokes `onCloseAddPage`, and re-opening `#btnGestionAdd` resets `#gNewValue` to `''` (Review Focus #5).
6. Server `409 DUPLICATE_CATALOG_ITEM` keeps `#gNewValue` intact, shows error toast, and does NOT invoke `onCloseAddPage` (Review Focus #4).

- [ ] **Step 2: Run UI tests to verify failure**

Run: `node --test tests/ui.test.js`
Expected: FAIL on missing `prepareGestionNewPage` and new `#pGestionNew` workflow assertions.

- [ ] **Step 3: Implement `#pGestion` search bar relocation and `#pGestionNew` page**

1. Update `index.html`: remove `.panel-toolbar-actions` (search bar) from `#pGestion`'s `.panel-toolbar`; replace `.gestion-add-bar` with `.gestion-search-bar` containing `.search-field.search-field--full` (`#gSearch`) + `#btnGestionAdd`; add `<section class="page" id="pGestionNew">` right after `#pGestion`.
2. Update `css/components.css`: add `.page-header--split` (flex space-between with wrap), replace `.gestion-add-bar` styles with `.gestion-search-bar` (matching spacing, border, elevated background, full-width search field, and mobile wrap).
3. Update `js/ui/gestionView.js`: implement `prepareGestionNewPage`, `#gNewType` change sync, `#btnGestionAdd` opening page, `#btnGestionSaveNew` / Enter creation flow, `#btnGestionBack` / `#btnGestionCancelNew` return flow, and per-tab `#gSearch` placeholder.
4. Update `js/main.js`: add `PAGE_TITLES.gestionNew`, sidebar active handling for `gestionNew` -> `gestion`, `prepareGestionNewPage` hook on `navigateTo('gestionNew')`, and `onOpenAddPage` / `onCloseAddPage` callbacks in `initGestionView`.

- [ ] **Step 4: Run UI tests to verify pass**

Run: `node --test tests/ui.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add index.html css/components.css js/ui/gestionView.js js/main.js tests/ui.test.js
git commit -m "feat(gestion): replace add bar with search bar and open dedicated page to add items"
```

---

### Task 3: Cache-Busting Bump (`v=46`), HTML Integration Assertions, and `dist/` Sync

**Files:**
- Modify: `index.html:13-15, 798`
- Modify: `js/config.js:1`
- Modify: `js/version.js:2`
- Modify: `tests/ui.test.js` (`describe('index.html MySQL UI integration')`)
- Rebuild: `dist/` (via `node scripts/build-dist.mjs`)

**Interfaces:**
- Produces: consistent `?v=46` cache-busting across `index.html`, `js/config.js`, `js/version.js`, and rebuilt `dist/`.

- [ ] **Step 1: Write failing integration assertions in `tests/ui.test.js`**

Update `describe('index.html MySQL UI integration')` to assert:
- `?v=46` on `variables.css`, `layout.css`, `components.css`, `main.js` (and `doesNotMatch /\?v=45/`).
- `#tPeriod` is present, while `id="tMonth"`, `id="autoList"`, and `Tickets generados automáticamente` are absent.
- `id="pGestionNew"`, `class="gestion-search-bar"`, and `id="btnGestionSaveNew"` are present, while `gestion-add-bar` is absent.

- [ ] **Step 2: Run UI tests to verify failure**

Run: `node --test tests/ui.test.js`
Expected: FAIL on `?v=46` assertions.

- [ ] **Step 3: Bump version to `46` and rebuild `dist/`**

1. Update `?v=45` -> `?v=46` in `index.html`, `APP_VERSION = '46'` in `js/config.js`, and `VERSION = '46'` in `js/version.js`.
2. Run `node scripts/build-dist.mjs`.

- [ ] **Step 4: Run full verification suite**

Run:
- `node --test`
- `C:\xampp\php\php.exe tests/php/run.php`
- `node scripts/build-dist.mjs`

Expected:
- `node --test`: all tests pass, 0 failures.
- `C:\xampp\php\php.exe tests/php/run.php`: all PHP tests pass, 0 failures.
- `node scripts/build-dist.mjs`: outputs `Built dist/ with <N> static asset files.` cleanly.

- [ ] **Step 5: Commit**

```bash
git add -u dist
git add index.html js/config.js js/version.js tests/ui.test.js docs/superpowers/plans/2026-12-11-tickets-date-filter-and-gestion-add-page.md
git commit -m "chore(release): bump cache version to v46 and sync dist assets"
```
