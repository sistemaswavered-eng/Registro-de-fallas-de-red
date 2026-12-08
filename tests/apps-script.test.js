import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const CODE_GS_PATH = path.resolve('apps-script/Code.gs');

function createAppsScriptHarness(initialRows = [], initialProps = {}) {
  const source = fs.readFileSync(CODE_GS_PATH, 'utf8');
  const opLog = [];
  const propsStore = new Map(Object.entries(initialProps));

  const sheets = new Map();
  const makeSheet = (name, rows) => {
    const data = rows.map((r) => [...r]);
    return {
      _data: data,
      getLastRow() {
        return data.length;
      },
      setFrozenRows() {},
      getDataRange() {
        return {
          getDisplayValues() {
            return data.map((r) => r.map((cell) => String(cell ?? '')));
          },
        };
      },
      getRange(row, col, numRows = 1, numCols = 1) {
        return {
          getDisplayValues() {
            const out = [];
            for (let r = 0; r < numRows; r += 1) {
              const rowArr = data[row - 1 + r] || [];
              const slice = [];
              for (let c = 0; c < numCols; c += 1) {
                slice.push(String(rowArr[col - 1 + c] ?? ''));
              }
              out.push(slice);
            }
            return out;
          },
          setNumberFormat() {
            return this;
          },
          setValues(values) {
            opLog.push(`setValues:${name}:row${row}`);
            for (let r = 0; r < values.length; r += 1) {
              const targetIdx = row - 1 + r;
              while (data.length <= targetIdx) {
                data.push([]);
              }
              for (let c = 0; c < values[r].length; c += 1) {
                data[targetIdx][col - 1 + c] = String(values[r][c] ?? '');
              }
            }
            return this;
          },
        };
      },
    };
  };

  sheets.set('Hoja 1', makeSheet('Hoja 1', [
    [
      'ID Evento', 'Estado', 'Analista', 'Fecha Inicio', 'Hora Inicio', 'Hora Acción',
      'Tipo de Falla', 'Equipo / HUB / OLT', 'Origen', 'Tarjeta', 'PON', 'Caja NAP',
      'Coordenadas NAP', 'Usuarios', 'Ticket', 'Tiempo Afectación', 'Observación',
      'Acciones', 'Timestamp',
    ],
    ...initialRows,
  ]));
  sheets.set('Reportes_de_cierre_de_jornadas', makeSheet('Reportes_de_cierre_de_jornadas', [
    ['Timestamp', 'Turno', 'Fecha', 'Hora', 'Analista', 'Mensaje Completo'],
  ]));

  const spreadsheet = {
    getSheetByName(name) {
      return sheets.get(name) || null;
    },
    insertSheet(name) {
      const s = makeSheet(name, []);
      sheets.set(name, s);
      return s;
    },
  };

  const context = {
    SpreadsheetApp: {
      openById() {
        return spreadsheet;
      },
      flush() {
        opLog.push('flush');
      },
    },
    LockService: {
      getScriptLock() {
        return {
          waitLock() {
            opLog.push('waitLock');
          },
          releaseLock() {
            opLog.push('releaseLock');
          },
        };
      },
    },
    PropertiesService: {
      getScriptProperties() {
        return {
          getProperty(key) {
            return propsStore.has(key) ? propsStore.get(key) : null;
          },
          setProperty(key, value) {
            propsStore.set(key, String(value));
          },
        };
      },
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(text) {
        return {
          _text: text,
          setMimeType() {
            return this;
          },
          getContent() {
            return text;
          },
        };
      },
    },
  };

  vm.runInNewContext(source, context, { filename: CODE_GS_PATH });
  return {
    doGet: (e) => JSON.parse(context.doGet(e).getContent()),
    doPost: (e) => JSON.parse(context.doPost(e).getContent()),
    getRows: (name = 'Hoja 1') => sheets.get(name)?._data || [],
    opLog,
    propsStore,
  };
}

describe('apps-script/Code.gs collision and flush guards', () => {
  it('allocates monotonic 7-digit IDs via action=next_id', () => {
    const gas = createAppsScriptHarness([
      ['EV-I-0000275', 'INICIO', 'Ana', '2026-12-07', '08:00', '', 'Falla', 'Nodo A', '', '', '', '', '', '', '', '', 'Obs', '', 't1'],
    ]);

    const first = gas.doGet({ parameter: { action: 'next_id' } });
    const second = gas.doGet({ parameter: { action: 'next_id' } });

    assert.deepEqual(first, { ok: true, corr: '0000276', id: 'EV-I-0000276' });
    assert.deepEqual(second, { ok: true, corr: '0000277', id: 'EV-I-0000277' });
  });

  it('reassigns INICIO when colliding with an existing INICIO correlativo', () => {
    const gas = createAppsScriptHarness([
      ['EV-I-0000277', 'INICIO', 'Diego', '2026-12-07', '15:48', '', 'Falla', 'Nodo Riomar', '', '', '', '', '', '', '', '', 'Obs', '', '2026-12-07T19:49:31.101Z'],
    ]);

    const res = gas.doPost({
      parameter: {
        id: 'EV-I-0000277',
        estado: 'INICIO',
        olt: 'Nodo Pinamar',
        timestamp: '2026-12-07T20:00:00.000Z',
      },
    });

    assert.equal(res.ok, true);
    assert.equal(res.id, 'EV-I-0000278');
    assert.equal(res.corr, '0000278');
    assert.equal(res.reassigned, true);
    assert.equal(res.deduplicated, false);
  });

  it('reassigns INICIO when colliding with a FINALIZACION-only correlativo', () => {
    const gas = createAppsScriptHarness([
      ['EV-F-0000276', 'FINALIZACION', 'Diego', '2026-12-07', '12:40', '13:00', 'Falla', '5261-HUB-VISTA-HERMOSA', '', '', '', '', '', '', '', '20 min', 'Obs', '', '2026-12-07T17:00:57.349Z'],
    ]);

    const res = gas.doPost({
      parameter: {
        id: 'EV-I-0000276',
        estado: 'INICIO',
        olt: 'Nodo Casa Alta',
        timestamp: '2026-12-07T18:00:00.000Z',
      },
    });

    assert.equal(res.ok, true);
    assert.equal(res.id, 'EV-I-0000277');
    assert.equal(res.corr, '0000277');
    assert.equal(res.reassigned, true);
    assert.equal(res.deduplicated, false);
  });

  it('allocates EV-F- prefix for standalone FINALIZACION without ID and normalizes wrong EV-I- prefix', () => {
    const gas = createAppsScriptHarness([
      ['EV-I-0000277', 'INICIO', 'Diego', '2026-12-07', '15:48', '', 'Falla', 'Nodo Riomar', '', '', '', '', '', '', '', '', 'Obs', '', '2026-12-07T19:49:31.101Z'],
    ]);

    const standalone = gas.doPost({
      parameter: {
        id: '',
        estado: 'FINALIZACION',
        olt: 'HUB-CARUPANO-CORPOELEC',
        timestamp: '2026-12-07T21:50:19.130Z',
      },
    });
    assert.equal(standalone.id, 'EV-F-0000278');
    assert.equal(standalone.corr, '0000278');
    assert.equal(standalone.reassigned, true);

    const wrongPrefix = gas.doPost({
      parameter: {
        id: 'EV-I-0000277',
        estado: 'FINALIZACION',
        olt: 'Nodo Riomar',
        timestamp: '2026-12-08T02:50:23.798Z',
      },
    });
    assert.equal(wrongPrefix.id, 'EV-F-0000277');
    assert.equal(wrongPrefix.corr, '0000277');
    assert.equal(wrongPrefix.reassigned, false);
  });

  it('deduplicates retried submissions sharing the same timestamp and estado', () => {
    const gas = createAppsScriptHarness([
      ['EV-I-0000279', 'INICIO', 'S/A', '2026-12-08', '08:00', '', 'Afectación OLT', 'OLT1', '', '', '', '', '', '', '', '', 'Obs', '', '2026-12-08T12:16:40.358Z'],
    ]);

    const retry = gas.doPost({
      parameter: {
        id: 'EV-I-0000279',
        estado: 'INICIO',
        olt: 'OLT1',
        timestamp: '2026-12-08T12:16:40.358Z',
      },
    });

    assert.deepEqual(retry, {
      ok: true,
      id: 'EV-I-0000279',
      corr: '0000279',
      reassigned: false,
      deduplicated: true,
    });
    assert.equal(gas.getRows('Hoja 1').length, 2);
  });

  it('calls SpreadsheetApp.flush() after setValues and before releaseLock on both events and cierre_jornada', () => {
    const gas = createAppsScriptHarness();

    gas.doPost({
      parameter: {
        id: 'EV-I-0000001',
        estado: 'INICIO',
        olt: 'Nodo Riomar',
        timestamp: '2026-12-08T12:00:00.000Z',
      },
    });

    const eventOps = [...gas.opLog];
    assert.deepEqual(eventOps, ['waitLock', 'setValues:Hoja 1:row2', 'flush', 'releaseLock']);

    gas.opLog.length = 0;
    gas.doPost({
      parameter: {
        action: 'cierre_jornada',
        turno: 'Diurno',
        fecha: '08/12/2026',
        hora: '12:00:00',
        analista: 'Diego',
        mensajeCompleto: 'OK',
      },
    });

    assert.deepEqual(gas.opLog, [
      'waitLock',
      'setValues:Reportes_de_cierre_de_jornadas:row2',
      'flush',
      'releaseLock',
    ]);
  });

  it('omits origen from doGet records and writes empty string at legacy column index 8 while keeping 19-column alignment', () => {
    const gas = createAppsScriptHarness();

    gas.doPost({
      parameter: {
        id: 'EV-I-0000001',
        estado: 'INICIO',
        analista: 'Diego Indriago',
        fecha: '2026-12-08',
        hora: '09:00',
        tipoFalla: 'Avería de Red',
        olt: 'Nodo Riomar',
        origen: 'Legacy value should be ignored',
        tarjeta: '2',
        pon: '5',
        timestamp: '2026-12-08T13:00:00.000Z',
      },
    });

    const rows = gas.getRows('Hoja 1');
    assert.equal(rows[1].length, 19);
    assert.equal(rows[1][8], '');
    assert.equal(rows[1][9], '2');
    assert.equal(rows[1][10], '5');
    assert.equal(rows[1][18], '2026-12-08T13:00:00.000Z');

    const records = gas.doGet({});
    assert.equal(records.length, 1);
    assert.equal(Object.hasOwn(records[0], 'origen'), false);
    assert.equal(records[0].tarjeta, '2');
    assert.equal(records[0].pon, '5');
  });
});
