import {
  CLOSED_GROUPS_STEP,
  DEFAULT_FEED,
  INITIAL_CLOSED_GROUPS,
  MAX_INBOX_ITEMS,
} from '../config.js';
import {
  buildSignature,
  consolidateEvents,
  getLocalDateKey,
  isDateGroupExpanded,
  normalizeRecord,
  reconcileSyncedRows,
  recordKey,
} from '../domain/records.js';
import {
  loadAtomicUrl,
  loadFeedUrl,
  loadInbox,
  loadRows,
  migrateDatabaseStorage,
  saveAtomicUrl,
  saveFeedUrl,
  saveInbox,
  saveRows,
} from '../services/storage.js';

migrateDatabaseStorage();
const initialRows = loadRows().map(normalizeRecord);
const vistos = new Set(initialRows.map(recordKey));

export const store = {
  feedUrl: loadFeedUrl(),
  atomicUrl: loadAtomicUrl(),
  rows: initialRows,
  vistos,
  propios: new Set(),
  pendingKeys: new Set(),
  bandeja: loadInbox(),
  primera: initialRows.length === 0,
  filtro: '',
  selCorr: null,
  editCorr: null,
  openClosedGroups: new Set(),
  closedTodayGroups: new Set(),
  lastSig: buildSignature(initialRows),
  maxGrupos: INITIAL_CLOSED_GROUPS,
};

export function getConsolidated() {
  return consolidateEvents(store.rows);
}

export function applySyncedRows(rawArray) {
  const incoming = rawArray.map(normalizeRecord);
  const prevKeySeq = store.rows.map(recordKey).join(',');
  const { rows: reconciled, remainingPendingKeys } = reconcileSyncedRows(
    store.rows,
    incoming,
    { pendingKeys: store.pendingKeys }
  );
  store.rows = reconciled;
  store.pendingKeys = remainingPendingKeys;

  const nuevas = [];
  store.rows.forEach((row) => {
    const key = recordKey(row);
    if (!store.vistos.has(key)) {
      store.vistos.add(key);
      if (!store.primera && !store.propios.has(key)) {
        nuevas.push(row);
      }
    }
  });
  store.primera = false;

  const sig = buildSignature(store.rows);
  const nextKeySeq = store.rows.map(recordKey).join(',');
  const changed = sig !== store.lastSig || nextKeySeq !== prevKeySeq;
  if (changed) {
    store.lastSig = sig;
    saveRows(store.rows);
  }

  return { nuevas, changed };
}

export function markOwnRecord(record) {
  store.propios.add(recordKey(record));
}

export function addLocalRecord(record) {
  const normalized = normalizeRecord(record);
  const key = recordKey(normalized);
  store.rows.push(normalized);
  store.vistos.add(key);
  store.pendingKeys.add(key);
  store.lastSig = buildSignature(store.rows);
  saveRows(store.rows);
  return normalized;
}

export function pushInboxEntry(id, texto) {
  store.bandeja.unshift({ id, texto, ts: Date.now() });
  store.bandeja = store.bandeja.slice(0, MAX_INBOX_ITEMS);
  saveInbox(store.bandeja);
}

export function isDateGroupOpen(dateKey, today = getLocalDateKey()) {
  return isDateGroupExpanded(dateKey, {
    today,
    openDates: store.openClosedGroups,
    closedDates: store.closedTodayGroups,
  });
}

export function toggleDateGroup(dateKey, today = getLocalDateKey()) {
  const targetSet =
    dateKey === today ? store.closedTodayGroups : store.openClosedGroups;
  if (targetSet.has(dateKey)) {
    targetSet.delete(dateKey);
  } else {
    targetSet.add(dateKey);
  }
}

export function expandMoreGroups() {
  store.maxGrupos += CLOSED_GROUPS_STEP;
}

export function setFilter(estado) {
  store.filtro = estado;
}

export function setConfig(feedUrl, atomicUrl) {
  const nextFeedUrl = (feedUrl || '').trim() || DEFAULT_FEED;
  if (nextFeedUrl !== store.feedUrl) {
    store.rows = [];
    store.vistos = new Set();
    store.propios = new Set();
    store.pendingKeys = new Set();
    store.primera = true;
    store.lastSig = buildSignature([]);
    saveRows([]);
  }
  store.feedUrl = nextFeedUrl;
  store.atomicUrl = (atomicUrl || '').trim();
  saveFeedUrl(store.feedUrl);
  saveAtomicUrl(store.atomicUrl);
}
