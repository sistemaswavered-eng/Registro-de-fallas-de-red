# Migración a Nuevo Spreadsheet (`BD-Registro-Fallas`) — Plan de Implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ordenar el Google Spreadsheet `BD-Registro-Fallas` (`1f_zPCUsVnhWqFLcwa5TuRD8m9gb0TrgjUkr-2m1xu1s`, `Hoja 1`) de forma ascendente por `Timestamp` (más antiguos arriba, fila 2 a 400), crear el conector `apps-script/Code.gs` y endurecer el frontend (`normalizeTimeString`, `SPREADSHEET_ID`, limpieza de caché al cambiar `feedUrl`).

**Architecture:**
- En Google Sheets, congelar la fila 1 de encabezados y ejecutar un `sortRange` (`ASCENDING`) sobre `Hoja 1` columnas `0..18` y filas `1..400` usando la columna `18` (`Timestamp`).
- El conector `apps-script/Code.gs` expone `doGet()` (`getDisplayValues()`) y `doPost(e)` (con `LockService`, insertando eventos al final de `Hoja 1` como texto plano para fecha/hora/timestamp y guardando cierres de jornada en `Reportes_de_cierre_de_jornadas`).
- En el frontend, `normalizeTimeString()` normaliza horas `H:MM` → `HH:MM` presentes en 71 filas del Sheet y `setConfig()` limpia la caché local si cambia `feedUrl`.

**Tech Stack:** Google Sheets CLI (`gsheets`), Google Apps Script, Vanilla JavaScript ES Modules, Node.js Test Runner (`node --test`).

## Global Constraints
- Nunca ejecutar comandos destructivos en Google Sheets (`delete-sheet`, `delete-rows`, `clear`).
- Preservar exactamente las 400 filas (`1` encabezado + `399` registros) en `Hoja 1`.
- Mantener `apps-script/Code.gs` fuera de `dist/` (confirmado por `scripts/build-dist.mjs`).
- Esperar la URL `/exec` publicada del usuario antes de actualizar `DEFAULT_FEED` y desplegar `v=34` a Cloudflare.

## Review Focus
- Horas con un solo dígito (`9:53`, `8:00`) en 71 filas del Sheet que rompen cálculos `YYYY-MM-DDTHH:MM:00` si no se normalizan con cero a la izquierda.
- Cambio de `feedUrl` sin limpiar `store.rows`/`localStorage`, lo que mezclaría filas de la base de datos anterior con la nueva.
- `raw-batch` que sobrescribiera o desordenara la fila 1 de encabezados si `startRowIndex` fuese `0` en lugar de `1`.
- Pérdida de ceros iniciales en Google Sheets al insertar nuevas filas desde Apps Script si no se formatea fecha/hora/timestamp como `@` (texto plano).
- Filas vacías al final de la hoja si `doGet()` no filtra filas sin `id` ni `timestamp`.

---

### Task 1: Ordenar `BD-Registro-Fallas` ascendente y congelar fila 1

**Files:**
- Remote Sheet: `1f_zPCUsVnhWqFLcwa5TuRD8m9gb0TrgjUkr-2m1xu1s` (`Hoja 1`, `sheetId: 0`)
- Scratch: `sort_sheet_asc.json`

- [ ] **Step 1:** Congelar la fila 1 con `gsheets mutate freeze 1f_zPCUsVnhWqFLcwa5TuRD8m9gb0TrgjUkr-2m1xu1s --sheet-id 0 --rows 1` (solicitando permiso `gsheets.write` vía `ask_custom_permission` si la política del sandbox lo requiere).
- [ ] **Step 2:** Verificar formato JSON esperado por `gsheets mutate raw-batch --help`, crear `sort_sheet_asc.json` y ejecutar `gsheets mutate raw-batch 1f_zPCUsVnhWqFLcwa5TuRD8m9gb0TrgjUkr-2m1xu1s -f ...`.
- [ ] **Step 3:** Leer `"'Hoja 1'!A1:S405"` y verificar `400` filas totales, fila 1 intacta, fila 2 = `EV-I-0000137` (`2026-11-18T15:21:13.047Z`) y fila 400 = `EV-A-0000251` (`2026-12-07T12:36:47.362Z`).

### Task 2: Crear `apps-script/Code.gs`

**Files:**
- Create: `apps-script/Code.gs`

- [ ] **Step 1:** Escribir `apps-script/Code.gs` con `SPREADSHEET_ID`, `doGet()` (`getDisplayValues()`), y `doPost(e)` (`LockService`, manejo de `cierre_jornada` y registro de eventos en `Hoja 1` con formato texto `@`).

### Task 3: Endurecer frontend (`normalizeTimeString`, `SPREADSHEET_ID`, limpieza en `setConfig`) con TDD

**Files:**
- Test: `tests/records.test.js`
- Modify: `js/domain/records.js`, `js/config.js`, `js/state/store.js`

- [ ] **Step 1:** Agregar tests en `tests/records.test.js` para `normalizeTimeString`, `normalizeRecord`, `calculateDuration` y `calculateElapsedSinceStart` con horas `H:MM`.
- [ ] **Step 2:** Ejecutar `node --test tests/records.test.js` y confirmar fallo (RED).
- [ ] **Step 3:** Implementar `normalizeTimeString()` en `js/domain/records.js`, exportar `SPREADSHEET_ID` en `js/config.js` y limpiar caché al cambiar `feedUrl` en `setConfig()` (`js/state/store.js`).
- [ ] **Step 4:** Ejecutar `node --test`, `verify_icons.mjs`, `verify_static.mjs` y `node --check` y confirmar `0` fallos (GREEN).
