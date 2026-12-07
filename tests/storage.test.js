import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FEED,
  LEGACY_DEFAULT_FEEDS,
  SPREADSHEET_ID,
  STORAGE_KEY,
} from '../js/config.js';
import { loadTheme, migrateDatabaseStorage, saveTheme } from '../js/services/storage.js';

function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, val) => data.set(key, String(val)),
  };
}

describe('database storage migration', () => {
  it('migrates legacy default feed to the new spreadsheet feed and clears stale cached rows', () => {
    const mockStorage = createMemoryStorage({
      [`${STORAGE_KEY}_feed`]: LEGACY_DEFAULT_FEEDS[0],
      [`${STORAGE_KEY}_rows`]: '[{"id":"EV-I-0000001"}]',
    });

    const migrated = migrateDatabaseStorage(mockStorage);
    assert.equal(migrated, true);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_feed`), DEFAULT_FEED);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_rows`), '[]');
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_db_id`), SPREADSHEET_ID);
  });

  it('is idempotent once db_id matches SPREADSHEET_ID', () => {
    const mockStorage = createMemoryStorage({
      [`${STORAGE_KEY}_feed`]: DEFAULT_FEED,
      [`${STORAGE_KEY}_rows`]: '[{"id":"EV-I-0000137"}]',
      [`${STORAGE_KEY}_db_id`]: SPREADSHEET_ID,
    });

    const migratedAgain = migrateDatabaseStorage(mockStorage);
    assert.equal(migratedAgain, false);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_rows`), '[{"id":"EV-I-0000137"}]');
  });

  it('preserves a custom non-legacy feed URL while recording db_id', () => {
    const customUrl = 'https://script.google.com/macros/s/CUSTOM_DEPLOYMENT/exec';
    const mockStorage = createMemoryStorage({
      [`${STORAGE_KEY}_feed`]: customUrl,
      [`${STORAGE_KEY}_rows`]: '[{"id":"EV-I-0000999"}]',
    });

    const migrated = migrateDatabaseStorage(mockStorage);
    assert.equal(migrated, true);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_feed`), customUrl);
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_rows`), '[{"id":"EV-I-0000999"}]');
    assert.equal(mockStorage.getItem(`${STORAGE_KEY}_db_id`), SPREADSHEET_ID);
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
