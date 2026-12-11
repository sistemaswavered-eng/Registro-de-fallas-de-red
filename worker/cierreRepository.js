import { HttpError } from './errors.js';
import { nowCaracasSql } from './mappers.js';
import { readScalarString, resolveAnalistaId, utf8Length } from './catalogRepository.js';

const CIERRES_KV_KEY = 'cierres_jornada.json';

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

function assertKvBound(kv) {
  if (!kv || typeof kv.get !== 'function' || typeof kv.put !== 'function') {
    throw new HttpError(500, 'Almacenamiento KV de cierres no configurado', 'KV_NOT_BOUND');
  }
}

function validateMonthFilter(month) {
  const cleanMonth = month !== null && month !== undefined ? String(month).trim() : '';
  if (cleanMonth !== '' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(cleanMonth)) {
    throw new HttpError(400, 'El parámetro month es inválido', 'INVALID_FILTER');
  }
  return cleanMonth;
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

function normalizeEntry(item) {
  const fecha = String(item?.fecha ?? '');
  const createdAt = String(item?.createdAt ?? '');
  const fechaIso = String(item?.fechaIso ?? '') || normalizeFechaIso(fecha, createdAt);
  const eventos = Array.isArray(item?.eventos) ? item.eventos : [];
  const resumenRaw =
    item?.resumen && typeof item.resumen === 'object' && !Array.isArray(item.resumen)
      ? item.resumen
      : {};

  let activos = 0;
  let finalizados = 0;
  for (const ev of eventos) {
    if (String(ev?.estado ?? '').toUpperCase() === 'FINALIZACION') {
      finalizados += 1;
    } else {
      activos += 1;
    }
  }

  const dbIdRaw = item?.dbId;
  const dbId =
    dbIdRaw !== null && dbIdRaw !== undefined && dbIdRaw !== '' && Number.isFinite(Number(dbIdRaw))
      ? Math.trunc(Number(dbIdRaw))
      : null;

  const analistaIdRaw = item?.analistaId;
  const analistaId =
    analistaIdRaw !== null &&
    analistaIdRaw !== undefined &&
    analistaIdRaw !== '' &&
    Number.isFinite(Number(analistaIdRaw))
      ? Math.trunc(Number(analistaIdRaw))
      : null;

  return {
    id: item?.id ?? '',
    dbId,
    turno: String(item?.turno ?? ''),
    fecha,
    fechaIso,
    hora: String(item?.hora ?? ''),
    analistaId,
    analistaNombre: String(item?.analistaNombre ?? ''),
    proveedor: String(item?.proveedor ?? ''),
    antenas: String(item?.antenas ?? ''),
    adicional: String(item?.adicional ?? ''),
    eventos,
    resumen: {
      totalEventos:
        resumenRaw.totalEventos !== undefined ? Number(resumenRaw.totalEventos) : eventos.length,
      activos: resumenRaw.activos !== undefined ? Number(resumenRaw.activos) : activos,
      finalizados: resumenRaw.finalizados !== undefined ? Number(resumenRaw.finalizados) : finalizados,
    },
    mensajeCompleto: String(item?.mensajeCompleto ?? ''),
    createdAt,
  };
}

function sortEntriesNewestFirst(entries) {
  return [...entries].sort((a, b) => {
    const ca = String(a.createdAt ?? '');
    const cb = String(b.createdAt ?? '');
    if (ca !== cb) return cb.localeCompare(ca);

    const fa = String(a.fechaIso ?? '');
    const fb = String(b.fechaIso ?? '');
    if (fa !== fb) return fb.localeCompare(fa);

    const ha = String(a.hora ?? '');
    const hb = String(b.hora ?? '');
    if (ha !== hb) return hb.localeCompare(ha);

    return String(b.id ?? '').localeCompare(String(a.id ?? ''));
  });
}

function generateCierreId(createdAt) {
  const stamp = createdAt.replace(/[-:]/g, '').replace(' ', '-');
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `cierre-${stamp}-${hex}`;
}

async function readAllCierres(kv) {
  assertKvBound(kv);
  const raw = await kv.get(CIERRES_KV_KEY, 'text');
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return [];
  }

  let decoded;
  try {
    decoded = JSON.parse(String(raw));
  } catch {
    throw new HttpError(500, 'Archivo JSON de cierres dañado', 'CORRUPT_JSON_STORE');
  }

  if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded) || !Array.isArray(decoded.cierres)) {
    throw new HttpError(500, 'Archivo JSON de cierres dañado', 'CORRUPT_JSON_STORE');
  }

  const normalized = decoded.cierres
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .map(normalizeEntry);

  return sortEntriesNewestFirst(normalized);
}

function filterEntriesByMonth(entries, cleanMonth) {
  if (cleanMonth === '') return entries;
  return entries.filter((entry) => {
    const fechaIso = entry.fechaIso || normalizeFechaIso(entry.fecha, entry.createdAt);
    return fechaIso !== '' && fechaIso.slice(0, 7) === cleanMonth;
  });
}

export async function listCierres(kv, { limit = 30, month = null } = {}) {
  const cleanMonth = validateMonthFilter(month);
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 30));
  const allEntries = await readAllCierres(kv);
  const filtered = filterEntriesByMonth(allEntries, cleanMonth);

  return {
    data: filtered.slice(0, safeLimit),
    migrationRequired: false,
    storage: 'kv-json',
  };
}

export async function createCierre(kv, db, input, nowDate = new Date()) {
  assertKvBound(kv);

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

  let analistaId = null;
  if (db) {
    analistaId = await resolveAnalistaId(db, analistaIdInput, analistaNombre);
    if (analistaId !== null && analistaNombre === '') {
      const found = await db.prepare('SELECT nombre FROM analistas WHERE id = ? LIMIT 1').bind(analistaId).first();
      if (found && String(found.nombre ?? '').trim() !== '') {
        analistaNombre = String(found.nombre).trim();
      }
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

  const entry = normalizeEntry({
    id: generateCierreId(createdAt),
    dbId: null,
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
    resumen: {
      totalEventos: eventos.length,
      activos,
      finalizados,
    },
    mensajeCompleto,
    createdAt,
  });

  const existing = await readAllCierres(kv);
  const nextEntries = sortEntriesNewestFirst([entry, ...existing]);
  const payload = {
    version: 1,
    updatedAt: createdAt,
    cierres: nextEntries,
  };

  await kv.put(CIERRES_KV_KEY, `${JSON.stringify(payload, null, 2)}\n`);

  return {
    id: entry.id,
    persisted: true,
    storage: 'kv-json',
    data: entry,
  };
}

export async function exportCierresJson(kv, { month = null } = {}, nowDate = new Date()) {
  const cleanMonth = validateMonthFilter(month);
  const allEntries = await readAllCierres(kv);
  const filtered = filterEntriesByMonth(allEntries, cleanMonth);

  const filename = cleanMonth !== '' ? `cierres_jornada_${cleanMonth}.json` : CIERRES_KV_KEY;
  const payload = {
    version: 1,
    exportedAt: nowCaracasSql(nowDate),
    month: cleanMonth || null,
    total: filtered.length,
    cierres: filtered,
  };

  return {
    filename,
    content: `${JSON.stringify(payload, null, 2)}\n`,
    count: filtered.length,
  };
}
