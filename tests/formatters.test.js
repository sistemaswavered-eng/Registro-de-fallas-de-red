import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml,
  getGreeting,
  getStatusPhrase,
  formatTicketText,
  formatCierreReport,
  getInitials,
  formatFriendlyDate,
} from '../js/domain/formatters.js';

describe('formatters domain logic', () => {
  it('escapes HTML special characters and handles nullish/numeric values', () => {
    assert.equal(escapeHtml('<script>"alert(\'x\')" & more</script>'), '&lt;script&gt;&quot;alert(&#39;x&#39;)&quot; &amp; more&lt;/script&gt;');
    assert.equal(escapeHtml(null), '');
    assert.equal(escapeHtml(undefined), '');
    assert.equal(escapeHtml(42), '42');
  });

  it('returns proper Spanish greeting for each time range', () => {
    assert.equal(getGreeting('05:00'), 'Buenos días');
    assert.equal(getGreeting('11:59'), 'Buenos días');
    assert.equal(getGreeting('12:00'), 'Buenas tardes');
    assert.equal(getGreeting('18:45'), 'Buenas tardes');
    assert.equal(getGreeting('19:00'), 'Buenas noches');
    assert.equal(getGreeting('02:30'), 'Buenas noches');
    assert.equal(getGreeting('invalid'), 'Buenas tardes');
  });

  it('returns status phrase by estado', () => {
    assert.equal(
      getStatusPhrase('ACTUALIZACION'),
      'se envía estatus actualizado referente a la incidencia:'
    );
    assert.equal(
      getStatusPhrase('FINALIZACION'),
      'la presente tiene como finalidad informar, que se solventó la incidencia:'
    );
    assert.equal(
      getStatusPhrase('INICIO'),
      'la presente tiene como finalidad informar, que estamos presentando la siguiente incidencia:'
    );
  });

  it('formats WhatsApp ticket for INICIO, ACTUALIZACION, and FINALIZACION', () => {
    const inicio = formatTicketText({
      id: 'EV-I-0000001',
      estado: 'INICIO',
      analista: 'David Moro',
      fecha: '2026-12-07',
      hora: '09:30',
      tipoFalla: 'Avería de Red',
      olt: 'HUB-CARUPANO',
      usuarios: 0,
      observacion: 'Fibra cortada',
    });

    assert.match(inicio, /^David Moro\n\*Buenos días estimados,\*/);
    assert.match(inicio, /🟡 INICIO/);
    assert.match(inicio, /🔹 \*USUARIOS AFECTADOS:\* 0/);
    assert.doesNotMatch(inicio, /\*HORA INICIO:\*/);
    assert.match(inicio, /Se requiere su apoyo para gestionar las acciones necesarias/);

    const finalizacion = formatTicketText({
      id: 'EV-F-0000001',
      estado: 'FINALIZACION',
      fecha: '2026-12-07',
      hora: '09:30',
      horaAccion: '19:15',
      tipoFalla: 'Avería de Red',
      olt: 'HUB-CARUPANO',
      tarjeta: '1',
      pon: '5',
      cajaNap: 'NAP-01',
      coordenadasNap: '10.9,-63.8',
      tiempoAfectacion: '9 hora(s) 45 minuto(s)',
      ticket: 'TK-99',
      observacion: 'Empalme realizado',
      acciones: 'Se fusionó hilo 4',
    });

    assert.match(finalizacion, /^\*Buenas noches estimados,\*/);
    assert.match(finalizacion, /🟢 FINALIZACION/);
    assert.match(finalizacion, /🔹 \*HORA FINALIZACION:\* 19:15/);
    assert.match(finalizacion, /🔹 \*TARJETA:\* 1/);
    assert.match(finalizacion, /🔹 \*ACCIONES IMPLEMENTADAS:\*\n_Se fusionó hilo 4_/);
    assert.match(finalizacion, /Se finaliza evento\. Para su información\.$/);

    const trackedUpdate = formatTicketText({
      id: 'EV-A-0000099',
      estado: 'ACTUALIZACION',
      analista: 'Lucía Silva',
      fecha: '2026-12-08',
      hora: '09:00',
      horaAccion: '11:45',
      fechaActualizacion: '2026-12-08 11:45:00',
      tipoFalla: 'Avería de Red',
      olt: 'HUB-CARUPANO',
      observacionInicial: 'Fibra cortada en troncal',
      observacion: 'Fibra cortada en troncal',
      observacionActualizacion: 'Cuadrilla en sitio\n\nEmpalme en curso',
    });

    assert.match(trackedUpdate, /🔹 \*FECHA ACTUALIZACIÓN:\* 2026-12-08 11:45:00/);
    assert.match(trackedUpdate, /🔹 \*OBSERVACIÓN INICIAL:\*\n_Fibra cortada en troncal_/);
    assert.match(
      trackedUpdate,
      /🔹 \*OBSERVACIONES DE ACTUALIZACIÓN:\*\n_Cuadrilla en sitio\n\nEmpalme en curso_/
    );
  });

  it('formats cierre report including both active and finalized events using r.estado', () => {
    const report = formatCierreReport({
      turno: 'Nocturno',
      fecha: '07/12/2026',
      hora: '23:30:00',
      proveedor: '',
      antenas: '   ',
      adicional: 'Seguimiento en curso',
      eventos: [
        {
          id: 'EV-A-0000007',
          estado: 'ACTUALIZACION',
          tipoFalla: 'Afectación OLT',
          olt: 'OLT6-ZONA1',
          ticket: 'TK-100',
          usuarios: 18,
          tiempoAfectacion: '1 h 10 min',
        },
        {
          id: 'EV-F-0000006',
          estado: 'FINALIZACION',
          tipoFalla: 'Avería de Red',
          olt: 'HUB-BLUESKY',
          ticket: 'TK-099',
          usuarios: 12,
          tiempoAfectacion: '45 min',
        },
      ],
    });

    assert.match(report, /\*Turno:\* Nocturno/);
    assert.match(report, /\*PROVEEDOR DE SERVICIOS \(ENLACE\)\*\nSin novedades\./);
    assert.match(report, /\*AVERÍAS Y\/O FALLAS DE RED - ANTENAS\*\nSin novedades\./);
    assert.match(report, /\*EVENTOS ACTIVOS \/ PENDIENTES POR FINALIZAR:\*/);
    assert.match(report, /EV-A-0000007[\s\S]*🔹 Estatus: ACTUALIZACION/);
    assert.match(report, /\*EVENTOS FINALIZADOS DEL DÍA:\*/);
    assert.match(
      report,
      /EV-F-0000006\n🔹 Ticket: TK-099\n🔹 Usuarios: 12\n🔹 Estatus: FINALIZACION\n🔹 T\. Afectación: 45 min/
    );
    assert.doesNotMatch(report, /undefined/);
    assert.match(report, /\*Adicional:\* Seguimiento en curso$/);
  });

  it('formats cierre report when only finalized events are selected', () => {
    const report = formatCierreReport({
      turno: 'Diurno',
      fecha: '07/12/2026',
      hora: '19:00:00',
      proveedor: 'Sin novedades.',
      antenas: 'Sin novedades.',
      adicional: '',
      eventos: [
        {
          id: 'EV-F-0000010',
          estado: 'FINALIZACION',
          tipoFalla: 'Avería de Red',
          olt: 'HUB-CARUPANO',
          ticket: 'TK-150',
          usuarios: 25,
          tiempoAfectacion: '1 hora(s) 20 minuto(s)',
        },
      ],
    });

    assert.match(
      report,
      /\*EVENTOS ACTIVOS \/ PENDIENTES POR FINALIZAR:\*\nSin eventos activos pendientes por finalizar\./
    );
    assert.match(report, /\*EVENTOS FINALIZADOS DEL DÍA:\*\n\*Avería de Red en HUB-CARUPANO\*/);
    assert.match(report, /EV-F-0000010/);
  });

  it('formats cierre report empty state when no pending events are selected', () => {
    const report = formatCierreReport({
      turno: 'Diurno',
      fecha: '07/12/2026',
      hora: '14:00:00',
      proveedor: 'Todo estable',
      antenas: 'Operativas',
      adicional: '',
      eventos: [],
    });

    assert.match(report, /Sin eventos activos pendientes por finalizar\./);
    assert.doesNotMatch(report, /\*EVENTOS FINALIZADOS DEL DÍA:\*/);
    assert.doesNotMatch(report, /\*Adicional:\*/);
  });

  it('extracts two-letter initials cleanly from analyst names', () => {
    assert.equal(getInitials('David Moro'), 'DM');
    assert.equal(getInitials('Verónica Cardona'), 'VC');
    assert.equal(getInitials('S/A'), 'SA');
    assert.equal(getInitials('Andrés'), 'AN');
    assert.equal(getInitials(''), '—');
    assert.equal(getInitials(null), '—');
  });

  it('formats timestamps as Hoy, Ayer, or DD/MM with time', () => {
    const now = new Date('2026-12-07T15:00:00');
    assert.equal(formatFriendlyDate('2026-12-07T09:42:00', now), 'Hoy, 09:42');
    assert.equal(formatFriendlyDate('2026-12-06T16:30:00', now), 'Ayer, 16:30');
    assert.equal(formatFriendlyDate('2026-12-04T08:05:00', now), '04/12, 08:05');
    assert.equal(formatFriendlyDate('not-a-date', now), '—');
  });
});
