<?php
declare(strict_types=1);

/**
 * Repository for shift-closing (cierre de jornada) reports when cierres_jornada migration is installed.
 */
final class CierreRepository
{
    /**
     * Lists persisted shift-closing reports ordered newest-first, or signals MIGRATION_REQUIRED.
     *
     * @param array<string, mixed> $capabilities
     * @return array{data: array<int, array<string, mixed>>, migrationRequired: bool}
     */
    public static function list(PDO $pdo, array $capabilities, int $limit = 30): array
    {
        if (empty($capabilities['hasCierresTable'])) {
            return [
                'data' => [],
                'migrationRequired' => true,
            ];
        }

        $safeLimit = max(1, min(200, $limit));

        $stmt = $pdo->prepare(
            "SELECT c.id, c.turno, c.fecha, c.hora, c.analista_id,
                    COALESCE(c.analista_nombre, a.nombre, '') AS analista_nombre,
                    c.mensaje_completo, c.created_at
             FROM cierres_jornada c
             LEFT JOIN analistas a ON a.id = c.analista_id
             ORDER BY c.id DESC
             LIMIT :limit"
        );
        $stmt->bindValue(':limit', $safeLimit, PDO::PARAM_INT);
        $stmt->execute();

        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        $data = array_map(static fn (array $row): array => [
            'id' => (int) $row['id'],
            'turno' => (string) $row['turno'],
            'fecha' => (string) $row['fecha'],
            'hora' => (string) $row['hora'],
            'analistaId' => $row['analista_id'] !== null && $row['analista_id'] !== ''
                ? (int) $row['analista_id']
                : null,
            'analistaNombre' => (string) ($row['analista_nombre'] ?? ''),
            'mensajeCompleto' => (string) $row['mensaje_completo'],
            'createdAt' => (string) ($row['created_at'] ?? ''),
        ], $rows);

        return [
            'data' => $data,
            'migrationRequired' => false,
        ];
    }

    /**
     * Persists a shift-closing report when cierres_jornada exists, otherwise throws HTTP 501 MIGRATION_REQUIRED.
     *
     * @param array<string, mixed> $input
     * @param array<string, mixed> $capabilities
     * @return array{id: int, persisted: bool, data: array<string, mixed>}
     */
    public static function create(PDO $pdo, array $input, array $capabilities): array
    {
        if (empty($capabilities['hasCierresTable'])) {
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

        $createdAt = (new DateTimeImmutable('now', new DateTimeZone('America/Caracas')))->format('Y-m-d H:i:s');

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

        $id = (int) $pdo->lastInsertId();

        return [
            'id' => $id,
            'persisted' => true,
            'data' => [
                'id' => $id,
                'turno' => $turno,
                'fecha' => $fecha,
                'hora' => $hora,
                'analistaId' => $analistaId,
                'analistaNombre' => $analistaNombre,
                'mensajeCompleto' => $mensajeCompleto,
                'createdAt' => $createdAt,
            ],
        ];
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
