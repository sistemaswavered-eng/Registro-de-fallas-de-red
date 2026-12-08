<?php
declare(strict_types=1);

$srcDir = dirname(__DIR__, 2) . '/api/src';

require_once $srcDir . '/HttpException.php';
require_once $srcDir . '/RecordMapper.php';
require_once $srcDir . '/SchemaInspector.php';
require_once $srcDir . '/CatalogRepository.php';
require_once $srcDir . '/RegistroRepository.php';
require_once $srcDir . '/CierreRepository.php';

/**
 * Creates an in-memory SQLite PDO matching the intact 4-table base schema of database/registros_noc.sql.
 */
function repoTest_createBaseSqlitePdo(bool $seed = true): PDO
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
SQL);

    if ($seed) {
        repoTest_seedBaseData($pdo);
    }

    return $pdo;
}

/**
 * Creates an in-memory SQLite PDO matching base schema + 001_enhancements.sql migration.
 */
function repoTest_createEnhancedSqlitePdo(bool $seed = true): PDO
{
    $pdo = repoTest_createBaseSqlitePdo(false);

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
SQL);

    if ($seed) {
        repoTest_seedBaseData($pdo);
        $pdo->exec("INSERT INTO correlativo_secuencia (id, last_corr) VALUES (1, 279)");
    }

    return $pdo;
}

function repoTest_seedBaseData(PDO $pdo): void
{
    $pdo->exec(<<<'SQL'
INSERT INTO analistas (id, nombre, nivel) VALUES
    (2, 'Andres Rodriguez', '2'),
    (5, 'Kailyn Carrión', '1'),
    (10, 'Valentina Noriega', '1'),
    (12, 'Wuilmer Pulgar', '1');

INSERT INTO tipos_de_fallas (id, descripcion) VALUES
    (1, 'Afectación OLT'),
    (4, 'Falla eléctrica en el HUB'),
    (6, 'LOS Total-OLT');

INSERT INTO equipo_hub_olt (id, descripcion) VALUES
    (7, 'OLT1-N9-R1-ZONA3-MGTA'),
    (14, 'HUB-ATAMO-CORPOELEC'),
    (22, 'HUB-VISTA-HERMOSA-CORPOELEC');

INSERT INTO registros (
    id, id_evento, estado, analista_id, fecha_inicio, hora_inicio, hora_accion,
    tipo_falla_id, equipo_id, origen, tarjeta, pon, caja_nap, coordenadas,
    usuarios, ticket, tiempo_afectacion, observacion
) VALUES
    (1, 'EV-I-0000155', 'INICIO', 10, '2026-11-20', '16:36:00', NULL,
     4, 22, 'LEGACY', NULL, NULL, NULL, NULL,
     0, 'ST', NULL, 'Se presenta falla eléctrica en el HUB'),
    (2, 'EV-I-0000277', 'INICIO', NULL, '2026-12-07', '15:48:00', NULL,
     NULL, 7, NULL, NULL, NULL, NULL, NULL,
     NULL, NULL, NULL, 'Se presenta falla sin analista ni tipo'),
    (3, 'EV-I-0000279', 'INICIO', NULL, '2026-12-08', '08:00:00', NULL,
     1, 7, NULL, NULL, NULL, NULL, NULL,
     NULL, 'WM9001', NULL, 'Reinicio de OLT detectado'),
    (4, 'EV-F-0000279', 'FINALIZACION', NULL, '2026-12-08', '08:00:00', '08:18:00',
     1, 7, NULL, NULL, NULL, NULL, NULL,
     NULL, 'WM9001', '18 min', 'Servicios operativos');
SQL);
}

/**
 * @return array<string, mixed>
 */
function repoTest_baseCapabilities(): array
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
function repoTest_enhancedCapabilities(): array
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

test('CatalogRepository::normalizeLabel removes accents, lowercases, collapses whitespace, and trims', function (): void {
    assertSame('andres rodriguez', CatalogRepository::normalizeLabel('  Andrés   Rodríguez  '));
    assertSame('kailyn carrion', CatalogRepository::normalizeLabel('Kailyn Carrión'));
    assertSame('yunay carreno', CatalogRepository::normalizeLabel('Yunay Carreño'));
    assertSame('267 - olt-huawei-marino-bluesky-ii(wave)', CatalogRepository::normalizeLabel('267 - OLT-HUAWEI-MARIÑO-BLUESKY-II(Wave)'));
    // NFD combining acute accent ("e" + U+0301)
    assertSame('andres', CatalogRepository::normalizeLabel("Andre\u{0301}s"));
});

test('CatalogRepository::getAll returns analistas, tiposFalla, and equipos with integer IDs', function (): void {
    $pdo = repoTest_createBaseSqlitePdo();
    $catalogs = CatalogRepository::getAll($pdo);

    assertArrayHasKey('analistas', $catalogs);
    assertArrayHasKey('tiposFalla', $catalogs);
    assertArrayHasKey('equipos', $catalogs);

    assertSame(4, count($catalogs['analistas']));
    assertSame(3, count($catalogs['tiposFalla']));
    assertSame(3, count($catalogs['equipos']));

    assertSame(2, $catalogs['analistas'][0]['id']);
    assertSame('Andres Rodriguez', $catalogs['analistas'][0]['nombre']);
});

test('CatalogRepository::resolveAnalistaId matches accent-insensitively and maps S/A or empty to null', function (): void {
    $pdo = repoTest_createBaseSqlitePdo();

    assertSame(2, CatalogRepository::resolveAnalistaId($pdo, null, 'Andrés Rodríguez'));
    assertSame(5, CatalogRepository::resolveAnalistaId($pdo, null, 'Kailyn Carrion'));
    assertSame(10, CatalogRepository::resolveAnalistaId($pdo, '10', null));
    assertNull(CatalogRepository::resolveAnalistaId($pdo, null, 'S/A'));
    assertNull(CatalogRepository::resolveAnalistaId($pdo, null, ' s/a '));
    assertNull(CatalogRepository::resolveAnalistaId($pdo, null, ''));
    assertNull(CatalogRepository::resolveAnalistaId($pdo, null, null));

    $ex = assertThrows(HttpException::class, static function () use ($pdo): void {
        CatalogRepository::resolveAnalistaId($pdo, 999, null);
    });
    assertTrue($ex instanceof HttpException);
    assertSame(400, $ex->getStatusCode());
});

test('CatalogRepository::resolveTipoFallaId resolves descriptions accent-insensitively and rejects unknown types', function (): void {
    $pdo = repoTest_createBaseSqlitePdo();

    assertSame(4, CatalogRepository::resolveTipoFallaId($pdo, null, 'Falla electrica en el HUB'));
    assertSame(1, CatalogRepository::resolveTipoFallaId($pdo, 1, null));
    assertNull(CatalogRepository::resolveTipoFallaId($pdo, null, ''));

    $ex = assertThrows(HttpException::class, static function () use ($pdo): void {
        CatalogRepository::resolveTipoFallaId($pdo, null, 'Falla Inexistente');
    });
    assertTrue($ex instanceof HttpException);
    assertSame(400, $ex->getStatusCode());
});

test('CatalogRepository::resolveOrCreateEquipoId reuses existing, inserts new combined equipment, and enforces maxLength', function (): void {
    $pdo = repoTest_createBaseSqlitePdo();

    assertSame(7, CatalogRepository::resolveOrCreateEquipoId($pdo, null, 'OLT1-N9-R1-ZONA3-MGTA', 150));
    assertSame(14, CatalogRepository::resolveOrCreateEquipoId($pdo, null, 'hub-atamo-corpoelec', 150));

    $newId = CatalogRepository::resolveOrCreateEquipoId($pdo, null, 'OLT A / OLT B', 150);
    assertNotNull($newId);
    assertTrue($newId > 22);

    // Repeating same combined equipment must return the exact same ID without creating duplicates
    assertSame($newId, CatalogRepository::resolveOrCreateEquipoId($pdo, null, 'OLT A / OLT B', 150));
    $count = (int) $pdo->query("SELECT COUNT(*) FROM equipo_hub_olt WHERE descripcion = 'OLT A / OLT B'")->fetchColumn();
    assertSame(1, $count);

    $tooLong = str_repeat('X', 151);
    $ex = assertThrows(HttpException::class, static function () use ($pdo, $tooLong): void {
        CatalogRepository::resolveOrCreateEquipoId($pdo, null, $tooLong, 150);
    });
    assertTrue($ex instanceof HttpException);
    assertSame(400, $ex->getStatusCode());
});

test('RegistroRepository::list uses LEFT JOIN for null FKs, supports since_id with global counts, and filters by estado and q', function (): void {
    $pdo = repoTest_createBaseSqlitePdo();
    $caps = repoTest_baseCapabilities();

    $all = RegistroRepository::list($pdo, [], $caps, 'America/Caracas');
    assertSame(4, $all['totalCount']);
    assertSame(4, $all['maxId']);
    assertSame(4, count($all['data']));

    // Row 2 has NULL analista_id and NULL tipo_falla_id and must NOT be discarded
    assertSame(2, $all['data'][1]['dbId']);
    assertSame('', $all['data'][1]['analista']);
    assertNull($all['data'][1]['analistaId']);
    assertSame('', $all['data'][1]['tipoFalla']);
    assertNull($all['data'][1]['tipoFallaId']);

    // Row 1 preserves usuarios = 0
    assertSame(0, $all['data'][0]['usuarios']);

    // Incremental since_id filter returns only id > 2 while keeping global totalCount and maxId
    $inc = RegistroRepository::list($pdo, ['since_id' => 2], $caps, 'America/Caracas');
    assertSame(4, $inc['totalCount']);
    assertSame(4, $inc['maxId']);
    assertSame(2, count($inc['data']));
    assertSame(3, $inc['data'][0]['dbId']);
    assertSame(4, $inc['data'][1]['dbId']);

    // Filter by estado
    $finalizados = RegistroRepository::list($pdo, ['estado' => 'FINALIZACION'], $caps, 'America/Caracas');
    assertSame(1, count($finalizados['data']));
    assertSame('EV-F-0000279', $finalizados['data'][0]['id']);

    // Filter by q across joined fields and ticket
    $search = RegistroRepository::list($pdo, ['q' => 'WM9001'], $caps, 'America/Caracas');
    assertSame(2, count($search['data']));
});

test('RegistroRepository::findByCorrelativo returns full ordered history and empty array when absent', function (): void {
    $pdo = repoTest_createBaseSqlitePdo();
    $caps = repoTest_baseCapabilities();

    $history = RegistroRepository::findByCorrelativo($pdo, '0000279', $caps, 'America/Caracas');
    assertSame(2, count($history));
    assertSame('EV-I-0000279', $history[0]['id']);
    assertSame('EV-F-0000279', $history[1]['id']);

    $byFullId = RegistroRepository::findByCorrelativo($pdo, 'EV-I-0000279', $caps, 'America/Caracas');
    assertSame(2, count($byFullId));

    assertSame([], RegistroRepository::findByCorrelativo($pdo, '9999999', $caps, 'America/Caracas'));
});

test('RegistroRepository::getStats computes consolidated event counts plus totalRows and maxId', function (): void {
    $pdo = repoTest_createBaseSqlitePdo();
    $stats = RegistroRepository::getStats($pdo);

    // Events: 155 (INICIO), 277 (INICIO), 279 (FINALIZACION) => total 3, active 2, inicio 2, finalizacion 1
    assertSame(3, $stats['total']);
    assertSame(2, $stats['active']);
    assertSame(2, $stats['inicio']);
    assertSame(0, $stats['actualizacion']);
    assertSame(1, $stats['finalizacion']);
    assertSame(4, $stats['totalRows']);
    assertSame(4, $stats['maxId']);
});

test('RegistroRepository::create validates required fields, usuarios, and coordenadasMaxLength', function (): void {
    $pdo = repoTest_createBaseSqlitePdo();
    $caps = repoTest_baseCapabilities();

    // Missing required fields
    $missingEx = assertThrows(HttpException::class, static function () use ($pdo, $caps): void {
        RegistroRepository::create($pdo, ['estado' => 'INICIO'], $caps, 'America/Caracas');
    });
    assertTrue($missingEx instanceof HttpException);
    assertSame(400, $missingEx->getStatusCode());

    // Invalid negative usuarios
    $usersEx = assertThrows(HttpException::class, static function () use ($pdo, $caps): void {
        RegistroRepository::create($pdo, [
            'estado' => 'INICIO',
            'fecha' => '2026-12-08',
            'hora' => '10:00',
            'tipoFalla' => 'Afectación OLT',
            'olt' => 'OLT1-N9-R1-ZONA3-MGTA',
            'observacion' => 'Prueba',
            'usuarios' => '-5',
        ], $caps, 'America/Caracas');
    });
    assertTrue($usersEx instanceof HttpException);
    assertSame(400, $usersEx->getStatusCode());

    // Coordenadas exceeding coordenadasMaxLength = 100 on intact schema
    $coordEx = assertThrows(HttpException::class, static function () use ($pdo, $caps): void {
        RegistroRepository::create($pdo, [
            'estado' => 'INICIO',
            'fecha' => '2026-12-08',
            'hora' => '10:00',
            'tipoFalla' => 'Afectación OLT',
            'olt' => 'OLT1-N9-R1-ZONA3-MGTA',
            'observacion' => 'Prueba',
            'coordenadasNap' => str_repeat('1', 101),
        ], $caps, 'America/Caracas');
    });
    assertTrue($coordEx instanceof HttpException);
    assertSame(400, $coordEx->getStatusCode());
});

test('RegistroRepository::create assigns consecutive correlativo, reassigns collisions, sets origen=NULL, and blocks duplicate FINALIZACION with 409', function (): void {
    $pdo = repoTest_createBaseSqlitePdo();
    $caps = repoTest_baseCapabilities();

    // New INICIO without ID -> allocates max + 1 = 0000280
    $created = RegistroRepository::create($pdo, [
        'estado' => 'INICIO',
        'analista' => 'Andrés Rodríguez',
        'fecha' => '2026-12-08',
        'hora' => '11:15',
        'tipoFalla' => 'LOS Total-OLT',
        'olt' => 'OLT A / OLT B',
        'usuarios' => '0',
        'observacion' => 'Caída de enlace',
    ], $caps, 'America/Caracas');

    assertSame('0000280', $created['corr']);
    assertSame('EV-I-0000280', $created['id']);
    assertFalse($created['reassigned']);
    assertFalse($created['deduplicated']);
    assertSame(0, $created['data']['usuarios']);
    assertSame('Andres Rodriguez', $created['data']['analista']);
    assertSame('OLT A / OLT B', $created['data']['olt']);
    assertArrayNotHasKey('origen', $created['data']);

    $rawOrigen = $pdo->query("SELECT origen FROM registros WHERE id_evento = 'EV-I-0000280'")->fetchColumn();
    assertNull($rawOrigen);

    // Submitting INICIO with already-existing correlativo 0000280 must reassign to 0000281
    $reassigned = RegistroRepository::create($pdo, [
        'id' => 'EV-I-0000280',
        'estado' => 'INICIO',
        'fecha' => '2026-12-08',
        'hora' => '11:20',
        'tipoFalla' => 'LOS Total-OLT',
        'olt' => 'HUB-ATAMO-CORPOELEC',
        'observacion' => 'Otro evento simultáneo',
    ], $caps, 'America/Caracas');

    assertTrue($reassigned['reassigned']);
    assertSame('0000281', $reassigned['corr']);
    assertSame('EV-I-0000281', $reassigned['id']);

    // Duplicate FINALIZACION on already finalized event 0000279 must throw HttpException(409)
    $dupFinEx = assertThrows(HttpException::class, static function () use ($pdo, $caps): void {
        RegistroRepository::create($pdo, [
            'id' => 'EV-I-0000279',
            'estado' => 'FINALIZACION',
            'fecha' => '2026-12-08',
            'hora' => '08:00',
            'horaAccion' => '09:00',
            'tipoFalla' => 'Afectación OLT',
            'olt' => 'OLT1-N9-R1-ZONA3-MGTA',
            'observacion' => 'Segundo cierre',
        ], $caps, 'America/Caracas');
    });
    assertTrue($dupFinEx instanceof HttpException);
    assertSame(409, $dupFinEx->getStatusCode());
});

test('RegistroRepository::create preserves acciones inside observacion when hasAcciones=false', function (): void {
    $pdo = repoTest_createBaseSqlitePdo();
    $caps = repoTest_baseCapabilities();

    $res = RegistroRepository::create($pdo, [
        'id' => 'EV-I-0000277',
        'estado' => 'ACTUALIZACION',
        'fecha' => '2026-12-07',
        'hora' => '15:48',
        'horaAccion' => '16:30',
        'tipoFalla' => 'Falla eléctrica en el HUB',
        'olt' => 'OLT1-N9-R1-ZONA3-MGTA',
        'observacion' => 'Cuadrilla en sitio',
        'acciones' => 'Se enciende planta eléctrica',
    ], $caps, 'America/Caracas');

    assertSame('EV-A-0000277', $res['id']);
    assertStringContains("\n\nAcciones implementadas: Se enciende planta eléctrica", $res['data']['observacion']);
});

test('RegistroRepository supports enhanced schema columns, correlativo_secuencia, and client_uid deduplication', function (): void {
    $pdo = repoTest_createEnhancedSqlitePdo();
    $caps = repoTest_enhancedCapabilities();

    $alloc1 = RegistroRepository::allocateNextCorrelativo($pdo, $caps);
    $alloc2 = RegistroRepository::allocateNextCorrelativo($pdo, $caps);
    assertSame('0000280', $alloc1['corr']);
    assertSame('EV-I-0000280', $alloc1['id']);
    assertSame('0000281', $alloc2['corr']);
    assertSame('EV-I-0000281', $alloc2['id']);

    $payload = [
        'id' => $alloc1['id'],
        'estado' => 'INICIO',
        'analista' => 'Wuilmer Pulgar',
        'fecha' => '2026-12-08',
        'hora' => '12:00',
        'fechaAccion' => '2026-12-08',
        'tipoFalla' => 'Afectación OLT',
        'olt' => 'OLT1-N9-R1-ZONA3-MGTA',
        'coordenadasNap' => str_repeat('10.12345,', 15), // > 100 chars, allowed on enhanced TEXT column
        'observacion' => 'Observación principal',
        'acciones' => 'Revisión de fibra',
        'clientUid' => 'uid-abc-123',
    ];

    $first = RegistroRepository::create($pdo, $payload, $caps, 'America/Caracas');
    assertFalse($first['deduplicated']);
    assertSame('EV-I-0000280', $first['id']);
    assertSame('Observación principal', $first['data']['observacion']);
    assertSame('Revisión de fibra', $first['data']['acciones']);

    // Retry with identical client_uid must deduplicate and return the same dbId
    $retry = RegistroRepository::create($pdo, $payload, $caps, 'America/Caracas');
    assertTrue($retry['deduplicated']);
    assertSame($first['data']['dbId'], $retry['data']['dbId']);
    assertSame('EV-I-0000280', $retry['id']);

    $count = (int) $pdo->query("SELECT COUNT(*) FROM registros WHERE client_uid = 'uid-abc-123'")->fetchColumn();
    assertSame(1, $count);
});

test('CierreRepository returns migrationRequired=true and throws 501 MIGRATION_REQUIRED when hasCierresTable=false', function (): void {
    $pdo = repoTest_createBaseSqlitePdo();
    $caps = repoTest_baseCapabilities();

    $list = CierreRepository::list($pdo, $caps);
    assertSame(['data' => [], 'migrationRequired' => true], $list);

    $ex = assertThrows(HttpException::class, static function () use ($pdo, $caps): void {
        CierreRepository::create($pdo, [
            'turno' => 'Diurno',
            'fecha' => '08/12/2026',
            'hora' => '18:00:00',
            'analista' => 'Andrés Rodríguez',
            'mensajeCompleto' => 'Reporte de prueba',
        ], $caps);
    });
    assertTrue($ex instanceof HttpException);
    assertSame(501, $ex->getStatusCode());
    assertSame('MIGRATION_REQUIRED', $ex->getErrorCode());
});

test('CierreRepository inserts and lists cierres when hasCierresTable=true', function (): void {
    $pdo = repoTest_createEnhancedSqlitePdo();
    $caps = repoTest_enhancedCapabilities();

    $badEx = assertThrows(HttpException::class, static function () use ($pdo, $caps): void {
        CierreRepository::create($pdo, ['turno' => 'Diurno'], $caps);
    });
    assertTrue($badEx instanceof HttpException);
    assertSame(400, $badEx->getStatusCode());

    $res1 = CierreRepository::create($pdo, [
        'turno' => 'Diurno',
        'fecha' => '08/12/2026',
        'hora' => '18:00:00',
        'analista' => 'Andrés Rodríguez',
        'mensajeCompleto' => 'Cierre turno diurno sin novedades',
    ], $caps);

    assertTrue($res1['persisted']);
    assertSame(1, $res1['id']);
    assertSame(2, $res1['data']['analistaId']);

    $res2 = CierreRepository::create($pdo, [
        'turno' => 'Nocturno',
        'fecha' => '08/12/2026',
        'hora' => '23:55:00',
        'analista' => 'Guardia Nocturna',
        'mensajeCompleto' => 'Cierre turno nocturno',
    ], $caps);
    assertTrue($res2['persisted']);
    assertNull($res2['data']['analistaId']);
    assertSame('Guardia Nocturna', $res2['data']['analistaNombre']);

    $list = CierreRepository::list($pdo, $caps, 10);
    assertFalse($list['migrationRequired']);
    assertSame(2, count($list['data']));
    // Ordered newest first (id DESC)
    assertSame('Nocturno', $list['data'][0]['turno']);
    assertSame('Diurno', $list['data'][1]['turno']);
});

test('Repositories reject non-scalar (array/bool/object) values in inputs and filters with HttpException 400 INVALID_FIELD_TYPE', function (): void {
    $pdo = repoTest_createEnhancedSqlitePdo();
    $caps = repoTest_enhancedCapabilities();

    $validBase = [
        'estado' => 'INICIO',
        'fecha' => '2026-12-08',
        'hora' => '12:00',
        'tipoFalla' => 'Afectación OLT',
        'olt' => 'OLT1-N9-R1-ZONA3-MGTA',
        'observacion' => 'Prueba de tipo escalar',
    ];

    // RegistroRepository::create rejects array/bool/object in string fields
    foreach ([
        ['tarjeta' => ['a']],
        ['observacion' => true],
        ['analista' => (object) ['name' => 'Andres']],
        ['acciones' => ['paso 1']],
        ['coordenadasNap' => ['10.0', '-63.0']],
    ] as $badOverride) {
        $payload = array_merge($validBase, $badOverride);
        $ex = assertThrows(HttpException::class, static function () use ($pdo, $payload, $caps): void {
            RegistroRepository::create($pdo, $payload, $caps, 'America/Caracas');
        });
        assertTrue($ex instanceof HttpException);
        assertSame(400, $ex->getStatusCode());
        assertSame('INVALID_FIELD_TYPE', $ex->getErrorCode());
    }

    // Legitimate integer scalar values like ticket: 12345 or tarjeta: 2 still persist as strings
    $numericScalars = RegistroRepository::create($pdo, array_merge($validBase, [
        'tarjeta' => 2,
        'ticket' => 12345,
    ]), $caps, 'America/Caracas');
    assertSame('2', $numericScalars['data']['tarjeta']);
    assertSame('12345', $numericScalars['data']['ticket']);

    // RegistroRepository::list rejects array/bool/object in query filters
    foreach ([
        ['q' => ['test']],
        ['estado' => ['INICIO']],
        ['since_id' => ['1']],
        ['limit' => true],
    ] as $badFilter) {
        $ex = assertThrows(HttpException::class, static function () use ($pdo, $badFilter, $caps): void {
            RegistroRepository::list($pdo, $badFilter, $caps, 'America/Caracas');
        });
        assertTrue($ex instanceof HttpException);
        assertSame(400, $ex->getStatusCode());
        assertSame('INVALID_FIELD_TYPE', $ex->getErrorCode());
    }

    // CierreRepository::create rejects array/bool/object in string fields
    foreach ([
        [
            'turno' => ['Diurno'],
            'fecha' => '08/12/2026',
            'hora' => '18:00:00',
            'mensajeCompleto' => 'Reporte válido',
        ],
        [
            'turno' => 'Diurno',
            'fecha' => '08/12/2026',
            'hora' => '18:00:00',
            'analista' => ['Andrés'],
            'mensajeCompleto' => 'Reporte válido',
        ],
        [
            'turno' => 'Diurno',
            'fecha' => '08/12/2026',
            'hora' => '18:00:00',
            'mensajeCompleto' => false,
        ],
    ] as $badCierre) {
        $ex = assertThrows(HttpException::class, static function () use ($pdo, $badCierre, $caps): void {
            CierreRepository::create($pdo, $badCierre, $caps);
        });
        assertTrue($ex instanceof HttpException);
        assertSame(400, $ex->getStatusCode());
        assertSame('INVALID_FIELD_TYPE', $ex->getErrorCode());
    }

    // CatalogRepository resolvers reject array/bool/object directly with INVALID_FIELD_TYPE
    foreach ([
        static fn () => CatalogRepository::resolveAnalistaId($pdo, null, ['Andres']),
        static fn () => CatalogRepository::resolveTipoFallaId($pdo, null, true),
        static fn () => CatalogRepository::resolveOrCreateEquipoId($pdo, null, (object) ['olt' => 'X']),
    ] as $call) {
        $ex = assertThrows(HttpException::class, $call);
        assertTrue($ex instanceof HttpException);
        assertSame(400, $ex->getStatusCode());
        assertSame('INVALID_FIELD_TYPE', $ex->getErrorCode());
    }
});

// Optional live MySQL integration check when TEST_MYSQL_DSN is configured
$mysqlDsn = getenv('TEST_MYSQL_DSN');
if (is_string($mysqlDsn) && trim($mysqlDsn) !== '') {
    test('MySQL integration smoke test via TEST_MYSQL_DSN', function () use ($mysqlDsn): void {
        $user = getenv('TEST_MYSQL_USER') ?: 'root';
        $pass = getenv('TEST_MYSQL_PASS');
        $pass = $pass === false ? '' : $pass;

        $pdo = new PDO($mysqlDsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);

        $caps = SchemaInspector::inspect($pdo);
        $catalogs = CatalogRepository::getAll($pdo);
        assertTrue(count($catalogs['analistas']) > 0);
        assertTrue(count($catalogs['tiposFalla']) > 0);
        assertTrue(count($catalogs['equipos']) > 0);

        $list = RegistroRepository::list($pdo, ['limit' => 5], $caps, 'America/Caracas');
        assertTrue($list['totalCount'] >= 0);
        assertTrue(count($list['data']) <= 5);

        $stats = RegistroRepository::getStats($pdo);
        assertSame($list['totalCount'], $stats['totalRows']);
    });
}
