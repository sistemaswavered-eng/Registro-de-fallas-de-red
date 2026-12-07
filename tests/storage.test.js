import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FEED,
  LEGACY_DEFAULT_FEEDS,
  SPREADSHEET_ID,
  STORAGE_KEY,
} from '../js/config.js';
import { migrateDatabaseStorage } from '../js/services/storage.js';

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
