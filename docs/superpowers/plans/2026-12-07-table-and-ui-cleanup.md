# Table & UI Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove unnecessary filler text across the dashboard, collapse previous-day finalized event groups by default, remove the `Analista` column from the incident table, and improve table row/cell spacing, then redeploy to Cloudflare.

**Architecture:** Pure helper functions (`getLocalDateKey`, `isDateGroupExpanded`) drive default-collapsed date group behavior in `js/state/store.js` and `js/ui/liveView.js`. The 5-column responsive grid in `css/components.css` gives generous breathing room to report details, HUB/OLT names, status, timestamp, and actions.

**Tech Stack:** Native HTML/CSS/ES Modules, Node.js v26 (`node --test`), Cloudflare `cf` CLI.

## Global Constraints

- Preserve all existing DOM IDs referenced by UI modules (`sub`, `kpiGrid`, `chips`, `q`, `list`, `listSubtitle`, etc.).
- Keep zero inline CSS/JS/handlers in `index.html`, zero frontend emojis, and zero references to `fondo.jpg`.
- Previous days (`dateKey !== today`) must start collapsed by default and expand only when clicked.

## Review Focus

- Clicking a previous-day collapsed group header expands it and persists until closed or page reload without breaking `toggle-group`.
- Multi-OLT event names wrap cleanly without overlapping the `Estado` or `Actualizado` columns.
- Today's finalized group stays visible/open unless manually collapsed.

---

### Task 1: Pure Date-Group Helpers (`js/domain/records.js`, `tests/records.test.js`)

**Files:**
- Modify: `js/domain/records.js`
- Test: `tests/records.test.js`

- [ ] **Step 1: Add failing tests for `getLocalDateKey` and `isDateGroupExpanded`**
- [ ] **Step 2: Run `node --test` and verify RED failure**
- [ ] **Step 3: Implement `getLocalDateKey` and `isDateGroupExpanded` in `js/domain/records.js`**
- [ ] **Step 4: Run `node --test` and verify GREEN**

---

### Task 2: Store, HTML, CSS & Live View Cleanup (`v=27`)

**Files:**
- Modify: `js/state/store.js`, `index.html`, `css/components.css`, `js/ui/liveView.js`, `js/version.js`, `js/config.js`

- [ ] **Step 1: Update `store.js` (`openClosedGroups`, `closedTodayGroups`, `toggleDateGroup`, `isDateGroupOpen`)**
- [ ] **Step 2: Remove filler texts in `index.html` and bump cache version to `v=27`**
- [ ] **Step 3: Update `css/components.css` 5-column table layout and spacing**
- [ ] **Step 4: Update `js/ui/liveView.js` (remove `Analista` column, clean KPIs, default-collapse other days)**

---

### Task 3: Verification & Cloudflare Redeploy

- [ ] **Step 1: Run `node --test`, `verify_icons.mjs`, `verify_static.mjs`, and `node --check`**
- [ ] **Step 2: Run `node scripts/build-dist.mjs` and `cf.cmd deploy dist`**
- [ ] **Step 3: Verify HTTP 200 on `https://noc-wave-fallas.sistemaswavered.workers.dev/` and update `walkthrough.md`**
