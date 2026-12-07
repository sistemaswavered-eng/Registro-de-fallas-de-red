import { NEW_CARD_HIGHLIGHT_MS } from '../config.js';
import { escapeHtml, formatFriendlyDate, getInitials } from '../domain/formatters.js';
import { computeEventStats, getStatusClass } from '../domain/records.js';
import {
  expandMoreGroups,
  getConsolidated,
  setFilter,
  store,
  toggleCollapsedGroup,
} from '../state/store.js';
import { $ } from './dom.js';
import { renderIcon } from './icons.js';

function getFriendlyStatusLabel(estado) {
  if (estado === 'INICIO') return 'Iniciado';
  if (estado === 'ACTUALIZACION') return 'Actualizado';
  if (estado === 'MONITOREO') return 'Monitoreo';
  if (estado === 'FINALIZACION') return 'Finalizado';
  return estado || '—';
}

function getRowIcon(estado) {
  if (estado === 'FINALIZACION') return 'check-circle';
  if (estado === 'ACTUALIZACION' || estado === 'MONITOREO') return 'activity';
  return 'alert-triangle';
}

function renderTableHeader() {
  return `<div class="report-head">
    <span>Reporte</span>
    <span>Equipo / HUB</span>
    <span>Estado</span>
    <span>Actualizado</span>
    <span>Analista</span>
    <span>Acciones</span>
  </div>`;
}

function renderReportRow(r) {
  const statusClass = getStatusClass(r.estado);
  const isNew = Date.now() - new Date(r.timestamp) < NEW_CARD_HIGHLIGHT_MS;
  const corrAttr = escapeHtml(r.corr);
  const initials = escapeHtml(getInitials(r.analista));
  const friendlyTime = escapeHtml(formatFriendlyDate(r.timestamp));
  const analystTitle = escapeHtml(r.analista || 'Sin analista');

  const finalizeBtn =
    r.estado !== 'FINALIZACION'
      ? `<button type="button" class="btn-action btn-final" data-action="finalize" data-corr="${corrAttr}">${renderIcon('check-circle', 'icon-xs')}Finalizar</button>`
      : '';

  return `<div class="report-row ${isNew ? 'nuevo' : ''}">
    <div class="report-main-cell">
      <div class="report-icon-box ${statusClass}">${renderIcon(getRowIcon(r.estado), 'icon-sm')}</div>
      <div class="report-main-text">
        <div class="report-title-line">
          <span class="ticket-id">${escapeHtml(r.id)}</span>
          <span class="report-title">${escapeHtml(r.tipoFalla)}</span>
          ${r.dup ? '<span class="badge dup">Revisa ID</span>' : ''}
        </div>
        <div class="report-sub">
          <span>Ticket: ${escapeHtml(r.ticket || '—')}</span>
          <span>Usuarios: ${escapeHtml(r.usuarios || 0)}</span>
          <span>T. afectación: ${escapeHtml(r.tiempoAfectacion || '—')}</span>
          <span>${r.n} reg.</span>
        </div>
      </div>
    </div>
    <div class="report-node" title="${escapeHtml(r.olt)}">${escapeHtml(r.olt || '—')}</div>
    <div>
      <span class="status-pill ${statusClass}">
        <span class="status-dot"></span>
        <span>${escapeHtml(getFriendlyStatusLabel(r.estado))}</span>
      </span>
    </div>
    <div class="report-date">${friendlyTime}</div>
    <div>
      <span class="avatar-circle" title="${analystTitle}">${initials}</span>
    </div>
    <div class="row-actions">
      <button type="button" class="btn-action btn-update" data-action="update" data-corr="${corrAttr}">${renderIcon('edit', 'icon-xs')}Actualizar</button>
      ${finalizeBtn}
      <button type="button" class="btn-action btn-ticket" data-action="ticket" data-corr="${corrAttr}">${renderIcon('ticket', 'icon-xs')}Ticket</button>
    </div>
  </div>`;
}

function updateTabCounts(stats) {
  const map = {
    '': stats.total,
    INICIO: stats.inicio,
    ACTUALIZACION: stats.actualizacion,
    MONITOREO: stats.monitoreo,
    FINALIZACION: stats.finalizacion,
  };
  document.querySelectorAll('#chips [data-count-for]').forEach((el) => {
    const key = el.dataset.countFor ?? '';
    el.textContent = String(map[key] ?? 0);
  });
}

function renderKpiCards(stats) {
  const container = $('kpiGrid');
  if (!container) return;

  const cards = [
    {
      filter: '',
      icon: 'clipboard-list',
      dark: false,
      value: stats.active,
      label: 'Eventos activos',
      foot: stats.active
        ? `${stats.active} requieren seguimiento`
        : 'Sin eventos activos',
    },
    {
      filter: 'INICIO',
      icon: 'activity',
      dark: false,
      value: stats.inicio,
      label: 'Iniciados',
      foot: stats.inicio ? 'Pendientes de actualización' : 'Al día',
    },
    {
      filter: 'ACTUALIZACION',
      icon: 'alert-triangle',
      dark: true,
      value: stats.seguimiento,
      label: 'En seguimiento',
      foot: `${stats.actualizacion} actualizados · ${stats.monitoreo} monitoreo`,
    },
    {
      filter: 'FINALIZACION',
      icon: 'check-circle',
      dark: false,
      value: stats.finalizacion,
      label: 'Finalizados',
      foot: `${stats.finalizadosHoy} resuelto(s) hoy`,
    },
  ];

  container.innerHTML = cards
    .map((card) => {
      const isSelected = store.filtro === card.filter;
      return `<button type="button" class="kpi-card ${isSelected ? 'active' : ''}" data-kpi-filter="${escapeHtml(card.filter)}">
        <div class="kpi-top">
          <span class="kpi-icon ${card.dark ? 'kpi-icon--dark' : ''}">${renderIcon(card.icon, 'icon-lg')}</span>
          <span class="kpi-arrow">${renderIcon('chevron-right', 'icon-sm')}</span>
        </div>
        <div class="kpi-value">${card.value}</div>
        <div class="kpi-label">${escapeHtml(card.label)}</div>
        <div class="kpi-foot">${escapeHtml(card.foot)}</div>
      </button>`;
    })
    .join('');
}

function applyFilterSelection(estado) {
  setFilter(estado);
  document.querySelectorAll('#chips .filter-btn').forEach((btn) => {
    btn.classList.toggle('active', (btn.dataset.e || '') === estado);
  });
  renderLiveList();
}

export function renderLiveList() {
  const allConsolidated = getConsolidated();
  const stats = computeEventStats(allConsolidated);
  updateTabCounts(stats);
  renderKpiCards(stats);

  const query = $('q').value.toLowerCase();
  const filtered = allConsolidated.filter(
    (r) =>
      (!store.filtro || r.estado === store.filtro) &&
      (!query || JSON.stringify(r).toLowerCase().includes(query))
  );

  const active = filtered
    .filter((r) => r.estado !== 'FINALIZACION')
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const closed = filtered.filter((r) => r.estado === 'FINALIZACION');

  const subtitle = $('listSubtitle');
  if (subtitle) {
    subtitle.textContent = `${filtered.length} de ${allConsolidated.length} reporte(s) en total`;
  }

  let html = '';

  if (filtered.length) {
    html += renderTableHeader();
  }

  if (active.length) {
    if (closed.length) {
      html += `<div class="report-section-label"><span>Eventos activos</span><span>${active.length}</span></div>`;
    }
    html += active.map(renderReportRow).join('');
  }

  if (closed.length) {
    const groups = {};
    closed.forEach((r) => {
      const dateKey = r.fechaFinal || 'Sin fecha de finalización';
      (groups[dateKey] = groups[dateKey] || []).push(r);
    });
    const dates = Object.keys(groups).sort((a, b) => b.localeCompare(a));

    html += `<div class="report-section-label"><span>Eventos finalizados</span><span>${closed.length}</span></div>`;
    dates.slice(0, store.maxGrupos).forEach((dateKey) => {
      const items = groups[dateKey].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      const collapsed = store.cerradosCol.has(dateKey);
      const safeDate = escapeHtml(dateKey);
      html += `<div class="grp">
        <div class="grp-head" data-action="toggle-group" data-date="${safeDate}">
          <span class="grp-title">${renderIcon('calendar', 'icon-sm')}<span>${safeDate} — ${items.length} evento(s) finalizado(s)</span></span>
          <span class="arr">${renderIcon(collapsed ? 'chevron-right' : 'chevron-down', 'icon-sm')}</span>
        </div>
        <div class="${collapsed ? 'is-hidden' : ''}">${collapsed ? '' : items.map(renderReportRow).join('')}</div>
      </div>`;
    });

    if (dates.length > store.maxGrupos) {
      html += `<div class="panel-more-wrap"><button type="button" class="btn ghost w-full" data-action="more-groups">Ver más fechas (${dates.length - store.maxGrupos})</button></div>`;
    }
  }

  if (!filtered.length) {
    html = '<div class="empty">Sin eventos para mostrar con los filtros actuales.</div>';
  } else {
    html += `<div class="panel-footer"><span>Mostrando <b>${filtered.length}</b> de <b>${allConsolidated.length}</b> reporte(s)</span><span>Actualización automática cada 8 s</span></div>`;
  }

  $('list').innerHTML = html;
}

export function setConnectionStatus(online, rowsCount) {
  const pill = $('live');
  const txt = $('liveTxt');
  if (online) {
    pill.className = 'live-pill';
    txt.textContent = 'EN VIVO';
    $('sub').textContent = `Actualizado ${new Date().toLocaleTimeString('es-VE')} · ${rowsCount} registros`;
  } else {
    pill.className = 'live-pill off';
    txt.textContent = 'SIN CONEXIÓN';
  }
}

export function showNewEventsBanner(nuevas) {
  if (!nuevas.length) return;
  const latest = nuevas[nuevas.length - 1];
  const banner = $('banner');
  banner.className = 'banner show';
  banner.innerHTML = `<span class="banner-inner">${renderIcon('bell', 'icon-sm')}<span><b>${nuevas.length} evento(s) nuevo(s)</b>. Último: <b>${escapeHtml(latest.id)}</b> · ${escapeHtml(latest.tipoFalla)} en ${escapeHtml(latest.olt)}.</span></span><button type="button" class="btn-action btn-ticket" data-action="go-ticket">${renderIcon('ticket', 'icon-sm')}Ver ticket</button>`;
}

export function initLiveView({ onOpenSheet, onOpenTicket, onGoToTickets }) {
  $('q').addEventListener('input', renderLiveList);

  $('chips').addEventListener('click', (event) => {
    const chipBtn = event.target.closest('.filter-btn');
    if (!chipBtn) return;
    applyFilterSelection(chipBtn.dataset.e || '');
  });

  $('kpiGrid').addEventListener('click', (event) => {
    const kpiBtn = event.target.closest('[data-kpi-filter]');
    if (!kpiBtn) return;
    applyFilterSelection(kpiBtn.dataset.kpiFilter || '');
  });

  $('banner').addEventListener('click', (event) => {
    if (event.target.closest('[data-action="go-ticket"]')) {
      onGoToTickets();
    }
  });

  $('list').addEventListener('click', (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;

    const { action, corr, date } = actionEl.dataset;
    if (action === 'update') onOpenSheet(corr, 'ACTUALIZACION');
    else if (action === 'finalize') onOpenSheet(corr, 'FINALIZACION');
    else if (action === 'ticket') onOpenTicket(corr);
    else if (action === 'toggle-group') {
      toggleCollapsedGroup(date);
      renderLiveList();
    } else if (action === 'more-groups') {
      expandMoreGroups();
      renderLiveList();
    }
  });
}
