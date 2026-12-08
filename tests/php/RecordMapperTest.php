<?php
declare(strict_types=1);

$srcDir = dirname(__DIR__, 2) . '/api/src';

require_once $srcDir . '/HttpException.php';
require_once $srcDir . '/Config.php';
require_once $srcDir . '/Database.php';
require_once $srcDir . '/SchemaInspector.php';
require_once $srcDir . '/RecordMapper.php';

/**
 * Runs a callback with isolated environment variables restored in finally.
 *
 * @param array<string, ?string> $overrides
 */
function withTempEnv(array $overrides, callable $fn): void
{
    $previousEnv = [];
    $previousSuperEnv = [];
    $hadSuperEnv = [];
    $previousServer = [];
    $hadServer = [];

    foreach ($overrides as $key => $value) {
        $previousEnv[$key] = getenv($key);
        $hadSuperEnv[$key] = array_key_exists($key, $_ENV);
        $hadServer[$key] = array_key_exists($key, $_SERVER);
        if ($hadSuperEnv[$key]) {
            $previousSuperEnv[$key] = $_ENV[$key];
        }
        if ($hadServer[$key]) {
            $previousServer[$key] = $_SERVER[$key];
        }

        if ($value === null) {
            putenv($key);
            unset($_ENV[$key], $_SERVER[$key]);
        } else {
            putenv($key . '=' . $value);
            $_ENV[$key] = $value;
            $_SERVER[$key] = $value;
        }
    }

    try {
        $fn();
    } finally {
        foreach ($overrides as $key => $_) {
            $prev = $previousEnv[$key];
            if ($prev === false) {
                putenv($key);
            } else {
                putenv($key . '=' . $prev);
            }

            if ($hadSuperEnv[$key]) {
                $_ENV[$key] = $previousSuperEnv[$key];
            } else {
                unset($_ENV[$key]);
            }

            if ($hadServer[$key]) {
                $_SERVER[$key] = $previousServer[$key];
            } else {
                unset($_SERVER[$key]);
            }
        }
    }
}

test('HttpException exposes statusCode, errorCode, details, and extends RuntimeException', function (): void {
    $ex = new HttpException(409, 'Evento ya finalizado', 'EVENT_ALREADY_FINALIZED', ['corr' => '0000279']);

    assertTrue($ex instanceof RuntimeException);
    assertSame(409, $ex->getStatusCode());
    assertSame('Evento ya finalizado', $ex->getMessage());
    assertSame('EVENT_ALREADY_FINALIZED', $ex->getErrorCode());
    assertSame(['corr' => '0000279'], $ex->getDetails());

    $caught = assertThrows(HttpException::class, static function (): void {
        throw new HttpException(422, 'Payload inválido', 'INVALID_PAYLOAD');
    }, 'Payload inválido');
    assertTrue($caught instanceof HttpException);
    assertSame(422, $caught->getStatusCode());

    $defaultEx = new HttpException(400, 'Bad request');
    assertSame(400, $defaultEx->getStatusCode());
    assertNull($defaultEx->getErrorCode());
    assertSame([], $defaultEx->getDetails());
});

test('Config::load returns XAMPP defaults when local config and env vars are absent', function (): void {
    $missingPath = sys_get_temp_dir() . '/noc_missing_config_' . uniqid('', true) . '.php';

    withTempEnv([
        'DB_HOST' => null,
        'DB_PORT' => null,
        'DB_NAME' => null,
        'DB_USER' => null,
        'DB_PASS' => null,
        'APP_TIMEZONE' => null,
        'CORS_ALLOWED_ORIGINS' => null,
    ], function () use ($missingPath): void {
        $config = Config::load($missingPath);

        assertSame('127.0.0.1', $config['db_host']);
        assertSame(3306, $config['db_port']);
        assertSame('registros_noc', $config['db_name']);
        assertSame('root', $config['db_user']);
        assertSame('', $config['db_pass']);
        assertSame('utf8mb4', $config['db_charset']);
        assertSame('America/Caracas', $config['timezone']);
        assertSame(['*'], $config['cors_allowed_origins']);
    });
});

test('Config::load applies local config file overrides and prioritizes environment variables', function (): void {
    $tempFile = tempnam(sys_get_temp_dir(), 'noc_cfg_');
    assertTrue($tempFile !== false, 'Failed to create temp config file');

    $phpContent = <<<'PHP'
<?php
return [
    'db_host' => '10.10.1.25',
    'db_port' => 3307,
    'db_name' => 'noc_staging',
    'db_user' => 'noc_stage',
    'db_pass' => 'stage_secret',
    'cors_allowed_origins' => ['https://staging.example.com'],
];
PHP;
    file_put_contents($tempFile, $phpContent);

    try {
        withTempEnv([
            'DB_HOST' => null,
            'DB_PORT' => null,
            'DB_NAME' => null,
            'DB_USER' => null,
            'DB_PASS' => null,
            'APP_TIMEZONE' => null,
            'CORS_ALLOWED_ORIGINS' => null,
        ], function () use ($tempFile): void {
            $localOnly = Config::load($tempFile);
            assertSame('10.10.1.25', $localOnly['db_host']);
            assertSame(3307, $localOnly['db_port']);
            assertSame('noc_staging', $localOnly['db_name']);
            assertSame('noc_stage', $localOnly['db_user']);
            assertSame('stage_secret', $localOnly['db_pass']);
            assertSame('utf8mb4', $localOnly['db_charset']);
            assertSame('America/Caracas', $localOnly['timezone']);
            assertSame(['https://staging.example.com'], $localOnly['cors_allowed_origins']);
        });

        withTempEnv([
            'DB_HOST' => 'mysql.prod.internal',
            'DB_PORT' => '3308',
            'DB_NAME' => 'noc_prod',
            'DB_USER' => 'noc_prod_user',
            'DB_PASS' => '',
            'APP_TIMEZONE' => 'UTC',
            'CORS_ALLOWED_ORIGINS' => 'https://app.example.com, https://workers.example.dev , ',
        ], function () use ($tempFile): void {
            $envOverride = Config::load($tempFile);
            assertSame('mysql.prod.internal', $envOverride['db_host']);
            assertSame(3308, $envOverride['db_port']);
            assertSame('noc_prod', $envOverride['db_name']);
            assertSame('noc_prod_user', $envOverride['db_user']);
            assertSame('', $envOverride['db_pass']);
            assertSame('UTC', $envOverride['timezone']);
            assertSame(['https://app.example.com', 'https://workers.example.dev'], $envOverride['cors_allowed_origins']);
        });
    } finally {
        if (is_file($tempFile)) {
            unlink($tempFile);
        }
    }
});

test('RecordMapper extracts correlativo numbers, pads to 7 digits, and formats event IDs', function (): void {
    assertSame(279, RecordMapper::extractCorrelativo('EV-F-0000279'));
    assertSame(1, RecordMapper::extractCorrelativo('EV-I-0000001'));
    assertSame(280, RecordMapper::extractCorrelativo('280'));
    assertSame(0, RecordMapper::extractCorrelativo(null));
    assertSame(0, RecordMapper::extractCorrelativo(''));
    assertSame(0, RecordMapper::extractCorrelativo('EV-I-0000000'));
    assertSame(0, RecordMapper::extractCorrelativo('invalid-id'));

    assertSame('0000280', RecordMapper::padCorrelativo(280));
    assertSame('0000001', RecordMapper::padCorrelativo(1));

    assertSame('EV-I-0000280', RecordMapper::formatEventId('INICIO', 280));
    assertSame('EV-F-0000280', RecordMapper::formatEventId('FINALIZACION', 280));
    assertSame('EV-A-0000280', RecordMapper::formatEventId('ACTUALIZACION', 280));
});

test('RecordMapper::normalizeTime formats HH:MM:SS and H:MM into HH:MM and returns empty for null', function (): void {
    assertSame('09:19', RecordMapper::normalizeTime('09:19:00'));
    assertSame('08:05', RecordMapper::normalizeTime('8:05:00'));
    assertSame('14:30', RecordMapper::normalizeTime('14:30'));
    assertSame('', RecordMapper::normalizeTime(null));
    assertSame('', RecordMapper::normalizeTime(''));
    assertSame('', RecordMapper::normalizeTime('   '));
});

test('RecordMapper::parseDurationMinutes parses all Spanish duration variants and rejects errors', function (): void {
    assertSame(20, RecordMapper::parseDurationMinutes('20 minutos'));
    assertSame(1571, RecordMapper::parseDurationMinutes('1 día 2 horas 11 minutos'));
    assertSame(2910, RecordMapper::parseDurationMinutes('48 h 30 min'));
    assertSame(410, RecordMapper::parseDurationMinutes('6 hora(s) 50 minuto(s)'));
    assertSame(0, RecordMapper::parseDurationMinutes('0 min'));
    assertSame(281, RecordMapper::parseDurationMinutes('4 horas y 41 minutos'));
    assertSame(1490, RecordMapper::parseDurationMinutes('1 día 50 minutos'));
    assertSame(180, RecordMapper::parseDurationMinutes('3 horas'));
    assertNull(RecordMapper::parseDurationMinutes('Error: Fecha final menor a la inicial'));
    assertNull(RecordMapper::parseDurationMinutes(null));
    assertNull(RecordMapper::parseDurationMinutes(''));
});

test('RecordMapper::deriveTimestamp uses created_at when present', function (): void {
    $ts = RecordMapper::deriveTimestamp([
        'estado' => 'INICIO',
        'fecha_inicio' => '2026-12-08',
        'hora_inicio' => '08:00:00',
        'created_at' => '2026-12-08 14:30:00',
    ], 'America/Caracas');

    assertSame('2026-12-08T14:30:00-04:00', $ts);
});

test('RecordMapper::deriveTimestamp derives ISO timestamp for INICIO without created_at', function (): void {
    $ts = RecordMapper::deriveTimestamp([
        'estado' => 'INICIO',
        'fecha_inicio' => '2026-12-08',
        'hora_inicio' => '08:00:00',
        'hora_accion' => null,
        'tiempo_afectacion' => null,
    ], 'America/Caracas');

    assertSame('2026-12-08T08:00:00-04:00', $ts);
});

test('RecordMapper::deriveTimestamp handles multi-day duration on FINALIZACION without created_at', function (): void {
    $ts = RecordMapper::deriveTimestamp([
        'estado' => 'FINALIZACION',
        'fecha_inicio' => '2026-12-05',
        'hora_inicio' => '08:00:00',
        'hora_accion' => '08:30:00',
        'tiempo_afectacion' => '48 h 30 min',
    ], 'America/Caracas');

    assertSame('2026-12-07T08:30:00-04:00', $ts);
});

test('RecordMapper::deriveTimestamp adds 1 day on midnight rollover when duration is unparseable', function (): void {
    $ts = RecordMapper::deriveTimestamp([
        'estado' => 'FINALIZACION',
        'fecha_inicio' => '2026-11-20',
        'hora_inicio' => '23:47:00',
        'hora_accion' => '01:24:00',
        'tiempo_afectacion' => 'Error: Fecha final menor a la inicial',
    ], 'America/Caracas');

    assertSame('2026-11-21T01:24:00-04:00', $ts);
});

test('RecordMapper::deriveTimestamp uses explicit fecha_accion when available without created_at', function (): void {
    $ts = RecordMapper::deriveTimestamp([
        'estado' => 'ACTUALIZACION',
        'fecha_inicio' => '2026-12-05',
        'hora_inicio' => '08:00:00',
        'fecha_accion' => '2026-12-06',
        'hora_accion' => '10:15:00',
        'tiempo_afectacion' => null,
    ], 'America/Caracas');

    assertSame('2026-12-06T10:15:00-04:00', $ts);
});

test('RecordMapper::deriveTimestamp uses fecha_actualizacion on follow-up rows when created_at is absent', function (): void {
    $ts = RecordMapper::deriveTimestamp([
        'estado' => 'ACTUALIZACION',
        'fecha_inicio' => '2026-12-05',
        'hora_inicio' => '08:00:00',
        'hora_accion' => '16:45:00',
        'fecha_actualizacion' => '2026-12-08 16:45:00',
    ], 'America/Caracas');

    assertSame('2026-12-08T16:45:00-04:00', $ts);

    $tsWithoutHoraAccion = RecordMapper::deriveTimestamp([
        'estado' => 'ACTUALIZACION',
        'fecha_inicio' => '2026-12-05',
        'hora_inicio' => '08:00:00',
        'hora_accion' => null,
        'fecha_actualizacion' => '2026-12-08 17:10:00',
    ], 'America/Caracas');

    assertSame('2026-12-08T17:10:00-04:00', $tsWithoutHoraAccion);
});

test('RecordMapper::mapRowToFrontend maps fields accurately, preserves usuarios=0, handles nulls, and omits origen', function (): void {
    $rowZeroUsers = [
        'id' => '37',
        'id_evento' => 'EV-I-0000155',
        'estado' => 'INICIO',
        'analista_id' => '10',
        'analista_nombre' => 'Valentina Noriega',
        'fecha_inicio' => '2026-11-20',
        'hora_inicio' => '16:36:00',
        'hora_accion' => null,
        'tipo_falla_id' => '4',
        'tipo_falla_desc' => 'Falla eléctrica en el HUB',
        'equipo_id' => '22',
        'equipo_desc' => 'HUB-VISTA-HERMOSA-CORPOELEC',
        'origen' => 'LEGACY_VAL',
        'tarjeta' => null,
        'pon' => null,
        'caja_nap' => null,
        'coordenadas' => null,
        'usuarios' => '0',
        'ticket' => 'ST',
        'tiempo_afectacion' => null,
        'observacion' => 'Se presenta falla eléctrica en el HUB',
        'acciones' => 'Verificación de tablero',
    ];

    $mapped = RecordMapper::mapRowToFrontend($rowZeroUsers, 'America/Caracas');

    assertSame(37, $mapped['dbId']);
    assertSame('EV-I-0000155', $mapped['id']);
    assertSame('INICIO', $mapped['estado']);
    assertSame('Valentina Noriega', $mapped['analista']);
    assertSame(10, $mapped['analistaId']);
    assertSame('2026-11-20', $mapped['fecha']);
    assertSame('16:36', $mapped['hora']);
    assertSame('', $mapped['horaAccion']);
    assertSame('Falla eléctrica en el HUB', $mapped['tipoFalla']);
    assertSame(4, $mapped['tipoFallaId']);
    assertSame('HUB-VISTA-HERMOSA-CORPOELEC', $mapped['olt']);
    assertSame(22, $mapped['equipoId']);
    assertSame('', $mapped['tarjeta']);
    assertSame('', $mapped['pon']);
    assertSame('', $mapped['cajaNap']);
    assertSame('', $mapped['coordenadasNap']);
    assertSame(0, $mapped['usuarios']);
    assertSame('ST', $mapped['ticket']);
    assertSame('', $mapped['tiempoAfectacion']);
    assertSame('Se presenta falla eléctrica en el HUB', $mapped['observacion']);
    assertSame('Verificación de tablero', $mapped['acciones']);
    assertSame('2026-11-20T16:36:00-04:00', $mapped['timestamp']);
    assertSame('INICIO', $mapped['tipoRegistro']);
    assertArrayNotHasKey('origen', $mapped);

    $rowWithNulls = [
        'id' => 406,
        'id_evento' => 'EV-F-0000279',
        'estado' => 'FINALIZACION',
        'analista_id' => null,
        'analista_nombre' => null,
        'fecha_inicio' => '2026-12-08',
        'hora_inicio' => '08:00:00',
        'hora_accion' => '08:18:00',
        'tipo_falla_id' => null,
        'tipo_falla_desc' => null,
        'equipo_id' => 7,
        'equipo_desc' => 'OLT2-N5BDPZ-ZONA3',
        'origen' => null,
        'tarjeta' => null,
        'pon' => null,
        'caja_nap' => null,
        'coordenadas' => null,
        'usuarios' => null,
        'ticket' => null,
        'tiempo_afectacion' => '18 min',
        'observacion' => 'Se registro reinicio de OLT. servicios operativos.',
    ];

    $mappedNulls = RecordMapper::mapRowToFrontend($rowWithNulls, 'America/Caracas');

    assertSame(406, $mappedNulls['dbId']);
    assertSame('', $mappedNulls['analista']);
    assertNull($mappedNulls['analistaId']);
    assertSame('', $mappedNulls['tipoFalla']);
    assertNull($mappedNulls['tipoFallaId']);
    assertSame('', $mappedNulls['usuarios']);
    assertSame('', $mappedNulls['acciones']);
    assertSame('2026-12-08T08:18:00-04:00', $mappedNulls['timestamp']);
    assertSame('FINALIZACION', $mappedNulls['tipoRegistro']);
    assertSame('', $mappedNulls['fechaActualizacion']);
    assertSame('', $mappedNulls['observacionActualizacion']);
    assertArrayNotHasKey('origen', $mappedNulls);

    $rowWithTracking = $rowWithNulls;
    $rowWithTracking['fecha_actualizacion'] = '2026-12-08 08:18:00';
    $rowWithTracking['observacion_actualizacion'] = '[2026-12-08 08:18 · FINALIZACION] Servicios operativos';
    $mappedTracking = RecordMapper::mapRowToFrontend($rowWithTracking, 'America/Caracas');
    assertSame('2026-12-08 08:18:00', $mappedTracking['fechaActualizacion']);
    assertSame('[2026-12-08 08:18 · FINALIZACION] Servicios operativos', $mappedTracking['observacionActualizacion']);
});

test('Database and SchemaInspector classes are loadable with expected public methods', function (): void {
    assertTrue(method_exists(Database::class, 'createPdo'));
    assertTrue(method_exists(SchemaInspector::class, 'inspect'));
});
