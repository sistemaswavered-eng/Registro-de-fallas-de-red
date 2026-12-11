import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DB_SCHEMA_ID, DEFAULT_API_BASE, STORAGE_KEY } from '../js/config.js';

function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, val) => data.set(key, String(val)),
    removeItem: (key) => data.delete(key),
  };
}

const memoryStorage = createMemoryStorage({
  [`${STORAGE_KEY}_db_id`]: DB_SCHEMA_ID,
  [`${STORAGE_KEY}_rows`]: JSON.stringify([
    {
      dbId: 406,
      id: 'EV-I-0000277',
      estado: 'INICIO',
      timestamp: '2026-12-08T08:00:00-04:00',
    },
  ]),
});

const originalLocalStorage = Object.getOwnPropertyDescriptor(
  globalThis,
  'localStorage'
);
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  enumerable: true,
  writable: true,
  value: memoryStorage,
});

const {
  addLocalRecord,
  applyIncrementalRows,
  applySyncedRows,
  markOwnRecord,
  prependCierre,
  setApiBaseUrl,
  setCapabilities,
  setCatalogs,
  setCierres,
  setLiveMonth,
  store,
} = await import('../js/state/store.js');
const { getLocalMonthKey } = await import('../js/domain/records.js');

after(() => {
  if (originalLocalStorage) {
    Object.defineProperty(globalThis, 'localStorage', originalLocalStorage);
  }
});

function resetStoreState() {
  setApiBaseUrl('https://reset.example/api');
  setApiBaseUrl(DEFAULT_API_BASE);
  setCatalogs({ analistas: [], tiposFalla: [], equipos: [] });
  setCapabilities({});
  store.bandeja = [];
}

describe('store state management for MySQL sync', () => {
  it('computes initial lastDbId from cached rows and exposes MySQL defaults without legacy URLs', () => {
    assert.equal(store.apiBaseUrl, DEFAULT_API_BASE);
    assert.equal(Object.hasOwn(store, 'feedUrl'), false);
    assert.equal(Object.hasOwn(store, 'atomicUrl'), false);
    assert.equal(store.lastDbId, 406);
    assert.equal(store.rows.length, 1);
    assert.deepEqual(store.catalogs, {
      analistas: [],
      tiposFalla: [],
      equipos: [],
    });
    assert.deepEqual(store.capabilities, {});
  });

  it('updates lastDbId and detects new external rows on applySyncedRows', () => {
    resetStoreState();
    assert.equal(store.lastDbId, 0);

    const first = applySyncedRows([
      {
        dbId: 10,
        id: 'EV-I-0000010',
        estado: 'INICIO',
        timestamp: '2026-12-08T09:00:00-04:00',
      },
    ]);
    assert.equal(first.changed, true);
    assert.deepEqual(first.nuevas, []);
    assert.equal(store.lastDbId, 10);

    const own = {
      dbId: 11,
      id: 'EV-A-0000010',
      estado: 'ACTUALIZACION',
      timestamp: '2026-12-08T09:10:00-04:00',
    };
    markOwnRecord(own);

    const second = applySyncedRows([
      {
        dbId: 10,
        id: 'EV-I-0000010',
        estado: 'INICIO',
        timestamp: '2026-12-08T09:00:00-04:00',
      },
      own,
      {
        dbId: 12,
        id: 'EV-I-0000011',
        estado: 'INICIO',
        timestamp: '2026-12-08T09:20:00-04:00',
      },
    ]);
    assert.equal(second.changed, true);
    assert.equal(store.lastDbId, 12);
    assert.deepEqual(
      second.nuevas.map((r) => r.dbId),
      [12]
    );
  });

  it('handles incremental rows, deduplicates confirmed local rows, and flags needsFullResync', () => {
    resetStoreState();

    applySyncedRows([
      {
        dbId: 20,
        id: 'EV-I-0000020',
        estado: 'INICIO',
        timestamp: '2026-12-08T10:00:00-04:00',
      },
      {
        dbId: 21,
        id: 'EV-A-0000020',
        estado: 'ACTUALIZACION',
        timestamp: '2026-12-08T10:05:00-04:00',
      },
    ]);

    const noChanges = applyIncrementalRows({
      data: [],
      maxId: 21,
      totalCount: 2,
    });
    assert.deepEqual(noChanges, {
      nuevas: [],
      changed: false,
      needsFullResync: false,
    });

    const localConfirmed = addLocalRecord({
      dbId: 22,
      id: 'EV-F-0000020',
      estado: 'FINALIZACION',
      timestamp: '2026-12-08T10:15:00-04:00',
      observacion: 'Confirmado por backend',
    });
    assert.equal(localConfirmed.dbId, 22);
    assert.equal(store.rows.length, 3);

    const inc = applyIncrementalRows({
      data: [
        {
          dbId: 22,
          id: 'EV-F-0000020',
          estado: 'FINALIZACION',
          timestamp: '2026-12-08T10:15:00-04:00',
          observacion: 'Confirmado por backend',
        },
        {
          dbId: 23,
          id: 'EV-I-0000021',
          estado: 'INICIO',
          timestamp: '2026-12-08T10:20:00-04:00',
        },
      ],
      maxId: 23,
      totalCount: 4,
    });
    assert.equal(inc.changed, true);
    assert.equal(inc.needsFullResync, false);
    assert.equal(store.lastDbId, 23);
    assert.equal(store.rows.length, 4);
    assert.deepEqual(
      inc.nuevas.map((r) => r.dbId),
      [23]
    );

    const idempotent = applyIncrementalRows({
      data: [
        {
          dbId: 23,
          id: 'EV-I-0000021',
          estado: 'INICIO',
          timestamp: '2026-12-08T10:20:00-04:00',
        },
      ],
      maxId: 23,
      totalCount: 4,
    });
    assert.deepEqual(idempotent, {
      nuevas: [],
      changed: false,
      needsFullResync: false,
    });

    const deletionDetected = applyIncrementalRows({
      data: [],
      maxId: 23,
      totalCount: 3,
    });
    assert.deepEqual(deletionDetected, {
      nuevas: [],
      changed: false,
      needsFullResync: true,
    });

    const resetDetected = applyIncrementalRows({
      data: [],
      maxId: 5,
      totalCount: 4,
    });
    assert.deepEqual(resetDetected, {
      nuevas: [],
      changed: false,
      needsFullResync: true,
    });
  });

  it('persists catalogs, stores capabilities, and clears cached state when apiBaseUrl changes', () => {
    resetStoreState();

    const catalogs = {
      analistas: [{ id: 1, nombre: 'David Moro' }],
      tiposFalla: [{ id: 2, descripcion: 'Avería de Red' }],
      equipos: [{ id: 3, descripcion: 'HUB-CARUPANO' }],
    };
    setCatalogs(catalogs);
    assert.deepEqual(store.catalogs, catalogs);
    assert.deepEqual(
      JSON.parse(memoryStorage.getItem(`${STORAGE_KEY}_catalogs`)),
      catalogs
    );

    setCapabilities({ createdAt: true, cierresTable: false });
    assert.deepEqual(store.capabilities, { createdAt: true, cierresTable: false });

    applySyncedRows([
      { dbId: 50, id: 'EV-I-0000050', estado: 'INICIO', timestamp: '2026-12-08T11:00:00-04:00' },
    ]);
    assert.equal(store.rows.length, 1);
    assert.equal(store.lastDbId, 50);

    // Setting equivalent URL preserves state
    setApiBaseUrl('  api  ');
    assert.equal(store.apiBaseUrl, DEFAULT_API_BASE);
    assert.equal(store.rows.length, 1);
    assert.equal(store.lastDbId, 50);

    // Switching URL clears state and persists new base
    setApiBaseUrl(' https://noc.example.com/api ');
    assert.equal(store.apiBaseUrl, 'https://noc.example.com/api');
    assert.equal(
      memoryStorage.getItem(`${STORAGE_KEY}_api_base`),
      'https://noc.example.com/api'
    );
    assert.equal(store.rows.length, 0);
    assert.equal(store.lastDbId, 0);
    assert.equal(store.primera, true);
    assert.equal(store.vistos.size, 0);
    assert.equal(store.propios.size, 0);
    assert.equal(store.pendingKeys.size, 0);

    // Clearing URL resets to DEFAULT_API_BASE and clears state
    applySyncedRows([
      { dbId: 1, id: 'EV-I-0000001', estado: 'INICIO', timestamp: '2026-12-08T11:00:00-04:00' },
    ]);
    setApiBaseUrl('   ');
    assert.equal(store.apiBaseUrl, DEFAULT_API_BASE);
    assert.equal(memoryStorage.getItem(`${STORAGE_KEY}_api_base`), DEFAULT_API_BASE);
    assert.equal(store.rows.length, 0);
    assert.equal(store.lastDbId, 0);
  });

  it('tracks liveMonth and cierres history with deduplication and API base reset', () => {
    resetStoreState();

    assert.equal(store.liveMonth, getLocalMonthKey());
    store.maxGrupos = 16;
    assert.equal(setLiveMonth('2026-11'), '2026-11');
    assert.equal(store.liveMonth, '2026-11');
    assert.equal(store.maxGrupos, 4);

    setCierres([
      { id: 'cierre-1', turno: 'Diurno', fecha: '10/12/2026' },
      { id: 'cierre-2', dbId: 5, turno: 'Nocturno', fecha: '10/12/2026' },
    ]);
    assert.equal(store.cierres.length, 2);

    // Prepend duplicate id replaces existing entry at front
    prependCierre({ id: 'cierre-1', turno: 'Diurno', fecha: '10/12/2026', analista: 'David' });
    assert.equal(store.cierres.length, 2);
    assert.equal(store.cierres[0].analista, 'David');

    // Prepend matching dbId replaces existing entry
    prependCierre({ id: 'cierre-2-updated', dbId: 5, turno: 'Nocturno', fecha: '10/12/2026' });
    assert.equal(store.cierres.length, 2);
    assert.equal(store.cierres[0].id, 'cierre-2-updated');

    // Switching API base clears cierres
    setApiBaseUrl('https://other.example/api');
    assert.deepEqual(store.cierres, []);
  });
});
