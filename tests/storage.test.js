import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DB_SCHEMA_ID,
  DEFAULT_API_BASE,
  STORAGE_KEY,
} from '../js/config.js';
import {
  loadApiBaseUrl,
  loadCatalogs,
  loadCierresHistory,
  loadTheme,
  migrateDatabaseStorage,
  saveApiBaseUrl,
  saveCatalogs,
  saveCierresHistory,
  saveTheme,
} from '../js/services/storage.js';

function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, val) => data.set(key, String(val)),
    removeItem: (key) => data.delete(key),
  };
}

describe('database storage migration', () => {
  it('removes legacy spreadsheet keys, clears stale cached rows, and sets DB_SCHEMA_ID', () => {
    const mockStorage = createMemoryStorage({
      [`${STORAGE_KEY}_feed`]: 'https://script.google.com/macros/s/LEGACY/exec',
      [`${STORAGE_KEY}_atomic`]: 'https://script.google.com/macros/s/ATOMIC/exec',
      [`${STORAGE_KEY}_rows`]: '[{"id":"EV-I-0000001"}]',
    });

    const migrated = migrateDatabaseStorage(mockStorage);
    assert.equal(migrated, true);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_feed`), null);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_atomic`), null);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_rows`), '[]');
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_db_id`), DB_SCHEMA_ID);
  });

  it('is idempotent once db_id matches DB_SCHEMA_ID', () => {
    const mockStorage = createMemoryStorage({
      [`${STORAGE_KEY}_api_base`]: 'https://noc.example.com/api',
      [`${STORAGE_KEY}_rows`]: '[{"id":"EV-I-0000137"}]',
      [`${STORAGE_KEY}_db_id`]: DB_SCHEMA_ID,
    });

    const migratedAgain = migrateDatabaseStorage(mockStorage);
    assert.equal(migratedAgain, false);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_rows`), '[{"id":"EV-I-0000137"}]');
    assert.equal(
      mockStorage.getItem(`${STORAGE_KEY}_api_base`),
      'https://noc.example.com/api'
    );
  });

  it('preserves existing custom api_base and tolerates storage mocks without removeItem', () => {
    const data = new Map([
      [`${STORAGE_KEY}_feed`, 'https://script.google.com/macros/s/OLD/exec'],
      [`${STORAGE_KEY}_atomic`, 'https://script.google.com/macros/s/OLD_ATOMIC/exec'],
      [`${STORAGE_KEY}_api_base`, 'https://api.custom.dev/noc'],
      [`${STORAGE_KEY}_rows`, '[{"id":"EV-I-0000999"}]'],
    ]);
    const minimalStorage = {
      getItem: (key) => (data.has(key) ? data.get(key) : null),
      setItem: (key, val) => data.set(key, String(val)),
    };

    const migrated = migrateDatabaseStorage(minimalStorage);
    assert.equal(migrated, true);
    assert.equal(minimalStorage.getItem(`${STORAGE_KEY}_feed`), '');
    assert.equal(minimalStorage.getItem(`${STORAGE_KEY}_atomic`), '');
    assert.equal(minimalStorage.getItem(`${STORAGE_KEY}_rows`), '[]');
    assert.equal(
      minimalStorage.getItem(`${STORAGE_KEY}_api_base`),
      'https://api.custom.dev/noc'
    );
    assert.equal(minimalStorage.getItem(`${STORAGE_KEY}_db_id`), DB_SCHEMA_ID);
  });
});

describe('api base URL storage', () => {
  it('defaults to DEFAULT_API_BASE when unset, empty, or storage throws', () => {
    assert.equal(loadApiBaseUrl(createMemoryStorage()), DEFAULT_API_BASE);
    assert.equal(
      loadApiBaseUrl(createMemoryStorage({ [`${STORAGE_KEY}_api_base`]: '   ' })),
      DEFAULT_API_BASE
    );
    assert.equal(
      loadApiBaseUrl({
        getItem() {
          throw new Error('SecurityError');
        },
      }),
      DEFAULT_API_BASE
    );
  });

  it('saves and loads a trimmed custom api_base and falls back to default when cleared', () => {
    const mockStorage = createMemoryStorage();
    saveApiBaseUrl('  https://noc.example.com/api  ', mockStorage);
    assert.equal(loadApiBaseUrl(mockStorage), 'https://noc.example.com/api');

    saveApiBaseUrl('   ', mockStorage);
    assert.equal(loadApiBaseUrl(mockStorage), DEFAULT_API_BASE);
  });
});

describe('catalogs storage', () => {
  it('returns empty default catalog arrays when unset or malformed', () => {
    assert.deepEqual(loadCatalogs(createMemoryStorage()), {
      analistas: [],
      tiposFalla: [],
      equipos: [],
    });
    assert.deepEqual(
      loadCatalogs(createMemoryStorage({ [`${STORAGE_KEY}_catalogs`]: '{bad-json' })),
      {
        analistas: [],
        tiposFalla: [],
        equipos: [],
      }
    );
    assert.deepEqual(
      loadCatalogs(
        createMemoryStorage({
          [`${STORAGE_KEY}_catalogs`]: JSON.stringify({ analistas: ['Ana'], tiposFalla: null }),
        })
      ),
      {
        analistas: ['Ana'],
        tiposFalla: [],
        equipos: [],
      }
    );
  });

  it('saves and loads normalized catalogs structure', () => {
    const mockStorage = createMemoryStorage();
    const catalogs = {
      analistas: [{ id: 1, nombre: 'Jose' }],
      tiposFalla: [{ id: 2, descripcion: 'CORTE DE FIBRA' }],
      equipos: [{ id: 3, descripcion: 'HUB-CARUPANO' }],
    };

    saveCatalogs(catalogs, mockStorage);
    assert.deepEqual(loadCatalogs(mockStorage), catalogs);
  });
});

describe('theme storage', () => {
  it('loads valid dark or light theme from storage', () => {
    const darkStorage = createMemoryStorage({ [`${STORAGE_KEY}_theme`]: 'dark' });
    const lightStorage = createMemoryStorage({ [`${STORAGE_KEY}_theme`]: 'light' });

    assert.equal(loadTheme(darkStorage), 'dark');
    assert.equal(loadTheme(lightStorage), 'light');
  });

  it('returns null when theme is missing, empty, invalid, or storage throws', () => {
    assert.equal(loadTheme(createMemoryStorage()), null);
    assert.equal(loadTheme(createMemoryStorage({ [`${STORAGE_KEY}_theme`]: '' })), null);
    assert.equal(loadTheme(createMemoryStorage({ [`${STORAGE_KEY}_theme`]: 'sepia' })), null);

    const brokenStorage = {
      getItem() {
        throw new Error('SecurityError');
      },
    };
    assert.equal(loadTheme(brokenStorage), null);
  });

  it('saves valid theme and rejects invalid values or failing storage', () => {
    const mockStorage = createMemoryStorage();
    assert.equal(saveTheme('dark', mockStorage), true);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_theme`), 'dark');

    assert.equal(saveTheme('light', mockStorage), true);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_theme`), 'light');

    assert.equal(saveTheme('invalid', mockStorage), false);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_theme`), 'light');

    const brokenStorage = {
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };
    assert.equal(saveTheme('dark', brokenStorage), false);
  });
});

describe('cierres history storage', () => {
  it('returns empty array when unset, malformed, or non-array', () => {
    assert.deepEqual(loadCierresHistory(createMemoryStorage()), []);
    assert.deepEqual(
      loadCierresHistory(createMemoryStorage({ [`${STORAGE_KEY}_cierres`]: '{bad' })),
      []
    );
    assert.deepEqual(
      loadCierresHistory(createMemoryStorage({ [`${STORAGE_KEY}_cierres`]: '{"a":1}' })),
      []
    );
  });

  it('persists and loads structured cierres history array', () => {
    const mockStorage = createMemoryStorage();
    const items = [
      { id: 'cierre-1', turno: 'Diurno', fecha: '11/12/2026', fechaIso: '2026-12-11' },
    ];
    saveCierresHistory(items, mockStorage);
    assert.deepEqual(loadCierresHistory(mockStorage), items);
  });
});
