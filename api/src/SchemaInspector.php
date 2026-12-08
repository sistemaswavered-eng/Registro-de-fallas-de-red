<?php
declare(strict_types=1);

/**
 * Inspects INFORMATION_SCHEMA to detect base vs migrated MySQL schema capabilities.
 */
final class SchemaInspector
{
    /**
     * @return array{
     *   hasAcciones: bool,
     *   hasFechaAccion: bool,
     *   hasCreatedAt: bool,
     *   hasClientUid: bool,
     *   hasFechaActualizacion: bool,
     *   hasObservacionActualizacion: bool,
     *   hasCierresTable: bool,
     *   hasCorrelativoSeq: bool,
     *   coordenadasMaxLength: ?int,
     *   equipoDescMaxLength: ?int
     * }
     */
    public static function inspect(PDO $pdo): array
    {
        $capabilities = [
            'hasAcciones' => false,
            'hasFechaAccion' => false,
            'hasCreatedAt' => false,
            'hasClientUid' => false,
            'hasFechaActualizacion' => false,
            'hasObservacionActualizacion' => false,
            'hasCierresTable' => false,
            'hasCorrelativoSeq' => false,
            'coordenadasMaxLength' => null,
            'equipoDescMaxLength' => null,
        ];

        $columnsStmt = $pdo->prepare(
            "SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name, CHARACTER_MAXIMUM_LENGTH AS char_max_length
             FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME IN ('registros', 'equipo_hub_olt')"
        );
        $columnsStmt->execute();
        $columns = $columnsStmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($columns as $row) {
            $table = strtolower((string) ($row['table_name'] ?? ''));
            $column = strtolower((string) ($row['column_name'] ?? ''));
            $maxLength = $row['char_max_length'] ?? null;

            if ($table === 'registros') {
                if ($column === 'acciones') {
                    $capabilities['hasAcciones'] = true;
                } elseif ($column === 'fecha_accion') {
                    $capabilities['hasFechaAccion'] = true;
                } elseif ($column === 'created_at') {
                    $capabilities['hasCreatedAt'] = true;
                } elseif ($column === 'client_uid') {
                    $capabilities['hasClientUid'] = true;
                } elseif ($column === 'fecha_actualizacion') {
                    $capabilities['hasFechaActualizacion'] = true;
                } elseif ($column === 'observacion_actualizacion') {
                    $capabilities['hasObservacionActualizacion'] = true;
                } elseif ($column === 'coordenadas' && $maxLength !== null && is_numeric($maxLength)) {
                    $capabilities['coordenadasMaxLength'] = (int) $maxLength;
                }
            } elseif ($table === 'equipo_hub_olt') {
                if ($column === 'descripcion' && $maxLength !== null && is_numeric($maxLength)) {
                    $capabilities['equipoDescMaxLength'] = (int) $maxLength;
                }
            }
        }

        $tablesStmt = $pdo->prepare(
            "SELECT TABLE_NAME AS table_name
             FROM INFORMATION_SCHEMA.TABLES
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME IN ('cierres_jornada', 'correlativo_secuencia')"
        );
        $tablesStmt->execute();
        $tables = $tablesStmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($tables as $row) {
            $table = strtolower((string) ($row['table_name'] ?? ''));
            if ($table === 'cierres_jornada') {
                $capabilities['hasCierresTable'] = true;
            } elseif ($table === 'correlativo_secuencia') {
                $capabilities['hasCorrelativoSeq'] = true;
            }
        }

        return $capabilities;
    }
}
