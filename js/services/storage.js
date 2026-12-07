import {
  DEFAULT_FEED,
  LEGACY_DEFAULT_FEEDS,
  SPREADSHEET_ID,
  STORAGE_KEY,
} from '../config.js';

const KEYS = {
  feed: `${STORAGE_KEY}_feed`,
  atomic: `${STORAGE_KEY}_atomic`,
  rows: `${STORAGE_KEY}_rows`,
  inbox: `${STORAGE_KEY}_bandeja`,
  collapsed: `${STORAGE_KEY}_col`,
  dbId: `${STORAGE_KEY}_db_id`,
  theme: `${STORAGE_KEY}_theme`,
};

/**
 * Migrates cached feed URL and clears stale rows once when switching to a new default Spreadsheet.
 */
export function migrateDatabaseStorage(storage = globalThis.localStorage) {
  try {
    if (!storage) return false;
    if (storage.getItem(KEYS.dbId) === SPREADSHEET_ID) {
      return false;
    }
    const currentFeed = storage.getItem(KEYS.feed) || '';
    if (!currentFeed || LEGACY_DEFAULT_FEEDS.includes(currentFeed)) {
      storage.setItem(KEYS.feed, DEFAULT_FEED);
      storage.setItem(KEYS.rows, '[]');
    }
    storage.setItem(KEYS.dbId, SPREADSHEET_ID);
    return true;
  } catch {
    return false;
  }
}

function readString(key, fallback = '') {
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

function writeString(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadFeedUrl() {
  return readString(KEYS.feed, DEFAULT_FEED) || DEFAULT_FEED;
}

export function saveFeedUrl(url) {
  writeString(KEYS.feed, url);
}

export function loadAtomicUrl() {
  return readString(KEYS.atomic, '');
}

export function saveAtomicUrl(url) {
  writeString(KEYS.atomic, url);
}

export function loadRows() {
  const parsed = readJson(KEYS.rows, []);
  return Array.isArray(parsed) ? parsed : [];
}

export function saveRows(rows) {
  writeJson(KEYS.rows, rows);
}

export function loadInbox() {
  const parsed = readJson(KEYS.inbox, []);
  return Array.isArray(parsed) ? parsed : [];
}

export function saveInbox(items) {
  writeJson(KEYS.inbox, items);
}

export function loadCollapsedGroups() {
  const parsed = readJson(KEYS.collapsed, []);
  return Array.isArray(parsed) ? parsed : [];
}

export function saveCollapsedGroups(groups) {
  writeJson(KEYS.collapsed, groups);
}

/**
 * Loads the persisted theme ('dark' | 'light') or null if unset/invalid.
 */
export function loadTheme(storage = globalThis.localStorage) {
  try {
    if (!storage) return null;
    const val = storage.getItem(KEYS.theme);
    return val === 'dark' || val === 'light' ? val : null;
  } catch {
    return null;
  }
}

/**
 * Persists a valid theme ('dark' | 'light') to storage.
 */
export function saveTheme(theme, storage = globalThis.localStorage) {
  if ((theme !== 'dark' && theme !== 'light') || !storage) {
    return false;
  }
  try {
    storage.setItem(KEYS.theme, theme);
    return true;
  } catch {
    return false;
  }
}
