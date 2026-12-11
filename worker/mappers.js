/**
 * Transformation helpers mapping D1 rows, event IDs, durations, and America/Caracas timestamps to frontend payloads.
 */

const CARACAS_OFFSET_MS = -4 * 60 * 60 * 1000;
const CARACAS_OFFSET_STR = '-04:00';

function pad2(num) {
  return String(num).padStart(2, '0');
}

function isValidCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Parses a SQL or ISO timestamp string and returns shifted UTC epoch milliseconds
 * representing wall-clock America/Caracas time (UTC-4).
 */
function parseToCaracasShiftedMs(value) {
  const trimmed = String(value ?? '').trim();
  if (trimmed === '') return null;

  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    const parsedMs = Date.parse(trimmed);
    if (Number.isNaN(parsedMs)) return null;
    return parsedMs + CARACAS_OFFSET_MS;
  }

  const dtMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
  );
  if (dtMatch) {
    const year = Number(dtMatch[1]);
    const month = Number(dtMatch[2]);
    const day = Number(dtMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;

    const hour = dtMatch[4] !== undefined ? Number(dtMatch[4]) : 0;
    const minute = dtMatch[5] !== undefined ? Number(dtMatch[5]) : 0;
    const second = dtMatch[6] !== undefined ? Number(dtMatch[6]) : 0;
    if (hour > 23 || minute > 59 || second > 59) return null;

    return Date.UTC(year, month - 1, day, hour, minute, second);
  }

  const parsedMs = Date.parse(trimmed);
  if (Number.isNaN(parsedMs)) return null;
  return parsedMs + CARACAS_OFFSET_MS;
}

function formatShiftedDate(shiftedMs) {
  const dt = new Date(shiftedMs);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function formatShiftedSql(shiftedMs) {
  const dt = new Date(shiftedMs);
  return (
    `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())} ` +
    `${pad2(dt.getUTCHours())}:${pad2(dt.getUTCMinutes())}:${pad2(dt.getUTCSeconds())}`
  );
}

function formatShiftedIso(shiftedMs) {
  const dt = new Date(shiftedMs);
  return (
    `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}T` +
    `${pad2(dt.getUTCHours())}:${pad2(dt.getUTCMinutes())}:${pad2(dt.getUTCSeconds())}` +
    CARACAS_OFFSET_STR
  );
}

export function extractCorrelativo(idEvento) {
  if (idEvento === null || idEvento === undefined) return 0;
  const trimmed = String(idEvento).trim();
  if (trimmed === '') return 0;
  const match = trimmed.match(/^(?:[A-Za-z]+-[A-Za-z]+-)?(\d+)$/);
  if (!match) return 0;
  const num = Number.parseInt(match[1], 10);
  return num > 0 ? num : 0;
}

export function padCorrelativo(num) {
  return String(Math.max(0, Number(num) || 0)).padStart(7, '0');
}

export function formatEventId(estado, corr) {
  const corrNum = Number(corr) || 0;
  if (corrNum <= 0) return '';
  const padded = padCorrelativo(corrNum);
  const normalized = String(estado ?? '').trim().toUpperCase();

  if (normalized === 'INICIO') return `EV-I-${padded}`;
  if (normalized === 'FINALIZACION') return `EV-F-${padded}`;
  return `EV-A-${padded}`;
}

export function normalizeTime(time) {
  if (time === null || time === undefined) return '';
  const trimmed = String(time).trim();
  if (trimmed === '') return '';
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (match) {
    return `${match[1].padStart(2, '0')}:${match[2]}`;
  }
  return trimmed;
}

export function normalizeFullTime(time) {
  if (time === null || time === undefined) return null;
  const trimmed = String(time).trim();
  if (trimmed === '') return null;
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] !== undefined ? Number(match[3]) : 0;
  if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59 && second >= 0 && second <= 59) {
    return `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`;
  }
  return null;
}

export function parseDurationMinutes(text) {
  if (text === null || text === undefined) return null;
  const trimmed = String(text).trim();
  if (trimmed === '' || trimmed.toLowerCase().includes('error')) {
    return null;
  }

  const token = '\\d+\\s*(?:d[ií]a(?:s|\\(s\\))?|hora(?:s|\\(s\\))?|hrs?|minuto(?:s|\\(s\\))?|mins?|min|m|h|d)(?![\\p{L}\\p{N}])';
  const fullRe = new RegExp(`^${token}(?:\\s*(?:,|y)?\\s*${token})*$`, 'iu');
  if (!fullRe.test(trimmed)) {
    return null;
  }

  let days = 0;
  let hours = 0;
  let minutes = 0;

  const dMatch = trimmed.match(/(\d+)\s*(?:d[ií]a(?:s|\(s\))?|d)(?![\p{L}\p{N}])/iu);
  if (dMatch) days = Number.parseInt(dMatch[1], 10);

  const hMatch = trimmed.match(/(\d+)\s*(?:hora(?:s|\(s\))?|hrs?|h)(?![\p{L}\p{N}])/iu);
  if (hMatch) hours = Number.parseInt(hMatch[1], 10);

  const mMatch = trimmed.match(/(\d+)\s*(?:minuto(?:s|\(s\))?|mins?|min|m)(?![\p{L}\p{N}])/iu);
  if (mMatch) minutes = Number.parseInt(mMatch[1], 10);

  return days * 1440 + hours * 60 + minutes;
}

export function nowCaracasSql(nowDate = new Date()) {
  return formatShiftedSql(nowDate.getTime() + CARACAS_OFFSET_MS);
}

export function deriveTimestamp(row, nowDate = new Date()) {
  const createdAt = String(row?.created_at ?? '').trim();
  if (createdAt !== '') {
    const shifted = parseToCaracasShiftedMs(createdAt);
    if (shifted !== null) {
      return formatShiftedIso(shifted);
    }
  }

  const estado = String(row?.estado ?? '').trim().toUpperCase();
  if (estado !== 'INICIO') {
    const fechaActualizacion = String(row?.fecha_actualizacion ?? '').trim();
    if (fechaActualizacion !== '') {
      const updateShifted = parseToCaracasShiftedMs(fechaActualizacion);
      if (updateShifted !== null) {
        return formatShiftedIso(updateShifted);
      }
    }
  }

  const fechaInicio = String(row?.fecha_inicio ?? '').trim();
  const startTime = normalizeFullTime(row?.hora_inicio) ?? '00:00:00';
  const startShifted = fechaInicio !== '' ? parseToCaracasShiftedMs(`${fechaInicio} ${startTime}`) : null;

  if (startShifted === null) {
    return formatShiftedIso(nowDate.getTime() + CARACAS_OFFSET_MS);
  }

  const actionTime = normalizeFullTime(row?.hora_accion);
  if (estado === 'INICIO' || actionTime === null) {
    return formatShiftedIso(startShifted);
  }

  const fechaAccion = String(row?.fecha_accion ?? '').trim();
  if (fechaAccion !== '') {
    const explicitActionShifted = parseToCaracasShiftedMs(`${fechaAccion} ${actionTime}`);
    if (explicitActionShifted !== null) {
      return formatShiftedIso(explicitActionShifted);
    }
  }

  const durationMinutes = parseDurationMinutes(row?.tiempo_afectacion);
  if (durationMinutes !== null) {
    const computedEndShifted = startShifted + durationMinutes * 60 * 1000;
    let candidate = parseToCaracasShiftedMs(`${formatShiftedDate(computedEndShifted)} ${actionTime}`);
    if (candidate !== null) {
      if (candidate < startShifted) {
        candidate += 24 * 60 * 60 * 1000;
      }
      return formatShiftedIso(candidate);
    }
    return formatShiftedIso(computedEndShifted);
  }

  let candidate = parseToCaracasShiftedMs(`${formatShiftedDate(startShifted)} ${actionTime}`);
  if (candidate !== null) {
    if (candidate < startShifted) {
      candidate += 24 * 60 * 60 * 1000;
    }
    return formatShiftedIso(candidate);
  }

  return formatShiftedIso(startShifted);
}

export function mapRowToFrontend(row, nowDate = new Date()) {
  const rawUsuarios = row?.usuarios;
  let usuarios = '';
  if (rawUsuarios === null || rawUsuarios === undefined || rawUsuarios === '') {
    usuarios = '';
  } else if (typeof rawUsuarios === 'number' && Number.isFinite(rawUsuarios)) {
    usuarios = Math.trunc(rawUsuarios);
  } else if (/^-?\d+$/.test(String(rawUsuarios).trim())) {
    usuarios = Number.parseInt(String(rawUsuarios).trim(), 10);
  } else if (!Number.isNaN(Number(rawUsuarios))) {
    usuarios = Math.trunc(Number(rawUsuarios));
  } else {
    usuarios = String(rawUsuarios);
  }

  const estado = String(row?.estado ?? '');

  return {
    dbId: row?.id !== undefined && row?.id !== null && row.id !== '' ? Number(row.id) : 0,
    id: String(row?.id_evento ?? ''),
    estado,
    analista: String(row?.analista_nombre ?? row?.analista ?? ''),
    analistaId:
      row?.analista_id !== undefined && row?.analista_id !== null && row.analista_id !== ''
        ? Number(row.analista_id)
        : null,
    fecha: String(row?.fecha_inicio ?? ''),
    hora: normalizeTime(row?.hora_inicio),
    horaAccion: normalizeTime(row?.hora_accion),
    tipoFalla: String(row?.tipo_falla_desc ?? row?.tipo_falla ?? ''),
    tipoFallaId:
      row?.tipo_falla_id !== undefined && row?.tipo_falla_id !== null && row.tipo_falla_id !== ''
        ? Number(row.tipo_falla_id)
        : null,
    olt: String(row?.equipo_desc ?? row?.equipo ?? row?.olt ?? ''),
    equipoId:
      row?.equipo_id !== undefined && row?.equipo_id !== null && row.equipo_id !== ''
        ? Number(row.equipo_id)
        : null,
    tarjeta: String(row?.tarjeta ?? ''),
    pon: String(row?.pon ?? ''),
    cajaNap: String(row?.caja_nap ?? ''),
    coordenadasNap: String(row?.coordenadas ?? ''),
    usuarios,
    ticket: String(row?.ticket ?? ''),
    tiempoAfectacion: String(row?.tiempo_afectacion ?? ''),
    observacion: String(row?.observacion ?? ''),
    acciones: String(row?.acciones ?? ''),
    fechaActualizacion: String(row?.fecha_actualizacion ?? ''),
    observacionActualizacion: String(row?.observacion_actualizacion ?? ''),
    timestamp: deriveTimestamp(row, nowDate),
    tipoRegistro: estado,
  };
}
