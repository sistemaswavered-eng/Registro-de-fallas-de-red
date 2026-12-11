import { POLL_INTERVAL_MS } from './config.js';
import { formatTicketText } from './domain/formatters.js';
import { fetchCatalogs, fetchRegistros } from './services/api.js';
import {
  applyIncrementalRows,
  applySyncedRows,
  pushInboxEntry,
  setCatalogs,
  store,
} from './state/store.js';
import { initCierreView, prepareCierre, refreshCierreEvents } from './ui/cierreView.js';
import { $, showToast } from './ui/dom.js';
import { initExportView, updateExportSummary } from './ui/exportView.js';
import {
  initGestionView,
  prepareGestionNewPage,
  renderGestionView,
} from './ui/gestionView.js';
import {
  initLiveView,
  renderLiveList,
  setConnectionStatus,
  showNewEventsBanner,
} from './ui/liveView.js';
import { initMultiselect, populateOlts } from './ui/multiselect.js';
import {
  fillDefaultDateTime,
  handleEstadoChange,
  initRegisterView,
  populateCatalogSelects,
} from './ui/registerView.js';
import { initSheetModal, openSheet } from './ui/sheetModal.js';
import { initTheme } from './ui/theme.js';
import {
  initTicketView,
  openTicketFor,
  renderTicketTable,
  showDirectTicket,
} from './ui/ticketView.js';

const PAGE_TITLES = {
  live: 'Centro de reportes',
  new: 'Gestión de reportes',
  ticket: 'Tickets',
  cierre: 'Cierre de jornada',
  export: 'Exportación de datos',
  gestion: 'Gestión de catálogos',
  gestionNew: 'Agregar elemento',
};

function updateTopbarDate() {
  const dateEl = $('topbarDate');
  if (!dateEl) return;
  const formatted = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  dateEl.textContent = formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function setMobileMenuOpen(isOpen) {
  const sidebar = $('sidebar');
  const backdrop = $('sidebarBackdrop');
  const toggleBtn = $('btnMenuToggle');
  if (!sidebar || !backdrop || !toggleBtn) return;

  sidebar.classList.toggle('open', isOpen);
  backdrop.classList.toggle('show', isOpen);
  document.body.classList.toggle('menu-open', isOpen);
  toggleBtn.setAttribute('aria-expanded', String(isOpen));
}

function closeMobileMenu() {
  setMobileMenuOpen(false);
}

function navigateTo(pageName) {
  document.querySelectorAll('.page').forEach((page) => page.classList.remove('on'));
  const target = $(`p${pageName.charAt(0).toUpperCase()}${pageName.slice(1)}`);
  if (target) {
    target.classList.add('on');
  }

  const navKey = pageName === 'gestionNew' ? 'gestion' : pageName;
  document.querySelectorAll('[data-go]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.go === navKey);
  });

  const titleEl = $('topbarTitle');
  if (titleEl && PAGE_TITLES[pageName]) {
    titleEl.textContent = PAGE_TITLES[pageName];
  }

  if (pageName === 'cierre') {
    prepareCierre();
  } else if (pageName === 'export') {
    updateExportSummary();
  } else if (pageName === 'gestion') {
    renderGestionView();
    loadCatalogsFromApi();
  } else if (pageName === 'gestionNew') {
    prepareGestionNewPage();
  }
  closeMobileMenu();
  window.scrollTo(0, 0);
}

let isSyncing = false;
let pendingFullSync = false;
let pollTimerId = null;

function hasCatalogData(catalogs) {
  return Boolean(
    catalogs?.analistas?.length ||
      catalogs?.tiposFalla?.length ||
      catalogs?.equipos?.length
  );
}

function refreshAllViews() {
  renderLiveList();
  renderTicketTable();
  populateOlts(store.rows, store.catalogs.equipos);
  updateExportSummary();
  if ($('pCierre')?.classList.contains('on')) {
    refreshCierreEvents();
  }
}

/**
 * Loads dynamic catalogs from GET /catalogs and hydrates selects and OLT groups,
 * falling back to cached store catalogs when offline.
 */
export async function loadCatalogsFromApi() {
  const requestApiBase = store.apiBaseUrl;
  try {
    const catalogs = await fetchCatalogs(requestApiBase);
    if (store.apiBaseUrl !== requestApiBase) return;
    setCatalogs(catalogs);
    populateCatalogSelects(store.catalogs, { allowEmpty: true });
    populateOlts(store.rows, store.catalogs.equipos);
    renderGestionView();
  } catch {
    if (hasCatalogData(store.catalogs)) {
      populateCatalogSelects(store.catalogs);
      populateOlts(store.rows, store.catalogs.equipos);
      renderGestionView();
    }
  }
}

/**
 * Synchronizes event rows with the MySQL REST API using incremental since_id polling
 * or a full reload when requested or when reconciliation is required.
 */
export async function sync(full = false, { manual = full } = {}) {
  if (isSyncing) {
    if (full) {
      pendingFullSync = true;
    }
    return;
  }

  isSyncing = true;
  const requestApiBase = store.apiBaseUrl;

  try {
    let syncResult;
    if (full || store.lastDbId === 0) {
      const res = await fetchRegistros(requestApiBase);
      if (store.apiBaseUrl !== requestApiBase) return;
      syncResult = applySyncedRows(res.data);
      store.lastDbId = Math.max(store.lastDbId, Number(res.maxId) || 0);
    } else {
      const res = await fetchRegistros(requestApiBase, { sinceId: store.lastDbId });
      if (store.apiBaseUrl !== requestApiBase) return;
      const incremental = applyIncrementalRows(res);
      if (incremental.needsFullResync) {
        const fullRes = await fetchRegistros(requestApiBase);
        if (store.apiBaseUrl !== requestApiBase) return;
        syncResult = applySyncedRows(fullRes.data);
        store.lastDbId = Math.max(store.lastDbId, Number(fullRes.maxId) || 0);
      } else {
        syncResult = incremental;
      }
    }

    const { nuevas, changed } = syncResult;
    setConnectionStatus(true, store.rows.length);

    if (nuevas.length) {
      nuevas.forEach((row) => pushInboxEntry(row.id, formatTicketText(row)));
      const latest = nuevas[nuevas.length - 1];
      showNewEventsBanner(nuevas);
      showToast(`${latest.id} · ticket generado`, 'bell');
    }

    if (changed) {
      refreshAllViews();
    }
  } catch {
    setConnectionStatus(false, store.rows.length);
    if (manual) {
      showToast('No se pudo conectar', 'alert-triangle');
    }
  } finally {
    isSyncing = false;
    if (pendingFullSync) {
      pendingFullSync = false;
      sync(true);
    }
  }
}

function initNavigation() {
  document.querySelectorAll('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigateTo(btn.dataset.go);
    });
  });

  $('btnTopNew')?.addEventListener('click', () => navigateTo('new'));
  $('btnQuickExport')?.addEventListener('click', () => navigateTo('export'));

  $('btnMenuToggle')?.addEventListener('click', () => {
    const isOpen = $('sidebar').classList.contains('open');
    setMobileMenuOpen(!isOpen);
  });
  $('btnSidebarClose')?.addEventListener('click', closeMobileMenu);
  $('sidebarBackdrop')?.addEventListener('click', closeMobileMenu);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && $('sidebar').classList.contains('open')) {
      closeMobileMenu();
    }
  });

  window.matchMedia('(min-width: 901px)').addEventListener('change', (event) => {
    if (event.matches) {
      closeMobileMenu();
    }
  });
}

export function bootstrap() {
  initTheme();
  updateTopbarDate();
  initNavigation();
  initMultiselect();

  initLiveView({
    onOpenSheet: (corr, initialEstado) => openSheet(corr, initialEstado),
    onOpenTicket: (corr) => {
      openTicketFor(corr);
    },
    onGoToTickets: () => navigateTo('ticket'),
  });

  initRegisterView({
    onEventRegistered: (normalizedRecord) => {
      refreshAllViews();
      sync(false);
      showDirectTicket(formatTicketText(normalizedRecord), normalizedRecord);
    },
    onConfigSaved: () => {
      refreshAllViews();
      loadCatalogsFromApi();
      sync(true);
    },
  });

  initTicketView();
  initCierreView();
  initExportView();
  initGestionView({
    onCatalogMutated: async ({ shouldResyncRows = false } = {}) => {
      await loadCatalogsFromApi();
      if (shouldResyncRows) {
        await sync(true, { manual: false });
      }
    },
    onOpenAddPage: () => navigateTo('gestionNew'),
    onCloseAddPage: () => navigateTo('gestion'),
  });

  initSheetModal({
    onSaved: (savedRecord) => {
      refreshAllViews();
      sync(false);
      if (savedRecord) {
        showDirectTicket(formatTicketText(savedRecord), savedRecord);
      }
    },
    onConflict: () => {
      sync(true);
    },
  });

  populateCatalogSelects(store.catalogs);
  refreshAllViews();
  fillDefaultDateTime();
  handleEstadoChange();

  loadCatalogsFromApi();
  sync(true);
  if (pollTimerId !== null) {
    clearInterval(pollTimerId);
  }
  pollTimerId = setInterval(() => sync(false), POLL_INTERVAL_MS);
}

if (typeof document !== 'undefined') {
  bootstrap();
}
