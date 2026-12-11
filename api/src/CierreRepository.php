<?php
declare(strict_types=1);

/**
 * Repository for shift-closing (cierre de jornada) reports backed by JSON storage and optional MySQL cierres_jornada.
 */
final class CierreRepository
{
    /**
     * Lists persisted shift-closing reports ordered newest-first, supporting JSON store, MySQL merge, and month filter.
     *
     * @param array<string, mixed> $capabilities
     * @return array{data: array<int, array<string, mixed>>, migrationRequired: bool, storage?: string}
     */
    public static function list(
        PDO $pdo,
        array $capabilities,
        int $limit = 30,
        ?string $jsonPath = null,
        ?string $month = null
    ): array {
        $hasTable = !empty($capabilities['hasCierresTable']);
        $cleanJsonPath = $jsonPath !== null ? trim($jsonPath) : '';
        $hasJson = $cleanJsonPath !== '';

        if (!$hasTable && !$hasJson) {
            return [
                'data' => [],
                'migrationRequired' => true,
            ];
        }

        $cleanMonth = $month !== null ? trim($month) : '';
        if ($cleanMonth !== '' && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $cleanMonth) !== 1) {
            throw new HttpException(400, 'El parámetro month es inválido', 'INVALID_FILTER');
        }

        $safeLimit = max(1, min(200, $limit));
        $entries = $hasJson ? CierreJsonStore::readAll($cleanJsonPath) : [];

        if ($hasTable) {
            $seenDbIds = [];
            foreach ($entries as $entry) {
                if (isset($entry['dbId']) && is_int($entry['dbId']) && $entry['dbId'] > 0) {
                    $seenDbIds[$entry['dbId']] = true;
                }
            }

            $sqlLimit = $cleanMonth !== '' ? 200 : $safeLimit;
            $stmt = $pdo->prepare(
                "SELECT c.id, c.turno, c.fecha, c.hora, c.analista_id,
                        COALESCE(c.analista_nombre, a.nombre, '') AS analista_nombre,
                        c.mensaje_completo, c.created_at
                 FROM cierres_jornada c
                 LEFT JOIN analistas a ON a.id = c.analista_id
                 ORDER BY c.id DESC
                 LIMIT :limit"
            );
            $stmt->bindValue(':limit', $sqlLimit, PDO::PARAM_INT);
            $stmt->execute();

            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
            foreach ($rows as $row) {
                $dbId = (int) $row['id'];
                if ($hasJson && isset($seenDbIds[$dbId])) {
                    continue;
                }
                $fecha = (string) $row['fecha'];
                $createdAt = (string) ($row['created_at'] ?? '');
                $entries[] = [
                    'id' => $dbId,
                    'dbId' => $dbId,
                    'turno' => (string) $row['turno'],
                    'fecha' => $fecha,
                    'fechaIso' => CierreJsonStore::normalizeFechaIso($fecha, $createdAt),
                    'hora' => (string) $row['hora'],
                    'analistaId' => $row['analista_id'] !== null && $row['analista_id'] !== ''
                        ? (int) $row['analista_id']
                        : null,
                    'analistaNombre' => (string) ($row['analista_nombre'] ?? ''),
                    'proveedor' => '',
                    'antenas' => '',
                    'adicional' => '',
                    'eventos' => [],
                    'resumen' => [
                        'totalEventos' => 0,
                        'activos' => 0,
                        'finalizados' => 0,
                    ],
                    'mensajeCompleto' => (string) $row['mensaje_completo'],
                    'createdAt' => $createdAt,
                ];
            }
        }

        if ($cleanMonth !== '') {
            $entries = array_values(array_filter(
                $entries,
                static function (array $entry) use ($cleanMonth): bool {
                    $fechaIso = (string) ($entry['fechaIso'] ?? '');
                    if ($fechaIso === '') {
                        $fechaIso = CierreJsonStore::normalizeFechaIso(
                            (string) ($entry['fecha'] ?? ''),
                            (string) ($entry['createdAt'] ?? '')
                        );
                    }
                    return $fechaIso !== '' && substr($fechaIso, 0, 7) === $cleanMonth;
                }
            ));
        }

        if ($hasJson) {
            $entries = CierreJsonStore::sortEntriesNewestFirst($entries);
        }

        $storage = ($hasTable && $hasJson) ? 'mysql+json' : ($hasJson ? 'json' : 'mysql');

        return [
            'data' => array_slice($entries, 0, $safeLimit),
            'migrationRequired' => false,
            'storage' => $storage,
        ];
    }

    /**
     * Persists a shift-closing report to JSON store and/or cierres_jornada MySQL table.
     *
     * @param array<string, mixed> $input
     * @param array<string, mixed> $capabilities
     * @return array{id: int|string, persisted: bool, storage: string, data: array<string, mixed>}
     */
    public static function create(
        PDO $pdo,
        array $input,
        array $capabilities,
        ?string $jsonPath = null,
        string $timezone = 'America/Caracas'
    ): array {
        $hasTable = !empty($capabilities['hasCierresTable']);
        $cleanJsonPath = $jsonPath !== null ? trim($jsonPath) : '';
        $hasJson = $cleanJsonPath !== '';

        if (!$hasTable && !$hasJson) {
            throw new HttpException(
                501,
                'La tabla cierres_jornada no está instalada; ejecuta database/migrations/001_enhancements.sql',
                'MIGRATION_REQUIRED'
            );
        }

        $turno = CatalogRepository::readScalarString($input['turno'] ?? null, 'turno');
        $fecha = CatalogRepository::readScalarString($input['fecha'] ?? null, 'fecha');
        $hora = CatalogRepository::readScalarString($input['hora'] ?? null, 'hora');
        $analistaNombre = CatalogRepository::readScalarString(
            $input['analista'] ?? $input['analistaNombre'] ?? $input['analista_nombre'] ?? null,
            'analista'
        );
        $analistaIdInput = $input['analistaId'] ?? $input['analista_id'] ?? null;
        $mensajeCompleto = CatalogRepository::readScalarString(
            $input['mensajeCompleto'] ?? $input['mensaje_completo'] ?? null,
            'mensajeCompleto'
        );
        $proveedor = CatalogRepository::readScalarString($input['proveedor'] ?? null, 'proveedor');
        $antenas = CatalogRepository::readScalarString($input['antenas'] ?? null, 'antenas');
        $adicional = CatalogRepository::readScalarString($input['adicional'] ?? null, 'adicional');
        $eventos = self::normalizeEventos($input['eventos'] ?? null);

        $missing = [];
        if ($turno === '') {
            $missing[] = 'Turno';
        }
        if ($fecha === '') {
            $missing[] = 'Fecha';
        }
        if ($hora === '') {
            $missing[] = 'Hora';
        }
        if ($mensajeCompleto === '') {
            $missing[] = 'Mensaje del cierre';
        }

        if ($missing !== []) {
            throw new HttpException(
                400,
                'Faltan campos obligatorios para el cierre de jornada: ' . implode(', ', $missing),
                'MISSING_REQUIRED_FIELDS',
                ['missing' => $missing]
            );
        }

        self::assertMaxLength($turno, 30, 'Turno');
        self::assertMaxLength($fecha, 20, 'Fecha');
        self::assertMaxLength($hora, 20, 'Hora');
        if ($analistaNombre !== '') {
            self::assertMaxLength($analistaNombre, 100, 'Analista');
        }

        $analistaId = CatalogRepository::resolveAnalistaId($pdo, $analistaIdInput, $analistaNombre);
        if ($analistaId !== null && $analistaNombre === '') {
            $lookupStmt = $pdo->prepare('SELECT nombre FROM analistas WHERE id = :id LIMIT 1');
            $lookupStmt->bindValue(':id', $analistaId, PDO::PARAM_INT);
            $lookupStmt->execute();
            $foundNombre = $lookupStmt->fetchColumn();
            if (is_string($foundNombre) && trim($foundNombre) !== '') {
                $analistaNombre = trim($foundNombre);
            }
        }

        $tz = new DateTimeZone($timezone !== '' ? $timezone : 'America/Caracas');
        $nowDt = new DateTimeImmutable('now', $tz);
        $createdAt = $nowDt->format('Y-m-d H:i:s');
        $fechaIso = CierreJsonStore::normalizeFechaIso($fecha, $createdAt);

        $activos = 0;
        $finalizados = 0;
        foreach ($eventos as $ev) {
            if (strtoupper($ev['estado']) === 'FINALIZACION') {
                $finalizados += 1;
            } else {
                $activos += 1;
            }
        }

        $dbId = null;
        if ($hasTable) {
            $stmt = $pdo->prepare(
                'INSERT INTO cierres_jornada (turno, fecha, hora, analista_id, analista_nombre, mensaje_completo, created_at)
                 VALUES (:turno, :fecha, :hora, :analista_id, :analista_nombre, :mensaje_completo, :created_at)'
            );
            $stmt->bindValue(':turno', $turno, PDO::PARAM_STR);
            $stmt->bindValue(':fecha', $fecha, PDO::PARAM_STR);
            $stmt->bindValue(':hora', $hora, PDO::PARAM_STR);
            if ($analistaId === null) {
                $stmt->bindValue(':analista_id', null, PDO::PARAM_NULL);
            } else {
                $stmt->bindValue(':analista_id', $analistaId, PDO::PARAM_INT);
            }
            if ($analistaNombre === '') {
                $stmt->bindValue(':analista_nombre', null, PDO::PARAM_NULL);
            } else {
                $stmt->bindValue(':analista_nombre', $analistaNombre, PDO::PARAM_STR);
            }
            $stmt->bindValue(':mensaje_completo', $mensajeCompleto, PDO::PARAM_STR);
            $stmt->bindValue(':created_at', $createdAt, PDO::PARAM_STR);
            $stmt->execute();

            $dbId = (int) $pdo->lastInsertId();
        }

        $entryId = $hasJson
            ? 'cierre-' . $nowDt->format('Ymd-His') . '-' . bin2hex(random_bytes(3))
            : $dbId;

        $entry = [
            'id' => $entryId,
            'dbId' => $dbId,
            'turno' => $turno,
            'fecha' => $fecha,
            'fechaIso' => $fechaIso,
            'hora' => $hora,
            'analistaId' => $analistaId,
            'analistaNombre' => $analistaNombre,
            'proveedor' => $proveedor,
            'antenas' => $antenas,
            'adicional' => $adicional,
            'eventos' => $eventos,
            'resumen' => [
                'totalEventos' => count($eventos),
                'activos' => $activos,
                'finalizados' => $finalizados,
            ],
            'mensajeCompleto' => $mensajeCompleto,
            'createdAt' => $createdAt,
        ];

        if ($hasJson) {
            $entry = CierreJsonStore::append($cleanJsonPath, $entry, $timezone);
        }

        $storage = ($hasTable && $hasJson) ? 'mysql+json' : ($hasJson ? 'json' : 'mysql');

        return [
            'id' => $dbId ?? $entry['id'],
            'persisted' => true,
            'storage' => $storage,
            'data' => $entry,
        ];
    }

    /**
     * Normalizes optional selected event summaries included in a cierre payload.
     *
     * @return array<int, array<string, mixed>>
     */
    private static function normalizeEventos(mixed $rawEventos): array
    {
        if ($rawEventos === null) {
            return [];
        }
        if (!is_array($rawEventos)) {
            throw new HttpException(
                400,
                'El campo eventos debe ser una lista válida',
                'INVALID_FIELD_TYPE',
                ['field' => 'eventos']
            );
        }

        $normalized = [];
        foreach ($rawEventos as $item) {
            if (!is_array($item)) {
                throw new HttpException(
                    400,
                    'Cada elemento de eventos debe ser un objeto válido',
                    'INVALID_FIELD_TYPE',
                    ['field' => 'eventos']
                );
            }

            $usuariosRaw = $item['usuarios'] ?? null;
            $usuarios = ($usuariosRaw === null || $usuariosRaw === '')
                ? 0
                : (is_numeric($usuariosRaw) ? (int) $usuariosRaw : 0);

            $normalized[] = [
                'id' => CatalogRepository::readScalarString($item['id'] ?? null, 'eventos[].id'),
                'corr' => CatalogRepository::readScalarString($item['corr'] ?? null, 'eventos[].corr'),
                'estado' => CatalogRepository::readScalarString($item['estado'] ?? null, 'eventos[].estado'),
                'tipoFalla' => CatalogRepository::readScalarString($item['tipoFalla'] ?? null, 'eventos[].tipoFalla'),
                'olt' => CatalogRepository::readScalarString($item['olt'] ?? null, 'eventos[].olt'),
                'ticket' => CatalogRepository::readScalarString($item['ticket'] ?? null, 'eventos[].ticket'),
                'usuarios' => $usuarios,
                'tiempoAfectacion' => CatalogRepository::readScalarString(
                    $item['tiempoAfectacion'] ?? null,
                    'eventos[].tiempoAfectacion'
                ),
            ];
        }

        return $normalized;
    }

    private static function assertMaxLength(string $value, int $maxLength, string $label): void
    {
        if (CatalogRepository::utf8Length($value) > $maxLength) {
            throw new HttpException(
                400,
                "{$label} excede el máximo de {$maxLength} caracteres",
                'FIELD_TOO_LONG',
                ['field' => $label, 'maxLength' => $maxLength]
            );
        }
    }
}
