import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPORT_COLUMNS,
  CIERRE_EXPORT_COLUMNS,
  sortExportRecordsDescending,
  filterExportRecords,
  escapeCsvCell,
  buildCsv,
  buildJson,
  buildExportFilename,
  buildCierresCsv,
  buildCierresJson,
  buildCierresExportFilename,
} from '../js/domain/export.js';

describe('export domain logic', () => {
  const rows = [
    {
      id: 'EV-I-0000001',
      estado: 'INICIO',
      tipoFalla: 'Avería de Red',
      olt: 'HUB-CARUPANO',
      timestamp: '2026-12-07T08:00:00.000Z',
    },
    {
      id: 'EV-A-0000001',
      estado: 'ACTUALIZACION',
      tipoFalla: 'Avería de Red',
      olt: 'HUB-CARUPANO',
      timestamp: '2026-12-07T09:00:00.000Z',
    },
    {
      id: 'EV-I-0000002',
      estado: 'INICIO',
      tipoFalla: 'Afectación OLT',
      olt: 'OLT6-ZONA1',
      timestamp: '2026-12-07T10:00:00.000Z',
    },
    {
      id: 'EV-F-0000003',
      estado: 'FINALIZACION',
      tipoFalla: 'Problemas en NAP',
      olt: 'OLT1-R3-ZONA1',
      timestamp: '2026-12-07T11:00:00.000Z',
    },
  ];

  const consolidated = [
    {
      id: 'EV-A-0000001',
      estado: 'ACTUALIZACION',
      tipoFalla: 'Avería de Red',
      olt: 'HUB-CARUPANO',
      timestamp: '2026-12-07T09:00:00.000Z',
    },
    {
      id: 'EV-I-0000002',
      estado: 'INICIO',
      tipoFalla: 'Afectación OLT',
      olt: 'OLT6-ZONA1',
      timestamp: '2026-12-07T10:00:00.000Z',
    },
    {
      id: 'EV-F-0000003',
      estado: 'FINALIZACION',
      tipoFalla: 'Problemas en NAP',
      olt: 'OLT1-R3-ZONA1',
      timestamp: '2026-12-07T11:00:00.000Z',
    },
  ];

  it('defines clear Spanish column headers for row 1', () => {
    assert.deepEqual(
      EXPORT_COLUMNS.map((c) => c.label),
      [
        'ID Evento',
        'Estado',
        'Analista',
        'Fecha Inicio',
        'Hora Inicio',
        'Hora Acción',
        'Tipo de Falla',
        'Equipo / HUB / OLT',
        'Tarjeta',
        'PON',
        'Caja NAP',
        'Coordenadas NAP',
        'Usuarios',
        'Ticket',
        'Tiempo Afectación',
        'Observación',
        'Fecha Actualización',
        'Observación Actualización',
        'Acciones',
        'Timestamp',
      ]
    );
  });

  it('sorts export records descending by timestamp and correlativo tie-breaker', () => {
    const sorted = sortExportRecordsDescending([
      { id: 'EV-I-0000001', timestamp: '2026-12-06T10:00:00Z' },
      { id: 'EV-I-0000004', timestamp: '' },
      { id: 'EV-I-0000003', timestamp: '2026-12-07T12:00:00Z' },
      { id: 'EV-I-0000002', timestamp: '2026-12-07T12:00:00Z' },
    ]);

    assert.deepEqual(
      sorted.map((r) => r.id),
      ['EV-I-0000003', 'EV-I-0000002', 'EV-I-0000001', 'EV-I-0000004']
    );
  });

  it('filters export records by scope and status and orders descending', () => {
    const allConsolidated = filterExportRecords({ rows, consolidated, scope: 'consolidated', status: '' });
    assert.deepEqual(
      allConsolidated.map((r) => r.id),
      ['EV-F-0000003', 'EV-I-0000002', 'EV-A-0000001']
    );
    assert.equal(filterExportRecords({ rows, consolidated, scope: 'all', status: '' }).length, 4);

    const activeConsolidated = filterExportRecords({
      rows,
      consolidated,
      scope: 'consolidated',
      status: 'ACTIVOS',
    });
    assert.deepEqual(
      activeConsolidated.map((r) => r.id),
      ['EV-I-0000002', 'EV-A-0000001']
    );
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

  it('escapes CSV cells with delimiter awareness, quotes, newlines, and nullish values', () => {
    assert.equal(escapeCsvCell(null), '');
    assert.equal(escapeCsvCell(undefined), '');
    assert.equal(escapeCsvCell(0), '0');
    assert.equal(escapeCsvCell('simple'), 'simple');
    assert.equal(escapeCsvCell('a, b'), 'a, b');
    assert.equal(escapeCsvCell('a; b'), '"a; b"');
    assert.equal(escapeCsvCell('a, b', ','), '"a, b"');
    assert.equal(escapeCsvCell('dice "hola"'), '"dice ""hola"""');
    assert.equal(escapeCsvCell('linea1\nlinea2'), '"linea1\nlinea2"');
  });

  it('builds UTF-8 BOM semicolon CSV with row 1 headers and CRLF line endings', () => {
    const csv = buildCsv([
      {
        id: 'EV-I-0000001',
        estado: 'INICIO',
        analista: 'David Moro',
        fecha: '2026-12-07',
        hora: '09:00',
        tipoFalla: 'Avería; Fibra',
        olt: 'HUB-CARUPANO',
        observacion: 'Corte "principal"\nen poste',
        fechaActualizacion: '2026-12-07 10:15:00',
        observacionActualizacion: 'Actualización 1',
        usuarios: 15,
      },
    ]);

    assert.ok(csv.startsWith('\uFEFF'));
    const lines = csv.slice(1).split('\r\n');
    assert.equal(lines[0], EXPORT_COLUMNS.map((c) => c.label).join(';'));
    assert.match(csv, /"Avería; Fibra"/);
    assert.match(csv, /"Corte ""principal""\nen poste"/);
    assert.match(csv, /2026-12-07 10:15:00/);
    assert.match(csv, /Actualización 1/);
  });

  it('builds pretty-printed JSON preserving all records in descending order', () => {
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
    assert.equal(
      buildExportFilename('consolidated', 'csv', date, '2026-11'),
      'noc-wave-fallas-consolidado-2026-11.csv'
    );
    assert.equal(
      buildExportFilename('all', 'json', date, ''),
      'noc-wave-fallas-historial-2026-12-07.json'
    );
  });

  it('filters export records by month across both consolidated and all scopes', () => {
    const novRow = {
      id: 'EV-I-0000010',
      estado: 'INICIO',
      tipoFalla: 'Avería de Red',
      olt: 'HUB-CARUPANO',
      fecha: '2026-11-18',
      timestamp: '2026-11-18T10:00:00.000Z',
    };
    const decRowTimestampOnly = {
      id: 'EV-I-0000011',
      estado: 'INICIO',
      tipoFalla: 'Afectación OLT',
      olt: 'OLT6-ZONA1',
      timestamp: '2026-12-07T10:00:00.000Z',
    };
    const novFinalRow = {
      id: 'EV-F-0000012',
      estado: 'FINALIZACION',
      tipoFalla: 'Problemas en NAP',
      olt: 'OLT1-R3-ZONA1',
      fecha: '2026-11-25',
      timestamp: '2026-11-25T15:00:00.000Z',
    };

    const allRows = [novRow, decRowTimestampOnly, novFinalRow];
    const novAll = filterExportRecords({
      rows: allRows,
      consolidated: [novRow, decRowTimestampOnly],
      scope: 'all',
      status: '',
      month: '2026-11',
    });
    assert.deepEqual(
      novAll.map((r) => r.id),
      ['EV-F-0000012', 'EV-I-0000010']
    );

    const novActiveConsolidated = filterExportRecords({
      rows: allRows,
      consolidated: [novRow, decRowTimestampOnly, novFinalRow],
      scope: 'consolidated',
      status: 'ACTIVOS',
      month: '2026-11',
    });
    assert.deepEqual(
      novActiveConsolidated.map((r) => r.id),
      ['EV-I-0000010']
    );

    const decFiltered = filterExportRecords({
      rows: allRows,
      consolidated: allRows,
      scope: 'consolidated',
      status: '',
      month: '2026-12',
    });
    assert.deepEqual(
      decFiltered.map((r) => r.id),
      ['EV-I-0000011']
    );
  });

  it('builds UTF-8 BOM semicolon CSV for cierres with nested resumen values', () => {
    assert.deepEqual(
      CIERRE_EXPORT_COLUMNS.map((c) => c.label),
      [
        'ID',
        'Turno',
        'Fecha',
        'Fecha ISO',
        'Hora',
        'Analista',
        'Proveedor',
        'Antenas',
        'Adicional',
        'Total Eventos',
        'Activos',
        'Finalizados',
        'Mensaje Completo',
        'Creado',
      ]
    );

    const csv = buildCierresCsv([
      {
        id: 'cierre-1',
        turno: 'Diurno',
        fecha: '11/12/2026',
        fechaIso: '2026-12-11',
        hora: '18:00:00',
        analistaNombre: 'David Moro',
        proveedor: 'N/D',
        antenas: 'Sin novedad',
        adicional: 'Nota; con punto y coma',
        resumen: { totalEventos: 4, activos: 1, finalizados: 3 },
        mensajeCompleto: 'Linea 1\nLinea "2"',
        createdAt: '2026-12-11T18:00:00.000Z',
      },
    ]);

    assert.ok(csv.startsWith('\uFEFF'));
    const lines = csv.slice(1).split('\r\n');
    assert.equal(lines.length, 2);
    assert.equal(
      lines[0],
      'ID;Turno;Fecha;Fecha ISO;Hora;Analista;Proveedor;Antenas;Adicional;Total Eventos;Activos;Finalizados;Mensaje Completo;Creado'
    );
    assert.equal(
      lines[1],
      'cierre-1;Diurno;11/12/2026;2026-12-11;18:00:00;David Moro;N/D;Sin novedad;"Nota; con punto y coma";4;1;3;"Linea 1\nLinea ""2""";2026-12-11T18:00:00.000Z'
    );
  });

  it('builds cierres JSON payload and filter-aware filenames', () => {
    const jsonText = buildCierresJson(
      [{ id: 'cierre-1', fechaIso: '2026-12-11' }],
      { month: '2026-12', date: '2026-12-11', exportedAt: '2026-12-11T19:00:00.000Z' }
    );
    const parsed = JSON.parse(jsonText);
    assert.equal(parsed.exportedAt, '2026-12-11T19:00:00.000Z');
    assert.equal(parsed.month, '2026-12');
    assert.equal(parsed.date, '2026-12-11');
    assert.equal(parsed.count, 1);
    assert.equal(parsed.cierres[0].id, 'cierre-1');

    assert.equal(buildCierresExportFilename('csv'), 'cierres_jornada.csv');
    assert.equal(buildCierresExportFilename('json', { month: '2026-11' }), 'cierres_jornada_2026-11.json');
    assert.equal(
      buildCierresExportFilename('csv', { month: '2026-11', date: '2026-12-11' }),
      'cierres_jornada_2026-12-11.csv'
    );
  });
});
