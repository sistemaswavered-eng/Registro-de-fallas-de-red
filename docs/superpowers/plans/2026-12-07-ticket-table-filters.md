# Ticket Table & Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `<select id="mSel">` dropdown in the "Generar ticket" page with a compact, filterable, searchable table sorted from newest to oldest, while keeping instant ticket preview, copy, and email actions.

**Architecture:** `prepareTicketEvents()` in `js/domain/records.js` provides pure sorting (newest first by `timestamp` descending, numeric `corr` tie-breaker) and filtering by status (`''`, `'ACTIVOS'`, `'INICIO'`, `'ACTUALIZACION'`, `'MONITOREO'`, `'FINALIZACION'`), period (`''`, `'today'`, `'7d'`), and search query. `js/ui/ticketView.js` renders the compact 5-column table (`#tTable`) with paginated rows (`8` at a time) and selection state (`store.selCorr`).

**Tech Stack:** Native HTML/CSS/ES Modules, Node.js v26 (`node --test`), Cloudflare `cf` CLI.

## Global Constraints

- Preserve `openTicketFor(corr)`, `showDirectTicket(text)`, `renderAutoInbox()`, `initTicketView()`, `#mSearch`, `#mPrev`, `#btnCopyTicket`, `#btnMailTicket`, `#autoList`.
- Sort strictly from most recent to oldest (`timestamp` descending).
- Zero inline CSS/JS/handlers in `index.html`, zero emojis in UI.

## Review Focus

- Clicking a ticket row highlights it, updates `#tSelectedLabel` and `#mPrev`, and sets `store.selCorr`.
- Navigating from the main table (`Ticket` button) resets ticket filters so the target event is always visible and selected.
- Invalid or missing timestamps sort safely to the end without `NaN` ordering bugs.

---

### Task 1: Pure `prepareTicketEvents` (`js/domain/records.js`, `tests/records.test.js`)

- [ ] **Step 1: Add failing test for `prepareTicketEvents` (newest-first ordering, status filter, period filter, search query)**
- [ ] **Step 2: Run `node --test` and confirm RED**
- [ ] **Step 3: Implement `prepareTicketEvents` in `js/domain/records.js`**
- [ ] **Step 4: Run `node --test` and confirm GREEN**

---

### Task 2: Replace Dropdown with Filterable Table (`index.html`, `css/components.css`, `js/ui/ticketView.js`, `js/main.js`, `v=30`)

- [ ] **Step 1: Update `#pTicket` in `index.html` (`#tChips`, `#mSearch`, `#tPeriod`, `#tTable`, `#tSelectedLabel`) and bump cache to `v=30`**
- [ ] **Step 2: Add compact `.ticket-head` / `.ticket-row` styles and `.select-compact` in `css/components.css`**
- [ ] **Step 3: Update `js/ui/ticketView.js` and `js/main.js` (`renderTicketTable`)**

---

### Task 3: Verification & Cloudflare Redeploy

- [ ] **Step 1: Run `node --test`, `verify_icons.mjs`, `verify_static.mjs`, `node --check`, `node scripts/build-dist.mjs`**
- [ ] **Step 2: Deploy `dist/` with `cf.cmd deploy dist` and verify live HTTP 200**
- [ ] **Step 3: Update `walkthrough.md`**
