import { formatTicketText } from '../domain/formatters.js';
import { normalizeSearchText } from '../domain/olt.js';
import {
  buildActionDate,
  calculateElapsedSinceStart,
  formatEventId,
  getLocalDateKey,
  isActionBeforeStart,
  normalizeTimeString,
} from '../domain/records.js';
import { sendEventPayload } from '../services/api.js';
import {
  addLocalRecord,
  getConsolidated,
  markOwnRecord,
  pushInboxEntry,
  store,
} from '../state/store.js';
import { $, showToast } from './dom.js';

function setAnalystSelectValue(selectEl, preferredName) {
  if (!selectEl) return;
  selectEl.querySelectorAll('option[data-dynamic="true"]').forEach((opt) => opt.remove());

  const clean = String(preferredName ?? '').trim();
  const options = Array.from(selectEl.options);
  const exact = options.find((opt) => opt.value === clean);
  if (exact) {
    selectEl.value = exact.value;
    return;
  }

  const normalizedTarget = normalizeSearchText(clean);
  if (normalizedTarget) {
    const fuzzy = options.find((opt) => normalizeSearchText(opt.value) === normalizedTarget);
    if (fuzzy) {
      selectEl.value = fuzzy.value;
      return;
    }

    const customOpt = document.createElement('option');
    customOpt.value = clean;
    customOpt.textContent = clean;
    customOpt.dataset.dynamic = 'true';
    selectEl.appendChild(customOpt);
    selectEl.value = clean;
    return;
  }

  const fallback = options.find((opt) => opt.value === 'S/A');
  selectEl.value = fallback ? fallback.value : options[0]?.value || '';
}

function updateSheetDurationPreview(base) {
  const tiempoEl = $('sTiempo');
  if (!tiempoEl || !base) return;
  const actionDate = buildActionDate($('sFecha')?.value, $('sHora')?.value, new Date());
  if (!actionDate || isActionBeforeStart(base.fecha, base.hora, actionDate)) {
    tiempoEl.value = '';
    return;
  }
  tiempoEl.value = calculateElapsedSinceStart(base.fecha, base.hora, actionDate);
}

export function closeSheet() {
  $('sheet').classList.remove('show');
}

export function openSheet(corr, initialEstado = 'ACTUALIZACION') {
  const record = getConsolidated().find((x) => x.corr === corr);
  if (!record) return;

  const now = new Date();
  const targetEstado = initialEstado === 'FINALIZACION' ? 'FINALIZACION' : 'ACTUALIZACION';
  const preferredAnalyst =
    record.analista && record.analista !== 'S/A'
      ? record.analista
      : $('nAna')?.value || record.analista || 'S/A';

  store.editCorr = corr;
  $('sTitle').textContent = `Actualizar ${record.id}`;
  $('sBase').textContent = `${record.tipoFalla} en ${record.olt} · ${record.estado} · inicio ${record.fecha} ${record.hora}`;
  $('sEstado').value = targetEstado;
  setAnalystSelectValue($('sAna'), preferredAnalyst);
  if ($('sFecha')) $('sFecha').value = getLocalDateKey(now);
  if ($('sHora')) {
    $('sHora').value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
  updateSheetDurationPreview(record);
  $('sObs').value = '';
  $('sAcc').value = '';
  $('sheet').classList.add('show');
}

let isSaving = false;

async function handleSaveSheet(onSaved) {
  if (isSaving) return;

  if (!$('sObs').value.trim()) {
    showToast('Escribe una observación', 'alert-triangle');
    return;
  }

  const targetCorr = store.editCorr;
  const base = getConsolidated().find((x) => x.corr === targetCorr);
  if (!base) return;

  const est = $('sEstado').value;
  if (base.estado === 'FINALIZACION' && est === 'FINALIZACION') {
    showToast('Este evento ya está finalizado', 'alert-triangle');
    return;
  }

  const actionDate = buildActionDate($('sFecha')?.value, $('sHora')?.value, new Date());
  if (!actionDate) {
    showToast('Completa la fecha y hora de actualización', 'alert-triangle');
    return;
  }
  if (isActionBeforeStart(base.fecha, base.hora, actionDate)) {
    showToast('La fecha y hora de actualización no puede ser anterior al inicio del evento', 'alert-triangle');
    return;
  }

  if (est === 'FINALIZACION' && !confirm(`¿Cerrar definitivamente el evento ${base.id}?`)) {
    return;
  }

  const btn = $('btnGuardarCambio');
  isSaving = true;
  if (btn) btn.disabled = true;

  try {
    const letter = est === 'FINALIZACION' ? 'F' : 'A';
    const horaAccion = normalizeTimeString($('sHora')?.value) || `${String(actionDate.getHours()).padStart(2, '0')}:${String(actionDate.getMinutes()).padStart(2, '0')}`;
    const payload = {
      id: formatEventId(est, targetCorr) || `EV-${letter}-${String(targetCorr).padStart(7, '0')}`,
      estado: est,
      analista: $('sAna')?.value || base.analista || 'S/A',
      fecha: base.fecha,
      hora: base.hora,
      horaAccion,
      tipoFalla: base.tipoFalla,
      olt: base.olt,
      tarjeta: base.tarjeta || '',
      pon: base.pon || '',
      cajaNap: base.cajaNap || '',
      coordenadasNap: base.coordenadasNap || '',
      usuarios: base.usuarios,
      ticket: base.ticket,
      tiempoAfectacion: calculateElapsedSinceStart(base.fecha, base.hora, actionDate),
      observacion: $('sObs').value,
      acciones: $('sAcc').value,
      timestamp: actionDate.toISOString(),
      tipoRegistro: est,
    };

    const sendResult = await sendEventPayload(store.feedUrl, payload);
    if (sendResult?.id) {
      payload.id = sendResult.id;
    }

    markOwnRecord(payload);
    const normalized = addLocalRecord(payload);
    pushInboxEntry(payload.id, formatTicketText(normalized));
    closeSheet();

    showToast(`${payload.id} sincronizado`, 'check-circle');
    onSaved({ ...normalized, corr: targetCorr });
  } finally {
    isSaving = false;
    if (btn) btn.disabled = false;
  }
}

export function initSheetModal({ onSaved }) {
  const sheet = $('sheet');
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet) {
      closeSheet();
    }
  });

  $('btnCancelarSheet').addEventListener('click', closeSheet);
  $('btnGuardarCambio').addEventListener('click', () => handleSaveSheet(onSaved));

  ['sFecha', 'sHora'].forEach((id) => {
    $(id)?.addEventListener('change', () => {
      const base = getConsolidated().find((x) => x.corr === store.editCorr);
      if (base) {
        updateSheetDurationPreview(base);
      }
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sheet.classList.contains('show')) {
      closeSheet();
    }
  });
}
