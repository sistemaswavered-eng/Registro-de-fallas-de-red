import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPORT_COLUMNS,
  filterExportRecords,
  escapeCsvCell,
  buildCsv,
  buildJson,
  buildExportFilename,
} from '../js/domain/export.js';

describe('export domain logic', () => {
  const rows = [
    { id: 'EV-I-0000001', estado: 'INICIO', tipoFalla: 'Avería de Red', olt: 'HUB-CARUPANO' },
    { id: 'EV-A-0000001', estado: 'ACTUALIZACION', tipoFalla: 'Avería de Red', olt: 'HUB-CARUPANO' },
    { id: 'EV-I-0000002', estado: 'MONITOREO', tipoFalla: 'Afectación OLT', olt: 'OLT6-ZONA1' },
    { id: 'EV-F-0000003', estado: 'FINALIZACION', tipoFalla: 'Problemas en NAP', olt: 'OLT1-R3-ZONA1' },
  ];

  const consolidated = [
    { id: 'EV-A-0000001', estado: 'ACTUALIZACION', tipoFalla: 'Avería de Red', olt: 'HUB-CARUPANO' },
    { id: 'EV-I-0000002', estado: 'MONITOREO', tipoFalla: 'Afectación OLT', olt: 'OLT6-ZONA1' },
    { id: 'EV-F-0000003', estado: 'FINALIZACION', tipoFalla: 'Problemas en NAP', olt: 'OLT1-R3-ZONA1' },
  ];

  it('filters export records by scope and status', () => {
    assert.equal(filterExportRecords({ rows, consolidated, scope: 'consolidated', status: '' }).length, 3);
    assert.equal(filterExportRecords({ rows, consolidated, scope: 'all', status: '' }).length, 4);

    const activeConsolidated = filterExportRecords({
      rows,
      consolidated,
      scope: 'consolidated',
      status: 'ACTIVOS',
    });
    assert.equal(activeConsolidated.length, 2);
    assert.ok(activeConsolidated.every((r) => r.estado !== 'FINALIZACION'));

    const onlyFinal = filterExportRecords({
      rows,
      consolidated,
      scope: 'all',
      status: 'FINALIZACION',
    });
    assert.equal(onlyFinal.length, 1);
    assert.equal(onlyFinal[0].id, 'EV-F-0000003');
  });

  it('escapes CSV cells with commas, quotes, newlines, and nullish values', () => {
    assert.equal(escapeCsvCell(null), '');
    assert.equal(escapeCsvCell(undefined), '');
    assert.equal(escapeCsvCell(0), '0');
    assert.equal(escapeCsvCell('simple'), 'simple');
    assert.equal(escapeCsvCell('a, b'), '"a, b"');
    assert.equal(escapeCsvCell('dice "hola"'), '"dice ""hola"""');
    assert.equal(escapeCsvCell('linea1\nlinea2'), '"linea1\nlinea2"');
  });

  it('builds UTF-8 BOM CSV with headers and CRLF line endings', () => {
    const csv = buildCsv([
      {
        id: 'EV-I-0000001',
        estado: 'INICIO',
        analista: 'David Moro',
        fecha: '2026-12-07',
        hora: '09:00',
        tipoFalla: 'Avería, Fibra',
        olt: 'HUB-CARUPANO',
        observacion: 'Corte "principal"\nen poste',
        usuarios: 15,
      },
    ]);

    assert.ok(csv.startsWith('\uFEFF'));
    const lines = csv.slice(1).split('\r\n');
    assert.equal(lines[0], EXPORT_COLUMNS.map((c) => c.label).join(','));
    assert.match(csv, /"Avería, Fibra"/);
    assert.match(csv, /"Corte ""principal""\nen poste"/);
  });

  it('builds pretty-printed JSON preserving all records', () => {
    const json = buildJson(consolidated);
    const parsed = JSON.parse(json);
    assert.deepEqual(parsed, consolidated);
  });

  it('builds deterministic export filenames', () => {
    const date = new Date('2026-12-07T14:00:00Z');
    assert.equal(
      buildExportFilename('consolidated', 'csv', date),
      'noc-wave-fallas-consolidado-2026-12-07.csv'
    );
    assert.equal(
      buildExportFilename('all', 'json', date),
      'noc-wave-fallas-historial-2026-12-07.json'
    );
  });
});
