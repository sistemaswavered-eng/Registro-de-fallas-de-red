import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createD1Mock } from './helpers/d1Mock.js';
import { convertMysqlDumpToD1Sql } from '../scripts/export-mysql-dump-to-d1.mjs';

describe('scripts/export-mysql-dump-to-d1', () => {
  it('converts escaped MySQL literals accurately into SQLite SQL', () => {
    const sample = `
INSERT INTO \`registros\` (\`id\`, \`id_evento\`, \`estado\`, \`analista_id\`, \`fecha_inicio\`, \`hora_inicio\`, \`hora_accion\`, \`tipo_falla_id\`, \`equipo_id\`, \`origen\`, \`tarjeta\`, \`pon\`, \`caja_nap\`, \`coordenadas\`, \`usuarios\`, \`ticket\`, \`tiempo_afectacion\`, \`observacion\`) VALUES
(1, 'EV-I-0000010', 'INICIO', NULL, '2026-12-01', '08:00:00', NULL, 2, 14, NULL, NULL, NULL, 'NAP O\\'Higgins', 'C:\\\\ruta', 5, 'TK-1', NULL, 'Línea 1\\nLínea 2');
`;
    const result = convertMysqlDumpToD1Sql(sample);
    assert.equal(result.counts.registros, 1);
    assert.equal(result.counts.maxCorr, 10);
    assert.match(result.sql, /NAP O''Higgins/);
    assert.match(result.sql, /C:\\ruta/);
    assert.match(result.sql, /Línea 1\nLínea 2/);
    assert.match(result.sql, /INSERT INTO correlativo_secuencia \(id, last_corr\) VALUES \(1, 10\)/);
  });

  it('converts database/registros_noc.sql and loads cleanly into D1 SQLite schema', async () => {
    const dumpPath = path.join(process.cwd(), 'database', 'registros_noc.sql');
    const mysqlSql = fs.readFileSync(dumpPath, 'utf8');
    const { sql, counts } = convertMysqlDumpToD1Sql(mysqlSql);

    assert.equal(counts.analistas, 14);
    assert.equal(counts.tiposFalla, 8);
    assert.equal(counts.equipos, 33);
    assert.ok(counts.registros >= 400);
    assert.ok(counts.maxCorr >= 279);

    const { db, close } = createD1Mock({ applyMigrations: true, applySeeds: false });
    try {
      await db.exec(sql);
      const regCount = await db.prepare('SELECT COUNT(*) AS total FROM registros').first();
      const seqRow = await db.prepare('SELECT last_corr FROM correlativo_secuencia WHERE id = 1').first();
      assert.equal(regCount.total, counts.registros);
      assert.equal(seqRow.last_corr, counts.maxCorr);
    } finally {
      close();
    }
  });
});
