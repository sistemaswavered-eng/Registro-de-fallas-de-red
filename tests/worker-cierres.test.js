import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createD1Mock } from './helpers/d1Mock.js';
import { HttpError } from '../worker/errors.js';
import {
  createCierre,
  listCierres,
  normalizeFechaIso,
} from '../worker/cierreRepository.js';

describe('worker/cierreRepository on D1', () => {
  it('normalizes DD/MM/YYYY and YYYY-MM-DD dates strictly and falls back on invalid calendar dates', () => {
    assert.equal(normalizeFechaIso('11/12/2026'), '2026-12-11');
    assert.equal(normalizeFechaIso('2026-11-30'), '2026-11-30');
    assert.equal(normalizeFechaIso('31/02/2026', '2026-12-11 22:00:00'), '2026-12-11');
    assert.equal(normalizeFechaIso('bad', ''), '');
  });

  it('validates and persists structured cierres in D1 using Caracas time and filters by month', async () => {
    const { db, close } = createD1Mock({ applyMigrations: true, applySeeds: true });
    try {
      await assert.rejects(
        () => createCierre(db, { turno: 'Diurno' }),
        (e) => e instanceof HttpError && e.status === 400 && e.code === 'MISSING_REQUIRED_FIELDS'
      );
      await assert.rejects(
        () =>
          createCierre(db, {
            turno: 'X'.repeat(31),
            fecha: '11/12/2026',
            hora: '22:00:00',
            mensajeCompleto: 'Reporte',
          }),
        (e) => e instanceof HttpError && e.status === 400 && e.code === 'FIELD_TOO_LONG'
      );

      // 2026-12-12T02:30:00Z = 2026-12-11 22:30:00 in America/Caracas
      const nov = await createCierre(
        db,
        {
          turno: 'Diurno',
          fecha: '28/11/2026',
          hora: '18:00:00',
          analista: 'David Moro',
          proveedor: 'Sin novedades.',
          antenas: 'Sin novedades.',
          adicional: 'Turno tranquilo.',
          eventos: [
            { id: 'EV-I-0000001', corr: '0000001', estado: 'INICIO', tipoFalla: 'Avería', olt: 'HUB-1', usuarios: 10 },
            { id: 'EV-F-0000002', corr: '0000002', estado: 'FINALIZACION', tipoFalla: 'OLT', olt: 'OLT-2', usuarios: '5' },
          ],
          mensajeCompleto: 'CIERRE NOV',
        },
        new Date('2026-11-28T22:00:00Z')
      );

      assert.equal(nov.persisted, true);
      assert.equal(nov.storage, 'd1');
      assert.equal(nov.data.analistaId, 3);
      assert.equal(nov.data.fechaIso, '2026-11-28');
      assert.deepEqual(nov.data.resumen, { totalEventos: 2, activos: 1, finalizados: 1 });

      const dec = await createCierre(
        db,
        {
          turno: 'Nocturno',
          fecha: '11/12/2026',
          hora: '22:30:00',
          analista: 'Oscar Ramirez',
          eventos: [],
          mensajeCompleto: 'CIERRE DIC',
        },
        new Date('2026-12-12T02:30:00Z')
      );
      assert.equal(dec.data.createdAt, '2026-12-11 22:30:00');
      assert.equal(dec.data.fechaIso, '2026-12-11');

      const allRes = await listCierres(db, { limit: 10 });
      assert.equal(allRes.migrationRequired, false);
      assert.equal(allRes.storage, 'd1');
      assert.equal(allRes.data.length, 2);
      assert.equal(allRes.data[0].mensajeCompleto, 'CIERRE DIC');
      assert.equal(allRes.data[1].eventos.length, 2);

      const novOnly = await listCierres(db, { month: '2026-11' });
      assert.equal(novOnly.data.length, 1);
      assert.equal(novOnly.data[0].fechaIso, '2026-11-28');

      await assert.rejects(
        () => listCierres(db, { month: '2026-13' }),
        (e) => e instanceof HttpError && e.status === 400 && e.code === 'INVALID_FILTER'
      );
    } finally {
      close();
    }
  });
});
