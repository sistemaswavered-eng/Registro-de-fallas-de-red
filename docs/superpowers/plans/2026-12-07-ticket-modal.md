# Ticket Modal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Display event tickets inside a centered modal window (`#ticketModal`) matching the update-event modal style, with WhatsApp copy, email send, and close actions whenever the user clicks to view a ticket from the table, auto-inbox, live view, or after registering an event.

**Architecture:** Reuses `.sheet` + `.sbox` centered modal layout (`#ticketModal` with `.sbox--ticket`) managed by `js/ui/ticketView.js` (`openTicketModal`, `closeTicketModal`, `openTicketFor`, `showDirectTicket`). Clicking `Ticket` on the main dashboard opens `#ticketModal` directly without leaving the live view, while `#pTicket` keeps the filterable table and auto-generated ticket inbox clean.

**Tech Stack:** Native HTML/CSS/ES Modules, Node.js v26 (`node --test`), Cloudflare `cf` CLI.

## Global Constraints

- Keep all existing test suites passing (`28/28`) and zero inline CSS/JS/handlers in `index.html`.
- Closing `#ticketModal` must work via backdrop click, close icon (`#btnCloseTicketModal`), footer button (`#btnCloseTicketFooter`), and `Escape` key.
- Typing in `#mSearch` filters `#tTable` without popping open the modal unexpectedly.

---

### Task 1: Modal Markup & Styles (`index.html`, `css/components.css`, `v=31`)

- [ ] **Step 1: Remove inline preview block from `#pTicket` and add centered `#ticketModal` in `index.html`**
- [ ] **Step 2: Add `.sbox--ticket`, `.sbox-header`, `.sbox-close`, `.sbox-actions` in `css/components.css`**
- [ ] **Step 3: Bump cache version to `v=31` in `index.html`, `js/version.js`, and `js/config.js`**

---

### Task 2: Ticket Modal Logic (`js/ui/ticketView.js`, `js/main.js`)

- [ ] **Step 1: Implement `openTicketModal`, `closeTicketModal`, modal triggers in `renderTicketTable` and `renderAutoInbox` (`Ver` + `Copiar`), and modal close handlers**
- [ ] **Step 2: Update `js/main.js` so `onOpenTicket` opens `#ticketModal` directly and `onEventRegistered` passes `normalizedRecord` to `showDirectTicket`**

---

### Task 3: Verification & Cloudflare Redeploy

- [ ] **Step 1: Run `node --test`, `verify_icons.mjs`, `verify_static.mjs`, `node --check`, `node scripts/build-dist.mjs`**
- [ ] **Step 2: Deploy `dist/` with `cf.cmd deploy dist` and verify HTTP 200 with `v31` and `ticketModal`**
- [ ] **Step 3: Update `walkthrough.md`**
