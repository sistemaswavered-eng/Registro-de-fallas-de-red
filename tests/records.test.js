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
});
