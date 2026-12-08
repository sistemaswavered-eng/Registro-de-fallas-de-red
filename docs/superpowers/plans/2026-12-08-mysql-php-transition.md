# Transición de Google Spreadsheet a MySQL (PHP 8.2 + PDO) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminar por completo la integración con Google Sheets / Google Apps Script / Drive y migrar la aplicación NOC WAVE · Registro de Fallas a una API REST en PHP 8.2 (PDO + MySQL/MariaDB) lista para XAMPP/Apache, operando directamente sobre las 4 tablas intactas de `database/registros_noc.sql` y preparada para activar mejoras opcionales mediante migración SQL.

**Architecture:** Un backend ligero en PHP 8.2 sin dependencias externas (`api/`) expone endpoints JSON (`/api/health`, `/api/catalogs`, `/api/stats`, `/api/next-id`, `/api/registros`, `/api/cierres`) sobre PDO/MySQL con transacciones InnoDB, bloqueo atómico `GET_LOCK`, consultas preparadas, sincronización incremental por `since_id` y autodetección de esquema (`SchemaInspector`). El frontend estático (`index.html`, `js/`) consume la API desde el mismo origen por defecto (`api`, compatible con raíz o subcarpeta en XAMPP) y permite configurar una URL base remota (CORS) para despliegues separados como Cloudflare Workers.

**Tech Stack:** PHP 8.2 (`pdo_mysql`), MySQL / MariaDB 10.4 (XAMPP/Apache `.htaccess`), HTML/CSS/ES Modules nativos, Node.js (`node --test`).

**Spec:** Requerimientos del usuario y esquema base en `database/registros_noc.sql` (`registros_noc`: `analistas`, `equipo_hub_olt`, `tipos_de_fallas`, `registros`).

## Global Constraints

- Mantener intactas las 4 tablas y 406 registros base de `database/registros_noc.sql`; las columnas/tablas adicionales (`created_at`, `acciones`, `fecha_accion`, `client_uid`, `cierres_jornada`, `correlativo_secuencia`) viven en migraciones SQL opcionales preparadas (`database/migrations/`) y la API debe funcionar sin errores tanto antes como después de aplicarlas.
- Eliminar por completo todo lo referente a Google Spreadsheet, Google Apps Script (`apps-script/Code.gs`, `tests/apps-script.test.js`) y referencias a Drive/Spreadsheet en frontend y tests.
- Cero dependencias externas obligatorias: PHP 8.2 estándar de XAMPP (`PDO`, `pdo_mysql`, `json`) y Node.js nativo (`node --test`) en frontend.
- Seguridad obligatoria en PHP: solo sentencias preparadas (`PDO::ATTR_EMULATE_PREPARES => false`), bloqueo de acceso web a `api/src/`, `api/config*.php`, `database/`, `tests/`, `scripts/` y `docs/`, sin exponer credenciales ni stack traces en respuestas JSON.
- Compatibilidad dual de despliegue: URL base relativa `api` por defecto (funciona en `http://localhost/` y en `http://localhost/<carpeta>/` en XAMPP) y configurable vía UI para frontends externos (ej. Cloudflare Workers con CORS).
- Windows PowerShell: usar `node` o `npm.cmd` (no `npm`) para evitar bloqueo de `npm.ps1`; para PHP en XAMPP usar `C:\xampp\php\php.exe` si `php` no está en `PATH`.
- Preservar `scripts/build-dist.mjs` limpio: `dist/` solo contiene activos públicos estáticos (`index.html`, `css/`, `js/`, `_headers`), nunca `api/`, `database/` ni `.htaccess`.

## Review Focus

- Esquema intacto sin columnas `created_at`/`acciones`/`client_uid` ni tabla `cierres_jornada` provoca errores SQL si las consultas asumen que existen -> `SchemaInspector` inspecciona `INFORMATION_SCHEMA` y adapta `SELECT`/`INSERT` y `CierreRepository` devuelve HTTP `501` (`MIGRATION_REQUIRED`) sin romper la app (verificado en Tasks 2, 3 y 4).
- Despliegue en subcarpeta de XAMPP (`http://localhost/registro-fallas/`) rompe rutas absolutas `/api/...` -> `DEFAULT_API_BASE = 'api'` y `buildApiUrl` soportan base relativa, absoluta y remota con/sin barra final (verificado en Task 5).
- Registros históricos con `analista_id = NULL` o `tipo_falla_id = NULL` (ej. filas 402, 404, 405, 406) desaparecen si se usa `INNER JOIN` -> `RegistroRepository::list` usa `LEFT JOIN` y serializa `NULL` sin omitir filas (verificado en Task 3).
- Selección múltiple de OLTs (`OLT A / OLT B`), diferencias de acentos en nombres de analistas (`Andres Rodriguez` vs `Andrés Rodríguez`) o límites `VARCHAR(150)` / `VARCHAR(100)` fallan FK o truncan datos -> `CatalogRepository` resuelve nombres sin sensibilidad a acentos, mapea `S/A` a `NULL`, auto-registra equipos combinados con `INSERT IGNORE` y valida longitudes devolviendo HTTP `400` claro (verificado en Task 3).
- Ediciones o borrados externos desde phpMyAdmin no se reflejan si el polling solo consulta `since_id`, y caché heredado de Spreadsheet en `localStorage` contamina la vista -> la respuesta de `GET /registros` incluye `totalCount` y `maxId` para disparar resync completo ante discrepancias, y `migrateDatabaseStorage` limpia `nocMovil_feed`, `nocMovil_atomic` y `nocMovil_rows` (verificado en Tasks 5 y 6).

---

### Task 1: Activos SQL, Migraciones Opcionales y Configuración Apache/Git

**Files:**
- Verify: `database/registros_noc.sql` (volcado base verbatim proporcionado por el usuario)
- Create: `database/migrations/001_enhancements.sql`
- Create: `database/migrations/002_seed_extra_catalogs.sql`
- Create: `.htaccess`
- Create: `.gitignore`
- Create: `api/.htaccess`
- Create: `api/config.example.php`

**Interfaces:**
- Produces:
  - `database/registros_noc.sql`: esquema intacto (`analistas`, `equipo_hub_olt`, `tipos_de_fallas`, `registros` + 406 filas).
  - `database/migrations/001_enhancements.sql`: migración aditiva opcional (`registros.acciones`, `registros.fecha_accion`, `registros.created_at`, `registros.client_uid` + `UNIQUE`, `registros.coordenadas TEXT`, índices en `id_evento` y `(fecha_inicio, estado)`, tablas `cierres_jornada` y `correlativo_secuencia` inicializada desde `MAX(id_evento)`).
  - `database/migrations/002_seed_extra_catalogs.sql`: `INSERT IGNORE INTO equipo_hub_olt (descripcion)` con equipos adicionales del listado previo de `OLT_GROUPS` ausentes en las 33 filas base.
  - `api/config.example.php`: plantilla de configuración local que retorna array con `db_host`, `db_port`, `db_name`, `db_user`, `db_pass`, `db_charset`, `timezone`, `cors_allowed_origins`.

- [ ] **Step 1: Verificar integridad de `database/registros_noc.sql`**
  Confirmar que existen las 4 tablas (`analistas`, `equipo_hub_olt`, `tipos_de_fallas`, `registros`) y la fila `406` (`EV-F-0000279`).

- [ ] **Step 2: Crear `database/migrations/001_enhancements.sql`**
  Incluir en transacción/sentencias ordenadas para MariaDB 10.4 / MySQL 8:
  - `ALTER TABLE registros` agregando `fecha_accion DATE DEFAULT NULL AFTER hora_accion`, `acciones TEXT DEFAULT NULL AFTER observacion`, `created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`, `client_uid VARCHAR(64) DEFAULT NULL`, ampliando `coordenadas TEXT DEFAULT NULL`, añadiendo `UNIQUE KEY uq_registros_client_uid (client_uid)`, `KEY idx_registros_id_evento (id_evento)`, `KEY idx_registros_fecha_estado (fecha_inicio, estado)`.
  - `CREATE TABLE IF NOT EXISTS cierres_jornada` (`id INT AUTO_INCREMENT PRIMARY KEY`, `turno VARCHAR(30) NOT NULL`, `fecha VARCHAR(20) NOT NULL`, `hora VARCHAR(20) NOT NULL`, `analista_id INT DEFAULT NULL`, `analista_nombre VARCHAR(100) DEFAULT NULL`, `mensaje_completo LONGTEXT NOT NULL`, `created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`, FK `analista_id -> analistas(id) ON DELETE SET NULL ON UPDATE CASCADE`).
  - `CREATE TABLE IF NOT EXISTS correlativo_secuencia` (`id TINYINT PRIMARY KEY`, `last_corr INT NOT NULL`) + `INSERT INTO correlativo_secuencia (id, last_corr)` calculado desde `COALESCE(MAX(CAST(SUBSTRING_INDEX(id_evento, '-', -1) AS UNSIGNED)), 0)` en `registros` con `ON DUPLICATE KEY UPDATE`.

- [ ] **Step 3: Crear `database/migrations/002_seed_extra_catalogs.sql`**
  `INSERT IGNORE INTO equipo_hub_olt (descripcion) VALUES ...` con los equipos de `OLT_GROUPS` que no estén en las 33 filas base (`HUB-ATAMO-ARISMENDI`, `267 - OLT-HUAWEI-MARIÑO-BLUESKY-II(Wave)`, `271 - OLT-HUAWEI-CARUPANO-II Wave`, `OLT4-Z2-VENETUR`, `OLT6-ZONA1`, `OLT1-N5BDPZ-ZONA3`, `OLT2-R3-ZONA1`, `OLT2-R2-ZONA1-MGTA`, `OLT4-N4BDR-ZONA3`, `Hub VSol - La Isleta`, `Nodo Garden`, `Nodo La sierra`, `Nodo Las Guevaras`, `Nodo Venetur`, `Nodo Las Olas`, `Nodo Lomas del Encanto`, `Nodo Alaqua`).

- [ ] **Step 4: Crear `.htaccess`, `api/.htaccess`, `.gitignore` y `api/config.example.php`**
  - `.htaccess` en raíz: `Options -Indexes` y `RewriteRule` devolviendo `403` para `^(database|tests|scripts|docs|api/src|\.git)/` y `(package\.json|cloudflare\.config\.ts|\.env|api/config.*\.php)$`.
  - `api/.htaccess`: reescribe cualquier ruta no física dentro de `api/` hacia `index.php` (`RewriteRule ^ index.php [QSA,L]`), preservando `OPTIONS` y bloqueando `src/` y `config*.php`.
  - `.gitignore`: ignorar `api/config.local.php`, `.env`, `dist/`, `.cloudflare/`, `node_modules/`.
  - `api/config.example.php`: defaults documentados para XAMPP (`127.0.0.1`, `3306`, `registros_noc`, `root`, `''`, `utf8mb4`, `America/Caracas`, `['*']`).

- [ ] **Step 5: Verificar archivos creados y commit**
  Run: `git status --short`
  Expected: archivos nuevos listados sin archivos de secretos locales.
  ```bash
  git add .gitignore .htaccess database/ api/.htaccess api/config.example.php
  git commit -m "chore: add base MySQL dump, optional migrations, and Apache config"
  ```

---

### Task 2: Infraestructura Core PHP 8.2 y `RecordMapper` (con tests PHP)

**Files:**
- Create: `api/src/Config.php`
- Create: `api/src/Database.php`
- Create: `api/src/HttpException.php`
- Create: `api/src/SchemaInspector.php`
- Create: `api/src/RecordMapper.php`
- Create: `tests/php/run.php`
- Create: `tests/php/RecordMapperTest.php`

**Interfaces:**
- Produces:
  - `Config::load(?string $localConfigPath = null): array`
  - `Database::createPdo(array $config): PDO`
  - `class HttpException extends RuntimeException { public function __construct(int $statusCode, string $message, ?string $errorCode = null, array $details = []); public function getStatusCode(): int; public function getErrorCode(): ?string; public function getDetails(): array; }`
  - `SchemaInspector::inspect(PDO $pdo): array` -> `['hasAcciones' => bool, 'hasFechaAccion' => bool, 'hasCreatedAt' => bool, 'hasClientUid' => bool, 'hasCierresTable' => bool, 'hasCorrelativoSeq' => bool, 'coordenadasMaxLength' => ?int, 'equipoDescMaxLength' => ?int]`
  - `RecordMapper::extractCorrelativo(?string $idEvento): int`
  - `RecordMapper::padCorrelativo(int $num): string`
  - `RecordMapper::formatEventId(string $estado, int $corr): string`
  - `RecordMapper::normalizeTime(?string $time): string`
  - `RecordMapper::parseDurationMinutes(?string $text): ?int`
  - `RecordMapper::deriveTimestamp(array $row, string $timezone = 'America/Caracas'): string`
  - `RecordMapper::mapRowToFrontend(array $row, string $timezone = 'America/Caracas'): array`

- [ ] **Step 1: Escribir tests fallidos `tests/php/RecordMapperTest.php` y runner `tests/php/run.php`**
  Casos obligatorios en `RecordMapperTest.php`:
  - `extractCorrelativo('EV-F-0000279') === 279`, `formatEventId('INICIO', 280) === 'EV-I-0000280'`, `formatEventId('FINALIZACION', 280) === 'EV-F-0000280'`, `formatEventId('ACTUALIZACION', 280) === 'EV-A-0000280'`.
  - `normalizeTime('09:19:00') === '09:19'`, `normalizeTime(null) === ''`.
  - `parseDurationMinutes`: `'20 minutos' => 20`, `'1 día 2 horas 11 minutos' => 1571`, `'48 h 30 min' => 2910`, `'6 hora(s) 50 minuto(s)' => 410`, `'Error: Fecha final menor a la inicial' => null`.
  - `deriveTimestamp`:
    - Si `created_at` está presente (`'2026-12-08 14:30:00'`), retorna ISO-8601 correspondiente.
    - Sin `created_at` en `INICIO` (`fecha_inicio='2026-12-08'`, `hora_inicio='08:00:00'`), retorna ISO de `2026-12-08 08:00:00`.
    - Sin `created_at` en `FINALIZACION` multi-día (`fecha_inicio='2026-12-05'`, `hora_inicio='08:00:00'`, `hora_accion='08:30:00'`, `tiempo_afectacion='48 h 30 min'`), deriva `2026-12-07T08:30:00...`.
    - Sin `created_at` con cruce de medianoche sin duración parseable (`hora_inicio='23:47:00'`, `hora_accion='01:24:00'`), suma 1 día.
  - `mapRowToFrontend`: incluye `dbId` entero, mapea `usuarios = 0` como `0` y `usuarios = null` como `''`, omite la clave `origen`, y soporta `analista_nombre = null` y `tipo_falla_desc = null` devolviendo `''`.

- [ ] **Step 2: Ejecutar runner PHP y confirmar fallo inicial (RED)**
  Run: `php tests/php/run.php` (o `C:\xampp\php\php.exe tests/php/run.php`)
  Expected: FAIL por archivos `api/src/*.php` aún no creados.

- [ ] **Step 3: Implementar `Config.php`, `Database.php`, `HttpException.php`, `SchemaInspector.php`, `RecordMapper.php`**
  - `Config::load`: precedencia env (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `APP_TIMEZONE`, `CORS_ALLOWED_ORIGINS`) -> `api/config.local.php` -> defaults XAMPP (`127.0.0.1`, `3306`, `registros_noc`, `root`, `''`, `utf8mb4`, `America/Caracas`, `['*']`).
  - `Database::createPdo`: DSN `mysql:host=...;port=...;dbname=...;charset=utf8mb4`, opciones `ERRMODE_EXCEPTION`, `DEFAULT_FETCH_MODE => FETCH_ASSOC`, `EMULATE_PREPARES => false`.
  - `SchemaInspector::inspect`: dos consultas preparadas contra `INFORMATION_SCHEMA.COLUMNS` (para `registros` y `equipo_hub_olt`) e `INFORMATION_SCHEMA.TABLES` (para `cierres_jornada` y `correlativo_secuencia`) usando `TABLE_SCHEMA = DATABASE()`.
  - `RecordMapper`: implementar funciones puras según las firmas de `Interfaces` sin mutar entradas.

- [ ] **Step 4: Verificar sintaxis y tests PHP (GREEN)**
  Run: `php -l api/src/Config.php` (y demás archivos en `api/src/`) y `php tests/php/run.php`
  Expected: `No syntax errors detected` y todos los tests de `RecordMapperTest` en PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add api/src/Config.php api/src/Database.php api/src/HttpException.php api/src/SchemaInspector.php api/src/RecordMapper.php tests/php/
  git commit -m "feat(api): add PHP 8.2 core database, schema inspector, and record mapper"
  ```

---

### Task 3: Repositorios MySQL (`CatalogRepository`, `RegistroRepository`, `CierreRepository`)

**Files:**
- Create: `api/src/CatalogRepository.php`
- Create: `api/src/RegistroRepository.php`
- Create: `api/src/CierreRepository.php`
- Create: `tests/php/RepositoriesTest.php`
- Modify: `tests/php/run.php`

**Interfaces:**
- Consumes: `HttpException`, `RecordMapper`, `SchemaInspector` output array.
- Produces:
  - `CatalogRepository::normalizeLabel(string $value): string`
  - `CatalogRepository::getAll(PDO $pdo): array` -> `['analistas' => [...], 'tiposFalla' => [...], 'equipos' => [...]]`
  - `CatalogRepository::resolveAnalistaId(PDO $pdo, mixed $id, ?string $nombre): ?int`
  - `CatalogRepository::resolveTipoFallaId(PDO $pdo, mixed $id, ?string $descripcion): ?int`
  - `CatalogRepository::resolveOrCreateEquipoId(PDO $pdo, mixed $id, ?string $descripcion, ?int $maxLength = 150): ?int`
  - `RegistroRepository::list(PDO $pdo, array $filters, array $capabilities, string $timezone): array` -> `['data' => array, 'maxId' => int, 'totalCount' => int]`
  - `RegistroRepository::findByCorrelativo(PDO $pdo, string $corr, array $capabilities, string $timezone): array`
  - `RegistroRepository::allocateNextCorrelativo(PDO $pdo, array $capabilities): array` -> `['corr' => string, 'id' => string]`
  - `RegistroRepository::create(PDO $pdo, array $input, array $capabilities, string $timezone): array` -> `['data' => array, 'id' => string, 'corr' => string, 'reassigned' => bool, 'deduplicated' => bool]`
  - `RegistroRepository::getStats(PDO $pdo): array` -> `['total' => int, 'active' => int, 'inicio' => int, 'actualizacion' => int, 'finalizacion' => int, 'totalRows' => int, 'maxId' => int]`
  - `CierreRepository::list(PDO $pdo, array $capabilities, int $limit = 30): array`
  - `CierreRepository::create(PDO $pdo, array $input, array $capabilities): array`

- [ ] **Step 1: Escribir tests `tests/php/RepositoriesTest.php`**
  Probar con PDO SQLite en memoria (para lógica de resolución, `LEFT JOIN`, validaciones y estados) + bloque de integración real contra MySQL si `TEST_MYSQL_DSN` está definido:
  - `CatalogRepository::resolveAnalistaId`: coincide `'Andrés Rodríguez'` con `'Andres Rodriguez'` en BD (sin sensibilidad a acentos); `'S/A'` o `''` retorna `null`.
  - `CatalogRepository::resolveOrCreateEquipoId`: retorna ID existente si ya existe; inserta y retorna nuevo ID si es combinación `'OLT A / OLT B'`; lanza `HttpException(400)` si excede `$maxLength` (150).
  - `RegistroRepository::list`: usa `LEFT JOIN` para no descartar filas con `analista_id = NULL` o `tipo_falla_id = NULL`; soporta filtro `since_id` devolviendo solo `id > since_id` junto con `totalCount` y `maxId` globales; soporta filtros `estado` y `q`.
  - `RegistroRepository::create`:
    - Valida campos requeridos (`estado`, `fecha`, `hora`, `tipoFalla`, `olt`, `observacion`) lanzando `HttpException(400)`.
    - Rechaza `coordenadas` > `coordenadasMaxLength` (100 en esquema intacto) con `HttpException(400)`.
    - Asigna correlativo atómico consecutivo (`max + 1`) cuando `estado = 'INICIO'` y no hay ID (o reasigna si el correlativo ya existe).
    - Rechaza `FINALIZACION` duplicada sobre un evento ya finalizado con `HttpException(409)`.
    - Cuando `hasAcciones = false` y `acciones` no está vacío, preserva el texto adjuntándolo a `observacion` (`\n\nAcciones implementadas: ...`) sin perder datos.
    - Cuando `hasAcciones = true` / `hasCreatedAt = true` / `hasClientUid = true`, persiste en las columnas dedicadas y deduplica por `client_uid`.
  - `CierreRepository`: con `hasCierresTable = false`, `create` lanza `HttpException(501, ..., 'MIGRATION_REQUIRED')` y `list` devuelve `['data' => [], 'migrationRequired' => true]`; con `hasCierresTable = true`, inserta y lista correctamente.

- [ ] **Step 2: Ejecutar tests y confirmar RED**
  Run: `php tests/php/run.php`
  Expected: FAIL por repositorios no definidos.

- [ ] **Step 3: Implementar `CatalogRepository.php`, `RegistroRepository.php` y `CierreRepository.php`**
  - En `RegistroRepository`: usar `SELECT GET_LOCK('registros_noc_corr', 10)` y `DO RELEASE_LOCK('registros_noc_corr')` en `finally` cuando el driver PDO es `mysql`, envolviendo el alta en `beginTransaction()` / `commit()` / `rollBack()`.
  - En `RegistroRepository::list`: consultar siempre `SELECT COUNT(*) AS total_count, COALESCE(MAX(id), 0) AS max_id FROM registros` + `SELECT r.*, a.nombre AS analista_nombre, tf.descripcion AS tipo_falla_desc, e.descripcion AS equipo_desc FROM registros r LEFT JOIN analistas a ON a.id = r.analista_id LEFT JOIN tipos_de_fallas tf ON tf.id = r.tipo_falla_id LEFT JOIN equipo_hub_olt e ON e.id = r.equipo_id ... ORDER BY r.id ASC`.
  - En `RegistroRepository::create`: validar `usuarios` (vacío/`null` -> `null`, entero >= 0 -> `int`, otro -> `HttpException(400)`), validar `estado` en `['INICIO', 'ACTUALIZACION', 'FINALIZACION']`, escribir `origen = NULL`.

- [ ] **Step 4: Ejecutar sintaxis y tests PHP (GREEN)**
  Run: `php tests/php/run.php`
  Expected: PASS en `RecordMapperTest` y `RepositoriesTest`.

- [ ] **Step 5: Commit**
  ```bash
  git add api/src/CatalogRepository.php api/src/RegistroRepository.php api/src/CierreRepository.php tests/php/
  git commit -m "feat(api): add MySQL repositories with atomic correlativos and schema detection"
  ```

---

### Task 4: Router HTTP REST, CORS y Entry Point (`api/src/Router.php`, `api/index.php`)

**Files:**
- Create: `api/src/Router.php`
- Create: `api/index.php`
- Create: `tests/php/RouterTest.php`
- Modify: `tests/php/run.php`

**Interfaces:**
- Consumes: `Config`, `Database`, `SchemaInspector`, `CatalogRepository`, `RegistroRepository`, `CierreRepository`, `HttpException`.
- Produces:
  - `Router::resolveCorsOrigin(?string $requestOrigin, array $allowedOrigins): ?string`
  - `Router::normalizePath(string $requestUri, string $scriptName): string` (normaliza tanto `/api/registros` como `/carpeta-xampp/api/registros` a `/registros`)
  - `Router::dispatch(string $method, string $path, array $query, ?array $body, PDO $pdo, array $config): array` -> `['status' => int, 'body' => array]`
  - Endpoints HTTP en `api/index.php`:
    - `GET /health` -> `200 { ok: true, database: 'connected', capabilities: {...} }`
    - `GET /catalogs` -> `200 { ok: true, data: { analistas, tiposFalla, equipos } }`
    - `GET /stats` -> `200 { ok: true, data: {...} }`
    - `GET /next-id` -> `200 { ok: true, corr, id }`
    - `GET /registros` -> `200 { ok: true, data: [...], maxId, totalCount }`
    - `GET /registros/{corr}` -> `200 { ok: true, data: [...] }` o `404`
    - `POST /registros` -> `201 { ok: true, data: {...}, id, corr, reassigned, deduplicated }` (o `200` si `deduplicated: true`, `400`/`409` en error)
    - `GET /cierres` -> `200 { ok: true, data: [...], migrationRequired: bool }`
    - `POST /cierres` -> `201 { ok: true, id, persisted: true }` o `501 { ok: false, code: 'MIGRATION_REQUIRED', error: '...' }`

- [ ] **Step 1: Escribir tests `tests/php/RouterTest.php`**
  Probar:
  - `normalizePath('/api/registros?since_id=10', '/api/index.php') === '/registros'`.
  - `normalizePath('/Registro_de_fallas_de_red-main/api/catalogs', '/Registro_de_fallas_de_red-main/api/index.php') === '/catalogs'`.
  - `resolveCorsOrigin` permite `'*'` o coincide con orígenes configurados y bloquea orígenes no listados.
  - `dispatch` retorna `200` en `/health`, `/catalogs`, `/registros`, `201` en `POST /registros`, `400` ante JSON inválido o campos faltantes, `404` en ruta inexistente, `405` en método no soportado (`DELETE /registros`), `501` en `POST /cierres` sin tabla `cierres_jornada`.

- [ ] **Step 2: Ejecutar tests PHP y confirmar RED**
  Run: `php tests/php/run.php`
  Expected: FAIL por `Router` no definido.

- [ ] **Step 3: Implementar `api/src/Router.php` y `api/index.php`**
  - `api/index.php`: establece `Content-Type: application/json; charset=utf-8`, headers CORS (`Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type`), responde `204` inmediato a `OPTIONS`, parsea cuerpo JSON (`php://input`), captura `HttpException` y cualquier `Throwable` devolviendo JSON uniforme `{ ok: false, error, code }` sin exponer credenciales ni stack traces.

- [ ] **Step 4: Ejecutar sintaxis y tests PHP (GREEN)**
  Run: `php -l api/index.php` y `php -l api/src/Router.php` y `php tests/php/run.php`
  Expected: Todos los tests PHP en PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add api/index.php api/src/Router.php tests/php/
  git commit -m "feat(api): add REST router, CORS support, and JSON entry point"
  ```

---

### Task 5: Eliminar Google Apps Script y Migrar `config.js`, `storage.js` y `api.js`

**Files:**
- Delete: `apps-script/Code.gs`
- Delete: `tests/apps-script.test.js`
- Modify: `js/config.js`
- Modify: `js/version.js`
- Modify: `js/services/storage.js`
- Modify: `js/services/api.js`
- Modify: `tests/storage.test.js`
- Modify: `tests/api.test.js`

**Interfaces:**
- Produces:
  - `js/config.js`: `APP_VERSION = '43'`, `STORAGE_KEY = 'nocMovil'`, `DB_SCHEMA_ID = 'mysql_registros_noc_v1'`, `DEFAULT_API_BASE = 'api'`, `MAIL_TO`, `POLL_INTERVAL_MS`, `MAX_INBOX_ITEMS`, `INITIAL_CLOSED_GROUPS`, `CLOSED_GROUPS_STEP`, `NEW_CARD_HIGHLIGHT_MS`, `OLT_GROUPS` (solo fallback/referencia de agrupación), eliminando `SPREADSHEET_ID`, `LEGACY_DEFAULT_FEEDS`, `DEFAULT_FEED`.
  - `js/services/storage.js`: `migrateDatabaseStorage(storage)`, `loadApiBaseUrl(storage)`, `saveApiBaseUrl(url, storage)`, `loadCatalogs(storage)`, `saveCatalogs(catalogs, storage)`, `loadRows()`, `saveRows(rows)`, `loadInbox()`, `saveInbox(items)`, `loadCollapsedGroups()`, `saveCollapsedGroups(groups)`, `loadTheme(storage)`, `saveTheme(theme, storage)`.
  - `js/services/api.js`:
    - `buildApiUrl(apiBase, endpointPath, params = {}) -> string`
    - `fetchHealth(apiBase, fetchImpl) -> Promise<{ ok, database, capabilities }>`
    - `fetchCatalogs(apiBase, fetchImpl) -> Promise<{ analistas, tiposFalla, equipos }>`
    - `fetchRegistros(apiBase, { sinceId, estado, q, limit } = {}, fetchImpl) -> Promise<{ data, maxId, totalCount }>`
    - `createRegistro(apiBase, payload, fetchImpl) -> Promise<{ ok, data, id, corr, reassigned, deduplicated }>`
    - `saveCierreJornada(apiBase, payload, fetchImpl) -> Promise<{ ok, persisted, id, code?, message? }>`
    - `fetchCierres(apiBase, fetchImpl) -> Promise<{ data, migrationRequired }>`

- [ ] **Step 1: Eliminar `apps-script/Code.gs` y `tests/apps-script.test.js` y actualizar tests `tests/storage.test.js` y `tests/api.test.js`**
  - En `tests/storage.test.js`:
    - Probar que `migrateDatabaseStorage` elimina `nocMovil_feed`, `nocMovil_atomic`, limpia `nocMovil_rows` a `'[]'` y establece `nocMovil_db_id = DB_SCHEMA_ID` al migrar desde Spreadsheet; es idempotente cuando ya coincide; preserva `nocMovil_api_base` personalizado si ya existe.
    - Probar `loadApiBaseUrl`/`saveApiBaseUrl` (default `'api'`) y `loadCatalogs`/`saveCatalogs`.
    - Mantener todos los tests existentes de `loadTheme`/`saveTheme`.
  - En `tests/api.test.js`:
    - Probar `buildApiUrl` con `'api'`, `'/api'`, `'https://noc.example.com/api/'` y query params (`since_id`, `t`).
    - Probar `fetchCatalogs`, `fetchRegistros` (full y `since_id`), `createRegistro` (`POST` JSON con `Content-Type: application/json`, retornando `data` + `id` + `corr`; y lanzando error con `status`/`code` del servidor ante HTTP `400`/`409`/`500` sin fallback `no-cors`).
    - Probar `saveCierreJornada` manejando `201` (`persisted: true`) y `501` (`code: 'MIGRATION_REQUIRED'`, `persisted: false`).

- [ ] **Step 2: Ejecutar `node --test` y confirmar RED**
  Run: `node --test tests/storage.test.js tests/api.test.js`
  Expected: FAIL por exports nuevos ausentes.

- [ ] **Step 3: Actualizar `js/config.js`, `js/version.js`, `js/services/storage.js` y `js/services/api.js`**
  - En `js/version.js`: actualizar `VERSION = '43'`.
  - En `js/services/storage.js`: eliminar `loadFeedUrl`/`saveFeedUrl`/`loadAtomicUrl`/`saveAtomicUrl`; en `migrateDatabaseStorage` usar `removeItem` para `nocMovil_feed` y `nocMovil_atomic` si existen.
  - En `js/services/api.js`: cliente REST JSON limpio con `cache: 'no-store'`, `Accept: application/json`, `Content-Type: application/json` en `POST`, y clase/objeto de error estructurado (`status`, `code`, `message`).

- [ ] **Step 4: Ejecutar `node --test tests/storage.test.js tests/api.test.js` y confirmar GREEN**
  Run: `node --test tests/storage.test.js tests/api.test.js`
  Expected: Todos los tests de storage y api en PASS.

- [ ] **Step 5: Commit**
  ```bash
  git rm apps-script/Code.gs tests/apps-script.test.js
  git add js/config.js js/version.js js/services/storage.js js/services/api.js tests/storage.test.js tests/api.test.js
  git commit -m "feat(frontend): replace Google Apps Script client with MySQL REST API client"
  ```

---

### Task 6: Actualizar Dominio (`records.js`, `olt.js`) y Estado (`store.js`) para MySQL

**Files:**
- Modify: `js/domain/records.js`
- Modify: `js/domain/olt.js`
- Modify: `js/state/store.js`
- Modify: `tests/records.test.js`
- Modify: `tests/olt.test.js`

**Interfaces:**
- Consumes: `js/config.js`, `js/services/storage.js`.
- Produces:
  - `recordKey(record)` en `js/domain/records.js`: retorna `db:${record.dbId}` si `dbId` es numérico positivo; de lo contrario `${record.id}|${record.timestamp}` (retrocompatible con tests existentes).
  - `normalizeRecord(raw)`: incluye `dbId` (`number | null`), `analistaId` (`number | null`), `tipoFallaId` (`number | null`), `equipoId` (`number | null`) manteniendo todas las propiedades actuales y omitiendo `origen`.
  - `consolidateEvents(rows)`: ordena el historial de cada evento por `dbId` ascendente cuando ambos registros tienen `dbId` (orden autoritativo de MySQL), con fallback a `timestamp`.
  - `classifyEquipmentGroup(name)` y `groupEquipments(equipos, fallbackGroups)` en `js/domain/olt.js`: clasifica dinámicamente los equipos de `equipo_hub_olt` en `HUBS`, `OLT HUAWEI`, `OLT ZONAS`, `HUB VSOL`, `SERVICIOS DE ANTENA` u `OTROS`.
  - `js/state/store.js`: reemplaza `feedUrl`/`atomicUrl` por `apiBaseUrl`, añade `catalogs`, `capabilities`, `lastDbId`, `setApiBaseUrl(url)`, `setCatalogs(catalogs)`, `applyIncrementalRows({ data, maxId, totalCount })` -> `{ nuevas, changed, needsFullResync }`.

- [ ] **Step 1: Agregar tests en `tests/records.test.js` y `tests/olt.test.js`**
  - En `tests/records.test.js`:
    - `recordKey` usa `db:406` cuando `dbId: 406` y mantiene `EV-I-0000001|t1` cuando no hay `dbId`.
    - `consolidateEvents` respeta el orden por `dbId` incluso si dos filas comparten el mismo `timestamp` (caso filas 388/389 del dump).
    - `normalizeRecord` conserva `dbId`, `analistaId`, `tipoFallaId`, `equipoId` y sigue omitiendo `origen`.
  - En `tests/olt.test.js`:
    - `classifyEquipmentGroup` clasifica `'HUB-ATAMO-CORPOELEC' => 'HUBS'`, `'202 - OLT-HUAWEI-CARUPANO(Wavered)' => 'OLT HUAWEI'`, `'OLT2-N5BDPZ-ZONA3' => 'OLT ZONAS'`, `'Hub VSol - Boca de Pozo' => 'HUB VSOL'`, `'Nodo Riomar' => 'SERVICIOS DE ANTENA'`, `'Equipo Nuevo X' => 'OTROS'`.
    - `groupEquipments` agrupa registros del catálogo MySQL sin duplicados y respeta fallback cuando el catálogo está vacío.

- [ ] **Step 2: Ejecutar `node --test tests/records.test.js tests/olt.test.js` y confirmar RED**
  Run: `node --test tests/records.test.js tests/olt.test.js`
  Expected: FAIL en los casos nuevos.

- [ ] **Step 3: Implementar cambios en `js/domain/records.js`, `js/domain/olt.js` y `js/state/store.js`**
  - En `store.js`: `applyIncrementalRows` calcula `needsFullResync = (maxId < store.lastDbId) || (data.length === 0 && totalCount !== store.rows.length)`; si llegan filas nuevas, las fusiona con `mergeRecords` y actualiza `store.lastDbId = Math.max(store.lastDbId, maxId)`.
  - `setApiBaseUrl(url)`: normaliza valor (vacío -> `DEFAULT_API_BASE`), limpia `rows`/`vistos`/`lastDbId` si cambió la base y persiste en `storage.js`.

- [ ] **Step 4: Ejecutar `node --test` y confirmar GREEN**
  Run: `node --test tests/records.test.js tests/olt.test.js`
  Expected: PASS en todos los tests de dominio.

- [ ] **Step 5: Commit**
  ```bash
  git add js/domain/records.js js/domain/olt.js js/state/store.js tests/records.test.js tests/olt.test.js
  git commit -m "feat(domain): add MySQL dbId ordering, dynamic OLT grouping, and incremental store sync"
  ```

---

### Task 7: Actualizar Vistas UI e `index.html` a API MySQL y Catálogos Dinámicos

**Files:**
- Modify: `index.html`
- Modify: `js/ui/multiselect.js`
- Modify: `js/ui/registerView.js`
- Modify: `js/ui/sheetModal.js`
- Modify: `js/ui/cierreView.js`
- Modify: `js/main.js`

**Interfaces:**
- Consumes: `js/services/api.js`, `js/state/store.js`, `js/domain/olt.js`.
- Produces:
  - `populateCatalogSelects(catalogs)` en `js/ui/registerView.js`: rellena dinámicamente `#nAna`, `#sAna` (desde `catalogs.analistas` + opción `S/A`) y `#cat` (desde `catalogs.tiposFalla`) preservando la selección vigente del usuario.
  - `populateOlts(rows, equiposCatalog)` en `js/ui/multiselect.js`: usa `groupEquipments` con `store.catalogs.equipos` como fuente principal y `rows` como complemento.

- [ ] **Step 1: Actualizar `index.html`**
  - Actualizar `?v=42` -> `?v=43` en CSS y `js/main.js`.
  - Renombrar símbolo SVG `#icon-file-spreadsheet` -> `#icon-file-table` (y su `<use>` en `#btnExportCsv`).
  - Reemplazar bloque `<details>` en `#pNew`:
    - Título: `Configuración de conexión API MySQL`.
    - Texto de ayuda: `URL base de la API REST (por defecto "api" en el mismo servidor XAMPP, o URL completa si el frontend está en otro dominio):`.
    - Input `#cfgApiBase` (`placeholder="api"`), eliminar `#cfgFeed` y `#cfgAtomic`.
    - Botón `#btnGuardarCfg` (`Guardar conexión`).
  - En `#pCierre`: cambiar texto de `#btnGuardarCierre` de `Generar y guardar en Drive` a `Guardar cierre en MySQL`.
  - Mantener opciones iniciales mínimas en `#nAna`, `#sAna`, `#cat` para carga inicial limpia que luego hidrata `populateCatalogSelects`.

- [ ] **Step 2: Actualizar `js/ui/multiselect.js`**
  - Actualizar `populateOlts(rows = [], catalogEquipos = [])` para usar `groupEquipments` con los nombres de `catalogEquipos` (fallback a `OLT_GROUPS` si está vacío) + extras de `rows` que no estén en el catálogo.

- [ ] **Step 3: Actualizar `js/ui/registerView.js` y `js/ui/sheetModal.js`**
  - En `registerView.js`:
    - Eliminar llamadas a `resolveNewEventId` y `fetchFeed` de Apps Script.
    - Al registrar (`handleRegister`): enviar `POST` mediante `createRegistro(store.apiBaseUrl, payload)` (con `id: ''` si es nuevo evento para que MySQL asigne atómicamente `EV-I-0000XXX` o `EV-F-0000XXX`, o `formatEventId(est, corr)` si es evento existente, y `clientUid: crypto.randomUUID?.() || ...`).
    - Si el servidor devuelve error (`400`/`409`/`500`/red): mostrar el mensaje real del servidor en `showToast(..., 'alert-triangle')` y NO agregar registros fantasma al estado local.
    - Al recibir `201`: usar `response.data` (con `dbId` e `id` autoritativos), marcar propio, agregar al store y abrir modal de ticket.
    - Actualizar configuración (`#cfgApiBase`, `#btnGuardarCfg`) llamando a `setApiBaseUrl`.
  - En `sheetModal.js`:
    - Reemplazar `sendEventPayload` por `createRegistro(store.apiBaseUrl, payload)`.
    - Manejar `409 Conflict` (evento ya finalizado por otro analista) mostrando el mensaje del servidor y disparando recarga sin duplicar registro local.

- [ ] **Step 4: Actualizar `js/ui/cierreView.js` y `js/main.js`**
  - En `cierreView.js`: usar `saveCierreJornada(store.apiBaseUrl, ...)`; si `persisted: true` mostrar `'Reporte de cierre guardado en MySQL'`; si `code === 'MIGRATION_REQUIRED'` mostrar toast informativo indicando ejecutar `database/migrations/001_enhancements.sql`; en error de red mostrar `'No se pudo guardar el cierre en MySQL'`.
  - En `main.js`:
    - Al iniciar `bootstrap()`: cargar catálogos (`loadAndApplyCatalogs()` llamando a `fetchCatalogs(store.apiBaseUrl)` con fallback a caché de `store.catalogs`) y sincronizar registros (`sync(true)`).
    - En `sync(full = false)`:
      - Si `full` o `store.lastDbId === 0`: llamar `fetchRegistros(store.apiBaseUrl)` y aplicar `applySyncedRows(res.data)` + actualizar `store.lastDbId = res.maxId`.
      - Si polling (`!full` y `store.lastDbId > 0`): llamar `fetchRegistros(store.apiBaseUrl, { sinceId: store.lastDbId })` y pasar a `applyIncrementalRows(res)`; si `needsFullResync` es `true`, re-llamar `sync(true)`.
    - Al cambiar `#cfgApiBase`: recargar catálogos + `sync(true)`.

- [ ] **Step 5: Verificar suite JS completa**
  Run: `node --test`
  Expected: Todos los tests JS en PASS.

- [ ] **Step 6: Commit**
  ```bash
  git add index.html js/main.js js/ui/multiselect.js js/ui/registerView.js js/ui/sheetModal.js js/ui/cierreView.js
  git commit -m "feat(ui): wire views and dynamic catalogs to MySQL REST API"
  ```

---

### Task 8: Empaquetado `dist/`, Limpieza Verificada y Guía de Despliegue XAMPP/MySQL

**Files:**
- Modify: `tests/build-dist.test.js`
- Create: `docs/MYSQL_SETUP.md`

**Interfaces:**
- Consumes: `scripts/build-dist.mjs`, todos los artefactos de Tasks 1–7.

- [ ] **Step 1: Agregar aserción en `tests/build-dist.test.js` verificando que `dist/` excluye `api/`, `database/`, `.htaccess`**
  Confirmar que `buildDist()` sigue empaquetando solo activos públicos estáticos para despliegues opcionales en Cloudflare Workers sin filtrar código PHP ni volcados SQL.

- [ ] **Step 2: Crear `docs/MYSQL_SETUP.md`**
  Documentar de forma concisa y accionable:
  1. Importación de `database/registros_noc.sql` en phpMyAdmin / CLI sobre la BD `registros_noc`.
  2. Colocación del proyecto en XAMPP (`C:\xampp\htdocs\<carpeta>`), habilitación de `mod_rewrite` y configuración opcional en `api/config.local.php`.
  3. Verificación rápida de endpoints (`GET api/health`, `GET api/catalogs`, `GET api/registros`).
  4. Cómo aplicar las migraciones opcionales (`database/migrations/001_enhancements.sql` y `002_seed_extra_catalogs.sql`) cuando se deseen `acciones`, `created_at`, `client_uid`, `cierres_jornada`, `correlativo_secuencia` y `coordenadas TEXT`.
  5. Cómo conectar un frontend alojado en Cloudflare Workers apuntando `#cfgApiBase` a la URL HTTPS pública del servidor PHP/MySQL y configurando `cors_allowed_origins`.

- [ ] **Step 3: Verificación integral de limpieza y pruebas**
  Run:
  - `node --test` -> Expected: 0 fallos.
  - `node scripts/build-dist.mjs` -> Expected: `Built dist/ with ... static asset files.` sin `api/` ni `database/`.
  - `php tests/php/run.php` (o `C:\xampp\php\php.exe tests/php/run.php`) -> Expected: 0 fallos y `php -l` limpio en todos los `.php`.
  - Búsqueda de remanentes Spreadsheet/Drive en código fuente (`index.html`, `js/`, `api/`, `tests/`, `scripts/`):
    `Select-String -Path "index.html","js\**\*.js","api\**\*.php","tests\*.js","scripts\*.mjs" -Pattern "spreadsheet|script\.google\.com|apps-script|en Drive|el Drive" -CaseSensitive:$false`
    Expected: 0 coincidencias.

- [ ] **Step 4: Commit final**
  ```bash
  git add tests/build-dist.test.js docs/MYSQL_SETUP.md
  git commit -m "docs: add XAMPP MySQL setup guide and verify clean Spreadsheet removal"
  ```
