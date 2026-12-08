<?php
declare(strict_types=1);

/**
 * Repository for querying, creating, and consolidating NOC network failure records.
 */
final class RegistroRepository
{
    /** @var array<int, string> */
    private const VALID_ESTADOS = ['INICIO', 'ACTUALIZACION', 'FINALIZACION'];

    /**
     * Lists records with LEFT JOIN catalogs, optional incremental since_id/estado/q/limit filters,
     * and global totalCount / maxId metadata.
     *
     * @param array<string, mixed> $filters
     * @param array<string, mixed> $capabilities
     * @return array{data: array<int, array<string, mixed>>, maxId: int, totalCount: int}
     */
    public static function list(
        PDO $pdo,
        array $filters,
        array $capabilities,
        string $timezone = 'America/Caracas'
    ): array {
        $metaStmt = $pdo->prepare('SELECT COUNT(*) AS total_count, COALESCE(MAX(id), 0) AS max_id FROM registros');
        $metaStmt->execute();
        $meta = $metaStmt->fetch(PDO::FETCH_ASSOC) ?: ['total_count' => 0, 'max_id' => 0];

        $whereClauses = [];
        $params = [];

        $rawSinceId = $filters['since_id'] ?? $filters['sinceId'] ?? null;
        $sinceStr = CatalogRepository::readScalarString($rawSinceId, 'since_id');
        if ($sinceStr !== '') {
            if (preg_match('/^\d+$/', $sinceStr) !== 1) {
                throw new HttpException(400, 'El parámetro since_id es inválido', 'INVALID_FILTER');
            }
            $sinceId = (int) $sinceStr;
            if ($sinceId > 0) {
                $whereClauses[] = 'r.id > :since_id';
                $params[':since_id'] = $sinceId;
            }
        }

        $estado = strtoupper(CatalogRepository::readScalarString($filters['estado'] ?? null, 'estado'));
        if ($estado !== '') {
            $whereClauses[] = 'r.estado = :estado';
            $params[':estado'] = $estado;
        }

        $q = CatalogRepository::readScalarString($filters['q'] ?? null, 'q');
        if ($q !== '') {
            $escaped = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $q);
            $likeValue = '%' . $escaped . '%';

            $searchCols = [
                "COALESCE(r.id_evento, '') LIKE :q1 ESCAPE '!'",
                "COALESCE(r.estado, '') LIKE :q2 ESCAPE '!'",
                "COALESCE(a.nombre, '') LIKE :q3 ESCAPE '!'",
                "COALESCE(tf.descripcion, '') LIKE :q4 ESCAPE '!'",
                "COALESCE(e.descripcion, '') LIKE :q5 ESCAPE '!'",
                "COALESCE(r.ticket, '') LIKE :q6 ESCAPE '!'",
                "COALESCE(r.caja_nap, '') LIKE :q7 ESCAPE '!'",
                "COALESCE(r.observacion, '') LIKE :q8 ESCAPE '!'",
                "COALESCE(r.fecha_inicio, '') LIKE :q9 ESCAPE '!'",
            ];
            for ($i = 1; $i <= 9; $i++) {
                $params[':q' . $i] = $likeValue;
            }
            if (!empty($capabilities['hasAcciones'])) {
                $searchCols[] = "COALESCE(r.acciones, '') LIKE :q10 ESCAPE '!'";
                $params[':q10'] = $likeValue;
            }

            $whereClauses[] = '(' . implode(' OR ', $searchCols) . ')';
        }

        $sql = self::baseSelectSql();
        if ($whereClauses !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $whereClauses);
        }
        $sql .= ' ORDER BY r.id ASC';

        $limitStr = CatalogRepository::readScalarString($filters['limit'] ?? null, 'limit');
        if ($limitStr !== '') {
            if (preg_match('/^\d+$/', $limitStr) !== 1 || (int) $limitStr <= 0) {
                throw new HttpException(400, 'El parámetro limit es inválido', 'INVALID_FILTER');
            }
            $sql .= ' LIMIT :limit';
            $params[':limit'] = min(5000, (int) $limitStr);
        }

        $stmt = $pdo->prepare($sql);
        self::bindTypedParams($stmt, $params);
        $stmt->execute();

        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        $mapped = array_map(
            static fn (array $row): array => RecordMapper::mapRowToFrontend($row, $timezone),
            $rows
        );

        return [
            'data' => $mapped,
            'maxId' => (int) ($meta['max_id'] ?? 0),
            'totalCount' => (int) ($meta['total_count'] ?? 0),
        ];
    }

    /**
     * Returns all records belonging to the given correlativo ordered chronologically by id ASC.
     *
     * @param array<string, mixed> $capabilities
     * @return array<int, array<string, mixed>>
     */
    public static function findByCorrelativo(
        PDO $pdo,
        string $corr,
        array $capabilities,
        string $timezone = 'America/Caracas'
    ): array {
        $corrNum = RecordMapper::extractCorrelativo($corr);
        if ($corrNum <= 0) {
            return [];
        }

        $rows = self::fetchJoinedRowsByCorrelativo($pdo, $corrNum);
        return array_map(
            static fn (array $row): array => RecordMapper::mapRowToFrontend($row, $timezone),
            $rows
        );
    }

    /**
     * Atomically reserves and returns the next 7-digit correlativo and EV-I ID.
     *
     * @param array<string, mixed> $capabilities
     * @return array{corr: string, id: string}
     */
    public static function allocateNextCorrelativo(PDO $pdo, array $capabilities): array
    {
        $needsWrite = !empty($capabilities['hasCorrelativoSeq']);
        $next = self::withCorrelativoLock(
            $pdo,
            $needsWrite,
            static fn (): int => self::computeAndAdvanceCorrelativo($pdo, $capabilities)
        );

        return [
            'corr' => RecordMapper::padCorrelativo($next),
            'id' => RecordMapper::formatEventId('INICIO', $next),
        ];
    }

    /**
     * Validates, resolves catalogs, assigns/re-assigns correlativo atomically, and persists a new record.
     *
     * @param array<string, mixed> $input
     * @param array<string, mixed> $capabilities
     * @return array{
     *   data: array<string, mixed>,
     *   id: string,
     *   corr: string,
     *   reassigned: bool,
     *   deduplicated: bool
     * }
     */
    public static function create(
        PDO $pdo,
        array $input,
        array $capabilities,
        string $timezone = 'America/Caracas'
    ): array {
        $validated = self::validateAndNormalizeCreateInput($input, $capabilities, $timezone);

        return self::withCorrelativoLock(
            $pdo,
            true,
            static function () use ($pdo, $validated, $capabilities, $timezone): array {
                if (!empty($capabilities['hasClientUid']) && $validated['clientUid'] !== null) {
                    $existingByUid = self::findByClientUid($pdo, $validated['clientUid']);
                    if ($existingByUid !== null) {
                        $existingCorr = RecordMapper::extractCorrelativo((string) ($existingByUid['id_evento'] ?? ''));
                        return [
                            'data' => RecordMapper::mapRowToFrontend($existingByUid, $timezone),
                            'id' => (string) ($existingByUid['id_evento'] ?? ''),
                            'corr' => RecordMapper::padCorrelativo($existingCorr),
                            'reassigned' => false,
                            'deduplicated' => true,
                        ];
                    }
                }

                $analistaId = CatalogRepository::resolveAnalistaId(
                    $pdo,
                    $validated['analistaId'],
                    $validated['analistaNombre']
                );
                $tipoFallaId = CatalogRepository::resolveTipoFallaId(
                    $pdo,
                    $validated['tipoFallaId'],
                    $validated['tipoFallaDesc']
                );

                $requestedCorr = $validated['requestedCorr'];
                $reassigned = false;

                if ($requestedCorr === null) {
                    $corrNum = self::computeAndAdvanceCorrelativo($pdo, $capabilities);
                } else {
                    $existingRows = self::fetchJoinedRowsByCorrelativo($pdo, $requestedCorr);
                    if ($validated['estado'] === 'INICIO' && $existingRows !== []) {
                        $corrNum = self::computeAndAdvanceCorrelativo($pdo, $capabilities);
                        $reassigned = true;
                    } else {
                        if ($validated['estado'] === 'FINALIZACION') {
                            foreach ($existingRows as $existingRow) {
                                if (strtoupper(trim((string) ($existingRow['estado'] ?? ''))) === 'FINALIZACION') {
                                    throw new HttpException(
                                        409,
                                        'Este evento ya se encuentra finalizado',
                                        'EVENT_ALREADY_FINALIZED',
                                        ['corr' => RecordMapper::padCorrelativo($requestedCorr)]
                                    );
                                }
                            }
                        }
                        $corrNum = $requestedCorr;
                        if (!empty($capabilities['hasCorrelativoSeq']) && $existingRows === []) {
                            self::syncCorrelativoSeq($pdo, $corrNum);
                        }
                    }
                }

                $equipoId = CatalogRepository::resolveOrCreateEquipoId(
                    $pdo,
                    $validated['equipoId'],
                    $validated['equipoDesc'],
                    $validated['equipoMaxLength']
                );

                $idEvento = RecordMapper::formatEventId($validated['estado'], $corrNum);
                $paddedCorr = RecordMapper::padCorrelativo($corrNum);

                $columns = [
                    'id_evento' => $idEvento,
                    'estado' => $validated['estado'],
                    'analista_id' => $analistaId,
                    'fecha_inicio' => $validated['fechaInicio'],
                    'hora_inicio' => $validated['horaInicio'],
                    'hora_accion' => $validated['horaAccion'],
                    'tipo_falla_id' => $tipoFallaId,
                    'equipo_id' => $equipoId,
                    'origen' => null,
                    'tarjeta' => $validated['tarjeta'],
                    'pon' => $validated['pon'],
                    'caja_nap' => $validated['cajaNap'],
                    'coordenadas' => $validated['coordenadas'],
                    'usuarios' => $validated['usuarios'],
                    'ticket' => $validated['ticket'],
                    'tiempo_afectacion' => $validated['tiempoAfectacion'],
                    'observacion' => $validated['observacion'],
                ];

                if (!empty($capabilities['hasFechaAccion'])) {
                    $columns['fecha_accion'] = $validated['fechaAccion'];
                }
                if (!empty($capabilities['hasAcciones'])) {
                    $columns['acciones'] = $validated['acciones'];
                }
                if (!empty($capabilities['hasCreatedAt'])) {
                    $columns['created_at'] = $validated['createdAt'];
                }
                if (!empty($capabilities['hasClientUid'])) {
                    $columns['client_uid'] = $validated['clientUid'];
                }

                $colNames = array_keys($columns);
                $placeholders = array_map(static fn (string $col): string => ':' . $col, $colNames);
                $insertSql = sprintf(
                    'INSERT INTO registros (%s) VALUES (%s)',
                    implode(', ', $colNames),
                    implode(', ', $placeholders)
                );

                $bindMap = [];
                foreach ($columns as $col => $val) {
                    $bindMap[':' . $col] = $val;
                }

                $insertStmt = $pdo->prepare($insertSql);
                self::bindTypedParams($insertStmt, $bindMap);
                $insertStmt->execute();

                $insertedId = (int) $pdo->lastInsertId();
                $insertedRow = self::findByDbId($pdo, $insertedId);
                if ($insertedRow === null) {
                    throw new HttpException(500, 'No se pudo recuperar el registro insertado', 'INSERT_LOOKUP_FAILED');
                }

                return [
                    'data' => RecordMapper::mapRowToFrontend($insertedRow, $timezone),
                    'id' => $idEvento,
                    'corr' => $paddedCorr,
                    'reassigned' => $reassigned,
                    'deduplicated' => false,
                ];
            }
        );
    }

    /**
     * Computes consolidated event KPIs plus raw totalRows and maxId.
     *
     * @return array{
     *   total: int,
     *   active: int,
     *   inicio: int,
     *   actualizacion: int,
     *   finalizacion: int,
     *   totalRows: int,
     *   maxId: int
     * }
     */
    public static function getStats(PDO $pdo): array
    {
        $stmt = $pdo->prepare('SELECT id, id_evento, estado FROM registros ORDER BY id ASC');
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $totalRows = count($rows);
        $maxId = 0;
        /** @var array<string, string> $latestByEvent */
        $latestByEvent = [];

        foreach ($rows as $row) {
            $dbId = (int) ($row['id'] ?? 0);
            if ($dbId > $maxId) {
                $maxId = $dbId;
            }
            $corr = RecordMapper::extractCorrelativo(isset($row['id_evento']) ? (string) $row['id_evento'] : null);
            $eventKey = $corr > 0 ? (string) $corr : 'raw_' . $dbId;
            $latestByEvent[$eventKey] = strtoupper(trim((string) ($row['estado'] ?? '')));
        }

        $inicio = 0;
        $actualizacion = 0;
        $finalizacion = 0;

        foreach ($latestByEvent as $estado) {
            if ($estado === 'INICIO') {
                $inicio++;
            } elseif ($estado === 'ACTUALIZACION') {
                $actualizacion++;
            } elseif ($estado === 'FINALIZACION') {
                $finalizacion++;
            }
        }

        return [
            'total' => count($latestByEvent),
            'active' => $inicio + $actualizacion,
            'inicio' => $inicio,
            'actualizacion' => $actualizacion,
            'finalizacion' => $finalizacion,
            'totalRows' => $totalRows,
            'maxId' => $maxId,
        ];
    }

    private static function baseSelectSql(): string
    {
        return 'SELECT r.*, a.nombre AS analista_nombre, tf.descripcion AS tipo_falla_desc, e.descripcion AS equipo_desc '
            . 'FROM registros r '
            . 'LEFT JOIN analistas a ON a.id = r.analista_id '
            . 'LEFT JOIN tipos_de_fallas tf ON tf.id = r.tipo_falla_id '
            . 'LEFT JOIN equipo_hub_olt e ON e.id = r.equipo_id';
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private static function fetchJoinedRowsByCorrelativo(PDO $pdo, int $corrNum): array
    {
        $padded = RecordMapper::padCorrelativo($corrNum);
        $sql = self::baseSelectSql()
            . ' WHERE r.id_evento IN (:evI, :evA, :evF, :padded, :unpadded) OR r.id_evento LIKE :suffix'
            . ' ORDER BY r.id ASC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':evI' => 'EV-I-' . $padded,
            ':evA' => 'EV-A-' . $padded,
            ':evF' => 'EV-F-' . $padded,
            ':padded' => $padded,
            ':unpadded' => (string) $corrNum,
            ':suffix' => '%-' . $corrNum,
        ]);

        $candidates = $stmt->fetchAll(PDO::FETCH_ASSOC);
        return array_values(array_filter(
            $candidates,
            static fn (array $row): bool => RecordMapper::extractCorrelativo(
                isset($row['id_evento']) ? (string) $row['id_evento'] : null
            ) === $corrNum
        ));
    }

    /**
     * @return ?array<string, mixed>
     */
    private static function findByClientUid(PDO $pdo, string $clientUid): ?array
    {
        $stmt = $pdo->prepare(self::baseSelectSql() . ' WHERE r.client_uid = :client_uid LIMIT 1');
        $stmt->execute([':client_uid' => $clientUid]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row === false ? null : $row;
    }

    /**
     * @return ?array<string, mixed>
     */
    private static function findByDbId(PDO $pdo, int $dbId): ?array
    {
        $stmt = $pdo->prepare(self::baseSelectSql() . ' WHERE r.id = :id LIMIT 1');
        self::bindTypedParams($stmt, [':id' => $dbId]);
        $stmt->execute();
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row === false ? null : $row;
    }

    /**
     * @template T
     * @param callable(): T $callback
     * @return T
     */
    private static function withCorrelativoLock(PDO $pdo, bool $useTransaction, callable $callback): mixed
    {
        $driver = strtolower((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME));
        $lockAcquired = false;
        $startedTransaction = false;

        if ($driver === 'mysql') {
            $lockStmt = $pdo->prepare("SELECT GET_LOCK('registros_noc_corr', 10) AS lock_acquired");
            $lockStmt->execute();
            $lockRow = $lockStmt->fetch(PDO::FETCH_ASSOC);
            if ($lockRow === false || (int) ($lockRow['lock_acquired'] ?? 0) !== 1) {
                throw new HttpException(
                    503,
                    'El servidor está ocupado asignando correlativos; intenta nuevamente',
                    'CORRELATIVO_LOCK_TIMEOUT'
                );
            }
            $lockAcquired = true;
        }

        try {
            if ($useTransaction && !$pdo->inTransaction()) {
                $pdo->beginTransaction();
                $startedTransaction = true;
            }

            $result = $callback();

            if ($startedTransaction && $pdo->inTransaction()) {
                $pdo->commit();
            }

            return $result;
        } catch (Throwable $e) {
            if ($startedTransaction && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        } finally {
            if ($lockAcquired) {
                try {
                    $releaseStmt = $pdo->prepare("DO RELEASE_LOCK('registros_noc_corr')");
                    $releaseStmt->execute();
                } catch (Throwable) {
                    try {
                        $fallbackRelease = $pdo->prepare("SELECT RELEASE_LOCK('registros_noc_corr')");
                        $fallbackRelease->execute();
                    } catch (Throwable) {
                        // Best-effort lock release; connection close also releases MySQL session locks.
                    }
                }
            }
        }
    }

    /**
     * @param array<string, mixed> $capabilities
     */
    private static function computeAndAdvanceCorrelativo(PDO $pdo, array $capabilities): int
    {
        $maxInRegistros = self::getMaxCorrelativoInRegistros($pdo);

        if (empty($capabilities['hasCorrelativoSeq'])) {
            return $maxInRegistros + 1;
        }

        $driver = strtolower((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME));
        $selectSql = $driver === 'mysql'
            ? 'SELECT last_corr FROM correlativo_secuencia WHERE id = 1 FOR UPDATE'
            : 'SELECT last_corr FROM correlativo_secuencia WHERE id = 1';

        $seqStmt = $pdo->prepare($selectSql);
        $seqStmt->execute();
        $row = $seqStmt->fetch(PDO::FETCH_ASSOC);
        $stored = $row !== false ? (int) ($row['last_corr'] ?? 0) : 0;

        $next = max($stored, $maxInRegistros) + 1;
        self::syncCorrelativoSeq($pdo, $next);

        return $next;
    }

    private static function syncCorrelativoSeq(PDO $pdo, int $corrNum): void
    {
        $driver = strtolower((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME));
        if ($driver === 'sqlite') {
            $sql = 'INSERT INTO correlativo_secuencia (id, last_corr) VALUES (1, :next_ins) '
                . 'ON CONFLICT(id) DO UPDATE SET last_corr = MAX(last_corr, excluded.last_corr)';
        } else {
            $sql = 'INSERT INTO correlativo_secuencia (id, last_corr) VALUES (1, :next_ins) '
                . 'ON DUPLICATE KEY UPDATE last_corr = GREATEST(last_corr, VALUES(last_corr))';
        }

        $stmt = $pdo->prepare($sql);
        self::bindTypedParams($stmt, [':next_ins' => $corrNum]);
        $stmt->execute();
    }

    private static function getMaxCorrelativoInRegistros(PDO $pdo): int
    {
        $stmt = $pdo->prepare('SELECT id_evento FROM registros');
        $stmt->execute();

        $max = 0;
        while (($idEvento = $stmt->fetchColumn()) !== false) {
            $num = RecordMapper::extractCorrelativo(is_string($idEvento) ? $idEvento : (string) $idEvento);
            if ($num > $max) {
                $max = $num;
            }
        }

        return $max;
    }

    /**
     * @param array<string, mixed> $input
     * @param array<string, mixed> $capabilities
     * @return array<string, mixed>
     */
    private static function validateAndNormalizeCreateInput(
        array $input,
        array $capabilities,
        string $timezone
    ): array {
        $estado = strtoupper(CatalogRepository::readScalarString($input['estado'] ?? null, 'estado'));
        $fechaRaw = CatalogRepository::readScalarString(
            $input['fecha'] ?? $input['fechaInicio'] ?? $input['fecha_inicio'] ?? null,
            'fecha'
        );
        $horaRaw = CatalogRepository::readScalarString(
            $input['hora'] ?? $input['horaInicio'] ?? $input['hora_inicio'] ?? null,
            'hora'
        );

        $tipoFallaId = $input['tipoFallaId'] ?? $input['tipo_falla_id'] ?? null;
        $tipoFallaDesc = CatalogRepository::readScalarString(
            $input['tipoFalla'] ?? $input['tipo_falla'] ?? null,
            'tipoFalla'
        );

        $equipoId = $input['equipoId'] ?? $input['equipo_id'] ?? null;
        $equipoDesc = CatalogRepository::readScalarString(
            $input['olt'] ?? $input['equipo'] ?? $input['equipoDesc'] ?? null,
            'olt'
        );

        $observacion = CatalogRepository::readScalarString($input['observacion'] ?? null, 'observacion');
        $analistaNombreRaw = CatalogRepository::readScalarString($input['analista'] ?? null, 'analista');

        $missing = [];
        if ($estado === '') {
            $missing[] = 'Estado del evento';
        }
        if ($fechaRaw === '') {
            $missing[] = 'Fecha de inicio';
        }
        if ($horaRaw === '') {
            $missing[] = 'Hora de inicio';
        }
        if ($tipoFallaDesc === '' && !self::hasPositiveNumericValue($tipoFallaId)) {
            $missing[] = 'Tipo de falla';
        }
        if ($equipoDesc === '' && !self::hasPositiveNumericValue($equipoId)) {
            $missing[] = 'HUB / OLT';
        }
        if ($observacion === '') {
            $missing[] = 'Observación';
        }

        if ($missing !== []) {
            $message = count($missing) === 1
                ? 'Falta completar: ' . $missing[0]
                : 'Completa los campos obligatorios: ' . implode(', ', $missing);
            throw new HttpException(400, $message, 'MISSING_REQUIRED_FIELDS', ['missing' => $missing]);
        }

        if (!in_array($estado, self::VALID_ESTADOS, true)) {
            throw new HttpException(
                400,
                'Estado de evento inválido; usa INICIO, ACTUALIZACION o FINALIZACION',
                'INVALID_ESTADO'
            );
        }

        $fechaInicio = self::validateIsoDate($fechaRaw, 'Fecha de inicio inválida (formato esperado YYYY-MM-DD)');
        $horaInicio = self::validateSqlTime($horaRaw, 'Hora de inicio inválida (formato esperado HH:MM)');

        $fechaAccionRaw = CatalogRepository::readScalarString(
            $input['fechaAccion'] ?? $input['fecha_accion'] ?? null,
            'fechaAccion'
        );
        $fechaAccion = $fechaAccionRaw !== ''
            ? self::validateIsoDate($fechaAccionRaw, 'Fecha de acción inválida (formato esperado YYYY-MM-DD)')
            : null;

        $horaAccionRaw = CatalogRepository::readScalarString(
            $input['horaAccion'] ?? $input['hora_accion'] ?? null,
            'horaAccion'
        );
        $horaAccion = $horaAccionRaw !== ''
            ? self::validateSqlTime($horaAccionRaw, 'Hora de acción inválida (formato esperado HH:MM)')
            : null;

        $usuarios = self::parseOptionalNonNegativeInt($input['usuarios'] ?? null);

        $coordenadasRaw = CatalogRepository::readScalarString(
            $input['coordenadasNap'] ?? $input['coordenadas_nap'] ?? $input['coordenadas'] ?? null,
            'coordenadasNap'
        );
        $coordenadas = $coordenadasRaw !== '' ? $coordenadasRaw : null;
        $coordMax = array_key_exists('coordenadasMaxLength', $capabilities)
            ? $capabilities['coordenadasMaxLength']
            : 100;
        if ($coordenadas !== null && $coordMax !== null && (int) $coordMax > 0) {
            $maxLen = (int) $coordMax;
            if (CatalogRepository::utf8Length($coordenadas) > $maxLen) {
                throw new HttpException(
                    400,
                    "Las coordenadas exceden el máximo de {$maxLen} caracteres",
                    'COORDENADAS_TOO_LONG',
                    ['maxLength' => $maxLen]
                );
            }
        }

        $equipoMaxLength = array_key_exists('equipoDescMaxLength', $capabilities)
            ? ($capabilities['equipoDescMaxLength'] !== null ? (int) $capabilities['equipoDescMaxLength'] : null)
            : 150;
        if ($equipoDesc !== '' && $equipoMaxLength !== null && $equipoMaxLength > 0) {
            if (CatalogRepository::utf8Length($equipoDesc) > $equipoMaxLength) {
                throw new HttpException(
                    400,
                    "La descripción del equipo HUB/OLT excede el máximo de {$equipoMaxLength} caracteres",
                    'EQUIPO_TOO_LONG',
                    ['maxLength' => $equipoMaxLength]
                );
            }
        }

        $tarjeta = self::normalizeOptionalText($input['tarjeta'] ?? null, 50, 'Tarjeta');
        $pon = self::normalizeOptionalText($input['pon'] ?? null, 50, 'PON');
        $cajaNap = self::normalizeOptionalText($input['cajaNap'] ?? $input['caja_nap'] ?? null, null, 'Caja NAP');
        $ticket = self::normalizeOptionalText($input['ticket'] ?? null, 50, 'Ticket');
        $tiempoAfectacion = self::normalizeOptionalText(
            $input['tiempoAfectacion'] ?? $input['tiempo_afectacion'] ?? null,
            50,
            'Tiempo de afectación'
        );

        $clientUid = self::normalizeOptionalText($input['clientUid'] ?? $input['client_uid'] ?? null, 64, 'clientUid');

        $accionesRaw = CatalogRepository::readScalarString($input['acciones'] ?? null, 'acciones');
        $acciones = $accionesRaw !== '' ? $accionesRaw : null;
        if (empty($capabilities['hasAcciones']) && $acciones !== null) {
            $observacion .= "\n\nAcciones implementadas: " . $acciones;
        }

        $rawId = CatalogRepository::readScalarString(
            $input['id'] ?? $input['idEvento'] ?? $input['id_evento'] ?? null,
            'id'
        );
        $requestedCorr = null;
        if ($rawId !== '') {
            $parsedCorr = RecordMapper::extractCorrelativo($rawId);
            if ($parsedCorr <= 0) {
                throw new HttpException(400, 'ID de evento inválido', 'INVALID_EVENT_ID');
            }
            $requestedCorr = $parsedCorr;
        }

        try {
            $tz = new DateTimeZone($timezone !== '' ? $timezone : 'America/Caracas');
        } catch (Throwable) {
            $tz = new DateTimeZone('America/Caracas');
        }
        $createdAt = (new DateTimeImmutable('now', $tz))->format('Y-m-d H:i:s');

        return [
            'estado' => $estado,
            'requestedCorr' => $requestedCorr,
            'analistaId' => $input['analistaId'] ?? $input['analista_id'] ?? null,
            'analistaNombre' => $analistaNombreRaw !== '' ? $analistaNombreRaw : null,
            'fechaInicio' => $fechaInicio,
            'horaInicio' => $horaInicio,
            'fechaAccion' => $fechaAccion,
            'horaAccion' => $horaAccion,
            'tipoFallaId' => $tipoFallaId,
            'tipoFallaDesc' => $tipoFallaDesc,
            'equipoId' => $equipoId,
            'equipoDesc' => $equipoDesc,
            'equipoMaxLength' => $equipoMaxLength,
            'tarjeta' => $tarjeta,
            'pon' => $pon,
            'cajaNap' => $cajaNap,
            'coordenadas' => $coordenadas,
            'usuarios' => $usuarios,
            'ticket' => $ticket,
            'tiempoAfectacion' => $tiempoAfectacion,
            'observacion' => $observacion,
            'acciones' => $acciones,
            'clientUid' => $clientUid,
            'createdAt' => $createdAt,
        ];
    }

    private static function hasPositiveNumericValue(mixed $value): bool
    {
        if (is_int($value)) {
            return $value > 0;
        }
        if (is_string($value)) {
            $trimmed = trim($value);
            return preg_match('/^\d+$/', $trimmed) === 1 && (int) $trimmed > 0;
        }
        return false;
    }

    private static function validateIsoDate(string $value, string $errorMessage): string
    {
        if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $value, $matches) !== 1) {
            throw new HttpException(400, $errorMessage, 'INVALID_DATE');
        }
        if (!checkdate((int) $matches[2], (int) $matches[3], (int) $matches[1])) {
            throw new HttpException(400, $errorMessage, 'INVALID_DATE');
        }
        return $value;
    }

    private static function validateSqlTime(string $value, string $errorMessage): string
    {
        if (preg_match('/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/', $value, $matches) !== 1) {
            throw new HttpException(400, $errorMessage, 'INVALID_TIME');
        }
        $hour = (int) $matches[1];
        $minute = (int) $matches[2];
        $second = isset($matches[3]) ? (int) $matches[3] : 0;

        if ($hour < 0 || $hour > 23 || $minute < 0 || $minute > 59 || $second < 0 || $second > 59) {
            throw new HttpException(400, $errorMessage, 'INVALID_TIME');
        }

        return sprintf('%02d:%02d:%02d', $hour, $minute, $second);
    }

    private static function parseOptionalNonNegativeInt(mixed $value): ?int
    {
        if ($value === null) {
            return null;
        }
        if (is_bool($value) || is_array($value) || is_object($value) || is_float($value)) {
            throw new HttpException(
                400,
                'El campo usuarios debe ser un número entero mayor o igual a 0',
                'INVALID_USUARIOS'
            );
        }
        if (is_int($value)) {
            if ($value < 0) {
                throw new HttpException(
                    400,
                    'El campo usuarios debe ser un número entero mayor o igual a 0',
                    'INVALID_USUARIOS'
                );
            }
            return $value;
        }

        $trimmed = trim((string) $value);
        if ($trimmed === '') {
            return null;
        }
        if (preg_match('/^\d+$/', $trimmed) !== 1) {
            throw new HttpException(
                400,
                'El campo usuarios debe ser un número entero mayor o igual a 0',
                'INVALID_USUARIOS'
            );
        }

        return (int) $trimmed;
    }

    private static function normalizeOptionalText(mixed $value, ?int $maxLength, string $label): ?string
    {
        $trimmed = CatalogRepository::readScalarString($value, $label);
        if ($trimmed === '') {
            return null;
        }
        if ($maxLength !== null && CatalogRepository::utf8Length($trimmed) > $maxLength) {
            throw new HttpException(
                400,
                "{$label} excede el máximo de {$maxLength} caracteres",
                'FIELD_TOO_LONG',
                ['field' => $label, 'maxLength' => $maxLength]
            );
        }
        return $trimmed;
    }

    /**
     * @param array<string, mixed> $params
     */
    private static function bindTypedParams(PDOStatement $stmt, array $params): void
    {
        foreach ($params as $name => $value) {
            if ($value === null) {
                $stmt->bindValue($name, null, PDO::PARAM_NULL);
            } elseif (is_int($value)) {
                $stmt->bindValue($name, $value, PDO::PARAM_INT);
            } else {
                $stmt->bindValue($name, (string) $value, PDO::PARAM_STR);
            }
        }
    }
}
