import { POLL_INTERVAL_MS } from './config.js';
import { formatTicketText } from './domain/formatters.js';
import { fetchFeed } from './services/api.js';
import { applySyncedRows, pushInboxEntry, store } from './state/store.js';
import { initCierreView, prepareCierre } from './ui/cierreView.js';
import { $, showToast } from './ui/dom.js';
import { initExportView, updateExportSummary } from './ui/exportView.js';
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
} from './ui/registerView.js';
import { initSheetModal, openSheet } from './ui/sheetModal.js';
import {
  initTicketView,
  openTicketFor,
  populateTicketSelect,
  renderAutoInbox,
  showDirectTicket,
} from './ui/ticketView.js';

const PAGE_TITLES = {
  live: 'Centro de reportes',
  new: 'Gestión de reportes',
  ticket: 'Generador de tickets',
  cierre: 'Cierre de jornada',
  export: 'Exportación de datos',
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

function navigateTo(pageName) {
  document.querySelectorAll('.page').forEach((page) => page.classList.remove('on'));
  const target = $(`p${pageName.charAt(0).toUpperCase()}${pageName.slice(1)}`);
  if (target) {
    target.classList.add('on');
  }

  document.querySelectorAll('[data-go]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.go === pageName);
  });

  const titleEl = $('topbarTitle');
  if (titleEl && PAGE_TITLES[pageName]) {
    titleEl.textContent = PAGE_TITLES[pageName];
  }

  if (pageName === 'cierre') {
    prepareCierre();
  } else if (pageName === 'export') {
    updateExportSummary();
  }
  window.scrollTo(0, 0);
}

async function sync(manual = false) {
  try {
    const rawArray = await fetchFeed(store.feedUrl);
    const { nuevas, changed } = applySyncedRows(rawArray);

    setConnectionStatus(true, store.rows.length);

    if (nuevas.length) {
      nuevas.forEach((row) => pushInboxEntry(row.id, formatTicketText(row)));
      const latest = nuevas[nuevas.length - 1];
      showNewEventsBanner(nuevas);
      showToast(`${latest.id} · ticket generado`, 'bell');
      renderAutoInbox();
    }

    if (changed) {
      renderLiveList();
      populateTicketSelect();
      populateOlts(store.rows);
      updateExportSummary();
    }
  } catch {
    setConnectionStatus(false, store.rows.length);
    if (manual) {
      showToast('No se pudo conectar', 'alert-triangle');
    }
  }
}

function initNavigation() {
  document.querySelectorAll('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigateTo(btn.dataset.go);
    });
  });

  $('btnTopNew').addEventListener('click', () => navigateTo('new'));
  $('btnQuickExport').addEventListener('click', () => navigateTo('export'));
}

function bootstrap() {
  updateTopbarDate();
  initNavigation();
  initMultiselect();

  initLiveView({
    onOpenSheet: (corr, initialEstado) => openSheet(corr, initialEstado),
    onOpenTicket: (corr) => {
      if (openTicketFor(corr)) {
        navigateTo('ticket');
        showToast('Ticket listo', 'ticket');
      }
    },
    onGoToTickets: () => navigateTo('ticket'),
  });

  initRegisterView({
    onEventRegistered: (normalizedRecord) => {
      renderLiveList();
      renderAutoInbox();
      populateTicketSelect();
      populateOlts(store.rows);
      updateExportSummary();
      sync(true);
      navigateTo('ticket');
      showDirectTicket(formatTicketText(normalizedRecord));
    },
    onConfigSaved: () => sync(true),
  });

  initTicketView();
  initCierreView();
  initExportView();

  initSheetModal({
    onSaved: () => {
      renderLiveList();
      renderAutoInbox();
      populateTicketSelect();
      populateOlts(store.rows);
      updateExportSummary();
      sync(true);
    },
  });

  renderAutoInbox();
  renderLiveList();
  populateTicketSelect();
  populateOlts(store.rows);
  fillDefaultDateTime();
  handleEstadoChange();

  sync(true);
  setInterval(() => sync(false), POLL_INTERVAL_MS);
}

bootstrap();
