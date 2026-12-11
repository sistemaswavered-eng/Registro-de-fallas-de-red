import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createD1Mock } from './helpers/d1Mock.js';
import { HttpError } from '../worker/errors.js';
import {
  createAnalista,
  createEquipo,
  createTipoFalla,
  deleteAnalista,
  deleteEquipo,
  deleteTipoFalla,
  getAllCatalogs,
  normalizeLabel,
  parseRequiredPositiveId,
  readScalarString,
  resolveAnalistaId,
  resolveOrCreateEquipoId,
  resolveTipoFallaId,
  updateAnalista,
  updateEquipo,
  updateTipoFalla,
} from '../worker/catalogRepository.js';

describe('worker/catalogRepository on D1', () => {
  it('normalizes labels, validates scalar inputs, and lists ordered catalogs', async () => {
    assert.equal(normalizeLabel('  Verónica   Cardóna  '), 'veronica cardona');
    assert.equal(readScalarString('  hola ', 'campo'), 'hola');
    assert.equal(readScalarString(null, 'campo'), '');
    assert.throws(
      () => readScalarString({ bad: true }, 'nombre'),
      (e) => e instanceof HttpError && e.status === 400 && e.code === 'INVALID_FIELD_TYPE'
    );
    assert.throws(
      () => readScalarString(true, 'nombre'),
      (e) => e instanceof HttpError && e.status === 400 && e.code === 'INVALID_FIELD_TYPE'
    );
    assert.equal(parseRequiredPositiveId('15'), 15);
    assert.throws(
      () => parseRequiredPositiveId('0', 'ID inválido', 'INVALID_ID'),
      (e) => e instanceof HttpError && e.status === 400 && e.code === 'INVALID_ID'
    );

    const { db, close } = createD1Mock({ applyMigrations: true, applySeeds: true });
    try {
      const catalogs = await getAllCatalogs(db);
      assert.equal(catalogs.analistas.length, 14);
      assert.equal(catalogs.tiposFalla.length, 8);
      assert.equal(catalogs.equipos.length, 50);
      assert.equal(catalogs.analistas[0].nombre, 'Adaylouise Marin');
      assert.equal(catalogs.tiposFalla[0].id, 1);
    } finally {
      close();
    }
  });

  it('resolves analista, tipo_falla, and equipo accent-insensitively and auto-creates combined equipment', async () => {
    const { db, close } = createD1Mock({ applyMigrations: true, applySeeds: true });
    try {
      assert.equal(await resolveAnalistaId(db, null, 'veronica cardona'), 11);
      assert.equal(await resolveAnalistaId(db, null, 'S/A'), null);
      assert.equal(await resolveAnalistaId(db, null, ''), null);

      assert.equal(await resolveTipoFallaId(db, null, 'afectacion olt'), 1);
      await assert.rejects(
        () => resolveTipoFallaId(db, null, 'Falla Inexistente'),
        (e) => e instanceof HttpError && e.status === 400 && e.code === 'INVALID_TIPO_FALLA'
      );

      const existingId = await resolveOrCreateEquipoId(db, null, 'hub-carupano', 150);
      assert.equal(existingId, 16);

      const combinedId = await resolveOrCreateEquipoId(db, null, 'HUB-CARUPANO / Nodo Riomar', 150);
      assert.ok(combinedId > 50);
      assert.equal(await resolveOrCreateEquipoId(db, null, 'HUB-CARUPANO / Nodo Riomar', 150), combinedId);

      await assert.rejects(
        () => resolveOrCreateEquipoId(db, null, 'X'.repeat(151), 150),
        (e) => e instanceof HttpError && e.status === 400 && e.code === 'EQUIPO_TOO_LONG'
      );
    } finally {
      close();
    }
  });

  it('supports CRUD for analistas, equipos, and tipos-falla with duplicate/reserved/404 guards and safe delete nullifying FKs', async () => {
    const { db, close } = createD1Mock({ applyMigrations: true, applySeeds: true });
    try {
      // Create + duplicate + reserved S/A
      const a = await createAnalista(db, { nombre: 'José Pérez' });
      assert.ok(a.id > 0);
      assert.equal(a.nombre, 'José Pérez');
      await assert.rejects(
        () => createAnalista(db, { nombre: 'jose perez' }),
        (e) => e instanceof HttpError && e.status === 409 && e.code === 'DUPLICATE_CATALOG_ITEM'
      );
      await assert.rejects(
        () => createAnalista(db, { nombre: 's/a' }),
        (e) => e instanceof HttpError && e.status === 400 && e.code === 'INVALID_ANALISTA'
      );

      const aUpd = await updateAnalista(db, a.id, { nombre: 'José M. Pérez' });
      assert.equal(aUpd.nombre, 'José M. Pérez');

      const eq = await createEquipo(db, { descripcion: 'HUB-NUEVO-NOC' });
      const eqUpd = await updateEquipo(db, eq.id, { descripcion: 'HUB-NUEVO-NOC-2' });
      assert.equal(eqUpd.descripcion, 'HUB-NUEVO-NOC-2');

      const tf = await createTipoFalla(db, { descripcion: 'Corte de fibra troncal' });
      const tfUpd = await updateTipoFalla(db, tf.id, { descripcion: 'Corte fibra troncal' });
      assert.equal(tfUpd.descripcion, 'Corte fibra troncal');

      await assert.rejects(
        () => updateTipoFalla(db, 999999, { descripcion: 'Otra' }),
        (e) => e instanceof HttpError && e.status === 404 && e.code === 'NOT_FOUND'
      );

      // Insert a historical record & cierre referencing these catalog items, then delete all three safely
      await db
        .prepare(
          `INSERT INTO registros (id_evento, estado, analista_id, fecha_inicio, hora_inicio, tipo_falla_id, equipo_id, observacion)
           VALUES ('EV-I-0000001', 'INICIO', ?, '2026-12-11', '10:00:00', ?, ?, 'Histórico')`
        )
        .bind(a.id, tf.id, eq.id)
        .run();

      await db
        .prepare(
          `INSERT INTO cierres_jornada (turno, fecha, fecha_iso, hora, analista_id, analista_nombre, mensaje_completo, created_at)
           VALUES ('Diurno', '11/12/2026', '2026-12-11', '18:00:00', ?, 'José M. Pérez', 'Msg', '2026-12-11 18:00:00')`
        )
        .bind(a.id)
        .run();

      assert.deepEqual(await deleteAnalista(db, a.id), { id: a.id, deleted: true });
      assert.deepEqual(await deleteEquipo(db, eq.id), { id: eq.id, deleted: true });
      assert.deepEqual(await deleteTipoFalla(db, tf.id), { id: tf.id, deleted: true });

      const survivingRow = await db
        .prepare("SELECT id_evento, analista_id, equipo_id, tipo_falla_id FROM registros WHERE id_evento = 'EV-I-0000001'")
        .first();
      assert.equal(survivingRow.id_evento, 'EV-I-0000001');
      assert.equal(survivingRow.analista_id, null);
      assert.equal(survivingRow.equipo_id, null);
      assert.equal(survivingRow.tipo_falla_id, null);
    } finally {
      close();
    }
  });
});
