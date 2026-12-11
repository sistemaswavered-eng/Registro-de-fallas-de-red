import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createD1Mock, createKvMock } from './helpers/d1Mock.js';
import { HttpError } from '../worker/errors.js';
import {
  createCierre,
  exportCierresJson,
  listCierres,
  normalizeFechaIso,
} from '../worker/cierreRepository.js';

describe('worker/cierreRepository on KV JSON', () => {
  it('normalizes DD/MM/YYYY and YYYY-MM-DD dates strictly and falls back on invalid calendar dates', () => {
    assert.equal(normalizeFechaIso('11/12/2026'), '2026-12-11');
    assert.equal(normalizeFechaIso('2026-11-30'), '2026-11-30');
    assert.equal(normalizeFechaIso('31/02/2026', '2026-12-11 22:00:00'), '2026-12-11');
    assert.equal(normalizeFechaIso('bad', ''), '');
  });

  it('guards missing KV binding and corrupt JSON payload', async () => {
    await assert.rejects(
      () => listCierres(null),
      (e) => e instanceof HttpError && e.status === 500 && e.code === 'KV_NOT_BOUND'
    );

    const badKv = createKvMock({ 'cierres_jornada.json': '{corrupt-json' });
    await assert.rejects(
      () => listCierres(badKv),
      (e) => e instanceof HttpError && e.status === 500 && e.code === 'CORRUPT_JSON_STORE'
    );
  });

  it('validates, persists structured cierres as KV JSON using Caracas time, filters by month, and exports .json', async () => {
    const { db, close } = createD1Mock({ applyMigrations: true, applySeeds: true });
    const kv = createKvMock();
    try {
      await assert.rejects(
        () => createCierre(kv, db, { turno: 'Diurno' }),
        (e) => e instanceof HttpError && e.status === 400 && e.code === 'MISSING_REQUIRED_FIELDS'
      );
      await assert.rejects(
        () =>
          createCierre(kv, db, {
            turno: 'X'.repeat(31),
            fecha: '11/12/2026',
            hora: '22:00:00',
            mensajeCompleto: 'Reporte',
          }),
        (e) => e instanceof HttpError && e.status === 400 && e.code === 'FIELD_TOO_LONG'
      );

      const nov = await createCierre(
        kv,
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
      assert.equal(nov.storage, 'kv-json');
      assert.match(nov.id, /^cierre-\d{8}-\d{6}-[0-9a-f]{6}$/);
      assert.equal(nov.data.analistaId, 3);
      assert.equal(nov.data.fechaIso, '2026-11-28');
      assert.deepEqual(nov.data.resumen, { totalEventos: 2, activos: 1, finalizados: 1 });

      // 2026-12-12T02:30:00Z = 2026-12-11 22:30:00 in America/Caracas
      const dec = await createCierre(
        kv,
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

      // Raw KV document is valid formatted JSON
      const storedDoc = JSON.parse(await kv.get('cierres_jornada.json'));
      assert.equal(storedDoc.version, 1);
      assert.equal(storedDoc.cierres.length, 2);

      const allRes = await listCierres(kv, { limit: 10 });
      assert.equal(allRes.migrationRequired, false);
      assert.equal(allRes.storage, 'kv-json');
      assert.equal(allRes.data.length, 2);
      assert.equal(allRes.data[0].mensajeCompleto, 'CIERRE DIC');
      assert.equal(allRes.data[1].eventos.length, 2);

      const novOnly = await listCierres(kv, { month: '2026-11' });
      assert.equal(novOnly.data.length, 1);
      assert.equal(novOnly.data[0].fechaIso, '2026-11-28');

      const exportedAll = await exportCierresJson(kv, {}, new Date('2026-12-12T02:30:00Z'));
      assert.equal(exportedAll.filename, 'cierres_jornada.json');
      assert.equal(exportedAll.count, 2);
      assert.equal(JSON.parse(exportedAll.content).cierres.length, 2);

      const exportedNov = await exportCierresJson(kv, { month: '2026-11' });
      assert.equal(exportedNov.filename, 'cierres_jornada_2026-11.json');
      assert.equal(exportedNov.count, 1);
      assert.equal(JSON.parse(exportedNov.content).month, '2026-11');

      await assert.rejects(
        () => listCierres(kv, { month: '2026-13' }),
        (e) => e instanceof HttpError && e.status === 400 && e.code === 'INVALID_FILTER'
      );
    } finally {
      close();
    }
  });
});
