<?php
declare(strict_types=1);

/**
 * Repository for reading and resolving NOC catalog tables (analistas, tipos_de_fallas, equipo_hub_olt).
 */
final class CatalogRepository
{
    /** @var array<string, string> */
    private const ACCENT_MAP = [
        'Á' => 'a', 'À' => 'a', 'Â' => 'a', 'Ä' => 'a', 'Ã' => 'a', 'Å' => 'a',
        'á' => 'a', 'à' => 'a', 'â' => 'a', 'ä' => 'a', 'ã' => 'a', 'å' => 'a',
        'É' => 'e', 'È' => 'e', 'Ê' => 'e', 'Ë' => 'e',
        'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e',
        'Í' => 'i', 'Ì' => 'i', 'Î' => 'i', 'Ï' => 'i',
        'í' => 'i', 'ì' => 'i', 'î' => 'i', 'ï' => 'i',
        'Ó' => 'o', 'Ò' => 'o', 'Ô' => 'o', 'Ö' => 'o', 'Õ' => 'o',
        'ó' => 'o', 'ò' => 'o', 'ô' => 'o', 'ö' => 'o', 'õ' => 'o',
        'Ú' => 'u', 'Ù' => 'u', 'Û' => 'u', 'Ü' => 'u',
        'ú' => 'u', 'ù' => 'u', 'û' => 'u', 'ü' => 'u',
        'Ñ' => 'n', 'ñ' => 'n',
        'Ç' => 'c', 'ç' => 'c',
        'Ý' => 'y', 'ý' => 'y', 'ÿ' => 'y',
    ];

    /**
     * Normalizes catalog labels for accent-insensitive, case-insensitive comparison.
     */
    public static function normalizeLabel(string $value): string
    {
        $normalized = $value;
        if (class_exists('Normalizer')) {
            $decomposed = Normalizer::normalize($normalized, Normalizer::FORM_D);
            if ($decomposed !== false) {
                $normalized = $decomposed;
            }
        }

        $strippedMarks = preg_replace('/\p{Mn}+/u', '', $normalized);
        if ($strippedMarks !== null) {
            $normalized = $strippedMarks;
        }

        $normalized = strtr($normalized, self::ACCENT_MAP);
        $normalized = function_exists('mb_strtolower')
            ? mb_strtolower($normalized, 'UTF-8')
            : strtolower($normalized);

        $collapsed = preg_replace('/\s+/u', ' ', $normalized);
        if ($collapsed === null) {
            $collapsed = preg_replace('/\s+/', ' ', $normalized) ?? $normalized;
        }

        return trim($collapsed);
    }

    /**
     * Validates and trims an untrusted scalar string input, rejecting arrays, objects, and booleans.
     */
    public static function readScalarString(mixed $value, string $fieldLabel = 'campo'): string
    {
        if ($value === null) {
            return '';
        }
        if (is_bool($value) || !is_scalar($value)) {
            throw new HttpException(
                400,
                "El campo {$fieldLabel} debe ser un texto válido",
                'INVALID_FIELD_TYPE',
                ['field' => $fieldLabel]
            );
        }

        return trim((string) $value);
    }

    /**
     * Counts UTF-8 characters safely without requiring ext-mbstring.
     */
    public static function utf8Length(string $value): int
    {
        if (function_exists('mb_strlen')) {
            return mb_strlen($value, 'UTF-8');
        }
        $count = preg_match_all('/./us', $value);
        return $count === false ? strlen($value) : $count;
    }

    /**
     * @return array{
     *   analistas: array<int, array{id: int, nombre: string, nivel: ?string}>,
     *   tiposFalla: array<int, array{id: int, descripcion: string}>,
     *   equipos: array<int, array{id: int, descripcion: string}>
     * }
     */
    public static function getAll(PDO $pdo): array
    {
        $analistasStmt = $pdo->prepare('SELECT id, nombre, nivel FROM analistas ORDER BY nombre ASC, id ASC');
        $analistasStmt->execute();
        $analistas = array_map(static fn (array $row): array => [
            'id' => (int) $row['id'],
            'nombre' => (string) $row['nombre'],
            'nivel' => $row['nivel'] !== null ? (string) $row['nivel'] : null,
        ], $analistasStmt->fetchAll(PDO::FETCH_ASSOC));

        $tiposStmt = $pdo->prepare('SELECT id, descripcion FROM tipos_de_fallas ORDER BY id ASC');
        $tiposStmt->execute();
        $tiposFalla = array_map(static fn (array $row): array => [
            'id' => (int) $row['id'],
            'descripcion' => (string) $row['descripcion'],
        ], $tiposStmt->fetchAll(PDO::FETCH_ASSOC));

        $equiposStmt = $pdo->prepare('SELECT id, descripcion FROM equipo_hub_olt ORDER BY descripcion ASC, id ASC');
        $equiposStmt->execute();
        $equipos = array_map(static fn (array $row): array => [
            'id' => (int) $row['id'],
            'descripcion' => (string) $row['descripcion'],
        ], $equiposStmt->fetchAll(PDO::FETCH_ASSOC));

        return [
            'analistas' => $analistas,
            'tiposFalla' => $tiposFalla,
            'equipos' => $equipos,
        ];
    }

    public static function resolveAnalistaId(PDO $pdo, mixed $id, mixed $nombre): ?int
    {
        $parsedId = self::parseOptionalPositiveId($id, 'ID de analista inválido', 'INVALID_ANALISTA');
        if ($parsedId !== null) {
            if (!self::recordExistsById($pdo, 'analistas', $parsedId)) {
                throw new HttpException(400, 'El analista especificado no existe', 'INVALID_ANALISTA');
            }
            return $parsedId;
        }

        $trimmed = self::readScalarString($nombre, 'analista');
        if ($trimmed === '' || self::isUnassignedAnalyst($trimmed)) {
            return null;
        }

        $stmt = $pdo->prepare('SELECT id, nombre FROM analistas ORDER BY id ASC');
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        return self::matchCatalogRow($rows, 'nombre', $trimmed);
    }

    public static function resolveTipoFallaId(PDO $pdo, mixed $id, mixed $descripcion): ?int
    {
        $parsedId = self::parseOptionalPositiveId($id, 'ID de tipo de falla inválido', 'INVALID_TIPO_FALLA');
        if ($parsedId !== null) {
            if (!self::recordExistsById($pdo, 'tipos_de_fallas', $parsedId)) {
                throw new HttpException(400, 'El tipo de falla especificado no existe', 'INVALID_TIPO_FALLA');
            }
            return $parsedId;
        }

        $trimmed = self::readScalarString($descripcion, 'tipoFalla');
        if ($trimmed === '') {
            return null;
        }

        $stmt = $pdo->prepare('SELECT id, descripcion FROM tipos_de_fallas ORDER BY id ASC');
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $matched = self::matchCatalogRow($rows, 'descripcion', $trimmed);
        if ($matched === null) {
            throw new HttpException(400, 'Tipo de falla no válido: ' . $trimmed, 'INVALID_TIPO_FALLA');
        }

        return $matched;
    }

    public static function resolveOrCreateEquipoId(
        PDO $pdo,
        mixed $id,
        mixed $descripcion,
        ?int $maxLength = 150
    ): ?int {
        $parsedId = self::parseOptionalPositiveId($id, 'ID de equipo HUB/OLT inválido', 'INVALID_EQUIPO');
        if ($parsedId !== null) {
            if (!self::recordExistsById($pdo, 'equipo_hub_olt', $parsedId)) {
                throw new HttpException(400, 'El equipo HUB/OLT especificado no existe', 'INVALID_EQUIPO');
            }
            return $parsedId;
        }

        $trimmed = self::readScalarString($descripcion, 'olt');
        if ($trimmed === '') {
            return null;
        }

        if ($maxLength !== null && $maxLength > 0 && self::utf8Length($trimmed) > $maxLength) {
            throw new HttpException(
                400,
                "La descripción del equipo HUB/OLT excede el máximo de {$maxLength} caracteres",
                'EQUIPO_TOO_LONG',
                ['maxLength' => $maxLength]
            );
        }

        $existingId = self::findEquipoIdByDescription($pdo, $trimmed);
        if ($existingId !== null) {
            return $existingId;
        }

        $driver = strtolower((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME));
        $insertSql = $driver === 'sqlite'
            ? 'INSERT OR IGNORE INTO equipo_hub_olt (descripcion) VALUES (:desc)'
            : 'INSERT IGNORE INTO equipo_hub_olt (descripcion) VALUES (:desc)';

        $insertStmt = $pdo->prepare($insertSql);
        $insertStmt->execute([':desc' => $trimmed]);

        if ($insertStmt->rowCount() > 0) {
            $insertedId = (int) $pdo->lastInsertId();
            if ($insertedId > 0) {
                return $insertedId;
            }
        }

        $resolved = self::findEquipoIdByDescription($pdo, $trimmed);
        if ($resolved === null) {
            throw new HttpException(500, 'No se pudo resolver el equipo HUB/OLT', 'EQUIPO_RESOLUTION_FAILED');
        }

        return $resolved;
    }

    /**
     * Parses and validates a required positive integer ID.
     */
    public static function parseRequiredPositiveId(
        mixed $id,
        string $errorMessage = 'El ID es inválido',
        string $errorCode = 'INVALID_ID'
    ): int {
        $parsed = self::parseOptionalPositiveId($id, $errorMessage, $errorCode);
        if ($parsed === null || $parsed <= 0) {
            throw new HttpException(400, $errorMessage, $errorCode);
        }
        return $parsed;
    }

    /**
     * Creates a new analyst in the analistas table.
     *
     * @param array<string, mixed> $payload
     * @return array{id: int, nombre: string, nivel: ?string}
     */
    public static function createAnalista(PDO $pdo, array $payload, int $maxLength = 100): array
    {
        $nombre = self::validateCatalogValue(
            $payload['nombre'] ?? null,
            'nombre',
            'El nombre del analista es obligatorio',
            $maxLength,
            "El nombre del analista excede el máximo de {$maxLength} caracteres",
            'VALUE_TOO_LONG'
        );
        if (self::isUnassignedAnalyst($nombre)) {
            throw new HttpException(400, 'El nombre "S/A" está reservado y no puede agregarse como analista', 'INVALID_ANALISTA');
        }

        self::assertNoDuplicateLabel($pdo, 'analistas', 'nombre', $nombre, null, 'Ya existe un analista con ese nombre');

        $stmt = $pdo->prepare('INSERT INTO analistas (nombre) VALUES (:nombre)');
        $stmt->execute([':nombre' => $nombre]);

        return [
            'id' => (int) $pdo->lastInsertId(),
            'nombre' => $nombre,
            'nivel' => null,
        ];
    }

    /**
     * Updates an existing analyst's nombre.
     *
     * @param array<string, mixed> $payload
     * @return array{id: int, nombre: string, nivel: ?string}
     */
    public static function updateAnalista(PDO $pdo, int $id, array $payload, int $maxLength = 100): array
    {
        if ($id <= 0) {
            throw new HttpException(400, 'ID de analista inválido', 'INVALID_ID');
        }

        $existing = self::fetchCatalogRowOrThrow($pdo, 'analistas', 'id, nombre, nivel', $id, 'Analista no encontrado');

        $nombre = self::validateCatalogValue(
            $payload['nombre'] ?? null,
            'nombre',
            'El nombre del analista es obligatorio',
            $maxLength,
            "El nombre del analista excede el máximo de {$maxLength} caracteres",
            'VALUE_TOO_LONG'
        );
        if (self::isUnassignedAnalyst($nombre)) {
            throw new HttpException(400, 'El nombre "S/A" está reservado y no puede asignarse como analista', 'INVALID_ANALISTA');
        }

        self::assertNoDuplicateLabel($pdo, 'analistas', 'nombre', $nombre, $id, 'Ya existe un analista con ese nombre');

        $stmt = $pdo->prepare('UPDATE analistas SET nombre = :nombre WHERE id = :id');
        $stmt->execute([':nombre' => $nombre, ':id' => $id]);

        return [
            'id' => $id,
            'nombre' => $nombre,
            'nivel' => $existing['nivel'] !== null ? (string) $existing['nivel'] : null,
        ];
    }

    /**
     * Deletes an analyst by ID.
     *
     * @return array{id: int, deleted: bool}
     */
    public static function deleteAnalista(PDO $pdo, int $id): array
    {
        if ($id <= 0) {
            throw new HttpException(400, 'ID de analista inválido', 'INVALID_ID');
        }

        self::fetchCatalogRowOrThrow($pdo, 'analistas', 'id', $id, 'Analista no encontrado');

        $stmt = $pdo->prepare('DELETE FROM analistas WHERE id = :id');
        $stmt->execute([':id' => $id]);

        return ['id' => $id, 'deleted' => true];
    }

    /**
     * Creates a new equipment entry in equipo_hub_olt.
     *
     * @param array<string, mixed> $payload
     * @return array{id: int, descripcion: string}
     */
    public static function createEquipo(PDO $pdo, array $payload, ?int $maxLength = 150): array
    {
        $limit = ($maxLength !== null && $maxLength > 0) ? $maxLength : 150;
        $descripcion = self::validateCatalogValue(
            $payload['descripcion'] ?? null,
            'descripcion',
            'La descripción del equipo es obligatoria',
            $limit,
            "La descripción del equipo HUB/OLT excede el máximo de {$limit} caracteres",
            'EQUIPO_TOO_LONG'
        );

        self::assertNoDuplicateLabel($pdo, 'equipo_hub_olt', 'descripcion', $descripcion, null, 'Ya existe un equipo con esa descripción');

        try {
            $stmt = $pdo->prepare('INSERT INTO equipo_hub_olt (descripcion) VALUES (:descripcion)');
            $stmt->execute([':descripcion' => $descripcion]);
        } catch (PDOException $e) {
            if (self::isConstraintViolation($e)) {
                throw new HttpException(409, 'Ya existe un equipo con esa descripción', 'DUPLICATE_CATALOG_ITEM', ['field' => 'descripcion']);
            }
            throw $e;
        }

        return [
            'id' => (int) $pdo->lastInsertId(),
            'descripcion' => $descripcion,
        ];
    }

    /**
     * Updates an existing equipment's descripcion.
     *
     * @param array<string, mixed> $payload
     * @return array{id: int, descripcion: string}
     */
    public static function updateEquipo(PDO $pdo, int $id, array $payload, ?int $maxLength = 150): array
    {
        if ($id <= 0) {
            throw new HttpException(400, 'ID de equipo HUB/OLT inválido', 'INVALID_ID');
        }

        self::fetchCatalogRowOrThrow($pdo, 'equipo_hub_olt', 'id', $id, 'Equipo no encontrado');

        $limit = ($maxLength !== null && $maxLength > 0) ? $maxLength : 150;
        $descripcion = self::validateCatalogValue(
            $payload['descripcion'] ?? null,
            'descripcion',
            'La descripción del equipo es obligatoria',
            $limit,
            "La descripción del equipo HUB/OLT excede el máximo de {$limit} caracteres",
            'EQUIPO_TOO_LONG'
        );

        self::assertNoDuplicateLabel($pdo, 'equipo_hub_olt', 'descripcion', $descripcion, $id, 'Ya existe un equipo con esa descripción');

        try {
            $stmt = $pdo->prepare('UPDATE equipo_hub_olt SET descripcion = :descripcion WHERE id = :id');
            $stmt->execute([':descripcion' => $descripcion, ':id' => $id]);
        } catch (PDOException $e) {
            if (self::isConstraintViolation($e)) {
                throw new HttpException(409, 'Ya existe un equipo con esa descripción', 'DUPLICATE_CATALOG_ITEM', ['field' => 'descripcion']);
            }
            throw $e;
        }

        return [
            'id' => $id,
            'descripcion' => $descripcion,
        ];
    }

    /**
     * Deletes an equipment entry by ID.
     *
     * @return array{id: int, deleted: bool}
     */
    public static function deleteEquipo(PDO $pdo, int $id): array
    {
        if ($id <= 0) {
            throw new HttpException(400, 'ID de equipo HUB/OLT inválido', 'INVALID_ID');
        }

        self::fetchCatalogRowOrThrow($pdo, 'equipo_hub_olt', 'id', $id, 'Equipo no encontrado');

        $stmt = $pdo->prepare('DELETE FROM equipo_hub_olt WHERE id = :id');
        $stmt->execute([':id' => $id]);

        return ['id' => $id, 'deleted' => true];
    }

    /**
     * Creates a new failure type in tipos_de_fallas.
     *
     * @param array<string, mixed> $payload
     * @return array{id: int, descripcion: string}
     */
    public static function createTipoFalla(PDO $pdo, array $payload, int $maxLength = 100): array
    {
        $descripcion = self::validateCatalogValue(
            $payload['descripcion'] ?? null,
            'descripcion',
            'La descripción del tipo de falla es obligatoria',
            $maxLength,
            "La descripción del tipo de falla excede el máximo de {$maxLength} caracteres",
            'VALUE_TOO_LONG'
        );

        self::assertNoDuplicateLabel($pdo, 'tipos_de_fallas', 'descripcion', $descripcion, null, 'Ya existe un tipo de falla con esa descripción');

        $stmt = $pdo->prepare('INSERT INTO tipos_de_fallas (descripcion) VALUES (:descripcion)');
        $stmt->execute([':descripcion' => $descripcion]);

        return [
            'id' => (int) $pdo->lastInsertId(),
            'descripcion' => $descripcion,
        ];
    }

    /**
     * Updates an existing failure type's descripcion.
     *
     * @param array<string, mixed> $payload
     * @return array{id: int, descripcion: string}
     */
    public static function updateTipoFalla(PDO $pdo, int $id, array $payload, int $maxLength = 100): array
    {
        if ($id <= 0) {
            throw new HttpException(400, 'ID de tipo de falla inválido', 'INVALID_ID');
        }

        self::fetchCatalogRowOrThrow($pdo, 'tipos_de_fallas', 'id', $id, 'Tipo de falla no encontrado');

        $descripcion = self::validateCatalogValue(
            $payload['descripcion'] ?? null,
            'descripcion',
            'La descripción del tipo de falla es obligatoria',
            $maxLength,
            "La descripción del tipo de falla excede el máximo de {$maxLength} caracteres",
            'VALUE_TOO_LONG'
        );

        self::assertNoDuplicateLabel($pdo, 'tipos_de_fallas', 'descripcion', $descripcion, $id, 'Ya existe un tipo de falla con esa descripción');

        $stmt = $pdo->prepare('UPDATE tipos_de_fallas SET descripcion = :descripcion WHERE id = :id');
        $stmt->execute([':descripcion' => $descripcion, ':id' => $id]);

        return [
            'id' => $id,
            'descripcion' => $descripcion,
        ];
    }

    /**
     * Deletes a failure type by ID.
     *
     * @return array{id: int, deleted: bool}
     */
    public static function deleteTipoFalla(PDO $pdo, int $id): array
    {
        if ($id <= 0) {
            throw new HttpException(400, 'ID de tipo de falla inválido', 'INVALID_ID');
        }

        self::fetchCatalogRowOrThrow($pdo, 'tipos_de_fallas', 'id', $id, 'Tipo de falla no encontrado');

        $stmt = $pdo->prepare('DELETE FROM tipos_de_fallas WHERE id = :id');
        $stmt->execute([':id' => $id]);

        return ['id' => $id, 'deleted' => true];
    }

    private static function validateCatalogValue(
        mixed $rawValue,
        string $fieldName,
        string $emptyMessage,
        int $maxLength,
        string $tooLongMessage,
        string $tooLongCode
    ): string {
        $trimmed = self::readScalarString($rawValue, $fieldName);
        if ($trimmed === '') {
            throw new HttpException(400, $emptyMessage, 'MISSING_REQUIRED_FIELDS', ['field' => $fieldName]);
        }
        if ($maxLength > 0 && self::utf8Length($trimmed) > $maxLength) {
            throw new HttpException(400, $tooLongMessage, $tooLongCode, ['field' => $fieldName, 'maxLength' => $maxLength]);
        }
        return $trimmed;
    }

    /**
     * @return array<string, mixed>
     */
    private static function fetchCatalogRowOrThrow(
        PDO $pdo,
        string $table,
        string $columns,
        int $id,
        string $notFoundMessage
    ): array {
        $sql = match ("{$table}:{$columns}") {
            'analistas:id, nombre, nivel' => 'SELECT id, nombre, nivel FROM analistas WHERE id = :id LIMIT 1',
            'analistas:id' => 'SELECT id FROM analistas WHERE id = :id LIMIT 1',
            'equipo_hub_olt:id' => 'SELECT id FROM equipo_hub_olt WHERE id = :id LIMIT 1',
            'tipos_de_fallas:id' => 'SELECT id FROM tipos_de_fallas WHERE id = :id LIMIT 1',
            default => throw new InvalidArgumentException("Unsupported catalog query: {$table}:{$columns}"),
        };

        $stmt = $pdo->prepare($sql);
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($row === false) {
            throw new HttpException(404, $notFoundMessage, 'NOT_FOUND');
        }
        return $row;
    }

    private static function assertNoDuplicateLabel(
        PDO $pdo,
        string $table,
        string $column,
        string $value,
        ?int $excludeId,
        string $errorMessage
    ): void {
        $sql = match ("{$table}:{$column}") {
            'analistas:nombre' => 'SELECT id, nombre FROM analistas',
            'equipo_hub_olt:descripcion' => 'SELECT id, descripcion FROM equipo_hub_olt',
            'tipos_de_fallas:descripcion' => 'SELECT id, descripcion FROM tipos_de_fallas',
            default => throw new InvalidArgumentException("Unsupported catalog table/column: {$table}:{$column}"),
        };

        $target = self::normalizeLabel($value);
        $stmt = $pdo->prepare($sql);
        $stmt->execute();
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $rowId = (int) $row['id'];
            if ($excludeId !== null && $rowId === $excludeId) {
                continue;
            }
            if (self::normalizeLabel((string) ($row[$column] ?? '')) === $target) {
                throw new HttpException(
                    409,
                    $errorMessage,
                    'DUPLICATE_CATALOG_ITEM',
                    ['field' => $column]
                );
            }
        }
    }

    private static function isConstraintViolation(PDOException $e): bool
    {
        return (string) $e->getCode() === '23000';
    }

    private static function findEquipoIdByDescription(PDO $pdo, string $description): ?int
    {
        $exactStmt = $pdo->prepare('SELECT id FROM equipo_hub_olt WHERE descripcion = :desc LIMIT 1');
        $exactStmt->execute([':desc' => $description]);
        $exact = $exactStmt->fetch(PDO::FETCH_ASSOC);
        if ($exact !== false) {
            return (int) $exact['id'];
        }

        $allStmt = $pdo->prepare('SELECT id, descripcion FROM equipo_hub_olt ORDER BY id ASC');
        $allStmt->execute();
        return self::matchCatalogRow($allStmt->fetchAll(PDO::FETCH_ASSOC), 'descripcion', $description);
    }

    private static function parseOptionalPositiveId(mixed $id, string $errorMessage, string $errorCode): ?int
    {
        if ($id === null) {
            return null;
        }
        if (is_bool($id) || !is_scalar($id)) {
            throw new HttpException(400, $errorMessage, $errorCode);
        }
        if (is_int($id)) {
            if ($id === 0) {
                return null;
            }
            if ($id < 0) {
                throw new HttpException(400, $errorMessage, $errorCode);
            }
            return $id;
        }

        $trimmed = trim((string) $id);
        if ($trimmed === '' || $trimmed === '0') {
            return null;
        }
        if (preg_match('/^\d+$/', $trimmed) !== 1) {
            throw new HttpException(400, $errorMessage, $errorCode);
        }

        $parsed = (int) $trimmed;
        return $parsed > 0 ? $parsed : null;
    }

    private static function recordExistsById(PDO $pdo, string $table, int $id): bool
    {
        $sql = match ($table) {
            'analistas' => 'SELECT id FROM analistas WHERE id = :id LIMIT 1',
            'tipos_de_fallas' => 'SELECT id FROM tipos_de_fallas WHERE id = :id LIMIT 1',
            'equipo_hub_olt' => 'SELECT id FROM equipo_hub_olt WHERE id = :id LIMIT 1',
            default => throw new InvalidArgumentException('Unsupported catalog table: ' . $table),
        };

        $stmt = $pdo->prepare($sql);
        $stmt->execute([':id' => $id]);
        return $stmt->fetch(PDO::FETCH_ASSOC) !== false;
    }

    /**
     * @param array<int, array<string, mixed>> $rows
     */
    private static function matchCatalogRow(array $rows, string $column, string $input): ?int
    {
        foreach ($rows as $row) {
            if (trim((string) ($row[$column] ?? '')) === $input) {
                return (int) $row['id'];
            }
        }

        $target = self::normalizeLabel($input);
        if ($target === '') {
            return null;
        }

        foreach ($rows as $row) {
            if (self::normalizeLabel((string) ($row[$column] ?? '')) === $target) {
                return (int) $row['id'];
            }
        }

        return null;
    }

    private static function isUnassignedAnalyst(string $value): bool
    {
        $compact = strtoupper((string) (preg_replace('/\s+/', '', $value) ?? $value));
        return $compact === 'S/A';
    }
}
