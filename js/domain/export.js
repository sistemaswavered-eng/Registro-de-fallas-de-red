export const EXPORT_COLUMNS = [
  { key: 'id', label: 'ID Evento' },
  { key: 'estado', label: 'Estado' },
  { key: 'analista', label: 'Analista' },
  { key: 'fecha', label: 'Fecha Inicio' },
  { key: 'hora', label: 'Hora Inicio' },
  { key: 'horaAccion', label: 'Hora Accion' },
  { key: 'tipoFalla', label: 'Tipo de Falla' },
  { key: 'olt', label: 'HUB / OLT' },
  { key: 'origen', label: 'Origen' },
  { key: 'tarjeta', label: 'Tarjeta' },
  { key: 'pon', label: 'Pon' },
  { key: 'cajaNap', label: 'Caja NAP' },
  { key: 'coordenadasNap', label: 'Coordenadas NAP' },
  { key: 'usuarios', label: 'Usuarios' },
  { key: 'ticket', label: 'Ticket' },
  { key: 'tiempoAfectacion', label: 'Tiempo Afectacion' },
  { key: 'observacion', label: 'Observacion' },
  { key: 'acciones', label: 'Acciones' },
  { key: 'timestamp', label: 'Timestamp' },
];

/**
 * Selects and filters records according to export scope and status filter.
 */
export function filterExportRecords({ rows = [], consolidated = [], scope = 'consolidated', status = '' }) {
  const source = scope === 'all' ? rows : consolidated;
  if (!status) {
    return [...source];
  }
  if (status === 'ACTIVOS') {
    return source.filter((record) => record.estado !== 'FINALIZACION');
  }
  return source.filter((record) => record.estado === status);
}

/**
 * Escapes a single cell value according to RFC 4180 CSV rules.
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds a UTF-8 BOM CSV string ready for Excel and spreadsheet tools.
 */
export function buildCsv(records) {
  const header = EXPORT_COLUMNS.map((col) => escapeCsvCell(col.label)).join(',');
  const lines = records.map((record) =>
    EXPORT_COLUMNS.map((col) => escapeCsvCell(record?.[col.key] ?? '')).join(',')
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
 * Generates a dated filename for the exported dataset.
 */
export function buildExportFilename(scope, extension, date = new Date()) {
  const datePart = date.toISOString().slice(0, 10);
  const scopeLabel = scope === 'all' ? 'historial' : 'consolidado';
  return `noc-wave-fallas-${scopeLabel}-${datePart}.${extension}`;
}
