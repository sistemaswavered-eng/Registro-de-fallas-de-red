import { HttpError } from './errors.js';
import { nowCaracasSql } from './mappers.js';
import { readScalarString, resolveAnalistaId, utf8Length } from './catalogRepository.js';

function isValidCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function normalizeFechaIso(fecha, fallbackCreatedAt = '') {
  const clean = String(fecha ?? '').trim();

  const dmy = clean.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (isValidCalendarDate(year, month, day)) {
      return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    }
  } else {
    const ymd = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymd) {
      const year = Number(ymd[1]);
      const month = Number(ymd[2]);
      const day = Number(ymd[3]);
      if (isValidCalendarDate(year, month, day)) {
        return `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
      }
    }
  }

  const fallback = String(fallbackCreatedAt ?? '').trim();
  const fbMatch = fallback.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (fbMatch) {
    const year = Number(fbMatch[1]);
    const month = Number(fbMatch[2]);
    const day = Number(fbMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      return `${fbMatch[1]}-${fbMatch[2]}-${fbMatch[3]}`;
    }
  }

  return '';
}

function assertMaxLength(value, maxLength, label) {
  if (utf8Length(value) > maxLength) {
    throw new HttpError(400, `${label} excede el máximo de ${maxLength} caracteres`, 'FIELD_TOO_LONG', {
      field: label,
      maxLength,
    });
  }
}

function normalizeEventos(rawEventos) {
  if (rawEventos === null || rawEventos === undefined) {
    return [];
  }
  if (!Array.isArray(rawEventos)) {
    throw new HttpError(400, 'El campo eventos debe ser una lista válida', 'INVALID_FIELD_TYPE', {
      field: 'eventos',
    });
  }

  return rawEventos.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new HttpError(400, 'Cada elemento de eventos debe ser un objeto válido', 'INVALID_FIELD_TYPE', {
        field: 'eventos',
      });
    }
    const usuariosRaw = item.usuarios;
    const usuarios =
      usuariosRaw === null || usuariosRaw === undefined || usuariosRaw === ''
        ? 0
        : Number.isFinite(Number(usuariosRaw))
          ? Math.trunc(Number(usuariosRaw))
          : 0;

    return {
      id: readScalarString(item.id, 'eventos[].id'),
      corr: readScalarString(item.corr, 'eventos[].corr'),
      estado: readScalarString(item.estado, 'eventos[].estado'),
      tipoFalla: readScalarString(item.tipoFalla, 'eventos[].tipoFalla'),
      olt: readScalarString(item.olt, 'eventos[].olt'),
      ticket: readScalarString(item.ticket, 'eventos[].ticket'),
      usuarios,
      tiempoAfectacion: readScalarString(item.tiempoAfectacion, 'eventos[].tiempoAfectacion'),
    };
  });
}

function parseJsonColumn(raw, fallback) {
  if (typeof raw !== 'string' || raw.trim() === '') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function mapCierreRow(row) {
  const dbId = Number(row.id);
  const fecha = String(row.fecha ?? '');
  const createdAt = String(row.created_at ?? '');
  const fechaIso = String(row.fecha_iso ?? '') || normalizeFechaIso(fecha, createdAt);
  const eventosRaw = parseJsonColumn(row.eventos_json, []);
  const eventos = Array.isArray(eventosRaw) ? eventosRaw : [];
  const resumenParsed = parseJsonColumn(row.resumen_json, null);

  let activos = 0;
  let finalizados = 0;
  for (const ev of eventos) {
    if (String(ev?.estado ?? '').toUpperCase() === 'FINALIZACION') {
      finalizados += 1;
    } else {
      activos += 1;
    }
  }

  const resumen =
    resumenParsed && typeof resumenParsed === 'object' && !Array.isArray(resumenParsed)
      ? {
          totalEventos:
            resumenParsed.totalEventos !== undefined ? Number(resumenParsed.totalEventos) : eventos.length,
          activos: resumenParsed.activos !== undefined ? Number(resumenParsed.activos) : activos,
          finalizados: resumenParsed.finalizados !== undefined ? Number(resumenParsed.finalizados) : finalizados,
        }
      : { totalEventos: eventos.length, activos, finalizados };

  return {
    id: dbId,
    dbId,
    turno: String(row.turno ?? ''),
    fecha,
    fechaIso,
    hora: String(row.hora ?? ''),
    analistaId:
      row.analista_id !== null && row.analista_id !== undefined && row.analista_id !== ''
        ? Number(row.analista_id)
        : null,
    analistaNombre: String(row.analista_nombre ?? ''),
    proveedor: String(row.proveedor ?? ''),
    antenas: String(row.antenas ?? ''),
    adicional: String(row.adicional ?? ''),
    eventos,
    resumen,
    mensajeCompleto: String(row.mensaje_completo ?? ''),
    createdAt,
  };
}

export async function listCierres(db, { limit = 30, month = null } = {}) {
  const cleanMonth = month !== null && month !== undefined ? String(month).trim() : '';
  if (cleanMonth !== '' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(cleanMonth)) {
    throw new HttpError(400, 'El parámetro month es inválido', 'INVALID_FILTER');
  }

  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 30));

  let sql =
    "SELECT c.id, c.turno, c.fecha, c.fecha_iso, c.hora, c.analista_id, " +
    "COALESCE(c.analista_nombre, a.nombre, '') AS analista_nombre, " +
    'c.proveedor, c.antenas, c.adicional, c.eventos_json, c.resumen_json, c.mensaje_completo, c.created_at ' +
    'FROM cierres_jornada c ' +
    'LEFT JOIN analistas a ON a.id = c.analista_id';

  const params = [];
  if (cleanMonth !== '') {
    sql += ' WHERE c.fecha_iso LIKE ?';
    params.push(`${cleanMonth}-%`);
  }

  sql += ' ORDER BY c.created_at DESC, c.fecha_iso DESC, c.id DESC LIMIT ?';
  params.push(safeLimit);

  const { results } = await db.prepare(sql).bind(...params).all();

  return {
    data: (results || []).map(mapCierreRow),
    migrationRequired: false,
    storage: 'd1',
  };
}

export async function createCierre(db, input, nowDate = new Date()) {
  const turno = readScalarString(input?.turno, 'turno');
  const fecha = readScalarString(input?.fecha, 'fecha');
  const hora = readScalarString(input?.hora, 'hora');
  let analistaNombre = readScalarString(
    input?.analista ?? input?.analistaNombre ?? input?.analista_nombre,
    'analista'
  );
  const analistaIdInput = input?.analistaId ?? input?.analista_id ?? null;
  const mensajeCompleto = readScalarString(
    input?.mensajeCompleto ?? input?.mensaje_completo,
    'mensajeCompleto'
  );
  const proveedor = readScalarString(input?.proveedor, 'proveedor');
  const antenas = readScalarString(input?.antenas, 'antenas');
  const adicional = readScalarString(input?.adicional, 'adicional');
  const eventos = normalizeEventos(input?.eventos ?? null);

  const missing = [];
  if (turno === '') missing.push('Turno');
  if (fecha === '') missing.push('Fecha');
  if (hora === '') missing.push('Hora');
  if (mensajeCompleto === '') missing.push('Mensaje del cierre');

  if (missing.length > 0) {
    throw new HttpError(
      400,
      `Faltan campos obligatorios para el cierre de jornada: ${missing.join(', ')}`,
      'MISSING_REQUIRED_FIELDS',
      { missing }
    );
  }

  assertMaxLength(turno, 30, 'Turno');
  assertMaxLength(fecha, 20, 'Fecha');
  assertMaxLength(hora, 20, 'Hora');
  if (analistaNombre !== '') {
    assertMaxLength(analistaNombre, 100, 'Analista');
  }

  const analistaId = await resolveAnalistaId(db, analistaIdInput, analistaNombre);
  if (analistaId !== null && analistaNombre === '') {
    const found = await db.prepare('SELECT nombre FROM analistas WHERE id = ? LIMIT 1').bind(analistaId).first();
    if (found && String(found.nombre ?? '').trim() !== '') {
      analistaNombre = String(found.nombre).trim();
    }
  }

  const createdAt = nowCaracasSql(nowDate);
  const fechaIso = normalizeFechaIso(fecha, createdAt);

  let activos = 0;
  let finalizados = 0;
  for (const ev of eventos) {
    if (String(ev.estado).toUpperCase() === 'FINALIZACION') {
      finalizados += 1;
    } else {
      activos += 1;
    }
  }
  const resumen = {
    totalEventos: eventos.length,
    activos,
    finalizados,
  };

  const insertRes = await db
    .prepare(
      'INSERT INTO cierres_jornada ' +
        '(turno, fecha, fecha_iso, hora, analista_id, analista_nombre, proveedor, antenas, adicional, eventos_json, resumen_json, mensaje_completo, created_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(
      turno,
      fecha,
      fechaIso,
      hora,
      analistaId,
      analistaNombre !== '' ? analistaNombre : null,
      proveedor,
      antenas,
      adicional,
      JSON.stringify(eventos),
      JSON.stringify(resumen),
      mensajeCompleto,
      createdAt
    )
    .run();

  const dbId = Number(insertRes?.meta?.last_row_id ?? 0);

  return {
    id: dbId,
    persisted: true,
    storage: 'd1',
    data: {
      id: dbId,
      dbId,
      turno,
      fecha,
      fechaIso,
      hora,
      analistaId,
      analistaNombre,
      proveedor,
      antenas,
      adicional,
      eventos,
      resumen,
      mensajeCompleto,
      createdAt,
    },
  };
}
