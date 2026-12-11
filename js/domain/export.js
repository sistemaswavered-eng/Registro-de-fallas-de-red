import { filterRecordsByMonth } from './records.js';

export const EXPORT_COLUMNS = [
  { key: 'id', label: 'ID Evento' },
  { key: 'estado', label: 'Estado' },
  { key: 'analista', label: 'Analista' },
  { key: 'fecha', label: 'Fecha Inicio' },
  { key: 'hora', label: 'Hora Inicio' },
  { key: 'horaAccion', label: 'Hora Acción' },
  { key: 'tipoFalla', label: 'Tipo de Falla' },
  { key: 'olt', label: 'Equipo / HUB / OLT' },
  { key: 'tarjeta', label: 'Tarjeta' },
  { key: 'pon', label: 'PON' },
  { key: 'cajaNap', label: 'Caja NAP' },
  { key: 'coordenadasNap', label: 'Coordenadas NAP' },
  { key: 'usuarios', label: 'Usuarios' },
  { key: 'ticket', label: 'Ticket' },
  { key: 'tiempoAfectacion', label: 'Tiempo Afectación' },
  { key: 'observacion', label: 'Observación' },
  { key: 'fechaActualizacion', label: 'Fecha Actualización' },
  { key: 'observacionActualizacion', label: 'Observación Actualización' },
  { key: 'acciones', label: 'Acciones' },
  { key: 'timestamp', label: 'Timestamp' },
];

function extractCorrelativoNumber(id) {
  const str = String(id || '');
  const parts = str.split('-');
  const raw = parts.length === 3 ? parts[2] : str;
  const parsed = parseInt(raw, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Sorts records descending by timestamp (newest first), falling back to numeric correlativo.
 */
export function sortExportRecordsDescending(records = []) {
  return [...records].sort((a, b) => {
    const tA = new Date(a?.timestamp).getTime();
    const tB = new Date(b?.timestamp).getTime();
    const validA = !Number.isNaN(tA);
    const validB = !Number.isNaN(tB);
    if (validA && validB && tB !== tA) {
      return tB - tA;
    }
    if (validA !== validB) {
      return validB ? 1 : -1;
    }
    return extractCorrelativoNumber(b?.id) - extractCorrelativoNumber(a?.id);
  });
}

/**
 * Selects, filters, and sorts records in descending order according to export scope, status, and month filters.
 */
export function filterExportRecords({
  rows = [],
  consolidated = [],
  scope = 'consolidated',
  status = '',
  month = '',
}) {
  const source = scope === 'all' ? rows : consolidated;
  let filtered = filterRecordsByMonth(source, month);
  if (status === 'ACTIVOS') {
    filtered = filtered.filter((record) => record.estado !== 'FINALIZACION');
  } else if (status) {
    filtered = filtered.filter((record) => record.estado === status);
  }
  return sortExportRecordsDescending(filtered);
}

/**
 * Escapes a single cell value according to RFC 4180 CSV rules for the given delimiter.
 */
export function escapeCsvCell(value, delimiter = ';') {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (str.includes(delimiter) || /["\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds a UTF-8 BOM CSV string ready for Excel (Spanish locale semicolon delimiter by default).
 */
export function buildCsv(records, { delimiter = ';' } = {}) {
  const header = EXPORT_COLUMNS.map((col) => escapeCsvCell(col.label, delimiter)).join(delimiter);
  const lines = records.map((record) =>
    EXPORT_COLUMNS.map((col) => escapeCsvCell(record?.[col.key] ?? '', delimiter)).join(delimiter)
  );
  return `\uFEFF${[header, ...lines].join('\r\n')}`;
}

/**
 * Serializes records to formatted JSON.
 */
export function buildJson(records) {
  return JSON.stringify(records, null, 2);
}

/**
 * Generates a dated (or month-scoped) filename for the exported dataset.
 */
export function buildExportFilename(scope, extension, date = new Date(), month = '') {
  const cleanMonth = String(month ?? '').trim();
  const periodPart = /^\d{4}-(0[1-9]|1[0-2])$/.test(cleanMonth)
    ? cleanMonth
    : date.toISOString().slice(0, 10);
  const scopeLabel = scope === 'all' ? 'historial' : 'consolidado';
  return `noc-wave-fallas-${scopeLabel}-${periodPart}.${extension}`;
}

export const CIERRE_EXPORT_COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'turno', label: 'Turno' },
  { key: 'fecha', label: 'Fecha' },
  { key: 'fechaIso', label: 'Fecha ISO' },
  { key: 'hora', label: 'Hora' },
  { key: 'analistaNombre', label: 'Analista' },
  { key: 'proveedor', label: 'Proveedor' },
  { key: 'antenas', label: 'Antenas' },
  { key: 'adicional', label: 'Adicional' },
  { key: 'totalEventos', label: 'Total Eventos', getValue: (c) => c?.resumen?.totalEventos ?? '' },
  { key: 'activos', label: 'Activos', getValue: (c) => c?.resumen?.activos ?? '' },
  { key: 'finalizados', label: 'Finalizados', getValue: (c) => c?.resumen?.finalizados ?? '' },
  { key: 'mensajeCompleto', label: 'Mensaje Completo' },
  { key: 'createdAt', label: 'Creado' },
];

/**
 * Builds a UTF-8 BOM CSV string for saved shift closings (Spanish Excel semicolon delimiter).
 */
export function buildCierresCsv(cierres = [], { delimiter = ';' } = {}) {
  const header = CIERRE_EXPORT_COLUMNS.map((col) => escapeCsvCell(col.label, delimiter)).join(delimiter);
  const lines = cierres.map((cierre) =>
    CIERRE_EXPORT_COLUMNS.map((col) => {
      const value = col.getValue ? col.getValue(cierre) : (cierre?.[col.key] ?? '');
      return escapeCsvCell(value, delimiter);
    }).join(delimiter)
  );
  return `\uFEFF${[header, ...lines].join('\r\n')}`;
}

/**
 * Serializes saved shift closings with export metadata to formatted JSON.
 */
export function buildCierresJson(
  cierres = [],
  { month = null, date = null, exportedAt = new Date().toISOString() } = {}
) {
  return JSON.stringify(
    {
      exportedAt,
      month: month || null,
      date: date || null,
      count: cierres.length,
      cierres,
    },
    null,
    2
  );
}

/**
 * Generates a filter-aware filename for exported shift closings.
 */
export function buildCierresExportFilename(extension, { month = '', date = '' } = {}) {
  const cleanDate = String(date ?? '').trim();
  if (/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(cleanDate)) {
    return `cierres_jornada_${cleanDate}.${extension}`;
  }
  const cleanMonth = String(month ?? '').trim();
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(cleanMonth)) {
    return `cierres_jornada_${cleanMonth}.${extension}`;
  }
  return `cierres_jornada.${extension}`;
}
