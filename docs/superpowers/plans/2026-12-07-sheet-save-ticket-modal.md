# Ticket Modal on Report Update & Finalization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the "Ver ticket" modal (`#ticketModal`) in place whenever a report is edited (`ACTUALIZACION` / `MONITOREO`) or finalized (`FINALIZACION`) from the update sheet, matching the behavior after creating a report.

**Architecture:** `js/ui/sheetModal.js` currently closes `#sheet` and calls `onSaved()` with no arguments. Passing `{ ...normalized, corr: store.editCorr }` to `onSaved` lets `js/main.js` invoke `showDirectTicket(formatTicketText(savedRecord), savedRecord)` without navigating away from the current page. Creating/editing via the "Registrar evento" form (`registerView.js`) already calls `onEventRegistered(normalized)` -> `showDirectTicket(...)`.

**Tech Stack:** Native HTML/CSS/ES Modules, Node.js test runner (`npm.cmd test`), `scripts/build-dist.mjs`.

**Spec:** User request (2026-12-07): "necesito que cuando se finalice o edite un reporte, muestre una pestaña como la de ver tickets."

## Global Constraints

- Stay on the current page (Vista general); do not call `navigateTo('ticket')`.
- Close `#sheet` before opening `#ticketModal` so modals never stack and `Escape` closes `#ticketModal` cleanly.
- Keep zero inline CSS/JS/handlers in `index.html`.
- Edit source files (`js/`, `index.html`), bump cache version `38` -> `39`, and rebuild `dist/` via `npm.cmd run build`.

## Review Focus

- Updating an event (`ACTUALIZACION` or `MONITOREO`) via `#sheet`: `#sheet` closes, `#ticketModal` opens with title `Ticket · EV-A-...`, friendly subtitle (`Actualizado` / `Monitoreo`), and updated observation/actions text ready to copy or email.
- Finalizing an event (`FINALIZACION`) via `#sheet`: after confirmation, `#sheet` closes, `#ticketModal` opens with title `Ticket · EV-F-...`, subtitle `Finalizado`, and finalization closing text.
- Canceling confirmation on `FINALIZACION` or submitting an empty observation: `onSaved` is NOT called and `#ticketModal` does NOT open.
- Background `sync(true)` and `renderLiveList()` / `renderTicketTable()` still run so the row reflects the new status and `store.selCorr` selects the updated event in Tickets.
- Closing `#ticketModal` via `Cerrar`, `X`, backdrop click, or `Escape` leaves the user on Vista general.

---

### Task 1: Open `#ticketModal` after saving changes in `#sheet` (`v=39`)

**Files:**
- Modify: `js/ui/sheetModal.js:85-91`
- Modify: `js/main.js:183-193`
- Modify: `js/version.js:2`, `js/config.js:1`, `index.html:13-15,658` (cache version `38` -> `39`)

**Interfaces:**
- Consumes: `formatTicketText(record)` from `js/domain/formatters.js` and `showDirectTicket(text, record)` from `js/ui/ticketView.js` (both unchanged).
- Produces: `initSheetModal({ onSaved })` invokes `onSaved({ ...normalized, corr: store.editCorr })`.

- [ ] **Step 1: Pass saved record from `handleSaveSheet` in `js/ui/sheetModal.js`**

At `js/ui/sheetModal.js:90`, change `onSaved();` to:
```js
onSaved({ ...normalized, corr: store.editCorr });
```
Keep `closeSheet();` immediately before `showToast(...)` and `onSaved(...)` so `#sheet` is hidden before `#ticketModal` opens.

- [ ] **Step 2: Show the ticket modal in `initSheetModal` callback in `js/main.js`**

In `js/main.js:183-192`, update `onSaved` to accept `savedRecord` and call `showDirectTicket`:
```js
  initSheetModal({
    onSaved: (savedRecord) => {
      renderLiveList();
      renderAutoInbox();
      renderTicketTable();
      populateOlts(store.rows);
      updateExportSummary();
      sync(true);
      if (savedRecord) {
        showDirectTicket(formatTicketText(savedRecord), savedRecord);
      }
    },
  });
```

- [ ] **Step 3: Bump cache-busting version `38` -> `39`**

Update `'38'` to `'39'` in `js/version.js` (`VERSION`), `js/config.js` (`APP_VERSION`), and `index.html` (`?v=39` on the 3 CSS links and `js/main.js`).

- [ ] **Step 4: Run syntax checks, test suite, and static build**

Run:
```powershell
node --check js/ui/sheetModal.js; node --check js/main.js; node --check js/version.js; node --check js/config.js
npm.cmd test
npm.cmd run build
```
Expected:
- All `node --check` exit 0.
- `npm.cmd test` passes 52/52 tests.
- `npm.cmd run build` outputs `Built dist/ with 25 static asset files.`

- [ ] **Step 5: Manual check**

In the browser on Vista general:
1. Click **Actualizar** on an active report, write an observation, save -> `#sheet` closes and `#ticketModal` opens with `Ticket · EV-A-...` over Vista general.
2. Click **Finalizar** on an active report, write an observation, confirm -> `#sheet` closes and `#ticketModal` opens with `Ticket · EV-F-...` over Vista general.
3. Click **Cerrar** (or press `Escape`) -> returns cleanly to Vista general without navigating to Tickets.

## Self-Review

- **Spec coverage:** Covers both editing (`ACTUALIZACION` / `MONITOREO`) and finalizing (`FINALIZACION`) via `#sheet`; editing/finalizing via "Registrar evento" (`registerView.js`) already calls `showDirectTicket`.
- **Type consistency:** `{ ...normalized, corr: store.editCorr }` provides `id`, `corr`, `estado`, `tipoFalla`, `olt`, `observacion`, `acciones`, `horaAccion`, `tiempoAfectacion` expected by `formatTicketText` and `showDirectTicket`.
- **Proportion:** Single task with minimal, focused changes matching `onEventRegistered`.
