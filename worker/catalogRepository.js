import { HttpError } from './errors.js';

export function normalizeLabel(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Mn}+/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function readScalarString(value, fieldLabel = 'campo') {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'boolean' || (typeof value !== 'string' && typeof value !== 'number')) {
    throw new HttpError(400, `El campo ${fieldLabel} debe ser un texto válido`, 'INVALID_FIELD_TYPE', {
      field: fieldLabel,
    });
  }
  return String(value).trim();
}

export function utf8Length(value) {
  return [...String(value ?? '')].length;
}

function isUnassignedAnalyst(value) {
  return String(value).replace(/\s+/g, '').toUpperCase() === 'S/A';
}

function parseOptionalPositiveId(id, errorMessage = 'El ID es inválido', errorCode = 'INVALID_ID') {
  if (id === null || id === undefined) {
    return null;
  }
  if (typeof id === 'boolean' || (typeof id !== 'string' && typeof id !== 'number')) {
    throw new HttpError(400, errorMessage, errorCode);
  }
  if (typeof id === 'number') {
    if (!Number.isInteger(id) || id < 0) {
      throw new HttpError(400, errorMessage, errorCode);
    }
    return id === 0 ? null : id;
  }
  const trimmed = id.trim();
  if (trimmed === '' || trimmed === '0') {
    return null;
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new HttpError(400, errorMessage, errorCode);
  }
  const parsed = Number.parseInt(trimmed, 10);
  return parsed > 0 ? parsed : null;
}

export function parseRequiredPositiveId(
  id,
  errorMessage = 'El ID es inválido',
  errorCode = 'INVALID_ID'
) {
  const parsed = parseOptionalPositiveId(id, errorMessage, errorCode);
  if (parsed === null || parsed <= 0) {
    throw new HttpError(400, errorMessage, errorCode);
  }
  return parsed;
}

function matchCatalogRow(rows, column, input) {
  const trimmedInput = String(input ?? '').trim();
  for (const row of rows) {
    if (String(row[column] ?? '').trim() === trimmedInput) {
      return Number(row.id);
    }
  }
  const target = normalizeLabel(trimmedInput);
  if (target === '') return null;

  for (const row of rows) {
    if (normalizeLabel(row[column] ?? '') === target) {
      return Number(row.id);
    }
  }
  return null;
}

async function recordExistsById(db, table, id) {
  let sql;
  if (table === 'analistas') {
    sql = 'SELECT id FROM analistas WHERE id = ? LIMIT 1';
  } else if (table === 'tipos_de_fallas') {
    sql = 'SELECT id FROM tipos_de_fallas WHERE id = ? LIMIT 1';
  } else if (table === 'equipo_hub_olt') {
    sql = 'SELECT id FROM equipo_hub_olt WHERE id = ? LIMIT 1';
  } else {
    throw new Error(`Unsupported catalog table: ${table}`);
  }
  const row = await db.prepare(sql).bind(id).first();
  return Boolean(row);
}

async function fetchCatalogRowOrThrow(db, table, columns, id, notFoundMessage) {
  const key = `${table}:${columns}`;
  const queries = {
    'analistas:id, nombre, nivel': 'SELECT id, nombre, nivel FROM analistas WHERE id = ? LIMIT 1',
    'analistas:id': 'SELECT id FROM analistas WHERE id = ? LIMIT 1',
    'equipo_hub_olt:id': 'SELECT id FROM equipo_hub_olt WHERE id = ? LIMIT 1',
    'tipos_de_fallas:id': 'SELECT id FROM tipos_de_fallas WHERE id = ? LIMIT 1',
  };
  const sql = queries[key];
  if (!sql) {
    throw new Error(`Unsupported catalog query: ${key}`);
  }
  const row = await db.prepare(sql).bind(id).first();
  if (!row) {
    throw new HttpError(404, notFoundMessage, 'NOT_FOUND');
  }
  return row;
}

async function assertNoDuplicateLabel(db, table, column, value, excludeId, errorMessage) {
  const queries = {
    'analistas:nombre': 'SELECT id, nombre FROM analistas',
    'equipo_hub_olt:descripcion': 'SELECT id, descripcion FROM equipo_hub_olt',
    'tipos_de_fallas:descripcion': 'SELECT id, descripcion FROM tipos_de_fallas',
  };
  const sql = queries[`${table}:${column}`];
  if (!sql) {
    throw new Error(`Unsupported catalog table/column: ${table}:${column}`);
  }

  const target = normalizeLabel(value);
  const { results } = await db.prepare(sql).all();
  for (const row of results) {
    const rowId = Number(row.id);
    if (excludeId !== null && rowId === excludeId) {
      continue;
    }
    if (normalizeLabel(row[column] ?? '') === target) {
      throw new HttpError(409, errorMessage, 'DUPLICATE_CATALOG_ITEM', { field: column });
    }
  }
}

function validateCatalogValue(rawValue, fieldName, emptyMessage, maxLength, tooLongMessage, tooLongCode) {
  const trimmed = readScalarString(rawValue, fieldName);
  if (trimmed === '') {
    throw new HttpError(400, emptyMessage, 'MISSING_REQUIRED_FIELDS', { field: fieldName });
  }
  if (maxLength > 0 && utf8Length(trimmed) > maxLength) {
    throw new HttpError(400, tooLongMessage, tooLongCode, { field: fieldName, maxLength });
  }
  return trimmed;
}

export async function getAllCatalogs(db) {
  const [analistasRes, tiposRes, equiposRes] = await Promise.all([
    db.prepare('SELECT id, nombre, nivel FROM analistas ORDER BY nombre ASC, id ASC').all(),
    db.prepare('SELECT id, descripcion FROM tipos_de_fallas ORDER BY id ASC').all(),
    db.prepare('SELECT id, descripcion FROM equipo_hub_olt ORDER BY descripcion ASC, id ASC').all(),
  ]);

  return {
    analistas: (analistasRes.results || []).map((row) => ({
      id: Number(row.id),
      nombre: String(row.nombre ?? ''),
      nivel: row.nivel !== null && row.nivel !== undefined ? String(row.nivel) : null,
    })),
    tiposFalla: (tiposRes.results || []).map((row) => ({
      id: Number(row.id),
      descripcion: String(row.descripcion ?? ''),
    })),
    equipos: (equiposRes.results || []).map((row) => ({
      id: Number(row.id),
      descripcion: String(row.descripcion ?? ''),
    })),
  };
}

export async function resolveAnalistaId(db, id, nombre) {
  const parsedId = parseOptionalPositiveId(id, 'ID de analista inválido', 'INVALID_ANALISTA');
  if (parsedId !== null) {
    if (!(await recordExistsById(db, 'analistas', parsedId))) {
      throw new HttpError(400, 'El analista especificado no existe', 'INVALID_ANALISTA');
    }
    return parsedId;
  }

  const trimmed = readScalarString(nombre, 'analista');
  if (trimmed === '' || isUnassignedAnalyst(trimmed)) {
    return null;
  }

  const { results } = await db.prepare('SELECT id, nombre FROM analistas ORDER BY id ASC').all();
  return matchCatalogRow(results || [], 'nombre', trimmed);
}

export async function resolveTipoFallaId(db, id, descripcion) {
  const parsedId = parseOptionalPositiveId(id, 'ID de tipo de falla inválido', 'INVALID_TIPO_FALLA');
  if (parsedId !== null) {
    if (!(await recordExistsById(db, 'tipos_de_fallas', parsedId))) {
      throw new HttpError(400, 'El tipo de falla especificado no existe', 'INVALID_TIPO_FALLA');
    }
    return parsedId;
  }

  const trimmed = readScalarString(descripcion, 'tipoFalla');
  if (trimmed === '') {
    return null;
  }

  const { results } = await db.prepare('SELECT id, descripcion FROM tipos_de_fallas ORDER BY id ASC').all();
  const matched = matchCatalogRow(results || [], 'descripcion', trimmed);
  if (matched === null) {
    throw new HttpError(400, `Tipo de falla no válido: ${trimmed}`, 'INVALID_TIPO_FALLA');
  }
  return matched;
}

async function findEquipoIdByDescription(db, description) {
  const exact = await db
    .prepare('SELECT id FROM equipo_hub_olt WHERE descripcion = ? LIMIT 1')
    .bind(description)
    .first();
  if (exact) {
    return Number(exact.id);
  }
  const { results } = await db.prepare('SELECT id, descripcion FROM equipo_hub_olt ORDER BY id ASC').all();
  return matchCatalogRow(results || [], 'descripcion', description);
}

export async function resolveOrCreateEquipoId(db, id, descripcion, maxLength = 150) {
  const parsedId = parseOptionalPositiveId(id, 'ID de equipo HUB/OLT inválido', 'INVALID_EQUIPO');
  if (parsedId !== null) {
    if (!(await recordExistsById(db, 'equipo_hub_olt', parsedId))) {
      throw new HttpError(400, 'El equipo HUB/OLT especificado no existe', 'INVALID_EQUIPO');
    }
    return parsedId;
  }

  const trimmed = readScalarString(descripcion, 'olt');
  if (trimmed === '') {
    return null;
  }

  if (maxLength !== null && maxLength > 0 && utf8Length(trimmed) > maxLength) {
    throw new HttpError(
      400,
      `La descripción del equipo HUB/OLT excede el máximo de ${maxLength} caracteres`,
      'EQUIPO_TOO_LONG',
      { maxLength }
    );
  }

  const existingId = await findEquipoIdByDescription(db, trimmed);
  if (existingId !== null) {
    return existingId;
  }

  const insertRes = await db
    .prepare('INSERT OR IGNORE INTO equipo_hub_olt (descripcion) VALUES (?)')
    .bind(trimmed)
    .run();

  if (Number(insertRes?.meta?.changes ?? 0) > 0 && Number(insertRes?.meta?.last_row_id ?? 0) > 0) {
    return Number(insertRes.meta.last_row_id);
  }

  const resolved = await findEquipoIdByDescription(db, trimmed);
  if (resolved === null) {
    throw new HttpError(500, 'No se pudo resolver el equipo HUB/OLT', 'EQUIPO_RESOLUTION_FAILED');
  }
  return resolved;
}

export async function createAnalista(db, payload, maxLength = 100) {
  const nombre = validateCatalogValue(
    payload?.nombre,
    'nombre',
    'El nombre del analista es obligatorio',
    maxLength,
    `El nombre del analista excede el máximo de ${maxLength} caracteres`,
    'VALUE_TOO_LONG'
  );
  if (isUnassignedAnalyst(nombre)) {
    throw new HttpError(
      400,
      'El nombre "S/A" está reservado y no puede agregarse como analista',
      'INVALID_ANALISTA'
    );
  }

  await assertNoDuplicateLabel(db, 'analistas', 'nombre', nombre, null, 'Ya existe un analista con ese nombre');

  const res = await db.prepare('INSERT INTO analistas (nombre) VALUES (?)').bind(nombre).run();
  return {
    id: Number(res?.meta?.last_row_id ?? 0),
    nombre,
    nivel: null,
  };
}

export async function updateAnalista(db, id, payload, maxLength = 100) {
  if (id <= 0) {
    throw new HttpError(400, 'ID de analista inválido', 'INVALID_ID');
  }
  const existing = await fetchCatalogRowOrThrow(db, 'analistas', 'id, nombre, nivel', id, 'Analista no encontrado');

  const nombre = validateCatalogValue(
    payload?.nombre,
    'nombre',
    'El nombre del analista es obligatorio',
    maxLength,
    `El nombre del analista excede el máximo de ${maxLength} caracteres`,
    'VALUE_TOO_LONG'
  );
  if (isUnassignedAnalyst(nombre)) {
    throw new HttpError(
      400,
      'El nombre "S/A" está reservado y no puede asignarse como analista',
      'INVALID_ANALISTA'
    );
  }

  await assertNoDuplicateLabel(db, 'analistas', 'nombre', nombre, id, 'Ya existe un analista con ese nombre');
  await db.prepare('UPDATE analistas SET nombre = ? WHERE id = ?').bind(nombre, id).run();

  return {
    id,
    nombre,
    nivel: existing.nivel !== null && existing.nivel !== undefined ? String(existing.nivel) : null,
  };
}

export async function deleteAnalista(db, id) {
  if (id <= 0) {
    throw new HttpError(400, 'ID de analista inválido', 'INVALID_ID');
  }
  await fetchCatalogRowOrThrow(db, 'analistas', 'id', id, 'Analista no encontrado');

  await db.batch([
    db.prepare('UPDATE registros SET analista_id = NULL WHERE analista_id = ?').bind(id),
    db.prepare('UPDATE cierres_jornada SET analista_id = NULL WHERE analista_id = ?').bind(id),
    db.prepare('DELETE FROM analistas WHERE id = ?').bind(id),
  ]);

  return { id, deleted: true };
}

export async function createEquipo(db, payload, maxLength = 150) {
  const limit = maxLength !== null && maxLength > 0 ? maxLength : 150;
  const descripcion = validateCatalogValue(
    payload?.descripcion,
    'descripcion',
    'La descripción del equipo es obligatoria',
    limit,
    `La descripción del equipo HUB/OLT excede el máximo de ${limit} caracteres`,
    'EQUIPO_TOO_LONG'
  );

  await assertNoDuplicateLabel(
    db,
    'equipo_hub_olt',
    'descripcion',
    descripcion,
    null,
    'Ya existe un equipo con esa descripción'
  );

  try {
    const res = await db.prepare('INSERT INTO equipo_hub_olt (descripcion) VALUES (?)').bind(descripcion).run();
    return {
      id: Number(res?.meta?.last_row_id ?? 0),
      descripcion,
    };
  } catch (err) {
    if (String(err?.message ?? '').includes('UNIQUE')) {
      throw new HttpError(409, 'Ya existe un equipo con esa descripción', 'DUPLICATE_CATALOG_ITEM', {
        field: 'descripcion',
      });
    }
    throw err;
  }
}

export async function updateEquipo(db, id, payload, maxLength = 150) {
  if (id <= 0) {
    throw new HttpError(400, 'ID de equipo HUB/OLT inválido', 'INVALID_ID');
  }
  await fetchCatalogRowOrThrow(db, 'equipo_hub_olt', 'id', id, 'Equipo no encontrado');

  const limit = maxLength !== null && maxLength > 0 ? maxLength : 150;
  const descripcion = validateCatalogValue(
    payload?.descripcion,
    'descripcion',
    'La descripción del equipo es obligatoria',
    limit,
    `La descripción del equipo HUB/OLT excede el máximo de ${limit} caracteres`,
    'EQUIPO_TOO_LONG'
  );

  await assertNoDuplicateLabel(
    db,
    'equipo_hub_olt',
    'descripcion',
    descripcion,
    id,
    'Ya existe un equipo con esa descripción'
  );

  try {
    await db.prepare('UPDATE equipo_hub_olt SET descripcion = ? WHERE id = ?').bind(descripcion, id).run();
    return { id, descripcion };
  } catch (err) {
    if (String(err?.message ?? '').includes('UNIQUE')) {
      throw new HttpError(409, 'Ya existe un equipo con esa descripción', 'DUPLICATE_CATALOG_ITEM', {
        field: 'descripcion',
      });
    }
    throw err;
  }
}

export async function deleteEquipo(db, id) {
  if (id <= 0) {
    throw new HttpError(400, 'ID de equipo HUB/OLT inválido', 'INVALID_ID');
  }
  await fetchCatalogRowOrThrow(db, 'equipo_hub_olt', 'id', id, 'Equipo no encontrado');

  await db.batch([
    db.prepare('UPDATE registros SET equipo_id = NULL WHERE equipo_id = ?').bind(id),
    db.prepare('DELETE FROM equipo_hub_olt WHERE id = ?').bind(id),
  ]);

  return { id, deleted: true };
}

export async function createTipoFalla(db, payload, maxLength = 100) {
  const descripcion = validateCatalogValue(
    payload?.descripcion,
    'descripcion',
    'La descripción del tipo de falla es obligatoria',
    maxLength,
    `La descripción del tipo de falla excede el máximo de ${maxLength} caracteres`,
    'VALUE_TOO_LONG'
  );

  await assertNoDuplicateLabel(
    db,
    'tipos_de_fallas',
    'descripcion',
    descripcion,
    null,
    'Ya existe un tipo de falla con esa descripción'
  );

  const res = await db.prepare('INSERT INTO tipos_de_fallas (descripcion) VALUES (?)').bind(descripcion).run();
  return {
    id: Number(res?.meta?.last_row_id ?? 0),
    descripcion,
  };
}

export async function updateTipoFalla(db, id, payload, maxLength = 100) {
  if (id <= 0) {
    throw new HttpError(400, 'ID de tipo de falla inválido', 'INVALID_ID');
  }
  await fetchCatalogRowOrThrow(db, 'tipos_de_fallas', 'id', id, 'Tipo de falla no encontrado');

  const descripcion = validateCatalogValue(
    payload?.descripcion,
    'descripcion',
    'La descripción del tipo de falla es obligatoria',
    maxLength,
    `La descripción del tipo de falla excede el máximo de ${maxLength} caracteres`,
    'VALUE_TOO_LONG'
  );

  await assertNoDuplicateLabel(
    db,
    'tipos_de_fallas',
    'descripcion',
    descripcion,
    id,
    'Ya existe un tipo de falla con esa descripción'
  );

  await db.prepare('UPDATE tipos_de_fallas SET descripcion = ? WHERE id = ?').bind(descripcion, id).run();
  return { id, descripcion };
}

export async function deleteTipoFalla(db, id) {
  if (id <= 0) {
    throw new HttpError(400, 'ID de tipo de falla inválido', 'INVALID_ID');
  }
  await fetchCatalogRowOrThrow(db, 'tipos_de_fallas', 'id', id, 'Tipo de falla no encontrado');

  await db.batch([
    db.prepare('UPDATE registros SET tipo_falla_id = NULL WHERE tipo_falla_id = ?').bind(id),
    db.prepare('DELETE FROM tipos_de_fallas WHERE id = ?').bind(id),
  ]);

  return { id, deleted: true };
}
