import { escapeHtml, formatCierreReport } from '../domain/formatters.js';
import { sendEventPayload } from '../services/api.js';
import { getConsolidated, store } from '../state/store.js';
import { $, copyText, openMailto, showToast } from './dom.js';

export function renderCierrePreview() {
  const selectedIds = new Set(
    Array.from(document.querySelectorAll('#cList input:checked')).map((el) => el.value)
  );
  const selectedEvents = getConsolidated().filter((r) => selectedIds.has(r.corr));

  $('cPrev').textContent = formatCierreReport({
    turno: $('cTurno').value,
    fecha: $('cFecha').value,
    hora: $('cHora').value,
    proveedor: $('cProv').value,
    antenas: $('cAnt').value,
    adicional: $('cAdd').value,
    eventos: selectedEvents,
  });
}

export function prepareCierre() {
  const now = new Date();
  $('cFecha').value = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  $('cHora').value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  $('cAna').value = $('nAna').value || '';

  const active = getConsolidated().filter((r) => r.estado !== 'FINALIZACION');
  $('cList').innerHTML = active.length
    ? active
        .map(
          (r) =>
            `<label class="ev-item"><input type="checkbox" value="${escapeHtml(r.corr)}" checked><span><b>${escapeHtml(r.id)}</b> · ${escapeHtml(r.estado)} · ${escapeHtml(r.tipoFalla)} en ${escapeHtml(r.olt)}</span></label>`
        )
        .join('')
    : '<div class="empty">No hay eventos activos pendientes por finalizar.</div>';

  renderCierrePreview();
}

export function initCierreView() {
  ['cTurno', 'cFecha', 'cHora', 'cAna', 'cProv', 'cAnt', 'cAdd'].forEach((id) => {
    const el = $(id);
    el.addEventListener('input', renderCierrePreview);
    el.addEventListener('change', renderCierrePreview);
  });

  $('cList').addEventListener('change', (event) => {
    if (event.target.matches('input[type="checkbox"]')) {
      renderCierrePreview();
    }
  });

  $('btnGuardarCierre').addEventListener('click', async () => {
    renderCierrePreview();
    await sendEventPayload(store.feedUrl, {
      action: 'cierre_jornada',
      archivoDestino: 'Reportes_de_cierre_de_jornadas',
      turno: $('cTurno').value,
      fecha: $('cFecha').value,
      hora: $('cHora').value,
      analista: $('cAna').value,
      mensajeCompleto: $('cPrev').textContent,
    });
    showToast('Reporte de cierre guardado en Drive', 'cloud-check');
  });

  $('btnCopiarCierre').addEventListener('click', () => {
    copyText($('cPrev').textContent);
  });

  $('btnCorreoCierre').addEventListener('click', () => {
    openMailto('REPORTE DE CIERRE DE JORNADA', $('cPrev').textContent);
  });
}
