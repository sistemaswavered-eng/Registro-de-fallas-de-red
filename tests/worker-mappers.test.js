import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HttpError,
  errorPayload,
  parseJsonObject,
  resolveCorsOrigin,
} from '../worker/errors.js';
import {
  deriveTimestamp,
  extractCorrelativo,
  formatEventId,
  mapRowToFrontend,
  normalizeFullTime,
  normalizeTime,
  nowCaracasSql,
  padCorrelativo,
  parseDurationMinutes,
} from '../worker/mappers.js';

describe('worker/errors HTTP helpers', () => {
  it('resolves CORS origins safely including wildcard, exact match, trailing slash, and CRLF rejection', () => {
    assert.equal(resolveCorsOrigin('https://app.example', ['*']), '*');
    assert.equal(resolveCorsOrigin('https://app.example/', ['https://APP.example']), 'https://app.example/');
    assert.equal(resolveCorsOrigin('https://evil.example', ['https://app.example']), null);
    assert.equal(resolveCorsOrigin("https://app.example\r\nX-Injected: 1", ['*']), null);
    assert.equal(resolveCorsOrigin(null, ['https://app.example']), null);
  });

  it('parses valid JSON objects and rejects empty, malformed, arrays, scalars, or null with HttpError 400 INVALID_JSON', () => {
    assert.deepEqual(parseJsonObject('{"ok":true}'), { ok: true });
    assert.deepEqual(parseJsonObject('{}'), {});

    for (const bad of ['', '   ', '[]', '123', '"text"', 'null', 'true', '{broken']) {
      assert.throws(
        () => parseJsonObject(bad),
        (err) => err instanceof HttpError && err.status === 400 && err.code === 'INVALID_JSON'
      );
    }

    const errOut = errorPayload(409, 'Conflicto', 'EVENT_ALREADY_FINALIZED', { corr: '0000001' });
    assert.deepEqual(errOut, {
      status: 409,
      body: { ok: false, error: 'Conflicto', code: 'EVENT_ALREADY_FINALIZED', details: { corr: '0000001' } },
    });
  });
});

describe('worker/mappers parity with RecordMapper', () => {
  it('extracts, pads, and formats event IDs and times cleanly', () => {
    assert.equal(extractCorrelativo('EV-I-0000137'), 137);
    assert.equal(extractCorrelativo('0000137'), 137);
    assert.equal(extractCorrelativo(''), 0);
    assert.equal(extractCorrelativo('bad-id'), 0);
    assert.equal(extractCorrelativo(null), 0);

    assert.equal(padCorrelativo(42), '0000042');
    assert.equal(formatEventId('INICIO', 7), 'EV-I-0000007');
    assert.equal(formatEventId('ACTUALIZACION', 7), 'EV-A-0000007');
    assert.equal(formatEventId('FINALIZACION', 7), 'EV-F-0000007');
    assert.equal(formatEventId('INICIO', 0), '');

    assert.equal(normalizeTime('8:05:00'), '08:05');
    assert.equal(normalizeTime(null), '');
    assert.equal(normalizeFullTime('8:05'), '08:05:00');
    assert.equal(normalizeFullTime('25:00'), null);
  });

  it('parses all Spanish duration formats and rejects errors', () => {
    assert.equal(parseDurationMinutes('2 horas 3 minutos'), 123);
    assert.equal(parseDurationMinutes('1 día 1 hora 57 minutos'), 1557);
    assert.equal(parseDurationMinutes('6 hora(s) 50 minuto(s)'), 410);
    assert.equal(parseDurationMinutes('7 h 2 min'), 422);
    assert.equal(parseDurationMinutes('Error: Fecha final menor a la inicial'), null);
    assert.equal(parseDurationMinutes(''), null);
  });

  it('uses UTC-4 (America/Caracas) for nowCaracasSql and deriveTimestamp across midnight and updates', () => {
    assert.equal(nowCaracasSql(new Date('2026-12-12T02:30:00Z')), '2026-12-11 22:30:00');

    assert.equal(
      deriveTimestamp({ estado: 'INICIO', created_at: '2026-12-11 22:30:00' }),
      '2026-12-11T22:30:00-04:00'
    );
    assert.equal(
      deriveTimestamp({
        estado: 'ACTUALIZACION',
        fecha_inicio: '2026-12-11',
        hora_inicio: '10:00:00',
        fecha_actualizacion: '2026-12-11 23:45:00',
      }),
      '2026-12-11T23:45:00-04:00'
    );
    assert.equal(
      deriveTimestamp({
        estado: 'FINALIZACION',
        fecha_inicio: '2026-11-20',
        hora_inicio: '23:47:00',
        fecha_accion: '2026-11-21',
        hora_accion: '01:24:00',
      }),
      '2026-11-21T01:24:00-04:00'
    );
    assert.equal(
      deriveTimestamp({
        estado: 'FINALIZACION',
        fecha_inicio: '2026-11-20',
        hora_inicio: '23:47:00',
        hora_accion: '01:24:00',
        tiempo_afectacion: '1 hora 37 minutos',
      }),
      '2026-11-21T01:24:00-04:00'
    );
    assert.equal(
      deriveTimestamp({
        estado: 'INICIO',
        fecha_inicio: '2026-11-18',
        hora_inicio: '09:19:00',
      }),
      '2026-11-18T09:19:00-04:00'
    );
  });

  it('maps SQLite row to frontend payload preserving usuarios=0, converting nulls, and omitting origen', () => {
    const mapped = mapRowToFrontend({
      id: 10,
      id_evento: 'EV-A-0000155',
      estado: 'ACTUALIZACION',
      analista_nombre: null,
      analista_id: null,
      fecha_inicio: '2026-11-20',
      hora_inicio: '16:36:00',
      hora_accion: '17:40:00',
      tipo_falla_desc: 'Falla eléctrica en el HUB',
      tipo_falla_id: 4,
      equipo_desc: 'HUB-VISTA-HERMOSA-CORPOELEC',
      equipo_id: 22,
      origen: 'legacy',
      tarjeta: null,
      pon: null,
      caja_nap: null,
      coordenadas: null,
      usuarios: 0,
      ticket: 'ST',
      tiempo_afectacion: '1 hora 4 minutos',
      observacion: 'Inicial',
      acciones: null,
      fecha_actualizacion: '2026-11-20 17:40:00',
      observacion_actualizacion: 'Seguimiento',
      created_at: '2026-11-20 17:40:00',
    });

    assert.equal('origen' in mapped, false);
    assert.equal(mapped.dbId, 10);
    assert.equal(mapped.usuarios, 0);
    assert.equal(mapped.analista, '');
    assert.equal(mapped.analistaId, null);
    assert.equal(mapped.hora, '16:36');
    assert.equal(mapped.horaAccion, '17:40');
    assert.equal(mapped.timestamp, '2026-11-20T17:40:00-04:00');
    assert.equal(mapped.tipoRegistro, 'ACTUALIZACION');
    assert.equal(Object.keys(mapped).length, 25);
  });
});
