<?php
declare(strict_types=1);

$srcDir = dirname(__DIR__, 2) . '/api/src';

require_once $srcDir . '/HttpException.php';
require_once $srcDir . '/Config.php';
require_once $srcDir . '/Database.php';
require_once $srcDir . '/SchemaInspector.php';
require_once $srcDir . '/RecordMapper.php';
require_once $srcDir . '/CatalogRepository.php';
require_once $srcDir . '/RegistroRepository.php';
require_once $srcDir . '/CierreJsonStore.php';
require_once $srcDir . '/CierreRepository.php';
require_once $srcDir . '/SaePlusClient.php';
require_once $srcDir . '/Router.php';

/**
 * Creates an in-memory SQLite PDO matching the 4-table base schema of database/registros_noc.sql.
 */
function routerTest_createBasePdo(): PDO
{
    $pdo = new PDO('sqlite::memory:', null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON');

    $pdo->exec(<<<'SQL'
CREATE TABLE analistas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    nivel TEXT DEFAULT NULL
);

CREATE TABLE equipo_hub_olt (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    descripcion TEXT NOT NULL UNIQUE
);

CREATE TABLE tipos_de_fallas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    descripcion TEXT NOT NULL
);

CREATE TABLE registros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_evento TEXT NOT NULL,
    estado TEXT NOT NULL CHECK (estado IN ('INICIO', 'ACTUALIZACION', 'FINALIZACION')),
    analista_id INTEGER DEFAULT NULL,
    fecha_inicio TEXT NOT NULL,
    hora_inicio TEXT NOT NULL,
    hora_accion TEXT DEFAULT NULL,
    tipo_falla_id INTEGER DEFAULT NULL,
    equipo_id INTEGER DEFAULT NULL,
    origen TEXT DEFAULT NULL,
    tarjeta TEXT DEFAULT NULL,
    pon TEXT DEFAULT NULL,
    caja_nap TEXT DEFAULT NULL,
    coordenadas TEXT DEFAULT NULL,
    usuarios INTEGER DEFAULT NULL,
    ticket TEXT DEFAULT NULL,
    tiempo_afectacion TEXT DEFAULT NULL,
    observacion TEXT DEFAULT NULL,
    FOREIGN KEY (analista_id) REFERENCES analistas(id) ON DELETE SET NULL ON UPDATE CASCADE,
    FOREIGN KEY (tipo_falla_id) REFERENCES tipos_de_fallas(id) ON DELETE SET NULL ON UPDATE CASCADE,
    FOREIGN KEY (equipo_id) REFERENCES equipo_hub_olt(id) ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO analistas (id, nombre, nivel) VALUES
    (2, 'Andres Rodriguez', '2'),
    (10, 'Valentina Noriega', '1');

INSERT INTO tipos_de_fallas (id, descripcion) VALUES
    (1, 'Afectación OLT'),
    (4, 'Falla eléctrica en el HUB'),
    (6, 'LOS Total-OLT');

INSERT INTO equipo_hub_olt (id, descripcion) VALUES
    (7, 'OLT1-N9-R1-ZONA3-MGTA'),
    (22, 'HUB-VISTA-HERMOSA-CORPOELEC');

INSERT INTO registros (
    id, id_evento, estado, analista_id, fecha_inicio, hora_inicio, hora_accion,
    tipo_falla_id, equipo_id, origen, tarjeta, pon, caja_nap, coordenadas,
    usuarios, ticket, tiempo_afectacion, observacion
) VALUES
    (1, 'EV-I-0000155', 'INICIO', 10, '2026-11-20', '16:36:00', NULL,
     4, 22, 'LEGACY', NULL, NULL, NULL, NULL,
     0, 'ST', NULL, 'Se presenta falla eléctrica en el HUB'),
    (2, 'EV-I-0000279', 'INICIO', 2, '2026-12-08', '08:00:00', NULL,
     1, 7, NULL, NULL, NULL, NULL, NULL,
     15, 'WM9001', NULL, 'Reinicio de OLT detectado'),
    (3, 'EV-F-0000279', 'FINALIZACION', 2, '2026-12-08', '08:00:00', '08:18:00',
     1, 7, NULL, NULL, NULL, NULL, NULL,
     15, 'WM9001', '18 min', 'Servicios operativos');
SQL);

    return $pdo;
}

/**
 * Creates an in-memory SQLite PDO matching base schema + 001_enhancements.sql migration.
 */
function routerTest_createEnhancedPdo(): PDO
{
    $pdo = routerTest_createBasePdo();

    $pdo->exec(<<<'SQL'
ALTER TABLE registros ADD COLUMN fecha_accion TEXT DEFAULT NULL;
ALTER TABLE registros ADD COLUMN acciones TEXT DEFAULT NULL;
ALTER TABLE registros ADD COLUMN created_at TEXT DEFAULT NULL;
ALTER TABLE registros ADD COLUMN client_uid TEXT DEFAULT NULL;
CREATE UNIQUE INDEX uq_registros_client_uid ON registros(client_uid);

CREATE TABLE cierres_jornada (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    turno TEXT NOT NULL,
    fecha TEXT NOT NULL,
    hora TEXT NOT NULL,
    analista_id INTEGER DEFAULT NULL,
    analista_nombre TEXT DEFAULT NULL,
    mensaje_completo TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (analista_id) REFERENCES analistas(id) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE correlativo_secuencia (
    id INTEGER PRIMARY KEY,
    last_corr INTEGER NOT NULL
);

INSERT INTO correlativo_secuencia (id, last_corr) VALUES (1, 279);
SQL);

    return $pdo;
}

/**
 * @return array<string, mixed>
 */
function routerTest_baseCapabilities(): array
{
    return [
        'hasAcciones' => false,
        'hasFechaAccion' => false,
        'hasCreatedAt' => false,
        'hasClientUid' => false,
        'hasCierresTable' => false,
        'hasCorrelativoSeq' => false,
        'coordenadasMaxLength' => 100,
        'equipoDescMaxLength' => 150,
    ];
}

/**
 * @return array<string, mixed>
 */
function routerTest_enhancedCapabilities(): array
{
    return [
        'hasAcciones' => true,
        'hasFechaAccion' => true,
        'hasCreatedAt' => true,
        'hasClientUid' => true,
        'hasCierresTable' => true,
        'hasCorrelativoSeq' => true,
        'coordenadasMaxLength' => 65535,
        'equipoDescMaxLength' => 150,
    ];
}

/**
 * @return array<string, mixed>
 */
function routerTest_defaultConfig(): array
{
    return [
        'timezone' => 'America/Caracas',
        'cors_allowed_origins' => ['*'],
    ];
}

test('Router::normalizePath strips query strings, script prefixes, subfolders, and index.php', function (): void {
    assertSame('/registros', Router::normalizePath('/api/registros?since_id=10', '/api/index.php'));
    assertSame(
        '/catalogs',
        Router::normalizePath('/Registro_de_fallas_de_red-main/api/catalogs', '/Registro_de_fallas_de_red-main/api/index.php')
    );
    assertSame('/health', Router::normalizePath('/api/index.php/health', '/api/index.php'));
    assertSame('/', Router::normalizePath('/api', '/api/index.php'));
    assertSame('/', Router::normalizePath('/api/', '/api/index.php'));
    assertSame('/', Router::normalizePath('/api/index.php', '/api/index.php'));
    assertSame('/registros', Router::normalizePath('/api/registros/', '/api/index.php'));
    assertSame(
        '/registros/0000279',
        Router::normalizePath('/carpeta-xampp/api/registros/0000279?t=123', '\\carpeta-xampp\\api\\index.php')
    );
    assertSame(
        '/registros',
        Router::normalizePath('/Mi%20Carpeta/api/registros', '/Mi Carpeta/api/index.php')
    );
    assertSame(
        '/registros',
        Router::normalizePath('/registro-noc/api/registros?t=123', '/Registro-noc/api/index.php')
    );
    assertSame(
        '/catalogs',
        Router::normalizePath('/REGISTRO-NOC/API/catalogs', '/Registro-noc/api/index.php')
    );
    assertSame(
        '/health',
        Router::normalizePath('/registro-noc/api/index.php/health', '/Registro-noc/api/index.php')
    );
    assertSame(
        '/registros/EV-I-0000279',
        Router::normalizePath('/registro-noc/api/registros/EV-I-0000279', '/Registro-noc/api/index.php')
    );
    assertSame(
        '/',
        Router::normalizePath('/registro-noc/api', '/Registro-noc/api/index.php')
    );
    assertSame(
        '/registro-noc/api2/registros',
        Router::normalizePath('/registro-noc/api2/registros', '/Registro-noc/api/index.php')
    );
});

test('Router::resolveCorsOrigin supports wildcard, matches configured origins, and blocks unlisted origins', function (): void {
    assertSame('*', Router::resolveCorsOrigin('https://noc.example.workers.dev', ['*']));
    assertSame('*', Router::resolveCorsOrigin(null, ['*']));

    $allowed = ['https://noc.example.workers.dev', 'https://admin.example.com'];
    assertSame('https://noc.example.workers.dev', Router::resolveCorsOrigin('https://noc.example.workers.dev', $allowed));
    assertSame('https://admin.example.com', Router::resolveCorsOrigin('https://admin.example.com', $allowed));

    assertNull(Router::resolveCorsOrigin('https://evil.example.com', $allowed));
    assertNull(Router::resolveCorsOrigin('https://noc.example.workers.dev.evil.com', $allowed));
    assertNull(Router::resolveCorsOrigin(null, $allowed));
    assertNull(Router::resolveCorsOrigin('', $allowed));
    assertNull(Router::resolveCorsOrigin('https://noc.example.workers.dev', []));
    assertNull(Router::resolveCorsOrigin("https://noc.example.workers.dev\r\nX-Injected: 1", ['*']));
});

test('Router::parseJsonBody accepts JSON objects and rejects empty, malformed, scalar, or list JSON', function (): void {
    assertSame([], Router::parseJsonBody('{}'));
    assertSame(['estado' => 'INICIO'], Router::parseJsonBody('{"estado":"INICIO"}'));

    foreach (['', '   ', '{invalid', 'null', '123', '"texto"', 'true', '[]', '[1, 2, 3]'] as $badJson) {
        $ex = assertThrows(HttpException::class, static function () use ($badJson): void {
            Router::parseJsonBody($badJson);
        });
        assertTrue($ex instanceof HttpException);
        assertSame(400, $ex->getStatusCode());
        assertSame('INVALID_JSON', $ex->getErrorCode());
    }
});

test('Router::dispatch handles GET /health, /catalogs, /stats, /next-id, /registros, and /registros/{corr}', function (): void {
    $pdo = routerTest_createBasePdo();
    $caps = routerTest_baseCapabilities();
    $config = routerTest_defaultConfig();

    $health = Router::dispatch('GET', '/health', [], null, $pdo, $config, $caps);
    assertSame(200, $health['status']);
    assertSame(true, $health['body']['ok']);
    assertSame('connected', $health['body']['database']);
    assertSame($caps, $health['body']['capabilities']);

    $catalogs = Router::dispatch('GET', '/catalogs', [], null, $pdo, $config, $caps);
    assertSame(200, $catalogs['status']);
    assertSame(true, $catalogs['body']['ok']);
    assertSame(2, count($catalogs['body']['data']['analistas']));
    assertSame(3, count($catalogs['body']['data']['tiposFalla']));
    assertSame(2, count($catalogs['body']['data']['equipos']));

    $stats = Router::dispatch('GET', '/stats', [], null, $pdo, $config, $caps);
    assertSame(200, $stats['status']);
    assertSame(true, $stats['body']['ok']);
    assertSame(2, $stats['body']['data']['total']);
    assertSame(1, $stats['body']['data']['active']);
    assertSame(3, $stats['body']['data']['totalRows']);
    assertSame(3, $stats['body']['data']['maxId']);

    $nextId = Router::dispatch('GET', '/next-id', [], null, $pdo, $config, $caps);
    assertSame(200, $nextId['status']);
    assertSame(true, $nextId['body']['ok']);
    assertSame('0000280', $nextId['body']['corr']);
    assertSame('EV-I-0000280', $nextId['body']['id']);

    $list = Router::dispatch('GET', '/registros', ['since_id' => '1'], null, $pdo, $config, $caps);
    assertSame(200, $list['status']);
    assertSame(true, $list['body']['ok']);
    assertSame(3, $list['body']['totalCount']);
    assertSame(3, $list['body']['maxId']);
    assertSame(2, count($list['body']['data']));

    $detail = Router::dispatch('GET', '/registros/0000279', [], null, $pdo, $config, $caps);
    assertSame(200, $detail['status']);
    assertSame(true, $detail['body']['ok']);
    assertSame(2, count($detail['body']['data']));
    assertSame('EV-I-0000279', $detail['body']['data'][0]['id']);
    assertSame('EV-F-0000279', $detail['body']['data'][1]['id']);

    $detailByFullId = Router::dispatch('GET', '/registros/EV-I-0000279', [], null, $pdo, $config, $caps);
    assertSame(200, $detailByFullId['status']);
    assertSame(2, count($detailByFullId['body']['data']));

    $options = Router::dispatch('OPTIONS', '/registros', [], null, $pdo, $config, $caps);
    assertSame(204, $options['status']);
});

test('Router::dispatch handles POST /registros creation (201), deduplication (200), validation errors (400), and conflict (409)', function (): void {
    $pdo = routerTest_createEnhancedPdo();
    $caps = routerTest_enhancedCapabilities();
    $config = routerTest_defaultConfig();

    // Null body -> 400 INVALID_JSON
    $nullBody = Router::dispatch('POST', '/registros', [], null, $pdo, $config, $caps);
    assertSame(400, $nullBody['status']);
    assertSame(false, $nullBody['body']['ok']);
    assertSame('INVALID_JSON', $nullBody['body']['code']);

    // Missing required fields -> 400 MISSING_REQUIRED_FIELDS
    $missing = Router::dispatch('POST', '/registros', [], ['estado' => 'INICIO'], $pdo, $config, $caps);
    assertSame(400, $missing['status']);
    assertSame(false, $missing['body']['ok']);
    assertSame('MISSING_REQUIRED_FIELDS', $missing['body']['code']);

    // Valid create -> 201
    $payload = [
        'estado' => 'INICIO',
        'analista' => 'Andrés Rodríguez',
        'fecha' => '2026-12-08',
        'hora' => '14:10',
        'tipoFalla' => 'LOS Total-OLT',
        'olt' => 'OLT1-N9-R1-ZONA3-MGTA',
        'observacion' => 'Pérdida de enlace troncal',
        'clientUid' => 'router-test-uid-001',
    ];
    $created = Router::dispatch('POST', '/registros', [], $payload, $pdo, $config, $caps);
    assertSame(201, $created['status']);
    assertSame(true, $created['body']['ok']);
    assertSame('0000280', $created['body']['corr']);
    assertSame('EV-I-0000280', $created['body']['id']);
    assertSame(false, $created['body']['reassigned']);
    assertSame(false, $created['body']['deduplicated']);
    assertSame('EV-I-0000280', $created['body']['data']['id']);

    // Duplicate clientUid -> 200 with deduplicated=true
    $dedup = Router::dispatch('POST', '/registros', [], $payload, $pdo, $config, $caps);
    assertSame(200, $dedup['status']);
    assertSame(true, $dedup['body']['ok']);
    assertSame(true, $dedup['body']['deduplicated']);
    assertSame($created['body']['data']['dbId'], $dedup['body']['data']['dbId']);

    // Duplicate FINALIZACION on already finalized event -> 409
    $conflict = Router::dispatch('POST', '/registros', [], [
        'id' => 'EV-I-0000279',
        'estado' => 'FINALIZACION',
        'fecha' => '2026-12-08',
        'hora' => '08:00',
        'horaAccion' => '09:00',
        'tipoFalla' => 'Afectación OLT',
        'olt' => 'OLT1-N9-R1-ZONA3-MGTA',
        'observacion' => 'Cierre duplicado',
    ], $pdo, $config, $caps);
    assertSame(409, $conflict['status']);
    assertSame(false, $conflict['body']['ok']);
    assertSame('EVENT_ALREADY_FINALIZED', $conflict['body']['code']);
});

test('Router::dispatch returns 404 for unknown routes or missing correlativo and 405 for unsupported methods', function (): void {
    $pdo = routerTest_createBasePdo();
    $caps = routerTest_baseCapabilities();
    $config = routerTest_defaultConfig();

    $unknownRoute = Router::dispatch('GET', '/ruta-inexistente', [], null, $pdo, $config, $caps);
    assertSame(404, $unknownRoute['status']);
    assertSame(false, $unknownRoute['body']['ok']);

    $rootRoute = Router::dispatch('GET', '/', [], null, $pdo, $config, $caps);
    assertSame(404, $rootRoute['status']);
    assertSame(false, $rootRoute['body']['ok']);

    $missingCorr = Router::dispatch('GET', '/registros/9999999', [], null, $pdo, $config, $caps);
    assertSame(404, $missingCorr['status']);
    assertSame(false, $missingCorr['body']['ok']);

    $methodNotAllowed = Router::dispatch('DELETE', '/registros', [], null, $pdo, $config, $caps);
    assertSame(405, $methodNotAllowed['status']);
    assertSame(false, $methodNotAllowed['body']['ok']);
    assertSame('METHOD_NOT_ALLOWED', $methodNotAllowed['body']['code']);

    $postHealth = Router::dispatch('POST', '/health', [], [], $pdo, $config, $caps);
    assertSame(405, $postHealth['status']);
    assertSame('METHOD_NOT_ALLOWED', $postHealth['body']['code']);

    $postDetail = Router::dispatch('POST', '/registros/0000279', [], [], $pdo, $config, $caps);
    assertSame(405, $postDetail['status']);
    assertSame('METHOD_NOT_ALLOWED', $postDetail['body']['code']);
});

test('Router::dispatch handles GET/POST /cierres before and after migration', function (): void {
    $config = routerTest_defaultConfig();

    // Without cierres_jornada table -> GET returns migrationRequired=true, POST returns 501 MIGRATION_REQUIRED
    $basePdo = routerTest_createBasePdo();
    $baseCaps = routerTest_baseCapabilities();

    $getWithoutTable = Router::dispatch('GET', '/cierres', [], null, $basePdo, $config, $baseCaps);
    assertSame(200, $getWithoutTable['status']);
    assertSame(true, $getWithoutTable['body']['ok']);
    assertSame([], $getWithoutTable['body']['data']);
    assertSame(true, $getWithoutTable['body']['migrationRequired']);

    $postWithoutTable = Router::dispatch('POST', '/cierres', [], [
        'turno' => 'Diurno',
        'fecha' => '08/12/2026',
        'hora' => '18:00:00',
        'analista' => 'Andrés Rodríguez',
        'mensajeCompleto' => 'Cierre sin migración',
    ], $basePdo, $config, $baseCaps);
    assertSame(501, $postWithoutTable['status']);
    assertSame(false, $postWithoutTable['body']['ok']);
    assertSame('MIGRATION_REQUIRED', $postWithoutTable['body']['code']);

    // With cierres_jornada table -> POST returns 201 and GET returns persisted cierres
    $enhPdo = routerTest_createEnhancedPdo();
    $enhCaps = routerTest_enhancedCapabilities();

    $postWithTable = Router::dispatch('POST', '/cierres', [], [
        'turno' => 'Diurno',
        'fecha' => '08/12/2026',
        'hora' => '18:00:00',
        'analista' => 'Andrés Rodríguez',
        'mensajeCompleto' => 'Cierre turno diurno operativo',
    ], $enhPdo, $config, $enhCaps);
    assertSame(201, $postWithTable['status']);
    assertSame(true, $postWithTable['body']['ok']);
    assertSame(1, $postWithTable['body']['id']);
    assertSame(true, $postWithTable['body']['persisted']);

    $getWithTable = Router::dispatch('GET', '/cierres', ['limit' => '5'], null, $enhPdo, $config, $enhCaps);
    assertSame(200, $getWithTable['status']);
    assertSame(true, $getWithTable['body']['ok']);
    assertSame(false, $getWithTable['body']['migrationRequired']);
    assertSame(1, count($getWithTable['body']['data']));
    assertSame('Diurno', $getWithTable['body']['data'][0]['turno']);

    $badCierresLimit = Router::dispatch('GET', '/cierres', ['limit' => '0'], null, $enhPdo, $config, $enhCaps);
    assertSame(400, $badCierresLimit['status']);
    assertSame('INVALID_FILTER', $badCierresLimit['body']['code']);

    $badRegistrosFilter = Router::dispatch('GET', '/registros', ['since_id' => ['1']], null, $enhPdo, $config, $enhCaps);
    assertSame(400, $badRegistrosFilter['status']);
    assertSame('INVALID_FIELD_TYPE', $badRegistrosFilter['body']['code']);
});

test('Router::dispatch handles catalog CRUD endpoints GET/POST /catalogs/{resource} and PUT/DELETE /catalogs/{resource}/{id}', function (): void {
    $pdo = routerTest_createBasePdo();
    $caps = routerTest_baseCapabilities();
    $config = routerTest_defaultConfig();

    // OPTIONS preflight
    $optCollection = Router::dispatch('OPTIONS', '/catalogs/analistas', [], null, $pdo, $config, $caps);
    assertSame(204, $optCollection['status']);
    $optItem = Router::dispatch('OPTIONS', '/catalogs/analistas/2', [], null, $pdo, $config, $caps);
    assertSame(204, $optItem['status']);

    // GET /catalogs/analistas
    $listAna = Router::dispatch('GET', '/catalogs/analistas', [], null, $pdo, $config, $caps);
    assertSame(200, $listAna['status']);
    assertSame(2, count($listAna['body']['data']));

    // POST /catalogs/analistas (null body -> 400 INVALID_JSON)
    $nullPost = Router::dispatch('POST', '/catalogs/analistas', [], null, $pdo, $config, $caps);
    assertSame(400, $nullPost['status']);
    assertSame('INVALID_JSON', $nullPost['body']['code']);

    // POST /catalogs/analistas -> 201
    $createdAna = Router::dispatch('POST', '/catalogs/analistas', [], ['nombre' => 'Carlos Ruiz'], $pdo, $config, $caps);
    assertSame(201, $createdAna['status']);
    assertSame(true, $createdAna['body']['ok']);
    assertSame('Carlos Ruiz', $createdAna['body']['data']['nombre']);
    $anaId = $createdAna['body']['data']['id'];

    // Duplicate POST -> 409
    $dupAna = Router::dispatch('POST', '/catalogs/analistas', [], ['nombre' => 'carlos ruiz'], $pdo, $config, $caps);
    assertSame(409, $dupAna['status']);
    assertSame('DUPLICATE_CATALOG_ITEM', $dupAna['body']['code']);

    // PUT /catalogs/analistas/{id} -> 200
    $updatedAna = Router::dispatch('PUT', "/catalogs/analistas/{$anaId}", [], ['nombre' => 'Carlos A. Ruiz'], $pdo, $config, $caps);
    assertSame(200, $updatedAna['status']);
    assertSame('Carlos A. Ruiz', $updatedAna['body']['data']['nombre']);

    // DELETE /catalogs/analistas/{id} -> 200
    $deletedAna = Router::dispatch('DELETE', "/catalogs/analistas/{$anaId}", [], null, $pdo, $config, $caps);
    assertSame(200, $deletedAna['status']);
    assertSame(true, $deletedAna['body']['deleted']);

    // Equipos & Tipos de falla CRUD via Router
    $createdEq = Router::dispatch('POST', '/catalogs/equipos', [], ['descripcion' => 'HUB-PRUEBA'], $pdo, $config, $caps);
    assertSame(201, $createdEq['status']);
    $eqId = $createdEq['body']['data']['id'];
    $updatedEq = Router::dispatch('PUT', "/catalogs/equipos/{$eqId}", [], ['descripcion' => 'HUB-PRUEBA-2'], $pdo, $config, $caps);
    assertSame(200, $updatedEq['status']);
    assertSame('HUB-PRUEBA-2', $updatedEq['body']['data']['descripcion']);
    $deletedEq = Router::dispatch('DELETE', "/catalogs/equipos/{$eqId}", [], null, $pdo, $config, $caps);
    assertSame(200, $deletedEq['status']);

    $createdTipo = Router::dispatch('POST', '/catalogs/tipos-falla', [], ['descripcion' => 'Falla Fibra'], $pdo, $config, $caps);
    assertSame(201, $createdTipo['status']);
    $tipoId = $createdTipo['body']['data']['id'];
    $updatedTipo = Router::dispatch('PUT', "/catalogs/tipos-falla/{$tipoId}", [], ['descripcion' => 'Falla Fibra Óptica'], $pdo, $config, $caps);
    assertSame(200, $updatedTipo['status']);
    $deletedTipo = Router::dispatch('DELETE', "/catalogs/tipos-falla/{$tipoId}", [], null, $pdo, $config, $caps);
    assertSame(200, $deletedTipo['status']);

    // Error handling: invalid ID, missing ID (404), unsupported methods (405), unknown resource (404)
    $badId = Router::dispatch('DELETE', '/catalogs/analistas/abc', [], null, $pdo, $config, $caps);
    assertSame(400, $badId['status']);
    assertSame('INVALID_ID', $badId['body']['code']);

    $missingId = Router::dispatch('PUT', '/catalogs/equipos/99999', [], ['descripcion' => 'X'], $pdo, $config, $caps);
    assertSame(404, $missingId['status']);

    $badMethodItem = Router::dispatch('GET', '/catalogs/analistas/2', [], null, $pdo, $config, $caps);
    assertSame(405, $badMethodItem['status']);
    assertSame('METHOD_NOT_ALLOWED', $badMethodItem['body']['code']);

    $badMethodCol = Router::dispatch('DELETE', '/catalogs/equipos', [], null, $pdo, $config, $caps);
    assertSame(405, $badMethodCol['status']);
    assertSame('METHOD_NOT_ALLOWED', $badMethodCol['body']['code']);

    $unknownRes = Router::dispatch('POST', '/catalogs/otros', [], ['nombre' => 'X'], $pdo, $config, $caps);
    assertSame(404, $unknownRes['status']);
});

test('Router::dispatch persists and returns observacionActualizacion and fechaActualizacion on follow-ups', function (): void {
    $pdo = routerTest_createBasePdo();
    $pdo->exec('ALTER TABLE registros ADD COLUMN fecha_actualizacion TEXT DEFAULT NULL');
    $pdo->exec('ALTER TABLE registros ADD COLUMN observacion_actualizacion TEXT DEFAULT NULL');
    $caps = array_merge(routerTest_baseCapabilities(), [
        'hasFechaActualizacion' => true,
        'hasObservacionActualizacion' => true,
    ]);
    $config = routerTest_defaultConfig();

    $postUpdate = Router::dispatch('POST', '/registros', [], [
        'id' => 'EV-I-0000155',
        'estado' => 'ACTUALIZACION',
        'analista' => 'Andrés Rodríguez',
        'fecha' => '2026-11-20',
        'hora' => '16:36',
        'fechaAccion' => '2026-11-20',
        'horaAccion' => '18:00',
        'tipoFalla' => 'Falla eléctrica en el HUB',
        'olt' => 'HUB-VISTA-HERMOSA-CORPOELEC',
        'observacionActualizacion' => 'Cuadrilla revisando planta',
    ], $pdo, $config, $caps);

    assertSame(201, $postUpdate['status']);
    assertSame('Se presenta falla eléctrica en el HUB', $postUpdate['body']['data']['observacion']);
    assertSame('2026-11-20 18:00:00', $postUpdate['body']['data']['fechaActualizacion']);
    assertSame(
        'Cuadrilla revisando planta',
        $postUpdate['body']['data']['observacionActualizacion']
    );

    $history = Router::dispatch('GET', '/registros/0000155', [], null, $pdo, $config, $caps);
    assertSame(200, $history['status']);
    assertSame(2, count($history['body']['data']));
    assertSame('Se presenta falla eléctrica en el HUB', $history['body']['data'][1]['observacion']);
});

test('Router::dispatch persists and filters cierres via cierres_json_path even without cierres_jornada table', function (): void {
    $tmpJson = sys_get_temp_dir() . '/noc_router_cierres_' . uniqid('', true) . '.json';
    $pdo = routerTest_createBasePdo();
    $caps = routerTest_baseCapabilities();
    $config = array_merge(routerTest_defaultConfig(), ['cierres_json_path' => $tmpJson]);

    try {
        $postNov = Router::dispatch('POST', '/cierres', [], [
            'turno' => 'Diurno',
            'fecha' => '05/11/2026',
            'hora' => '18:00:00',
            'analista' => 'Andrés Rodríguez',
            'proveedor' => 'Sin novedades',
            'antenas' => 'Operativas',
            'eventos' => [],
            'mensajeCompleto' => 'Cierre noviembre',
        ], $pdo, $config, $caps);
        assertSame(201, $postNov['status']);
        assertSame('json', $postNov['body']['storage']);
        assertSame('2026-11-05', $postNov['body']['data']['fechaIso']);

        $postDec = Router::dispatch('POST', '/cierres', [], [
            'turno' => 'Nocturno',
            'fecha' => '11/12/2026',
            'hora' => '23:30:00',
            'analista' => 'Andrés Rodríguez',
            'mensajeCompleto' => 'Cierre diciembre',
        ], $pdo, $config, $caps);
        assertSame(201, $postDec['status']);

        $listAll = Router::dispatch('GET', '/cierres', [], null, $pdo, $config, $caps);
        assertSame(200, $listAll['status']);
        assertSame('json', $listAll['body']['storage']);
        assertSame(false, $listAll['body']['migrationRequired']);
        assertSame(2, count($listAll['body']['data']));

        $listNov = Router::dispatch('GET', '/cierres', ['month' => '2026-11'], null, $pdo, $config, $caps);
        assertSame(200, $listNov['status']);
        assertSame(1, count($listNov['body']['data']));
        assertSame('05/11/2026', $listNov['body']['data'][0]['fecha']);

        $badMonth = Router::dispatch('GET', '/cierres', ['month' => '2026-13'], null, $pdo, $config, $caps);
        assertSame(400, $badMonth['status']);
        assertSame('INVALID_FILTER', $badMonth['body']['code']);
    } finally {
        @unlink($tmpJson);
        @unlink($tmpJson . '.lock');
    }
});

test('SaePlusClient::parseSlaFromColor and normalizeOrder sanitize and normalize orders', function (): void {
    assertSame(['code' => 'ok', 'label' => 'Con tiempo'], SaePlusClient::parseSlaFromColor("<i style='color:#A9D86E;'></i>"));
    assertSame(['code' => 'warning', 'label' => 'Por vencer'], SaePlusClient::parseSlaFromColor("<i style='color:#FCB322;'></i>"));
    assertSame(['code' => 'danger', 'label' => 'Vencida'], SaePlusClient::parseSlaFromColor("<i style='color:#FF6C60;'></i>"));
    assertSame(['code' => 'unknown', 'label' => 'Sin indicador'], SaePlusClient::parseSlaFromColor('<script>alert(1)</script>'));

    $normalized = SaePlusClient::normalizeOrder([
        'id_orden' => 'ORD_1',
        'nro_orden' => ' WM1234 ',
        'nro_contrato' => ' WM0009 ',
        'cliente' => ' Abonado Demo ',
        'status_orden' => 'CREADA',
        'nombre_tipo_orden' => 'ORDEN DE SERVICIOS',
        'nombre_det_orden' => 'SOPORTE',
        'fecha_orden' => '11/12/2026',
        'fecha_compromiso' => '11/12/2026',
        'detalle_orden' => 'Sin señal',
        'nombre_franq' => 'WAVE MGTA',
        'nombre_ciudad' => 'PORLAMAR',
        'nombre_sector' => 'CENTRO',
        'nombre_grupo' => null,
        'nombre_razon' => null,
        'tiempo_atencion' => '24 horas',
        'tiempo_transcurrido' => '4 horas',
        'histrech' => 't',
        'color' => "<i style='color:#FF6C60;'></i>",
    ]);

    assertSame('WM1234', $normalized['nroOrden']);
    assertSame('danger', $normalized['sla']);
    assertSame('Vencida', $normalized['slaLabel']);
    assertSame(true, $normalized['hasRejections']);
    assertSame('', $normalized['grupoTrabajo']);
    assertSame(false, array_key_exists('color', $normalized));
});

test('Router::dispatch handles GET /noc/ordenes, 405, and 503 SAE_NOT_CONFIGURED', function (): void {
    $pdo = routerTest_createBasePdo();
    $caps = routerTest_baseCapabilities();
    $config = routerTest_defaultConfig();

    $receivedRefresh = null;
    $mockFetcher = static function (array $cfg, bool $forceRefresh) use (&$receivedRefresh): array {
        $receivedRefresh = $forceRefresh;
        return [
            'orders' => [['idOrden' => 'ORD1', 'nroOrden' => 'WM1001']],
            'totalCount' => 1,
            'returnedCount' => 1,
            'truncated' => false,
            'fetchedAt' => '2026-12-11T18:00:00+00:00',
            'fromCache' => false,
        ];
    };

    $okRes = Router::dispatch('GET', '/noc/ordenes', ['refresh' => '1'], null, $pdo, $config, $caps, $mockFetcher);
    assertSame(200, $okRes['status']);
    assertSame(true, $okRes['body']['ok']);
    assertSame(true, $receivedRefresh);
    assertSame('WM1001', $okRes['body']['data'][0]['nroOrden']);

    $methodRes = Router::dispatch('POST', '/noc/ordenes', [], [], $pdo, $config, $caps, $mockFetcher);
    assertSame(405, $methodRes['status']);
    assertSame('METHOD_NOT_ALLOWED', $methodRes['body']['code']);

    $missingRes = Router::dispatch('GET', '/noc/ordenes', [], null, $pdo, $config, $caps);
    assertSame(503, $missingRes['status']);
    assertSame('SAE_NOT_CONFIGURED', $missingRes['body']['code']);
});
