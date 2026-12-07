import { formatTicketText } from '../domain/formatters.js';
import { calculateElapsedSinceStart } from '../domain/records.js';
import { sendEventPayload } from '../services/api.js';
import {
  addLocalRecord,
  getConsolidated,
  markOwnRecord,
  pushInboxEntry,
  store,
} from '../state/store.js';
import { $, showToast } from './dom.js';

export function closeSheet() {
  $('sheet').classList.remove('show');
}

export function openSheet(corr, initialEstado = 'ACTUALIZACION') {
  const record = getConsolidated().find((x) => x.corr === corr);
  if (!record) return;

  store.editCorr = corr;
  $('sTitle').textContent = `Actualizar ${record.id}`;
  $('sBase').textContent = `${record.tipoFalla} en ${record.olt} · ${record.estado} · inicio ${record.fecha} ${record.hora}`;
  $('sEstado').value = initialEstado;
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

  const base = getConsolidated().find((x) => x.corr === store.editCorr);
  if (!base) return;

  const est = $('sEstado').value;
  if (base.estado === 'FINALIZACION' && est === 'FINALIZACION') {
    showToast('Este evento ya está finalizado', 'alert-triangle');
    return;
  }
  if (est === 'FINALIZACION' && !confirm(`¿Cerrar definitivamente el evento ${base.id}?`)) {
    return;
  }

  const btn = $('btnGuardarCambio');
  isSaving = true;
  if (btn) btn.disabled = true;

  try {
    const now = new Date();
    const letter = est === 'FINALIZACION' ? 'F' : 'A';
    const payload = {
      id: `EV-${letter}-${String(store.editCorr).padStart(7, '0')}`,
      estado: est,
      analista: base.analista || 'S/A',
      fecha: base.fecha,
      hora: base.hora,
      horaAccion: now.toTimeString().slice(0, 5),
      tipoFalla: base.tipoFalla,
      olt: base.olt,
      origen: base.origen || '',
      tarjeta: base.tarjeta || '',
      pon: base.pon || '',
      cajaNap: base.cajaNap || '',
      coordenadasNap: base.coordenadasNap || '',
      usuarios: base.usuarios,
      ticket: base.ticket,
      tiempoAfectacion: calculateElapsedSinceStart(base.fecha, base.hora, now),
      observacion: $('sObs').value,
      acciones: $('sAcc').value,
      timestamp: now.toISOString(),
      tipoRegistro: est,
    };

    markOwnRecord(payload);
    await sendEventPayload(store.feedUrl, payload);

    const normalized = addLocalRecord(payload);
    pushInboxEntry(payload.id, formatTicketText(normalized));
    closeSheet();

    showToast(`${payload.id} sincronizado`, 'check-circle');
    onSaved({ ...normalized, corr: store.editCorr });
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

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sheet.classList.contains('show')) {
      closeSheet();
    }
  });
}
