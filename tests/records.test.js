import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  recordKey,
  normalizeRecord,
  mergeRecords,
  consolidateEvents,
  getNextCorrelativo,
  getStatusClass,
  calculateDuration,
  calculateElapsedSinceStart,
  buildSignature,
  computeEventStats,
  getLocalDateKey,
  isDateGroupExpanded,
  filterTicketEvents,
  prepareTicketEvents,
  getCierreCandidateEvents,
  normalizeTimeString,
  validateRequiredEventFields,
} from '../js/domain/records.js';

describe('records domain logic', () => {
  it('builds a deterministic recordKey from id and timestamp', () => {
    assert.equal(
      recordKey({ id: 'EV-I-0000001', timestamp: '2026-12-07T09:00:00.000Z' }),
      'EV-I-0000001|2026-12-07T09:00:00.000Z'
    );
  });

  it('normalizes raw records with defaults and preserves origen', () => {
    const normalized = normalizeRecord({
      id: 'EV-I-0000001',
      estado: 'INICIO',
      origen: 'Corte eléctrico Corpoelec',
      usuarios: 0,
    });

    assert.equal(normalized.id, 'EV-I-0000001');
    assert.equal(normalized.estado, 'INICIO');
    assert.equal(normalized.origen, 'Corte eléctrico Corpoelec');
    assert.equal(normalized.tipoRegistro, 'INICIO');
    assert.equal(normalized.usuarios, 0);
    assert.equal(normalized.observacion, '');
    assert.equal(normalized.acciones, '');
    assert.equal(normalized.coordenadasNap, '');
  });

  it('merges incoming records by recordKey without duplicating existing entries', () => {
    const existing = [
      normalizeRecord({ id: 'EV-I-0000001', timestamp: 't1', observacion: 'old' }),
      normalizeRecord({ id: 'EV-I-0000002', timestamp: 't2', observacion: 'keep' }),
    ];
    const incoming = [
      normalizeRecord({ id: 'EV-I-0000001', timestamp: 't1', observacion: 'updated' }),
      normalizeRecord({ id: 'EV-A-0000001', timestamp: 't3', observacion: 'new' }),
    ];

    const merged = mergeRecords(existing, incoming);
    assert.equal(merged.length, 3);
    assert.equal(merged[0].observacion, 'updated');
    assert.equal(merged[1].observacion, 'keep');
    assert.equal(merged[2].observacion, 'new');
  });

  it('consolidates event lifecycle INICIO -> ACTUALIZACION -> FINALIZACION', () => {
    const rows = [
      normalizeRecord({
        id: 'EV-A-0000005',
        estado: 'ACTUALIZACION',
        tipoRegistro: 'ACTUALIZACION',
        timestamp: '2026-12-07T10:00:00.000Z',
        observacion: 'En revisión',
      }),
      normalizeRecord({
        id: 'EV-I-0000005',
        estado: 'INICIO',
        tipoRegistro: 'INICIO',
        fecha: '2026-12-07',
        hora: '09:00',
        tipoFalla: 'Avería de Red',
        olt: 'HUB-CARUPANO',
        timestamp: '2026-12-07T09:00:00.000Z',
        observacion: 'Corte inicial',
      }),
      normalizeRecord({
        id: 'EV-F-0000005',
        estado: 'FINALIZACION',
        tipoRegistro: 'FINALIZACION',
        timestamp: '2026-12-07T11:30:00.000Z',
        observacion: 'Restablecido',
      }),
    ];

    const consolidated = consolidateEvents(rows);
    assert.equal(consolidated.length, 1);
    const ev = consolidated[0];
    assert.equal(ev.corr, '0000005');
    assert.equal(ev.n, 3);
    assert.equal(ev.estado, 'FINALIZACION');
    assert.equal(ev.tipoFalla, 'Avería de Red');
    assert.equal(ev.olt, 'HUB-CARUPANO');
    assert.equal(ev.dup, false);
    assert.equal(ev.fechaFinal, '2026-12-07');
  });

  it('flags dup when there are multiple INICIO records or duplicate timestamps', () => {
    const multiInicio = consolidateEvents([
      normalizeRecord({ id: 'EV-I-0000001', tipoRegistro: 'INICIO', timestamp: '2026-12-07T08:00:00.000Z' }),
      normalizeRecord({ id: 'EV-I-0000001', tipoRegistro: 'INICIO', timestamp: '2026-12-07T08:05:00.000Z' }),
    ]);
    assert.equal(multiInicio[0].dup, true);

    const dupTimestamp = consolidateEvents([
      normalizeRecord({ id: 'EV-I-0000002', tipoRegistro: 'INICIO', timestamp: '2026-12-07T08:00:00.000Z' }),
      normalizeRecord({ id: 'EV-A-0000002', tipoRegistro: 'ACTUALIZACION', timestamp: '2026-12-07T08:00:00.000Z' }),
    ]);
    assert.equal(dupTimestamp[0].dup, true);
  });

  it('calculates next correlativo safely ignoring malformed ids', () => {
    assert.equal(getNextCorrelativo([]), '0000001');
    const rows = [
      { id: 'EV-I-0000009' },
      { id: 'MALFORMED' },
      { id: 'EV-F-0000041' },
      { id: 'EV-I-abc' },
    ];
    assert.equal(getNextCorrelativo(rows), '0000042');
  });

  it('maps status to CSS class', () => {
    assert.equal(getStatusClass('INICIO'), 'inicio');
    assert.equal(getStatusClass('ACTUALIZACION'), 'actualizacion');
    assert.equal(getStatusClass('MONITOREO'), 'monitoreo');
    assert.equal(getStatusClass('FINALIZACION'), 'finalizacion');
  });

  it('calculates duration within same day and across midnight', () => {
    assert.equal(calculateDuration('2026-12-07', '09:00', '10:30'), '1 hora(s) 30 minuto(s)');
    assert.equal(calculateDuration('2026-12-07', '23:30', '00:15'), '45 minuto(s)');
    assert.equal(calculateDuration('', '09:00', '10:00'), '');
    assert.equal(calculateDuration('2026-12-07', '', '10:00'), '');
  });

  it('calculates elapsed duration since start without negative values', () => {
    const now = new Date('2026-12-07T11:15:00');
    assert.equal(calculateElapsedSinceStart('2026-12-07', '09:00', now), '2 h 15 min');
    assert.equal(calculateElapsedSinceStart('2026-12-07', '11:05', now), '10 min');
    assert.equal(calculateElapsedSinceStart('2026-12-07', '12:00', now), '0 min');
    assert.equal(calculateElapsedSinceStart('invalid', 'bad', now), '0 min');
  });

  it('builds a state signature from row count and last timestamp', () => {
    assert.equal(buildSignature([]), '0|');
    assert.equal(
      buildSignature([{ timestamp: 't1' }, { timestamp: 't2' }]),
      '2|t2'
    );
  });

  it('computes event KPI stats accurately including today finalized count', () => {
    const now = new Date('2026-12-07T10:00:00');
    const consolidated = [
      { estado: 'INICIO', fechaFinal: '' },
      { estado: 'ACTUALIZACION', fechaFinal: '' },
      { estado: 'MONITOREO', fechaFinal: '' },
      { estado: 'FINALIZACION', fechaFinal: '2026-12-07' },
      { estado: 'FINALIZACION', fechaFinal: '2026-12-06' },
    ];
    const stats = computeEventStats(consolidated, now);
    assert.deepEqual(stats, {
      total: 5,
      active: 3,
      inicio: 1,
      actualizacion: 1,
      monitoreo: 1,
      seguimiento: 2,
      finalizacion: 2,
      finalizadosHoy: 1,
    });
  });

  it('formats local YYYY-MM-DD key and collapses non-today date groups by default', () => {
    const today = getLocalDateKey(new Date('2026-12-07T10:00:00'));
    assert.equal(today, '2026-12-07');

    const openDates = new Set(['2026-12-05']);
    const closedDates = new Set();

    assert.equal(isDateGroupExpanded('2026-12-07', { today, openDates, closedDates }), true);
    assert.equal(isDateGroupExpanded('2026-12-06', { today, openDates, closedDates }), false);
    assert.equal(isDateGroupExpanded('2026-12-05', { today, openDates, closedDates }), true);

    closedDates.add('2026-12-07');
    assert.equal(isDateGroupExpanded('2026-12-07', { today, openDates, closedDates }), false);
  });

  it('filters ticket events case-insensitively across id, tipoFalla, olt, ticket, estado, fecha, and observacion', () => {
    const events = [
      {
        id: 'EV-I-0000010',
        tipoFalla: 'Avería de Red',
        olt: 'HUB-CARUPANO',
        ticket: 'TK-100',
        estado: 'INICIO',
        fecha: '2026-12-07',
        observacion: 'Fibra cortada',
      },
      {
        id: 'EV-A-0000011',
        tipoFalla: 'Afectación OLT',
        olt: 'OLT6-ZONA1',
        ticket: 'TK-205',
        estado: 'ACTUALIZACION',
        fecha: '2026-12-06',
        observacion: 'Revisión de energía',
      },
    ];

    assert.equal(filterTicketEvents(events, '   ').length, 2);
    assert.deepEqual(
      filterTicketEvents(events, 'carupano').map((e) => e.id),
      ['EV-I-0000010']
    );
    assert.deepEqual(
      filterTicketEvents(events, 'tk-205').map((e) => e.id),
      ['EV-A-0000011']
    );
    assert.deepEqual(
      filterTicketEvents(events, '0000011').map((e) => e.id),
      ['EV-A-0000011']
    );
    assert.deepEqual(filterTicketEvents(events, 'inexistente'), []);
  });

  it('sorts ticket events newest-first and filters by status, period, and query', () => {
    const now = new Date('2026-12-07T12:00:00');
    const events = [
      {
        id: 'EV-I-0000001',
        corr: '0000001',
        estado: 'FINALIZACION',
        tipoFalla: 'Avería de Red',
        olt: 'HUB-CARUPANO',
        timestamp: '2026-11-20T10:00:00',
      },
      {
        id: 'EV-I-0000002',
        corr: '0000002',
        estado: 'INICIO',
        tipoFalla: 'Afectación OLT',
        olt: 'OLT6-ZONA1',
        timestamp: '2026-12-05T08:00:00',
      },
      {
        id: 'EV-A-0000003',
        corr: '0000003',
        estado: 'ACTUALIZACION',
        tipoFalla: 'Avería de Red',
        olt: 'HUB-BLUESKY',
        timestamp: '2026-12-07T09:30:00',
      },
    ];

    const allSorted = prepareTicketEvents(events, { nowDate: now });
    assert.deepEqual(
      allSorted.map((e) => e.id),
      ['EV-A-0000003', 'EV-I-0000002', 'EV-I-0000001']
    );

    const active = prepareTicketEvents(events, { status: 'ACTIVOS', nowDate: now });
    assert.deepEqual(
      active.map((e) => e.id),
      ['EV-A-0000003', 'EV-I-0000002']
    );

    const todayOnly = prepareTicketEvents(events, { period: 'today', nowDate: now });
    assert.deepEqual(
      todayOnly.map((e) => e.id),
      ['EV-A-0000003']
    );

    const last7d = prepareTicketEvents(events, { period: '7d', nowDate: now });
    assert.deepEqual(
      last7d.map((e) => e.id),
      ['EV-A-0000003', 'EV-I-0000002']
    );

    const queried = prepareTicketEvents(events, { query: 'bluesky', status: 'ACTUALIZACION', nowDate: now });
    assert.deepEqual(
      queried.map((e) => e.id),
      ['EV-A-0000003']
    );
  });

  it('collects active events and all events created, updated, or finalized today for cierre', () => {
    const now = new Date('2026-12-07T18:00:00');
    const rows = [
      // 1. Active from a previous day (no rows today)
      normalizeRecord({
        id: 'EV-I-0000001',
        estado: 'INICIO',
        tipoRegistro: 'INICIO',
        fecha: '2026-12-05',
        hora: '14:00',
        timestamp: '2026-12-05T14:00:00',
        tipoFalla: 'Avería de Red',
        olt: 'HUB-CARUPANO',
      }),
      // 2. Started yesterday, finalized today
      normalizeRecord({
        id: 'EV-I-0000002',
        estado: 'INICIO',
        tipoRegistro: 'INICIO',
        fecha: '2026-12-06',
        hora: '20:00',
        timestamp: '2026-12-06T20:00:00',
        tipoFalla: 'Afectación OLT',
        olt: 'OLT6-ZONA1',
      }),
      normalizeRecord({
        id: 'EV-F-0000002',
        estado: 'FINALIZACION',
        tipoRegistro: 'FINALIZACION',
        fecha: '2026-12-06',
        hora: '20:00',
        horaAccion: '09:15',
        timestamp: '2026-12-07T09:15:00',
      }),
      // 3. Created and finalized today
      normalizeRecord({
        id: 'EV-I-0000003',
        estado: 'INICIO',
        tipoRegistro: 'INICIO',
        fecha: '2026-12-07',
        hora: '10:00',
        timestamp: '2026-12-07T10:00:00',
        tipoFalla: 'Problemas en NAP',
        olt: 'HUB-VILLA-ROSA',
      }),
      normalizeRecord({
        id: 'EV-F-0000003',
        estado: 'FINALIZACION',
        tipoRegistro: 'FINALIZACION',
        fecha: '2026-12-07',
        hora: '10:00',
        horaAccion: '12:30',
        timestamp: '2026-12-07T12:30:00',
      }),
      // 4. Started yesterday, updated today (still active)
      normalizeRecord({
        id: 'EV-I-0000004',
        estado: 'INICIO',
        tipoRegistro: 'INICIO',
        fecha: '2026-12-06',
        hora: '22:00',
        timestamp: '2026-12-06T22:00:00',
        tipoFalla: 'LOS Total-OLT',
        olt: 'HUB-BLUESKY',
      }),
      normalizeRecord({
        id: 'EV-A-0000004',
        estado: 'ACTUALIZACION',
        tipoRegistro: 'ACTUALIZACION',
        fecha: '2026-12-06',
        hora: '22:00',
        horaAccion: '15:00',
        timestamp: '2026-12-07T15:00:00',
      }),
      // 5. Created today (still active)
      normalizeRecord({
        id: 'EV-I-0000005',
        estado: 'INICIO',
        tipoRegistro: 'INICIO',
        fecha: '2026-12-07',
        hora: '16:45',
        timestamp: '2026-12-07T16:45:00',
        tipoFalla: 'Avería de Red',
        olt: 'HUB-ATAMO-ARISMENDI',
      }),
      // 6. Finalized on a previous day with no activity today (must be excluded)
      normalizeRecord({
        id: 'EV-I-0000006',
        estado: 'INICIO',
        tipoRegistro: 'INICIO',
        fecha: '2026-12-05',
        hora: '08:00',
        timestamp: '2026-12-05T08:00:00',
        tipoFalla: 'Mtto. de Red óptica',
        olt: 'OLT1-R3-ZONA1',
      }),
      normalizeRecord({
        id: 'EV-F-0000006',
        estado: 'FINALIZACION',
        tipoRegistro: 'FINALIZACION',
        fecha: '2026-12-05',
        hora: '08:00',
        horaAccion: '19:00',
        timestamp: '2026-12-05T19:00:00',
      }),
    ];

    const candidates = getCierreCandidateEvents({ rows, nowDate: now });
    assert.deepEqual(
      candidates.map((ev) => ev.corr),
      ['0000005', '0000004', '0000001', '0000003', '0000002']
    );

    // Fallback when consolidated has fechaFinal === today without timestamp
    const fallbackCandidates = getCierreCandidateEvents({
      consolidated: [
        {
          id: 'EV-F-0000009',
          corr: '0000009',
          estado: 'FINALIZACION',
          fechaFinal: '2026-12-07',
        },
        {
          id: 'EV-F-0000008',
          corr: '0000008',
          estado: 'FINALIZACION',
          fechaFinal: '2026-12-06',
        },
      ],
      nowDate: now,
    });
    assert.deepEqual(
      fallbackCandidates.map((ev) => ev.corr),
      ['0000009']
    );
  });

  it('normalizes single-digit and seconds-suffixed H:MM times to HH:MM', () => {
    assert.equal(normalizeTimeString('9:53'), '09:53');
    assert.equal(normalizeTimeString('8:00:00'), '08:00');
    assert.equal(normalizeTimeString('14:22'), '14:22');
    assert.equal(normalizeTimeString(''), '');

    const rec = normalizeRecord({
      id: 'EV-I-0000001',
      hora: '9:19',
      horaAccion: '8:05',
    });
    assert.equal(rec.hora, '09:19');
    assert.equal(rec.horaAccion, '08:05');

    assert.equal(
      calculateDuration('2026-12-07', '9:00', '10:30'),
      '1 hora(s) 30 minuto(s)'
    );
    assert.equal(
      calculateElapsedSinceStart('2026-12-07', '9:00', new Date('2026-12-07T11:15:00')),
      '2 h 15 min'
    );
  });

  it('validates required event fields and allows optional fields to be omitted', () => {
    const validResult = validateRequiredEventFields({
      estado: 'INICIO',
      fecha: '2026-12-07',
      hora: '15:30',
      tipoFalla: 'Avería de Red',
      olt: 'HUB-BLUESKY',
      observacion: 'Caída de enlace principal',
    });
    assert.deepEqual(validResult, { valid: true, missing: [], message: '' });

    const singleMissing = validateRequiredEventFields({
      estado: 'INICIO',
      fecha: '2026-12-07',
      hora: '15:30',
      tipoFalla: '',
      olt: 'HUB-BLUESKY',
      observacion: 'Detalle',
    });
    assert.equal(singleMissing.valid, false);
    assert.deepEqual(singleMissing.missing, [{ field: 'tipoFalla', label: 'Tipo de falla' }]);
    assert.equal(singleMissing.message, 'Falta completar: Tipo de falla');

    const allMissing = validateRequiredEventFields({
      estado: '',
      fecha: '   ',
      hora: '',
      tipoFalla: '',
      olt: '',
      observacion: '  \n ',
    });
    assert.equal(allMissing.valid, false);
    assert.deepEqual(
      allMissing.missing.map((m) => m.field),
      ['estado', 'fecha', 'hora', 'tipoFalla', 'olt', 'observacion']
    );
    assert.equal(
      allMissing.message,
      'Completa los campos obligatorios: Estado del evento, Fecha de inicio, Hora de inicio, Tipo de falla, HUB / OLT, Observación'
    );
  });
});
