const SPREADSHEET_ID = '1f_zPCUsVnhWqFLcwa5TuRD8m9gb0TrgjUkr-2m1xu1s';
const EVENTS_SHEET_NAME = 'Hoja 1';
const CIERRE_SHEET_NAME = 'Reportes_de_cierre_de_jornadas';

const EVENTS_HEADERS = [
  'ID Evento',
  'Estado',
  'Analista',
  'Fecha Inicio',
  'Hora Inicio',
  'Hora Acción',
  'Tipo de Falla',
  'Equipo / HUB / OLT',
  'Origen',
  'Tarjeta',
  'PON',
  'Caja NAP',
  'Coordenadas NAP',
  'Usuarios',
  'Ticket',
  'Tiempo Afectación',
  'Observación',
  'Acciones',
  'Timestamp',
];

const CIERRE_HEADERS = [
  'Timestamp',
  'Turno',
  'Fecha',
  'Hora',
  'Analista',
  'Mensaje Completo',
];

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getOrCreateSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doGet() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = getOrCreateSheet(ss, EVENTS_SHEET_NAME, EVENTS_HEADERS);
  const values = sheet.getDataRange().getDisplayValues();
  const records = [];

  for (let i = 1; i < values.length; i += 1) {
    const row = values[i];
    if (!row[0] && !row[18]) {
      continue;
    }
    records.push({
      id: row[0] || '',
      estado: row[1] || '',
      analista: row[2] || '',
      fecha: row[3] || '',
      hora: row[4] || '',
      horaAccion: row[5] || '',
      tipoFalla: row[6] || '',
      olt: row[7] || '',
      origen: row[8] || '',
      tarjeta: row[9] || '',
      pon: row[10] || '',
      cajaNap: row[11] || '',
      coordenadasNap: row[12] || '',
      usuarios: row[13] || '',
      ticket: row[14] || '',
      tiempoAfectacion: row[15] || '',
      observacion: row[16] || '',
      acciones: row[17] || '',
      timestamp: row[18] || '',
      tipoRegistro: row[1] || '',
    });
  }

  return jsonResponse(records);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const p = (e && e.parameter) || {};
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

    if (p.action === 'cierre_jornada') {
      const targetName = p.archivoDestino || CIERRE_SHEET_NAME;
      const cierreSheet = getOrCreateSheet(ss, targetName, CIERRE_HEADERS);
      const nextRow = Math.max(cierreSheet.getLastRow() + 1, 2);
      const cierreRow = [
        new Date().toISOString(),
        p.turno || '',
        p.fecha || '',
        p.hora || '',
        p.analista || '',
        p.mensajeCompleto || '',
      ];
      cierreSheet
        .getRange(nextRow, 1, 1, cierreRow.length)
        .setNumberFormat('@')
        .setValues([cierreRow]);
      return jsonResponse({ ok: true, action: 'cierre_jornada' });
    }

    const eventsSheet = getOrCreateSheet(ss, EVENTS_SHEET_NAME, EVENTS_HEADERS);
    const nextRow = Math.max(eventsSheet.getLastRow() + 1, 2);
    const eventRow = [
      p.id || '',
      p.estado || '',
      p.analista || '',
      p.fecha || '',
      p.hora || '',
      p.horaAccion || '',
      p.tipoFalla || '',
      p.olt || '',
      p.origen || '',
      p.tarjeta || '',
      p.pon || '',
      p.cajaNap || '',
      p.coordenadasNap || '',
      p.usuarios !== undefined && p.usuarios !== null ? String(p.usuarios) : '',
      p.ticket || '',
      p.tiempoAfectacion || '',
      p.observacion || '',
      p.acciones || '',
      p.timestamp || new Date().toISOString(),
    ];

    eventsSheet
      .getRange(nextRow, 1, 1, eventRow.length)
      .setNumberFormat('@')
      .setValues([eventRow]);

    return jsonResponse({ ok: true, id: p.id || '' });
  } finally {
    lock.releaseLock();
  }
}
