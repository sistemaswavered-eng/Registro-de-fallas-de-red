import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createD1Mock, createKvMock } from './helpers/d1Mock.js';
import worker from '../worker/index.js';

function makeRequest(urlPath, { method = 'GET', body, origin = 'https://noc.example' } = {}) {
  const headers = new Headers({ Accept: 'application/json' });
  if (origin) headers.set('Origin', origin);
  const init = { method, headers };
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  return new Request(`https://registro-noc.workers.dev${urlPath}`, init);
}

describe('worker/router and worker/index integration', () => {
  it('handles /api/health, /api/catalogs CRUD, /api/stats, /api/next-id, /api/registros, and /api/cierres', async () => {
    const { db, close } = createD1Mock({ applyMigrations: true, applySeeds: true });
    const kv = createKvMock();
    const assetCalls = [];
    const env = {
      DB: db,
      CIERRES_KV: kv,
      CORS_ALLOWED_ORIGINS: '*',
      ASSETS: {
        async fetch(req) {
          assetCalls.push(new URL(req.url).pathname);
          return new Response('asset-ok', { status: 200 });
        },
      },
    };

    try {
      // Non-API routes delegate to env.ASSETS
      const indexRes = await worker.fetch(makeRequest('/index.html'), env);
      assert.equal(indexRes.status, 200);
      assert.equal(await indexRes.text(), 'asset-ok');
      const cssRes = await worker.fetch(makeRequest('/css/layout.css'), env);
      assert.equal(cssRes.status, 200);
      assert.deepEqual(assetCalls, ['/index.html', '/css/layout.css']);

      // /api/health
      const healthRes = await worker.fetch(makeRequest('/api/health'), env);
      assert.equal(healthRes.status, 200);
      const healthBody = await healthRes.json();
      assert.equal(healthBody.ok, true);
      assert.equal(healthBody.database, 'connected');
      assert.deepEqual(healthBody.capabilities, {
        hasAcciones: true,
        hasFechaAccion: true,
        hasCreatedAt: true,
        hasClientUid: true,
        hasFechaActualizacion: true,
        hasObservacionActualizacion: true,
        hasCierresTable: false,
        hasCorrelativoSeq: true,
        equipoDescMaxLength: 150,
        coordenadasMaxLength: null,
      });

      // /api/catalogs & CRUD
      const catRes = await worker.fetch(makeRequest('/api/catalogs'), env);
      assert.equal(catRes.status, 200);
      const catJson = await catRes.json();
      assert.equal(catJson.data.analistas.length, 14);

      const postAna = await worker.fetch(
        makeRequest('/api/catalogs/analistas', { method: 'POST', body: { nombre: 'Ana Nueva' } }),
        env
      );
      assert.equal(postAna.status, 201);
      const createdAna = (await postAna.json()).data;

      const putAna = await worker.fetch(
        makeRequest(`/api/catalogs/analistas/${createdAna.id}`, { method: 'PUT', body: { nombre: 'Ana Editada' } }),
        env
      );
      assert.equal(putAna.status, 200);
      assert.equal((await putAna.json()).data.nombre, 'Ana Editada');

      const delAna = await worker.fetch(
        makeRequest(`/api/catalogs/analistas/${createdAna.id}`, { method: 'DELETE' }),
        env
      );
      assert.equal(delAna.status, 200);
      assert.equal((await delAna.json()).deleted, true);

      // /api/next-id & /api/registros lifecycle
      const nextRes = await worker.fetch(makeRequest('/api/next-id'), env);
      assert.equal(nextRes.status, 200);
      assert.equal((await nextRes.json()).id, 'EV-I-0000001');

      const createRegRes = await worker.fetch(
        makeRequest('/api/registros', {
          method: 'POST',
          body: {
            estado: 'INICIO',
            analista: 'David Moro',
            fecha: '2026-12-11',
            hora: '10:00',
            tipoFalla: 'Avería de Red',
            olt: 'HUB-CARUPANO',
            observacion: 'Falla de enlace',
            clientUid: 'router-uid-1',
          },
        }),
        env
      );
      assert.equal(createRegRes.status, 201);
      const createdReg = await createRegRes.json();
      assert.equal(createdReg.id, 'EV-I-0000002');

      const dupRegRes = await worker.fetch(
        makeRequest('/api/registros', {
          method: 'POST',
          body: {
            estado: 'INICIO',
            fecha: '2026-12-11',
            hora: '10:00',
            tipoFalla: 'Avería de Red',
            olt: 'HUB-CARUPANO',
            observacion: 'Falla de enlace',
            clientUid: 'router-uid-1',
          },
        }),
        env
      );
      assert.equal(dupRegRes.status, 200);
      assert.equal((await dupRegRes.json()).deduplicated, true);

      const badRegRes = await worker.fetch(
        makeRequest('/api/registros', { method: 'POST', body: { estado: 'INICIO' } }),
        env
      );
      assert.equal(badRegRes.status, 400);

      const finRes = await worker.fetch(
        makeRequest('/api/registros', {
          method: 'POST',
          body: {
            id: 'EV-I-0000002',
            estado: 'FINALIZACION',
            fecha: '2026-12-11',
            hora: '10:00',
            horaAccion: '11:00',
            tipoFalla: 'Avería de Red',
            olt: 'HUB-CARUPANO',
            observacionActualizacion: 'Solventado',
          },
        }),
        env
      );
      assert.equal(finRes.status, 201);

      const finConflictRes = await worker.fetch(
        makeRequest('/api/registros', {
          method: 'POST',
          body: {
            id: 'EV-I-0000002',
            estado: 'FINALIZACION',
            fecha: '2026-12-11',
            hora: '10:00',
            tipoFalla: 'Avería de Red',
            olt: 'HUB-CARUPANO',
            observacion: 'Cierre duplicado',
          },
        }),
        env
      );
      assert.equal(finConflictRes.status, 409);

      const corrRes = await worker.fetch(makeRequest('/api/registros/0000002'), env);
      assert.equal(corrRes.status, 200);
      assert.equal((await corrRes.json()).data.length, 2);

      const missingCorrRes = await worker.fetch(makeRequest('/api/registros/999999'), env);
      assert.equal(missingCorrRes.status, 404);

      const listRes = await worker.fetch(makeRequest('/api/registros'), env);
      assert.equal(listRes.status, 200);
      assert.equal((await listRes.json()).totalCount, 2);

      const statsRes = await worker.fetch(makeRequest('/api/stats'), env);
      assert.equal(statsRes.status, 200);
      assert.equal((await statsRes.json()).data.finalizacion, 1);

      // /api/cierres (KV JSON) & /api/cierres/export
      const postCierre = await worker.fetch(
        makeRequest('/api/cierres', {
          method: 'POST',
          body: {
            turno: 'Diurno',
            fecha: '11/12/2026',
            hora: '18:00:00',
            analista: 'David Moro',
            mensajeCompleto: 'Cierre OK',
          },
        }),
        env
      );
      assert.equal(postCierre.status, 201);
      const postCierreBody = await postCierre.json();
      assert.equal(postCierreBody.storage, 'kv-json');

      const getCierres = await worker.fetch(makeRequest('/api/cierres?month=2026-12'), env);
      assert.equal(getCierres.status, 200);
      const getCierresBody = await getCierres.json();
      assert.equal(getCierresBody.storage, 'kv-json');
      assert.equal(getCierresBody.data.length, 1);

      const exportCierresRes = await worker.fetch(makeRequest('/api/cierres/export?month=2026-12'), env);
      assert.equal(exportCierresRes.status, 200);
      assert.equal(
        exportCierresRes.headers.get('Content-Disposition'),
        'attachment; filename="cierres_jornada_2026-12.json"'
      );
      const exportedJson = JSON.parse(await exportCierresRes.text());
      assert.equal(exportedJson.total, 1);
      assert.equal(exportedJson.cierres[0].mensajeCompleto, 'Cierre OK');

      // OPTIONS, 404, 405, INVALID_JSON
      const optRes = await worker.fetch(makeRequest('/api/registros', { method: 'OPTIONS' }), env);
      assert.equal(optRes.status, 204);
      assert.equal(optRes.headers.get('Access-Control-Allow-Origin'), '*');

      const notFoundRes = await worker.fetch(makeRequest('/api/no-existe'), env);
      assert.equal(notFoundRes.status, 404);
      assert.equal((await notFoundRes.json()).code, 'NOT_FOUND');

      const methodRes = await worker.fetch(makeRequest('/api/health', { method: 'DELETE' }), env);
      assert.equal(methodRes.status, 405);
      assert.equal((await methodRes.json()).code, 'METHOD_NOT_ALLOWED');

      const invalidJsonRes = await worker.fetch(
        makeRequest('/api/registros', { method: 'POST', body: '{bad' }),
        env
      );
      assert.equal(invalidJsonRes.status, 400);
      assert.equal((await invalidJsonRes.json()).code, 'INVALID_JSON');
    } finally {
      close();
    }
  });
});
