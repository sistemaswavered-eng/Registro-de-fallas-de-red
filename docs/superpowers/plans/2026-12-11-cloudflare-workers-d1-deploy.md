# Despliegue Completo en Cloudflare Workers + D1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. **Regla del proyecto:** omitir todos los pasos de Git (`.agents/rules/no-git-actions.md`).

**Goal:** Preparar el proyecto **Registro-NOC** para ejecutarse y desplegarse 100% gratis en **Cloudflare Workers + D1 + Static Assets** mediante el CLI oficial `cf`, manteniendo paridad total con la API REST actual y sin romper el entorno local XAMPP/PHP ni las pruebas existentes.

**Architecture:** El frontend estático (`index.html`, `css/`, `js/`) se empaqueta con Vite + `@cloudflare/vite-plugin` y se sirve como Workers Static Assets en el mismo origen que la API. La API REST (`/api/*`) se implementa en módulos ES puros bajo `worker/` conectados a una base de datos **Cloudflare D1 (SQLite)** mediante el binding `env.DB`, reemplazando tanto MySQL como el archivo local `api/data/*.json` de cierres de jornada. Las pruebas de integración del Worker ejecutan SQL real sobre `node:sqlite` (`DatabaseSync` en Node 26) aplicando exactamente las mismas migraciones SQL de D1.

**Tech Stack:** Cloudflare CLI (`cf` v1.0.0-rc.8, `cloudflare.config.ts`), Vite + `@cloudflare/vite-plugin`, Cloudflare Workers (ES Modules), Cloudflare D1 (SQLite), Node.js 26 (`node --test` + `node:sqlite`).

**Spec:** Solicitud del usuario ("planea el paso a paso para tener todo listo para subir el proyecto a cloudfare" en plan gratuito) + paridad de contrato con `api/src/Router.php`, `CatalogRepository.php`, `RegistroRepository.php`, `CierreRepository.php`, `RecordMapper.php` y `js/services/api.js`.

## Global Constraints

- **Sin acciones en Git:** Prohibido ejecutar cualquier comando `git` (`.agents/rules/no-git-actions.md`). Todos los archivos quedan en el árbol de trabajo.
- **Plan 100% gratuito en Cloudflare:** Workers Free (100,000 req/día), D1 Free (5M lecturas/día, 100k escrituras/día, 5 GB) y Static Assets en un solo despliegue.
- **CLI oficial `cf`:** El proyecto no usa Wrangler (`wrangler.jsonc`/`wrangler.toml`); toda configuración vive en `cloudflare.config.ts` y los comandos usan `cf.cmd` en Windows PowerShell (o `cf` en bash).
- **Observabilidad obligatoria:** Habilitar `observability.enabled`, `observability.logs.enabled` y `observability.traces.enabled` en `cloudflare.config.ts` y emitir logs JSON estructurados (`console.log(JSON.stringify(...))` / `console.error(JSON.stringify(...))`).
- **Compatibilidad actual:** `compatibilityDate: "2026-12-11"` y `compatibilityFlags: ["nodejs_compat"]`.
- **Sin secretos en el repositorio:** Ningún token, contraseña o credencial en código o config.
- **Cero regresiones:** Las 111 pruebas JS existentes (`node --test`) y las 43 pruebas PHP existentes (`C:\xampp\php\php.exe tests/php/run.php`) deben seguir pasando con 0 fallos; `index.html` mantiene su compatibilidad con XAMPP.
- **Zona horaria operativa:** `America/Caracas` (`-04:00` fijo, sin horario de verano) para `created_at` y derivación de timestamps.

## Review Focus

1. **Correlativos concurrentes sin `GET_LOCK()` en D1:** D1/SQLite no dispone de `GET_LOCK()`. Si dos analistas crean eventos simultáneos, debe usarse un upsert atómico `INSERT INTO correlativo_secuencia ... ON CONFLICT(id) DO UPDATE SET last_corr = MAX(last_corr, excluded.last_corr) RETURNING last_corr` junto con índice `UNIQUE(client_uid)` para deduplicación idempotente (cubierto en Task 4).
2. **Desfase horario en Cloudflare Workers (UTC vs `America/Caracas`):** `new Date()` en Workers corre en UTC; eventos nocturnos (20:00–23:59 hora Venezuela) cambiarían al día siguiente en `created_at` y cierres si no se calcula explícitamente en `-04:00` (cubierto en Task 2 y Task 5).
3. **Eliminación de catálogos referenciados en SQLite/D1:** Eliminar un analista, equipo o tipo de falla nunca debe fallar por clave foránea ni borrar registros históricos; debe ejecutarse en `env.DB.batch([...])` poniendo en `NULL` la FK en `registros`/`cierres_jornada` y eliminando el elemento de catálogo atómicamente (cubierto en Task 3).
4. **Assets estáticos, `js/version.js` y enrutamiento `/api/*` en Vite + Cloudflare:** `index.html` carga `js/version.js` (script clásico) y activos con `?v=46`. Si Vite no limpia `?v=` al empaquetar, no copia `js/version.js` o `runWorkerFirst` no intercepta `/api/*`, la app se rompe al desplegarse (cubierto en Task 6 y Task 7).
5. **Exposición pública en `.workers.dev` y cabeceras de seguridad:** Sin cabeceras de seguridad (`public/_headers`) ni protección con Cloudflare Access, la URL pública quedaría abierta a terceros y sin endurecimiento HTTP; se validan cabeceras en Task 7 y se documenta Cloudflare Access (gratis hasta 50 usuarios) en `docs/CLOUDFLARE_DEPLOY.md`.

---

## Mapa de Archivos

- **Migraciones D1 (SQLite):**
  - `migrations/0001_initial_schema.sql` — Esquema completo compatible con D1 (`analistas`, `equipo_hub_olt`, `tipos_de_fallas`, `registros`, `correlativo_secuencia`, `cierres_jornada` con columnas estructuradas JSON).
  - `migrations/0002_seed_catalogs.sql` — Semilla idempotente de los 14 analistas, 8 tipos de falla y 50 equipos HUB/OLT (combinando `registros_noc.sql` + `002_seed_extra_catalogs.sql`).
- **Backend Cloudflare Worker (`worker/`):**
  - `worker/errors.js` — `HttpError`, respuestas JSON/error, parser seguro de cuerpo JSON y `resolveCorsOrigin`.
  - `worker/mappers.js` — Puerto JS de `RecordMapper` (`extractCorrelativo`, `padCorrelativo`, `formatEventId`, `normalizeTime`, `parseDurationMinutes`, `nowCaracasSql`, `deriveTimestamp`, `mapRowToFrontend`).
  - `worker/catalogRepository.js` — Consultas, resolución acento-insensible y CRUD completo de `analistas`, `equipos` y `tipos-falla` sobre D1.
  - `worker/registroRepository.js` — Listado incremental (`since_id`, `estado`, `q`, `limit`), historial por correlativo, reserva atómica de correlativos, creación con deduplicación/conflictos/herencia de seguimiento y KPIs (`/stats`).
  - `worker/cierreRepository.js` — Lectura/creación de cierres estructurados en D1 (`cierres_jornada`) con filtro mensual `month=YYYY-MM`.
  - `worker/router.js` — Enrutador REST `/api/*`, preflight `OPTIONS`, logging JSON estructurado y manejo unificado de errores.
  - `worker/index.js` — Entrypoint `export default { fetch(request, env, ctx) }` delegando `/api/*` al router y el resto a `env.ASSETS.fetch(request)`.
- **Configuración de compilación, migración y despliegue:**
  - `cloudflare.config.ts` — Configuración tipada `cf/config` (entrypoint, binding `DB`, binding `ASSETS`, `runWorkerFirst: ['/api/*']`, `compatibilityDate`, `compatibilityFlags`, `observability`).
  - `vite.config.ts` — Vite + `@cloudflare/vite-plugin` + plugin interno para compatibilidad de `index.html` (`?v=` y emisión de `js/version.js`).
  - `public/_headers` — Cabeceras de seguridad HTTP y política de caché para Static Assets.
  - `scripts/export-mysql-dump-to-d1.mjs` — Conversor de respaldos SQL de MySQL/phpMyAdmin (`database/registros_noc.sql`) a SQL idempotente listo para importar en D1.
  - `docs/CLOUDFLARE_DEPLOY.md` — Guía paso a paso de login, creación de D1, migraciones locales/remotas, importación histórica opcional, `cf deploy` y protección con Cloudflare Access.
- **Pruebas:**
  - `tests/helpers/d1Mock.js` — Adaptador D1 real en memoria sobre `node:sqlite` (`DatabaseSync`).
  - `tests/worker-migrations.test.js`, `tests/worker-mappers.test.js`, `tests/worker-catalogs.test.js`, `tests/worker-registros.test.js`, `tests/worker-cierres.test.js`, `tests/worker-router.test.js`, `tests/export-mysql-to-d1.test.js`.

---

### Task 1: Esquema D1 (SQLite), semillas de catálogos y adaptador de pruebas `node:sqlite`

**Files:**
- Create: `migrations/0001_initial_schema.sql`
- Create: `migrations/0002_seed_catalogs.sql`
- Create: `tests/helpers/d1Mock.js`
- Test: `tests/worker-migrations.test.js`

**Interfaces:**
- Consumes: `node:sqlite` (`DatabaseSync`) de Node.js 26; datos semilla de `database/registros_noc.sql` y `database/migrations/002_seed_extra_catalogs.sql`.
- Produces:
  - `createD1Mock({ applyMigrations?: boolean, applySeeds?: boolean } = {}) -> { db, sqlite, close() }` donde `db` implementa la interfaz D1 (`prepare(sql).bind(...params).first(col?) / .all() / .run()`, `batch(statements)`, `exec(sql)`).
  - Tablas SQLite en `migrations/0001_initial_schema.sql`: `analistas`, `equipo_hub_olt`, `tipos_de_fallas`, `registros`, `correlativo_secuencia`, `cierres_jornada` (incluyendo `fecha_iso`, `proveedor`, `antenas`, `adicional`, `eventos_json`, `resumen_json`, `mensaje_completo`, `created_at`).

- [ ] **Step 1: Write the failing test in `tests/worker-migrations.test.js`**

```js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createD1Mock } from './helpers/d1Mock.js';

describe('D1 SQLite migrations and catalog seeds', () => {
  it('creates all 6 tables with expected columns, unique constraints, and seeds 14 analistas, 8 tipos_de_fallas, and 50 equipos idempotently', async () => {
    const { db, close } = createD1Mock({ applyMigrations: true, applySeeds: true });
    try {
      const tablesRes = await db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC")
        .all();
      assert.deepEqual(
        tablesRes.results.map((r) => r.name),
        ['analistas', 'cierres_jornada', 'correlativo_secuencia', 'equipo_hub_olt', 'registros', 'tipos_de_fallas']
      );

      const analistas = await db.prepare('SELECT COUNT(*) AS total FROM analistas').first();
      const tipos = await db.prepare('SELECT COUNT(*) AS total FROM tipos_de_fallas').first();
      const equipos = await db.prepare('SELECT COUNT(*) AS total FROM equipo_hub_olt').first();
      assert.equal(analistas.total, 14);
      assert.equal(tipos.total, 8);
      assert.equal(equipos.total, 50);

      // Re-applying seed SQL must remain idempotent
      const { db: db2, close: close2 } = createD1Mock({ applyMigrations: true, applySeeds: true });
      const equipos2 = await db2.prepare('SELECT COUNT(*) AS total FROM equipo_hub_olt').first();
      assert.equal(equipos2.total, 50);
      close2();
    } finally {
      close();
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/worker-migrations.test.js`
Expected: FAIL con error de módulo no encontrado (`./helpers/d1Mock.js`).

- [ ] **Step 3: Create `migrations/0001_initial_schema.sql` and `migrations/0002_seed_catalogs.sql`**

- En `migrations/0001_initial_schema.sql`:
  - `analistas (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, nivel TEXT DEFAULT NULL)`
  - `equipo_hub_olt (id INTEGER PRIMARY KEY AUTOINCREMENT, descripcion TEXT NOT NULL UNIQUE)`
  - `tipos_de_fallas (id INTEGER PRIMARY KEY AUTOINCREMENT, descripcion TEXT NOT NULL)`
  - `registros` con `id INTEGER PRIMARY KEY AUTOINCREMENT`, `id_evento TEXT NOT NULL`, `estado TEXT NOT NULL CHECK (estado IN ('INICIO','ACTUALIZACION','FINALIZACION'))`, `analista_id INTEGER DEFAULT NULL REFERENCES analistas(id) ON DELETE SET NULL ON UPDATE CASCADE`, `fecha_inicio TEXT NOT NULL`, `hora_inicio TEXT NOT NULL`, `hora_accion TEXT DEFAULT NULL`, `fecha_accion TEXT DEFAULT NULL`, `tipo_falla_id INTEGER DEFAULT NULL REFERENCES tipos_de_fallas(id) ON DELETE SET NULL ON UPDATE CASCADE`, `equipo_id INTEGER DEFAULT NULL REFERENCES equipo_hub_olt(id) ON DELETE SET NULL ON UPDATE CASCADE`, `origen TEXT DEFAULT NULL`, `tarjeta TEXT DEFAULT NULL`, `pon TEXT DEFAULT NULL`, `caja_nap TEXT DEFAULT NULL`, `coordenadas TEXT DEFAULT NULL`, `usuarios INTEGER DEFAULT NULL`, `ticket TEXT DEFAULT NULL`, `tiempo_afectacion TEXT DEFAULT NULL`, `observacion TEXT DEFAULT NULL`, `acciones TEXT DEFAULT NULL`, `created_at TEXT DEFAULT NULL`, `client_uid TEXT DEFAULT NULL`, `fecha_actualizacion TEXT DEFAULT NULL`, `observacion_actualizacion TEXT DEFAULT NULL`.
  - Índices: `CREATE UNIQUE INDEX IF NOT EXISTS uq_registros_client_uid ON registros(client_uid) WHERE client_uid IS NOT NULL;`, `idx_registros_id_evento`, `idx_registros_fecha_estado`, `idx_registros_analista`, `idx_registros_tipo_falla`, `idx_registros_equipo`.
  - `correlativo_secuencia (id INTEGER PRIMARY KEY CHECK (id = 1), last_corr INTEGER NOT NULL DEFAULT 0)`.
  - `cierres_jornada (id INTEGER PRIMARY KEY AUTOINCREMENT, turno TEXT NOT NULL, fecha TEXT NOT NULL, fecha_iso TEXT NOT NULL DEFAULT '', hora TEXT NOT NULL, analista_id INTEGER DEFAULT NULL REFERENCES analistas(id) ON DELETE SET NULL ON UPDATE CASCADE, analista_nombre TEXT DEFAULT NULL, proveedor TEXT NOT NULL DEFAULT '', antenas TEXT NOT NULL DEFAULT '', adicional TEXT NOT NULL DEFAULT '', eventos_json TEXT NOT NULL DEFAULT '[]', resumen_json TEXT NOT NULL DEFAULT '{}', mensaje_completo TEXT NOT NULL, created_at TEXT NOT NULL)` + índices `idx_cierres_fecha_iso`, `idx_cierres_created_at`, `idx_cierres_analista`.
- En `migrations/0002_seed_catalogs.sql`:
  - `INSERT OR IGNORE` con los 14 analistas y 8 tipos de falla con sus IDs originales de `database/registros_noc.sql`, los 33 equipos con sus IDs originales de `database/registros_noc.sql` y los 17 equipos adicionales de `database/migrations/002_seed_extra_catalogs.sql` (total: 50 equipos).
  - Inicializar `INSERT OR IGNORE INTO correlativo_secuencia (id, last_corr) VALUES (1, 0);`.

- [ ] **Step 4: Implement `createD1Mock` in `tests/helpers/d1Mock.js`**

Implementar adaptador ligero sobre `DatabaseSync(':memory:')` con `PRAGMA foreign_keys = ON;`, métodos compatibles con D1 (`prepare`, `bind`, `first`, `all`, `run` retornando `{ success: true, results, meta: { changes, last_row_id } }`, `batch` dentro de `BEGIN`/`COMMIT`/`ROLLBACK`, y `exec`) y carga automática de `migrations/0001_initial_schema.sql` y `migrations/0002_seed_catalogs.sql`.

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test tests/worker-migrations.test.js`
Expected: PASS (1/1 test aprobado).

---

### Task 2: Utilidades HTTP, CORS y `RecordMapper` para Workers (`America/Caracas`)

**Files:**
- Create: `worker/errors.js`
- Create: `worker/mappers.js`
- Test: `tests/worker-mappers.test.js`

**Interfaces:**
- Consumes: ninguna dependencia externa.
- Produces:
  - `worker/errors.js`:
    - `class HttpError extends Error { constructor(status, message, code = null, details = {}) }`
    - `resolveCorsOrigin(requestOrigin, allowedOrigins) -> string | null`
    - `parseJsonObject(rawBody) -> Record<string, unknown>` (lanza `HttpError(400, ..., 'INVALID_JSON')` ante vacío, JSON malformado, array, escalar o `null`)
    - `jsonResponse(body, { status = 200, corsOrigin = null } = {}) -> Response`
    - `errorPayload(status, message, code = null, details = {}) -> { status, body }`
  - `worker/mappers.js`:
    - `extractCorrelativo(idEvento) -> number`
    - `padCorrelativo(num) -> string`
    - `formatEventId(estado, corr) -> string`
    - `normalizeTime(time) -> string`
    - `normalizeFullTime(time) -> string | null`
    - `parseDurationMinutes(text) -> number | null`
    - `nowCaracasSql(nowDate = new Date()) -> string` (formato `YYYY-MM-DD HH:MM:SS` en UTC-4 `America/Caracas`, nunca UTC)
    - `deriveTimestamp(row, nowDate = new Date()) -> string` (ISO-8601 con sufijo `-04:00`)
    - `mapRowToFrontend(row, nowDate = new Date()) -> object` (mismos 25 campos exactos que `RecordMapper::mapRowToFrontend`)

- [ ] **Step 1: Write the failing test in `tests/worker-mappers.test.js`**

Probar:
- `extractCorrelativo` (`EV-I-0000137` -> `137`, `0000137` -> `137`, `''`/`bad` -> `0`), `padCorrelativo(42)` -> `'0000042'`, `formatEventId('FINALIZACION', 7)` -> `'EV-F-0000007'`.
- `parseDurationMinutes` con `'2 horas 3 minutos'`, `'1 día 1 hora 57 minutos'`, `'6 hora(s) 50 minuto(s)'`, `'7 h 2 min'`, y `'Error: Fecha final menor a la inicial'` -> `null`.
- **Review Focus #2 (UTC vs Caracas):** `nowCaracasSql(new Date('2026-12-12T02:30:00Z'))` debe devolver `'2026-12-11 22:30:00'` (día anterior en Venezuela, no `2026-12-12`), y `deriveTimestamp` para `INICIO`, `FINALIZACION` con cruce de medianoche, `fecha_accion` explícita, `fecha_actualizacion` y `created_at` siempre produce offset `-04:00`.
- `mapRowToFrontend` preserva `usuarios: 0`, convierte `null` a `''` en textos y omite `origen`.
- `resolveCorsOrigin` bloquea `CRLF`, acepta `*`, compara case-insensitively sin slash final; `parseJsonObject` rechaza `''`, `'[]'`, `'123'`, `'null'`, `'{bad'`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/worker-mappers.test.js`
Expected: FAIL por módulos inexistentes.

- [ ] **Step 3: Implement `worker/errors.js` and `worker/mappers.js`**

Implementar todas las funciones exportadas replicando exactamente las reglas de `api/src/Router.php` (`resolveCorsOrigin`, `parseJsonBody`) y `api/src/RecordMapper.php`. Para `America/Caracas` (UTC-4 fijo todo el año sin DST), convertir fechas UTC restando exactamente `4 * 60 * 60 * 1000` ms y formatear con sufijo `-04:00`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/worker-mappers.test.js`
Expected: PASS en todos los casos.

---

### Task 3: Repositorio de Catálogos D1 (`worker/catalogRepository.js`)

**Files:**
- Create: `worker/catalogRepository.js`
- Test: `tests/worker-catalogs.test.js`

**Interfaces:**
- Consumes: `HttpError` de `worker/errors.js`; binding D1 `db`.
- Produces:
  - `normalizeLabel(value) -> string`
  - `readScalarString(value, fieldLabel = 'campo') -> string`
  - `parseRequiredPositiveId(id, errorMessage?, errorCode?) -> number`
  - `getAllCatalogs(db) -> Promise<{ analistas, tiposFalla, equipos }>`
  - `resolveAnalistaId(db, id, nombre) -> Promise<number | null>`
  - `resolveTipoFallaId(db, id, descripcion) -> Promise<number | null>`
  - `resolveOrCreateEquipoId(db, id, descripcion, maxLength = 150) -> Promise<number | null>`
  - `createAnalista(db, payload, maxLength = 100)` / `updateAnalista(db, id, payload, maxLength = 100)` / `deleteAnalista(db, id)`
  - `createEquipo(db, payload, maxLength = 150)` / `updateEquipo(db, id, payload, maxLength = 150)` / `deleteEquipo(db, id)`
  - `createTipoFalla(db, payload, maxLength = 100)` / `updateTipoFalla(db, id, payload, maxLength = 100)` / `deleteTipoFalla(db, id)`

- [ ] **Step 1: Write the failing test in `tests/worker-catalogs.test.js`**

Probar usando `createD1Mock({ applyMigrations: true, applySeeds: true })`:
- `getAllCatalogs` retorna listas ordenadas (`analistas` por `nombre ASC, id ASC`, `tiposFalla` por `id ASC`, `equipos` por `descripcion ASC, id ASC`).
- `resolveAnalistaId` tolera acentos/mayúsculas (`'veronica cardona'`) y mapea `'S/A'` y `''` a `null`.
- `resolveTipoFallaId` rechaza descripciones desconocidas con `HttpError(400, ..., 'INVALID_TIPO_FALLA')`.
- `resolveOrCreateEquipoId` reutiliza existentes, inserta nuevos combinados y aplica `EQUIPO_TOO_LONG` > 150 chars.
- CRUD completo de `analistas`, `equipos` y `tipos-falla`: bloquea duplicados sin acentos con `409 DUPLICATE_CATALOG_ITEM`, bloquea `'S/A'` en analistas con `400 INVALID_ANALISTA`, valida `NOT_FOUND` (404) e `INVALID_FIELD_TYPE` (400) ante objetos/arrays/booleans.
- **Review Focus #3 (eliminación segura con registros históricos):** insertar un registro en `registros` referenciando un analista, un equipo y un tipo de falla; eliminar los tres catálogos; verificar que cada `delete*` retorna `{ id, deleted: true }` y que la fila en `registros` sobrevive con `analista_id = NULL`, `equipo_id = NULL`, `tipo_falla_id = NULL`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/worker-catalogs.test.js`
Expected: FAIL por módulo `worker/catalogRepository.js` inexistente.

- [ ] **Step 3: Implement `worker/catalogRepository.js`**

Implementar las funciones con paridad exacta respecto a `api/src/CatalogRepository.php`. En `deleteAnalista`, `deleteEquipo` y `deleteTipoFalla`, usar `await db.batch([...])` para poner en `NULL` las referencias en `registros` (y `cierres_jornada` para analistas) y luego ejecutar `DELETE FROM ... WHERE id = ?` de forma atómica.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/worker-catalogs.test.js`
Expected: PASS en todos los casos.

---

### Task 4: Repositorio de Registros D1 (`worker/registroRepository.js`)

**Files:**
- Create: `worker/registroRepository.js`
- Test: `tests/worker-registros.test.js`

**Interfaces:**
- Consumes: `HttpError` (`worker/errors.js`), `extractCorrelativo`, `padCorrelativo`, `formatEventId`, `nowCaracasSql`, `mapRowToFrontend` (`worker/mappers.js`), `readScalarString`, `resolveAnalistaId`, `resolveTipoFallaId`, `resolveOrCreateEquipoId` (`worker/catalogRepository.js`).
- Produces:
  - `listRegistros(db, filters = {}, nowDate?) -> Promise<{ data, maxId, totalCount }>`
  - `findRegistrosByCorrelativo(db, corr, nowDate?) -> Promise<Array<object>>`
  - `allocateNextCorrelativo(db) -> Promise<{ corr: string, id: string }>`
  - `createRegistro(db, input, nowDate?) -> Promise<{ data, id, corr, reassigned, deduplicated }>`
  - `getRegistroStats(db) -> Promise<{ total, active, inicio, actualizacion, finalizacion, totalRows, maxId }>`

- [ ] **Step 1: Write the failing test in `tests/worker-registros.test.js`**

Probar con `createD1Mock`:
- `listRegistros` con `LEFT JOIN` cuando `analista_id` es `NULL`, filtro incremental `since_id`, `estado`, búsqueda `q` (incluyendo caracteres `%` y `_` escapados con `!`, buscando también en `acciones` y `observacion_actualizacion`), `limit`, y retornando `maxId`/`totalCount` globales.
- `createRegistro` para `INICIO`: valida campos obligatorios (`MISSING_REQUIRED_FIELDS`), `usuarios >= 0` (`INVALID_USUARIOS`), asigna correlativo consecutivo `EV-I-0000001`, guarda `origen = NULL`.
- **Review Focus #1 (correlativos atómicos y deduplicación):**
  - Llamar dos veces a `allocateNextCorrelativo` produce correlativos estrictamente crecientes (`0000001`, `0000002`) usando `correlativo_secuencia`.
  - Enviar `createRegistro` dos veces con el mismo `clientUid` devuelve `{ deduplicated: true }` y NO crea fila duplicada.
  - Enviar `INICIO` pidiendo un `id` ya existente reasigna al siguiente correlativo libre con `{ reassigned: true }`.
- Seguimiento (`ACTUALIZACION` y `FINALIZACION`):
  - Hereda campos base (`tarjeta`, `pon`, `caja_nap`, `coordenadas`, `ticket`, `usuarios`) si vienen vacíos.
  - Preserva `observacion` del `INICIO` y acumula `observacion_actualizacion` separada por `\n\n` + calcula `fecha_actualizacion`.
  - Una segunda `FINALIZACION` sobre el mismo correlativo lanza `HttpError(409, ..., 'EVENT_ALREADY_FINALIZED')`.
- `findRegistrosByCorrelativo` retorna historial ordenado por `id ASC`; `getRegistroStats` calcula `total`, `active`, `inicio`, `actualizacion`, `finalizacion`, `totalRows`, `maxId`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/worker-registros.test.js`
Expected: FAIL por módulo `worker/registroRepository.js` inexistente.

- [ ] **Step 3: Implement `worker/registroRepository.js`**

Portar fielmente `api/src/RegistroRepository.php` usando consultas D1 parametrizadas (`?`). Para reserva atómica de correlativos:
1. Calcular `maxInRegistros` sobre `registros`.
2. Ejecutar `INSERT INTO correlativo_secuencia (id, last_corr) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET last_corr = MAX(last_corr, excluded.last_corr) + 1 RETURNING last_corr` (con `maxInRegistros + 1` en el `VALUES` y ajuste correcto cuando la fila ya existe, usando `MAX(last_corr, ?) + 1`) para garantizar atomicidad en una sola sentencia SQL de D1.
3. Manejar colisión `UNIQUE constraint failed: registros.client_uid` devolviendo la fila existente con `deduplicated: true`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/worker-registros.test.js`
Expected: PASS en todos los casos.

---

### Task 5: Repositorio de Cierres de Jornada D1 (`worker/cierreRepository.js`)

**Files:**
- Create: `worker/cierreRepository.js`
- Test: `tests/worker-cierres.test.js`

**Interfaces:**
- Consumes: `HttpError` (`worker/errors.js`), `nowCaracasSql` (`worker/mappers.js`), `readScalarString`, `resolveAnalistaId` (`worker/catalogRepository.js`).
- Produces:
  - `normalizeFechaIso(fecha, fallbackCreatedAt = '') -> string`
  - `listCierres(db, { limit = 30, month = null } = {}) -> Promise<{ data, migrationRequired: false, storage: 'd1' }>`
  - `createCierre(db, input, nowDate?) -> Promise<{ id, persisted: true, storage: 'd1', data }>`

- [ ] **Step 1: Write the failing test in `tests/worker-cierres.test.js`**

Probar con `createD1Mock`:
- `normalizeFechaIso` valida `DD/MM/YYYY` (rechaza `31/02/2026` y cae al `fallbackCreatedAt`), acepta `YYYY-MM-DD`.
- `createCierre` valida obligatorios (`turno`, `fecha`, `hora`, `mensajeCompleto`), longitudes máximas (`turno <= 30`, `fecha <= 20`, `hora <= 20`, `analista <= 100`), normaliza lista `eventos`, calcula `resumen` (`totalEventos`, `activos`, `finalizados`), resuelve `analistaId` y guarda `created_at` en `America/Caracas`.
- `listCierres` ordena del más reciente al más antiguo, aplica `limit` (1..200), filtra por `month=YYYY-MM` (rechaza formato inválido con `400 INVALID_FILTER`), y devuelve `eventos` y `resumen` ya parseados como arrays/objetos JS con `migrationRequired: false` y `storage: 'd1'`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/worker-cierres.test.js`
Expected: FAIL por módulo `worker/cierreRepository.js` inexistente.

- [ ] **Step 3: Implement `worker/cierreRepository.js`**

Portar `api/src/CierreRepository.php` + `CierreJsonStore::normalizeFechaIso` almacenando `eventos_json` y `resumen_json` en `cierres_jornada` de D1 y retornando el mismo contrato exacto esperado por `js/services/api.js`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/worker-cierres.test.js`
Expected: PASS en todos los casos.

---

### Task 6: Router REST y Entrypoint del Worker (`worker/router.js`, `worker/index.js`)

**Files:**
- Create: `worker/router.js`
- Create: `worker/index.js`
- Test: `tests/worker-router.test.js`

**Interfaces:**
- Consumes: `worker/errors.js`, `worker/catalogRepository.js`, `worker/registroRepository.js`, `worker/cierreRepository.js`.
- Produces:
  - `worker/router.js`: `normalizeApiPath(pathname) -> string`, `handleApiRequest(request, env) -> Promise<Response>`
  - `worker/index.js`: `export default { async fetch(request, env, ctx) }` que enruta `/api` y `/api/*` a `handleApiRequest(request, env)` y delega cualquier otra ruta a `env.ASSETS.fetch(request)`.

- [ ] **Step 1: Write the failing test in `tests/worker-router.test.js`**

Probar contra `worker.fetch(request, { DB: db, ASSETS: mockAssets, CORS_ALLOWED_ORIGINS: '*' })`:
- `GET /api/health` -> `200`, `{ ok: true, database: 'connected', capabilities: { hasAcciones: true, hasFechaAccion: true, hasCreatedAt: true, hasClientUid: true, hasFechaActualizacion: true, hasObservacionActualizacion: true, hasCierresTable: true, hasCorrelativoSeq: true, equipoDescMaxLength: 150, coordenadasMaxLength: null } }`.
- `GET /api/catalogs`, `GET/POST /api/catalogs/{analistas|equipos|tipos-falla}`, `PUT/DELETE /api/catalogs/{resource}/{id}`.
- `GET /api/stats`, `GET /api/next-id`, `GET/POST /api/registros` (201 creación, 200 deduplicado, 400 validación, 409 duplicado `FINALIZACION`), `GET /api/registros/{corr}` (200 y 404).
- `GET/POST /api/cierres` (201 creación, 200 filtro `month`).
- `OPTIONS /api/registros` -> `204` con cabeceras CORS; rutas inexistentes `/api/no-existe` -> `404 NOT_FOUND`; método inválido `DELETE /api/health` -> `405 METHOD_NOT_ALLOWED`; cuerpo JSON inválido -> `400 INVALID_JSON`.
- Petición no-API `GET /index.html` o `GET /css/layout.css` -> delega a `env.ASSETS.fetch(request)`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/worker-router.test.js`
Expected: FAIL por módulos `worker/router.js` y `worker/index.js` inexistentes.

- [ ] **Step 3: Implement `worker/router.js` and `worker/index.js`**

- En `worker/router.js`:
  - Mapear exactamente todas las rutas de `api/src/Router.php` eliminando el prefijo `/api`.
  - Leer orígenes CORS permitidos desde `env.CORS_ALLOWED_ORIGINS` (lista separada por comas; por defecto `'*'` si no se define, o lista estricta cuando el usuario la configure).
  - Emitir logs estructurados JSON (`console.log(JSON.stringify({ level: 'info', method, path, status, durationMs }))` y `console.error(JSON.stringify({ level: 'error', method, path, status, code, error }))`) en cada petición.
  - Nunca usar `ctx.passThroughOnException()`.
- En `worker/index.js`:
  - Detectar `url.pathname === '/api' || url.pathname.startsWith('/api/')` y delegar a `handleApiRequest(request, env)`; en caso contrario retornar `env.ASSETS.fetch(request)` (o `404` si `env.ASSETS` no está presente).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/worker-router.test.js`
Expected: PASS en todos los casos.

---

### Task 7: Empaquetado Cloudflare (`cf` + Vite + `cloudflare.config.ts`), migración de datos históricos MySQL→D1 y guía de despliegue

**Files:**
- Modify: `package.json`
- Modify: `.gitignore`
- Create: `public/_headers`
- Create: `vite.config.ts`
- Create: `cloudflare.config.ts`
- Create: `scripts/export-mysql-dump-to-d1.mjs`
- Create: `docs/CLOUDFLARE_DEPLOY.md`
- Test: `tests/export-mysql-to-d1.test.js`

**Interfaces:**
- Consumes: `worker/index.js` (Task 6), `migrations/*.sql` (Task 1), `database/registros_noc.sql`.
- Produces:
  - `scripts/export-mysql-dump-to-d1.mjs`: `convertMysqlDumpToD1Sql(sqlText) -> { sql: string, counts: { analistas, equipos, tiposFalla, registros, maxCorr } }` y CLI ejecutable `node scripts/export-mysql-dump-to-d1.mjs [input.sql] [output.sql]`.
  - `cloudflare.config.ts`: configuración oficial para `cf dev`, `cf build`, `cf deploy` con binding `DB`, `ASSETS`, `runWorkerFirst: ['/api/*']`, `compatibilityDate: '2026-12-11'`, `compatibilityFlags: ['nodejs_compat']`, y `observability: { enabled: true, logs: { enabled: true, headSamplingRate: 1 }, traces: { enabled: true, headSamplingRate: 0.05 } }`.
  - `vite.config.ts`: Vite + `@cloudflare/vite-plugin` + `nocStaticCompatibilityPlugin` (en `transformIndexHtml` limpia `?v=\d+` de `css/*.css` y `js/main.js` para empaquetado Vite; en `generateBundle` emite `js/version.js` intacto en la salida cliente).
  - Scripts npm en `package.json`: `test`, `cf:dev`, `cf:build`, `cf:deploy`, `cf:deploy:dry`, `db:migrate:local`, `db:export-mysql`.

- [ ] **Step 1: Write the failing test in `tests/export-mysql-to-d1.test.js`**

Probar:
- `convertMysqlDumpToD1Sql` lee `database/registros_noc.sql`, genera SQL SQLite válido que ejecuta sin errores sobre `createD1Mock({ applyMigrations: true, applySeeds: false })`, importa los 14 analistas, 8 tipos de falla, 33 equipos y todos los registros históricos (> 400 filas), y actualiza `correlativo_secuencia.last_corr` al máximo correlativo encontrado (279+).
- Maneja comillas escapadas de MySQL (`\'` -> `''`, `\\n` -> salto de línea real, `\\\\` -> `\`) sin corromper observaciones multilínea.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/export-mysql-to-d1.test.js`
Expected: FAIL por módulo `scripts/export-mysql-dump-to-d1.mjs` inexistente.

- [ ] **Step 3: Implement `scripts/export-mysql-dump-to-d1.mjs` and verify tests**

Implementar el conversor SQL puro (sin dependencias externas) parseando sentencias `INSERT INTO` de `analistas`, `equipo_hub_olt`, `tipos_de_fallas` y `registros`, convirtiendo escapes MySQL a literales SQLite (`INSERT OR IGNORE`), y añadiendo al final el `INSERT INTO correlativo_secuencia ... ON CONFLICT(id) DO UPDATE`.

Run: `node --test tests/export-mysql-to-d1.test.js`
Expected: PASS y verificación de ejecución real sobre `node:sqlite`.

- [ ] **Step 4: Install Cloudflare/Vite devDependencies and create config files**

1. Instalar dependencias de desarrollo (fuera del sandbox si requiere red):
   `npm install --save-dev vite @cloudflare/vite-plugin cf`
   *(Inspeccionar los tipos instalados en `node_modules/cf` para confirmar los nombres exactos de propiedades de `defineConfig`, `bindings.d1`, `assets`, `observability` antes de escribir `cloudflare.config.ts`.)*
2. Actualizar `.gitignore` añadiendo `.cloudflare/` y `dist/` y `migrations/9999_imported_history.sql` (para evitar subir volcados locales con datos de producción).
3. Crear `public/_headers` con cabeceras de seguridad (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Cache-Control: no-cache` en `/` y `/index.html`).
4. Crear `vite.config.ts` con `@cloudflare/vite-plugin` y `nocStaticCompatibilityPlugin` (verifica que `index.html` en raíz no se modifica, preservando XAMPP y `tests/ui.test.js`).
5. Crear `cloudflare.config.ts` con `name: "registro-noc"`, `compatibilityDate: "2026-12-11"`, `compatibilityFlags: ["nodejs_compat"]`, `entrypoint` apuntando a `./worker/index.js`, `assets: { runWorkerFirst: ['/api/*'] }`, `env: { ASSETS: bindings.assets(), DB: bindings.d1({ name: 'registro-noc-db' }) }`, y `observability` (logs + traces habilitados).
6. Actualizar `package.json` con los scripts de build/dev/deploy/migración.

- [ ] **Step 5: Verify Cloudflare build, local D1 migrations, and full test suites**

1. Compilar y validar empaquetado sin subir todavía:
   `cf.cmd build`
   `cf.cmd deploy --dry-run`
   Expected: salida limpia en `.cloudflare/output/v1/` incluyendo `js/version.js`, `_headers`, assets empaquetados y Worker bundle sin errores.
2. Probar migraciones locales de D1:
   `cf.cmd d1 migrations apply registro-noc-db --dir ./migrations --local`
   Expected: migraciones `0001_initial_schema.sql` y `0002_seed_catalogs.sql` aplicadas con éxito.
3. Ejecutar toda la suite JS y toda la suite PHP:
   `node --test`
   `C:\xampp\php\php.exe tests/php/run.php`
   Expected: 0 fallos en todas las suites JS (existentes + nuevas de `worker/`) y 43/43 aprobadas en PHP.

- [ ] **Step 6: Write `docs/CLOUDFLARE_DEPLOY.md` (manual paso a paso de publicación)**

Documentar en español claro los comandos exactos para que el usuario publique en su cuenta gratuita de Cloudflare:
1. Iniciar sesión en Cloudflare: `cf.cmd auth login` y verificar cuenta con `cf.cmd auth whoami`.
2. Crear la base de datos D1 remota: `cf.cmd d1 create --name registro-noc-db` y anotar el `uuid` devuelto (y actualizar `id` en `cloudflare.config.ts` si se desea fijarlo explícitamente).
3. Aplicar esquema y catálogos en producción: `cf.cmd d1 migrations apply <DATABASE_UUID> --dir ./migrations`.
4. *(Opcional)* Importar historial desde MySQL/XAMPP:
   - `node scripts/export-mysql-dump-to-d1.mjs database/registros_noc.sql .cloudflare/import-history.sql`
   - Ejecutar importación remota en D1 (respetando límite de tamaño de lote).
5. Probar localmente antes de publicar: `cf.cmd dev` y verificar `/`, `/api/health`, creación de reporte, Gestión y Cierre de jornada.
6. Publicar en producción: `cf.cmd deploy --dry-run` y luego `cf.cmd deploy`.
7. **Seguridad recomendada (gratis hasta 50 usuarios):** configurar **Cloudflare Zero Trust → Access → Applications** sobre el subdominio `registro-noc.<tu-subdominio>.workers.dev` con política Allow por lista de correos del equipo NOC, evitando acceso público no autorizado.
8. **Monitoreo de cuota gratuita:** revisar métricas de Workers (100k req/día) y D1 en el panel de Cloudflare y cómo ajustar `POLL_INTERVAL_MS` en `js/config.js` (ej. de 8s a 15s) si crece el número de analistas simultáneos.
