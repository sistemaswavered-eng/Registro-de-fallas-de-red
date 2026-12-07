# Cloudflare Workers Static Assets Deployment Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Package and deploy the static NOC WAVE · Registro de Fallas web application to Cloudflare Workers Static Assets (`noc-wave-fallas.workers.dev`) using the official `cf` CLI.

**Architecture:** A lightweight zero-dependency build script (`scripts/build-dist.mjs`) copies only public static assets (`index.html`, `css/`, `js/`, and `public/_headers`) into a clean `dist/` folder, excluding tests, unused legacy files (`fondo.jpg`), and tooling config. Cloudflare Workers Static Assets serves `dist/` globally with `Cache-Control` and security headers defined in `_headers` and configuration in `cloudflare.config.ts`.

**Tech Stack:** Native HTML/CSS/ES Modules, Node.js v26 (`node --test`), Cloudflare `cf` CLI, Cloudflare Workers Static Assets.

## Global Constraints

- Zero runtime dependencies; use native Node.js built-in modules (`node:fs`, `node:path`, `node:test`, `node:assert/strict`).
- Use `cf` CLI (`cloudflare.config.ts`) rather than Wrangler configuration files (`wrangler.jsonc`/`wrangler.toml`).
- Worker name: `noc-wave-fallas`; compatibility date: `2026-12-07`; enable `observability.enabled` and `observability.traces.enabled`.
- Never expose internal tests (`tests/`), `package.json`, `fondo.jpg`, or build scripts in the deployed `dist/` directory.

## Review Focus

- `dist/` contains stale files from a previous build if `outDir` is not cleaned before copying.
- `public/_headers` missing or not copied to `dist/_headers`, leaving HTML cached aggressively or security headers omitted.
- `cf deploy` attempting to read `cloudflare.config.ts` with unsupported `assets` schema or missing `cf` package resolution.
- Unauthenticated `cf` CLI session blocking unattended deployment without clear login instructions.
- Windows PowerShell blocking `npm.ps1` (must invoke `npm.cmd` or `node` directly).

---

### Task 1: Build Script & Cache Headers (`scripts/build-dist.mjs`, `public/_headers`)

**Files:**
- Create: `public/_headers`
- Create: `scripts/build-dist.mjs`
- Modify: `package.json`
- Test: `tests/build-dist.test.js`

**Interfaces:**
- Produces: `export function buildDist({ rootDir, outDir }) -> { filesCopied: number }`

- [ ] **Step 1: Write `public/_headers` with security and cache rules**
- [ ] **Step 2: Write failing test `tests/build-dist.test.js` covering clean rebuild, asset copying, and exclusion of `tests/`, `package.json`, `fondo.jpg`**
- [ ] **Step 3: Run `node --test` and confirm RED failure (`ERR_MODULE_NOT_FOUND`)**
- [ ] **Step 4: Implement `scripts/build-dist.mjs` and add `"build"` script in `package.json`**
- [ ] **Step 5: Run `node --test` and `node scripts/build-dist.mjs` to confirm GREEN**

---

### Task 2: Cloudflare CLI Setup & Configuration (`cloudflare.config.ts`)

**Files:**
- Create: `cloudflare.config.ts`

- [ ] **Step 1: Install `cf` globally (`npm.cmd install --global cf`) and inspect `cf --version` / `cf deploy --help`**
- [ ] **Step 2: Write `cloudflare.config.ts` using verified `cf` schema (`name: 'noc-wave-fallas'`, `compatibilityDate: '2026-12-07'`, `assets`, `observability`)**
- [ ] **Step 3: Run `cf deploy --dry-run` to validate configuration without uploading**

---

### Task 3: Authenticate & Deploy

- [ ] **Step 1: Check active session via `cf auth whoami`**
- [ ] **Step 2: If authenticated, run `node scripts/build-dist.mjs` followed by `cf deploy` and verify HTTP 200 on the deployed `.workers.dev` URL**
- [ ] **Step 3: If not authenticated, inform the user how to run `cf auth login` and resume deployment once authorized**
