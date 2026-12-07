/**
 * Builds the unique composite key for a raw event row.
 */
export function recordKey(record) {
  return `${record.id}|${record.timestamp}`;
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
    hora: raw.hora || '',
    horaAccion: raw.horaAccion || '',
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
  if (!fecha || !horaInicio || !horaAccion) {
    return '';
  }
  let diffMs =
    new Date(`${fecha}T${horaAccion}:00`) -
    new Date(`${fecha}T${horaInicio}:00`);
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
  const timeStr = hora || '00:00';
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
