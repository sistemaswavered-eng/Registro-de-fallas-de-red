<?php
declare(strict_types=1);

/**
 * Pure transformation helpers mapping MySQL rows, event IDs, durations, and timestamps to frontend payloads.
 */
final class RecordMapper
{
    private const DEFAULT_TIMEZONE = 'America/Caracas';

    public static function extractCorrelativo(?string $idEvento): int
    {
        if ($idEvento === null) {
            return 0;
        }
        $trimmed = trim($idEvento);
        if ($trimmed === '') {
            return 0;
        }
        if (preg_match('/^(?:[A-Za-z]+-[A-Za-z]+-)?(\d+)$/', $trimmed, $matches) !== 1) {
            return 0;
        }
        $num = (int) $matches[1];
        return $num > 0 ? $num : 0;
    }

    public static function padCorrelativo(int $num): string
    {
        return str_pad((string) max(0, $num), 7, '0', STR_PAD_LEFT);
    }

    public static function formatEventId(string $estado, int $corr): string
    {
        if ($corr <= 0) {
            return '';
        }
        $padded = self::padCorrelativo($corr);
        $normalized = strtoupper(trim($estado));

        return match ($normalized) {
            'INICIO' => 'EV-I-' . $padded,
            'FINALIZACION' => 'EV-F-' . $padded,
            default => 'EV-A-' . $padded,
        };
    }

    public static function normalizeTime(?string $time): string
    {
        if ($time === null) {
            return '';
        }
        $trimmed = trim($time);
        if ($trimmed === '') {
            return '';
        }
        if (preg_match('/^(\d{1,2}):(\d{2})(?::\d{2})?$/', $trimmed, $matches) === 1) {
            return str_pad($matches[1], 2, '0', STR_PAD_LEFT) . ':' . $matches[2];
        }
        return $trimmed;
    }

    public static function parseDurationMinutes(?string $text): ?int
    {
        if ($text === null) {
            return null;
        }
        $trimmed = trim($text);
        if ($trimmed === '' || str_contains(strtolower($trimmed), 'error')) {
            return null;
        }

        $tokenPattern = '\d+\s*(?:d[ií]a(?:s|\(s\))?|hora(?:s|\(s\))?|hrs?|minuto(?:s|\(s\))?|mins?|min|m|h|d)(?![\p{L}\p{N}])';
        if (preg_match('/^' . $tokenPattern . '(?:\s*(?:,|y)?\s*' . $tokenPattern . ')*$/iu', $trimmed) !== 1) {
            return null;
        }

        $days = 0;
        $hours = 0;
        $minutes = 0;

        if (preg_match('/(\d+)\s*(?:d[ií]a(?:s|\(s\))?|d)(?![\p{L}\p{N}])/iu', $trimmed, $m) === 1) {
            $days = (int) $m[1];
        }
        if (preg_match('/(\d+)\s*(?:hora(?:s|\(s\))?|hrs?|h)(?![\p{L}\p{N}])/iu', $trimmed, $m) === 1) {
            $hours = (int) $m[1];
        }
        if (preg_match('/(\d+)\s*(?:minuto(?:s|\(s\))?|mins?|min|m)(?![\p{L}\p{N}])/iu', $trimmed, $m) === 1) {
            $minutes = (int) $m[1];
        }

        return ($days * 1440) + ($hours * 60) + $minutes;
    }

    /**
     * @param array<string, mixed> $row
     */
    public static function deriveTimestamp(array $row, string $timezone = self::DEFAULT_TIMEZONE): string
    {
        $tz = self::resolveTimezone($timezone);

        $createdAt = trim((string) ($row['created_at'] ?? ''));
        if ($createdAt !== '') {
            $dt = self::parseTimestampString($createdAt, $tz);
            if ($dt !== null) {
                return $dt->format(DateTimeInterface::ATOM);
            }
        }

        $estado = strtoupper(trim((string) ($row['estado'] ?? '')));
        if ($estado !== 'INICIO') {
            $fechaActualizacion = trim((string) ($row['fecha_actualizacion'] ?? ''));
            if ($fechaActualizacion !== '') {
                $updateDt = self::parseTimestampString($fechaActualizacion, $tz);
                if ($updateDt !== null) {
                    return $updateDt->format(DateTimeInterface::ATOM);
                }
            }
        }

        $fechaInicio = trim((string) ($row['fecha_inicio'] ?? ''));
        $startTime = self::normalizeFullTime(isset($row['hora_inicio']) ? (string) $row['hora_inicio'] : null) ?? '00:00:00';
        $startDt = $fechaInicio !== '' ? self::parseTimestampString($fechaInicio . ' ' . $startTime, $tz) : null;

        if ($startDt === null) {
            return (new DateTimeImmutable('now', $tz))->format(DateTimeInterface::ATOM);
        }

        $actionTime = self::normalizeFullTime(isset($row['hora_accion']) ? (string) $row['hora_accion'] : null);

        if ($estado === 'INICIO' || $actionTime === null) {
            return $startDt->format(DateTimeInterface::ATOM);
        }

        $fechaAccion = trim((string) ($row['fecha_accion'] ?? ''));
        if ($fechaAccion !== '') {
            $explicitActionDt = self::parseTimestampString($fechaAccion . ' ' . $actionTime, $tz);
            if ($explicitActionDt !== null) {
                return $explicitActionDt->format(DateTimeInterface::ATOM);
            }
        }

        $durationMinutes = self::parseDurationMinutes(
            isset($row['tiempo_afectacion']) ? (string) $row['tiempo_afectacion'] : null
        );

        if ($durationMinutes !== null) {
            $computedEnd = $startDt->modify('+' . $durationMinutes . ' minutes');
            $candidate = self::parseTimestampString($computedEnd->format('Y-m-d') . ' ' . $actionTime, $tz);
            if ($candidate !== null) {
                if ($candidate < $startDt) {
                    $candidate = $candidate->modify('+1 day');
                }
                return $candidate->format(DateTimeInterface::ATOM);
            }
            return $computedEnd->format(DateTimeInterface::ATOM);
        }

        $candidate = self::parseTimestampString($startDt->format('Y-m-d') . ' ' . $actionTime, $tz);
        if ($candidate !== null) {
            if ($candidate < $startDt) {
                $candidate = $candidate->modify('+1 day');
            }
            return $candidate->format(DateTimeInterface::ATOM);
        }

        return $startDt->format(DateTimeInterface::ATOM);
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    public static function mapRowToFrontend(array $row, string $timezone = self::DEFAULT_TIMEZONE): array
    {
        $rawUsuarios = $row['usuarios'] ?? null;
        if ($rawUsuarios === null || $rawUsuarios === '') {
            $usuarios = '';
        } elseif (is_int($rawUsuarios) || (is_string($rawUsuarios) && preg_match('/^-?\d+$/', trim($rawUsuarios)) === 1)) {
            $usuarios = (int) $rawUsuarios;
        } elseif (is_numeric($rawUsuarios)) {
            $usuarios = (int) $rawUsuarios;
        } else {
            $usuarios = (string) $rawUsuarios;
        }

        $estado = (string) ($row['estado'] ?? '');

        return [
            'dbId' => isset($row['id']) && $row['id'] !== '' ? (int) $row['id'] : 0,
            'id' => (string) ($row['id_evento'] ?? ''),
            'estado' => $estado,
            'analista' => (string) ($row['analista_nombre'] ?? $row['analista'] ?? ''),
            'analistaId' => isset($row['analista_id']) && $row['analista_id'] !== '' ? (int) $row['analista_id'] : null,
            'fecha' => (string) ($row['fecha_inicio'] ?? ''),
            'hora' => self::normalizeTime(isset($row['hora_inicio']) ? (string) $row['hora_inicio'] : null),
            'horaAccion' => self::normalizeTime(isset($row['hora_accion']) ? (string) $row['hora_accion'] : null),
            'tipoFalla' => (string) ($row['tipo_falla_desc'] ?? $row['tipo_falla'] ?? ''),
            'tipoFallaId' => isset($row['tipo_falla_id']) && $row['tipo_falla_id'] !== '' ? (int) $row['tipo_falla_id'] : null,
            'olt' => (string) ($row['equipo_desc'] ?? $row['equipo'] ?? $row['olt'] ?? ''),
            'equipoId' => isset($row['equipo_id']) && $row['equipo_id'] !== '' ? (int) $row['equipo_id'] : null,
            'tarjeta' => (string) ($row['tarjeta'] ?? ''),
            'pon' => (string) ($row['pon'] ?? ''),
            'cajaNap' => (string) ($row['caja_nap'] ?? ''),
            'coordenadasNap' => (string) ($row['coordenadas'] ?? ''),
            'usuarios' => $usuarios,
            'ticket' => (string) ($row['ticket'] ?? ''),
            'tiempoAfectacion' => (string) ($row['tiempo_afectacion'] ?? ''),
            'observacion' => (string) ($row['observacion'] ?? ''),
            'acciones' => (string) ($row['acciones'] ?? ''),
            'fechaActualizacion' => (string) ($row['fecha_actualizacion'] ?? ''),
            'observacionActualizacion' => (string) ($row['observacion_actualizacion'] ?? ''),
            'timestamp' => self::deriveTimestamp($row, $timezone),
            'tipoRegistro' => $estado,
        ];
    }

    private static function resolveTimezone(string $timezone): DateTimeZone
    {
        try {
            return new DateTimeZone($timezone !== '' ? $timezone : self::DEFAULT_TIMEZONE);
        } catch (Throwable) {
            return new DateTimeZone(self::DEFAULT_TIMEZONE);
        }
    }

    private static function normalizeFullTime(?string $time): ?string
    {
        if ($time === null) {
            return null;
        }
        $trimmed = trim($time);
        if ($trimmed === '') {
            return null;
        }
        if (preg_match('/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/', $trimmed, $matches) === 1) {
            $hour = (int) $matches[1];
            $minute = (int) $matches[2];
            $second = isset($matches[3]) ? (int) $matches[3] : 0;
            if ($hour >= 0 && $hour <= 23 && $minute >= 0 && $minute <= 59 && $second >= 0 && $second <= 59) {
                return sprintf('%02d:%02d:%02d', $hour, $minute, $second);
            }
        }
        return null;
    }

    private static function parseTimestampString(string $value, DateTimeZone $tz): ?DateTimeImmutable
    {
        $trimmed = trim($value);
        if ($trimmed === '') {
            return null;
        }

        if (preg_match('/(?:Z|[+-]\d{2}:?\d{2})$/i', $trimmed) === 1) {
            try {
                return (new DateTimeImmutable($trimmed))->setTimezone($tz);
            } catch (Throwable) {
                return null;
            }
        }

        foreach (['Y-m-d H:i:s', 'Y-m-d\TH:i:s', 'Y-m-d H:i', 'Y-m-d\TH:i', 'Y-m-d'] as $format) {
            $dt = DateTimeImmutable::createFromFormat('!' . $format, $trimmed, $tz);
            if ($dt !== false) {
                $errors = DateTimeImmutable::getLastErrors();
                if ($errors === false || ($errors['warning_count'] === 0 && $errors['error_count'] === 0)) {
                    return $dt;
                }
            }
        }

        try {
            return new DateTimeImmutable($trimmed, $tz);
        } catch (Throwable) {
            return null;
        }
    }
}
