import {
  DB_SCHEMA_ID,
  DEFAULT_API_BASE,
  STORAGE_KEY,
} from '../config.js';

const KEYS = {
  apiBase: `${STORAGE_KEY}_api_base`,
  catalogs: `${STORAGE_KEY}_catalogs`,
  rows: `${STORAGE_KEY}_rows`,
  inbox: `${STORAGE_KEY}_bandeja`,
  cierres: `${STORAGE_KEY}_cierres`,
  collapsed: `${STORAGE_KEY}_col`,
  dbId: `${STORAGE_KEY}_db_id`,
  theme: `${STORAGE_KEY}_theme`,
  legacyFeed: `${STORAGE_KEY}_feed`,
  legacyAtomic: `${STORAGE_KEY}_atomic`,
};

const MAX_LOCAL_CIERRES = 200;

const EMPTY_CATALOGS = Object.freeze({
  analistas: [],
  tiposFalla: [],
  equipos: [],
});

function removeLegacyKey(storage, key) {
  if (typeof storage.removeItem === 'function') {
    storage.removeItem(key);
    return;
  }
  if (storage.getItem(key) !== null) {
    storage.setItem(key, '');
  }
}

/**
 * Migrates cached browser storage from legacy Spreadsheet/Apps Script keys to the MySQL REST API schema.
 */
export function migrateDatabaseStorage(storage = globalThis.localStorage) {
  try {
    if (!storage) return false;
    if (storage.getItem(KEYS.dbId) === DB_SCHEMA_ID) {
      return false;
    }

    removeLegacyKey(storage, KEYS.legacyFeed);
    removeLegacyKey(storage, KEYS.legacyAtomic);
    storage.setItem(KEYS.rows, '[]');
    storage.setItem(KEYS.dbId, DB_SCHEMA_ID);
    return true;
  } catch {
    return false;
  }
}

function readString(key, fallback = '', storage = globalThis.localStorage) {
  try {
    if (!storage) return fallback;
    const val = storage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

function writeString(key, value, storage = globalThis.localStorage) {
  try {
    if (!storage) return;
    storage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function readJson(key, fallback, storage = globalThis.localStorage) {
  try {
    if (!storage) return fallback;
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value, storage = globalThis.localStorage) {
  try {
    if (!storage) return;
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function normalizeCatalogs(catalogs) {
  if (!catalogs || typeof catalogs !== 'object') {
    return { analistas: [], tiposFalla: [], equipos: [] };
  }
  return {
    analistas: Array.isArray(catalogs.analistas) ? catalogs.analistas : [],
    tiposFalla: Array.isArray(catalogs.tiposFalla) ? catalogs.tiposFalla : [],
    equipos: Array.isArray(catalogs.equipos) ? catalogs.equipos : [],
  };
}

/**
 * Loads the configured REST API base URL or falls back to DEFAULT_API_BASE ('api').
 */
export function loadApiBaseUrl(storage = globalThis.localStorage) {
  const raw = readString(KEYS.apiBase, DEFAULT_API_BASE, storage);
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  return trimmed || DEFAULT_API_BASE;
}

/**
 * Persists a custom REST API base URL (or resets to DEFAULT_API_BASE when empty).
 */
export function saveApiBaseUrl(url, storage = globalThis.localStorage) {
  const normalized = typeof url === 'string' ? url.trim() : '';
  writeString(KEYS.apiBase, normalized || DEFAULT_API_BASE, storage);
}

/**
 * Loads cached catalog lists ({ analistas, tiposFalla, equipos }) with safe empty defaults.
 */
export function loadCatalogs(storage = globalThis.localStorage) {
  const parsed = readJson(KEYS.catalogs, EMPTY_CATALOGS, storage);
  return normalizeCatalogs(parsed);
}

/**
 * Persists normalized catalog lists ({ analistas, tiposFalla, equipos }).
 */
export function saveCatalogs(catalogs, storage = globalThis.localStorage) {
  writeJson(KEYS.catalogs, normalizeCatalogs(catalogs), storage);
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

/**
 * Loads cached shift-closing (cierre de jornada) JSON entries from localStorage.
 */
export function loadCierresHistory(storage = globalThis.localStorage) {
  const parsed = readJson(KEYS.cierres, [], storage);
  return Array.isArray(parsed) ? parsed : [];
}

/**
 * Persists shift-closing (cierre de jornada) JSON entries to localStorage (capped to MAX_LOCAL_CIERRES).
 */
export function saveCierresHistory(items, storage = globalThis.localStorage) {
  const list = Array.isArray(items) ? items.slice(0, MAX_LOCAL_CIERRES) : [];
  writeJson(KEYS.cierres, list, storage);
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
