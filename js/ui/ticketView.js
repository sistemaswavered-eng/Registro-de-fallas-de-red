import { escapeHtml, formatTicketText } from '../domain/formatters.js';
import { getConsolidated, store } from '../state/store.js';
import { $, copyText, openMailto } from './dom.js';
import { renderIcon } from './icons.js';

export function renderTicketPreview() {
  const corr = $('mSel').value;
  const record = getConsolidated().find((x) => x.corr === corr);
  $('mPrev').textContent = record
    ? formatTicketText(record)
    : 'Selecciona un evento para ver el ticket listo para WhatsApp.';
}

export function showDirectTicket(text) {
  $('mSel').value = '';
  $('mPrev').textContent = text;
}

export function openTicketFor(corr) {
  const record = getConsolidated().find((x) => x.corr === corr);
  if (!record) return false;
  store.selCorr = corr;
  $('mSel').value = corr;
  renderTicketPreview();
  return true;
}

export function populateTicketSelect() {
  const select = $('mSel');
  const previous = select.value;
  const ordered = getConsolidated().sort(
    (a, b) => (parseInt(b.corr, 10) || 0) - (parseInt(a.corr, 10) || 0)
  );

  select.innerHTML =
    '<option value="">— Elegir evento —</option>' +
    ordered
      .map(
        (r) =>
          `<option value="${escapeHtml(r.corr)}">${escapeHtml(r.id)} · ${escapeHtml(r.tipoFalla)}</option>`
      )
      .join('');

  select.value = previous;
}

export function renderAutoInbox() {
  const container = $('autoList');
  if (!store.bandeja.length) {
    container.innerHTML = '<div class="empty">Aún no hay tickets automáticos.</div>';
    return;
  }

  container.innerHTML = store.bandeja
    .slice(0, 5)
    .map(
      (item, idx) =>
        `<div class="mini">
          <div class="m1">${escapeHtml(new Date(item.ts).toLocaleString('es-VE'))}</div>
          <div class="m2">${escapeHtml(item.texto).slice(0, 240)}…</div>
          <button type="button" class="btn-action btn-ticket mt-sm" data-copy-auto="${idx}">${renderIcon('copy', 'icon-sm')}Copiar</button>
        </div>`
    )
    .join('');
}

export function initTicketView() {
  $('mSel').addEventListener('change', renderTicketPreview);

  $('btnCopyTicket').addEventListener('click', () => {
    copyText($('mPrev').textContent);
  });

  $('btnMailTicket').addEventListener('click', () => {
    const selected = $('mSel').selectedOptions[0];
    const label = selected && selected.value ? selected.textContent : 'Evento';
    openMailto(`REPORTE NOC · ${label}`, $('mPrev').textContent);
  });

  $('autoList').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-copy-auto]');
    if (!btn) return;
    const index = parseInt(btn.dataset.copyAuto, 10);
    const entry = store.bandeja[index];
    if (entry) {
      copyText(entry.texto);
    }
  });
}
