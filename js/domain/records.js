/**
 * Builds the unique composite key for a raw event row.
 */
export function recordKey(record) {
  return `${record.id}|${record.timestamp}`;
}

/**
 * Normalizes a H:MM, HH:MM, or H:MM:SS string into zero-padded HH:MM.
 */
export function normalizeTimeString(value) {
  if (value === null || value === undefined) return '';
  const str = String(value).trim();
  if (!str) return '';
  const match = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (match) {
    return `${match[1].padStart(2, '0')}:${match[2]}`;
  }
  return str;
}

/**
 * Normalizes a raw record object from the API or local form into a predictable shape.
 */
export function normalizeRecord(raw = {}) {
  return {
    id: raw.id || '',
    estado: raw.estado || '',
    analista: raw.analista || '',
    fecha: raw.fecha || '',
    hora: normalizeTimeString(raw.hora),
    horaAccion: normalizeTimeString(raw.horaAccion),
    tipoFalla: raw.tipoFalla || '',
    olt: raw.olt || '',
    origen: raw.origen || '',
    tarjeta: raw.tarjeta || '',
    pon: raw.pon || '',
    cajaNap: raw.cajaNap || '',
    coordenadasNap: raw.coordenadasNap || '',
    ticket: raw.ticket || '',
    usuarios: raw.usuarios ?? '',
    tiempoAfectacion: raw.tiempoAfectacion || '',
    observacion: raw.observacion || '',
    acciones: raw.acciones || '',
    timestamp: raw.timestamp || '',
    tipoRegistro: raw.tipoRegistro || raw.estado || '',
  };
}

/**
 * Merges incoming rows with existing rows using recordKey, preferring incoming values on collision.
 */
export function mergeRecords(existingRows, incomingRows) {
  const map = new Map();
  existingRows.forEach((row) => map.set(recordKey(row), row));
  incomingRows.forEach((row) => map.set(recordKey(row), row));
  return Array.from(map.values());
}

/**
 * Groups individual log rows by correlativo and returns consolidated event summaries.
 */
export function consolidateEvents(rows) {
  const groups = new Map();
  rows.forEach((row) => {
    const parts = (row.id || '').split('-');
    const corr = parts.length === 3 ? parts[2] : row.id;
    if (!groups.has(corr)) {
      groups.set(corr, []);
    }
    groups.get(corr).push(row);
  });

  return Array.from(groups.entries()).map(([corr, history]) => {
    const sorted = [...history].sort(
      (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
    );
    const base = sorted.find((x) => x.tipoRegistro === 'INICIO') || sorted[0];
    const last = sorted[sorted.length - 1];
    const dup =
      sorted.filter((x) => x.tipoRegistro === 'INICIO').length > 1 ||
      new Set(sorted.map((x) => x.timestamp)).size !== sorted.length;
    const fechaFinal =
      last.estado === 'FINALIZACION' ? (last.timestamp || '').slice(0, 10) : '';

    return {
      ...base,
      ...last,
      fecha: last.fecha || base.fecha,
      hora: last.hora || base.hora,
      tipoFalla: last.tipoFalla || base.tipoFalla,
      olt: last.olt || base.olt,
      corr,
      n: sorted.length,
      dup,
      fechaFinal,
    };
  });
}

/**
 * Computes the next 7-digit zero-padded correlativo from existing rows.
 */
export function getNextCorrelativo(rows) {
  let max = 0;
  rows.forEach((row) => {
    const parts = (row.id || '').split('-');
    if (parts.length === 3) {
      const num = parseInt(parts[2], 10);
      if (!Number.isNaN(num) && num > max) {
        max = num;
      }
    }
  });
  return String(max + 1).padStart(7, '0');
}

/**
 * Maps an event estado string to its CSS modifier class.
 */
export function getStatusClass(estado) {
  if (estado === 'INICIO') return 'inicio';
  if (estado === 'ACTUALIZACION') return 'actualizacion';
  if (estado === 'MONITOREO') return 'monitoreo';
  return 'finalizacion';
}

/**
 * Calculates human-readable duration between start time and action time (supports midnight rollover).
 */
export function calculateDuration(fecha, horaInicio, horaAccion) {
  const start = normalizeTimeString(horaInicio);
  const end = normalizeTimeString(horaAccion);
  if (!fecha || !start || !end) {
    return '';
  }
  let diffMs =
    new Date(`${fecha}T${end}:00`) -
    new Date(`${fecha}T${start}:00`);
  if (Number.isNaN(diffMs)) {
    return '';
  }
  if (diffMs < 0) {
    diffMs += 86400000;
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours ? `${hours} hora(s) ` : ''}${minutes ? `${minutes} minuto(s)` : ''}`;
}

/**
 * Calculates compact elapsed time since an event start date/time.
 */
export function calculateElapsedSinceStart(fecha, hora, nowDate = new Date()) {
  const fallbackDate = nowDate.toISOString().slice(0, 10);
  const dateStr = fecha || fallbackDate;
  const timeStr = normalizeTimeString(hora) || '00:00';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{2}:\d{2}(:\d{2})?$/.test(timeStr)) {
    return '0 min';
  }
  const normalizedTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  const startDate = new Date(`${dateStr}T${normalizedTime}`);
  const totalMinutes = Number.isNaN(startDate.getTime())
    ? 0
    : Math.max(0, Math.floor((nowDate - startDate) / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours ? `${hours} h ` : ''}${minutes} min`;
}

/**
 * Builds a lightweight signature to detect whether rows changed.
 */
export function buildSignature(rows) {
  return `${rows.length}|${rows.length ? rows[rows.length - 1].timestamp : ''}`;
}

/**
 * Computes summary KPI counts from consolidated events.
 */
export function computeEventStats(consolidated, nowDate = new Date()) {
  const today = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
  let inicio = 0;
  let actualizacion = 0;
  let monitoreo = 0;
  let finalizacion = 0;
  let finalizadosHoy = 0;

  consolidated.forEach((ev) => {
    if (ev.estado === 'INICIO') inicio += 1;
    else if (ev.estado === 'ACTUALIZACION') actualizacion += 1;
    else if (ev.estado === 'MONITOREO') monitoreo += 1;
    else if (ev.estado === 'FINALIZACION') {
      finalizacion += 1;
      if (ev.fechaFinal === today) {
        finalizadosHoy += 1;
      }
    }
  });

  const active = inicio + actualizacion + monitoreo;
  const seguimiento = actualizacion + monitoreo;

  return {
    total: consolidated.length,
    active,
    inicio,
    actualizacion,
    monitoreo,
    seguimiento,
    finalizacion,
    finalizadosHoy,
  };
}

/**
 * Formats a Date into local YYYY-MM-DD key.
 */
export function getLocalDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Determines whether a finalized date group should render expanded (today open by default; other days collapsed by default).
 */
export function isDateGroupExpanded(
  dateKey,
  { today = getLocalDateKey(), openDates = new Set(), closedDates = new Set() } = {}
) {
  if (dateKey === today) {
    return !closedDates.has(dateKey);
  }
  return openDates.has(dateKey);
}

/**
 * Filters consolidated events by search text across key fields for ticket selection.
 */
export function filterTicketEvents(events, query = '') {
  const normalized = (query || '').trim().toLowerCase();
  if (!normalized) {
    return [...events];
  }
  return events.filter((ev) =>
    [
      ev.id,
      ev.tipoFalla,
      ev.olt,
      ev.ticket,
      ev.estado,
      ev.fecha,
      ev.observacion,
    ]
      .filter(Boolean)
      .some((field) => String(field).toLowerCase().includes(normalized))
  );
}

/**
 * Sorts events newest-first and applies status, period, and search query filters for ticket selection.
 */
export function prepareTicketEvents(
  events,
  { query = '', status = '', period = '', nowDate = new Date() } = {}
) {
  const startOfDay = (d) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const todayStart = startOfDay(nowDate);
  const sevenDaysAgo = todayStart - 6 * 86400000;

  let list = filterTicketEvents(events, query);

  if (status === 'ACTIVOS') {
    list = list.filter((ev) => ev.estado !== 'FINALIZACION');
  } else if (status) {
    list = list.filter((ev) => ev.estado === status);
  }

  if (period === 'today' || period === '7d') {
    const minDay = period === 'today' ? todayStart : sevenDaysAgo;
    list = list.filter((ev) => {
      const parsed = new Date(ev.timestamp);
      if (Number.isNaN(parsed.getTime())) return false;
      const dayTime = startOfDay(parsed);
      return dayTime >= minDay && dayTime <= todayStart;
    });
  }

  return [...list].sort((a, b) => {
    const tA = new Date(a.timestamp).getTime();
    const tB = new Date(b.timestamp).getTime();
    const validA = !Number.isNaN(tA);
    const validB = !Number.isNaN(tB);
    if (validA && validB && tB !== tA) {
      return tB - tA;
    }
    if (validA !== validB) {
      return validB ? 1 : -1;
    }
    return (parseInt(b.corr, 10) || 0) - (parseInt(a.corr, 10) || 0);
  });
}

function isDateOnDay(value, dayKey) {
  if (!value) return false;
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str === dayKey;
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return getLocalDateKey(parsed) === dayKey;
}

/**
 * Collects candidate events for "Cierre de jornada": all currently active events plus all events
 * created, updated, or finalized on the target local day, sorted active-first and newest-first.
 */
export function getCierreCandidateEvents({
  rows = [],
  consolidated = null,
  nowDate = new Date(),
} = {}) {
  const today = getLocalDateKey(nowDate);
  const events = Array.isArray(consolidated) ? consolidated : consolidateEvents(rows);

  const todayCorrs = new Set();
  (rows || []).forEach((row) => {
    const parts = (row.id || '').split('-');
    const corr = parts.length === 3 ? parts[2] : row.id;
    if (corr && (isDateOnDay(row.timestamp, today) || isDateOnDay(row.fecha, today))) {
      todayCorrs.add(corr);
    }
  });

  const candidates = events.filter((ev) => {
    if (ev.estado !== 'FINALIZACION') return true;
    if (todayCorrs.has(ev.corr)) return true;
    if (isDateOnDay(ev.fecha, today)) return true;
    if (ev.timestamp && !Number.isNaN(new Date(ev.timestamp).getTime())) {
      return isDateOnDay(ev.timestamp, today);
    }
    return isDateOnDay(ev.fechaFinal, today);
  });

  return [...candidates].sort((a, b) => {
    const aActive = a.estado !== 'FINALIZACION';
    const bActive = b.estado !== 'FINALIZACION';
    if (aActive !== bActive) {
      return aActive ? -1 : 1;
    }
    const tA = new Date(a.timestamp).getTime();
    const tB = new Date(b.timestamp).getTime();
    const validA = !Number.isNaN(tA);
    const validB = !Number.isNaN(tB);
    if (validA && validB && tB !== tA) {
      return tB - tA;
    }
    if (validA !== validB) {
      return validB ? 1 : -1;
    }
    return (parseInt(b.corr, 10) || 0) - (parseInt(a.corr, 10) || 0);
  });
}

const REQUIRED_EVENT_FIELDS = [
  { field: 'estado', label: 'Estado del evento' },
  { field: 'fecha', label: 'Fecha de inicio' },
  { field: 'hora', label: 'Hora de inicio' },
  { field: 'tipoFalla', label: 'Tipo de falla' },
  { field: 'olt', label: 'HUB / OLT' },
  { field: 'observacion', label: 'Observación' },
];

/**
 * Validates that all required fields for registering an event are non-empty.
 */
export function validateRequiredEventFields(fields = {}) {
  const missing = REQUIRED_EVENT_FIELDS.filter(
    ({ field }) => String(fields[field] ?? '').trim() === ''
  );

  let message = '';
  if (missing.length === 1) {
    message = `Falta completar: ${missing[0].label}`;
  } else if (missing.length > 1) {
    message = `Completa los campos obligatorios: ${missing.map((m) => m.label).join(', ')}`;
  }

  return {
    valid: missing.length === 0,
    missing,
    message,
  };
}
