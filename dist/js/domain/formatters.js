const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Escapes HTML special characters to prevent XSS in template strings.
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Returns the Spanish greeting matching the hour of day.
 */
export function getGreeting(hora) {
  const hour = parseInt(hora, 10);
  if (Number.isNaN(hour)) {
    return 'Buenas tardes';
  }
  if (hour >= 5 && hour < 12) return 'Buenos días';
  if (hour >= 12 && hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

/**
 * Returns the introductory phrase for a ticket according to event estado.
 */
export function getStatusPhrase(estado) {
  if (estado === 'ACTUALIZACION') {
    return 'se envía estatus actualizado referente a la incidencia:';
  }
  if (estado === 'FINALIZACION') {
    return 'la presente tiene como finalidad informar, que se solventó la incidencia:';
  }
  return 'la presente tiene como finalidad informar, que estamos presentando la siguiente incidencia:';
}

function getStatusEmoji(estado) {
  if (estado === 'INICIO') return '🟡';
  if (estado === 'ACTUALIZACION') return '🔵';
  if (estado === 'FINALIZACION') return '🟢';
  return '🔵';
}

/**
 * Formats a consolidated or raw event record into the WhatsApp/email ticket text.
 */
export function formatTicketText(record) {
  const bullet = '🔹';
  const icon = getStatusEmoji(record.estado);
  const phrase = getStatusPhrase(record.estado);
  const greeting = getGreeting(record.horaAccion || record.hora);

  let header = `${record.analista ? `${record.analista}\n` : ''}*${greeting} estimados,*\n\n`;
  header += `${phrase.charAt(0).toUpperCase() + phrase.slice(1)}\n*${record.tipoFalla}* en *${record.olt}*\n\n*DATOS ASOCIADOS:*\n\n`;

  let body = `${bullet} *ID EVENTO:* ${record.id}\n${bullet} *FECHA DE INICIO:* ${record.fecha}\n${bullet} *HORA DE INICIO:* ${record.hora}\n${bullet} *ESTADO:* ${icon} ${record.estado}\n${bullet} *TIPO DE FALLA:* ${record.tipoFalla}\n${bullet} *HUB / OLT:* ${record.olt}`;

  if (record.estado !== 'INICIO' && record.horaAccion) {
    body += `\n${bullet} *HORA ${record.estado}:* ${record.horaAccion}`;
  }
  if (record.estado !== 'INICIO' && record.fechaActualizacion) {
    body += `\n${bullet} *FECHA ACTUALIZACIÓN:* ${record.fechaActualizacion}`;
  }
  if (record.tarjeta) body += `\n${bullet} *TARJETA:* ${record.tarjeta}`;
  if (record.pon) body += `\n${bullet} *PON:* ${record.pon}`;
  if (record.cajaNap) body += `\n${bullet} *CAJA NAP:* ${record.cajaNap}`;
  if (record.coordenadasNap) body += `\n${bullet} *COORDENADAS NAP/AFT:* ${record.coordenadasNap}`;
  if (record.tiempoAfectacion) body += `\n${bullet} *T. AFECTACIÓN:* ${record.tiempoAfectacion}`;
  if (record.usuarios !== '' && record.usuarios !== undefined && record.usuarios !== null) {
    body += `\n${bullet} *USUARIOS AFECTADOS:* ${record.usuarios}`;
  }
  if (record.ticket) body += `\n${bullet} *TICKET:* ${record.ticket}`;

  const updateObs = String(record.observacionActualizacion ?? '').trim();
  const initialObs = String(record.observacionInicial || record.observacion || '').trim();
  if (updateObs) {
    if (initialObs) {
      body += `\n\n${bullet} *OBSERVACIÓN INICIAL:*\n_${initialObs}_`;
    }
    body += `\n\n${bullet} *OBSERVACIONES DE ACTUALIZACIÓN:*\n_${updateObs}_`;
  } else {
    body += `\n\n${bullet} *OBSERVACIÓN:*\n_${record.observacion}_`;
  }
  if (record.acciones) {
    body += `\n\n${bullet} *ACCIONES IMPLEMENTADAS:*\n_${record.acciones}_`;
  }

  const closing =
    record.estado === 'FINALIZACION'
      ? 'Se finaliza evento. Para su información.'
      : 'Se requiere su apoyo para gestionar las acciones necesarias para la atención de la incidencia reportada.';

  return `${header}${body}\n\n${closing}`.trim();
}

function formatCierreEventItem(r) {
  return `*${r.tipoFalla} en ${r.olt}*\n🔹 ID EVENTO: ${r.id}\n🔹 Ticket: ${r.ticket || '—'}\n🔹 Usuarios: ${r.usuarios || 0}\n🔹 Estatus: ${r.estado}\n🔹 T. Afectación: ${r.tiempoAfectacion || '—'}`;
}

/**
 * Formats the end-of-shift ("Cierre de jornada") report text.
 */
export function formatCierreReport({
  turno,
  fecha,
  hora,
  proveedor,
  antenas,
  adicional,
  eventos,
}) {
  const allEvents = eventos || [];
  const active = allEvents.filter((r) => r.estado !== 'FINALIZACION');
  const finalized = allEvents.filter((r) => r.estado === 'FINALIZACION');

  let text = `*REPORTE DE CIERRE DE JORNADA*\n*Turno:* ${turno}\n*Fecha:* ${fecha}\n*Hora:* ${hora}\n\n`;
  text += `*PROVEEDOR DE SERVICIOS (ENLACE)*\n${(proveedor || '').trim() || 'Sin novedades.'}\n\n`;
  text += `*AVERÍAS Y/O FALLAS DE RED - ANTENAS*\n${(antenas || '').trim() || 'Sin novedades.'}\n\n`;

  const activeBlock = active.length
    ? active.map(formatCierreEventItem).join('\n\n')
    : 'Sin eventos activos pendientes por finalizar.';

  text += `*EVENTOS ACTIVOS / PENDIENTES POR FINALIZAR:*\n${activeBlock}`;

  if (finalized.length) {
    text += `\n\n*EVENTOS FINALIZADOS DEL DÍA:*\n${finalized.map(formatCierreEventItem).join('\n\n')}`;
  }

  if ((adicional || '').trim()) {
    text += `\n\n*Adicional:* ${adicional.trim()}`;
  }

  return text.trim();
}

/**
 * Extracts up to two uppercase initials from an analyst name or code.
 */
export function getInitials(name) {
  const clean = (name || '').trim();
  if (!clean) return '—';
  const parts = clean.split(/[\s/]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

/**
 * Formats an ISO or parseable timestamp into a friendly relative label ("Hoy, HH:MM", "Ayer, HH:MM", or "DD/MM, HH:MM").
 */
export function formatFriendlyDate(timestamp, nowDate = new Date()) {
  if (!timestamp) return '—';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '—';

  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(nowDate) - startOfDay(date)) / 86400000);

  if (diffDays === 0) return `Hoy, ${time}`;
  if (diffDays === 1) return `Ayer, ${time}`;
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}, ${time}`;
}
