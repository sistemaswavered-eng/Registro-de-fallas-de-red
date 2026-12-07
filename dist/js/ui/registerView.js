import { formatTicketText } from '../domain/formatters.js';
import { calculateDuration, getNextCorrelativo } from '../domain/records.js';
import { resolveNewEventId, sendEventPayload } from '../services/api.js';
import {
  addLocalRecord,
  getConsolidated,
  markOwnRecord,
  pushInboxEntry,
  setConfig,
  store,
} from '../state/store.js';
import { $, showToast } from './dom.js';
import { getSelectedOlts, resetMultiselect } from './multiselect.js';

export function fillDefaultDateTime() {
  const now = new Date();
  $('fecha').value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  $('hora').value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function updateDurationField() {
  $('tiempoAfectacion').value = calculateDuration(
    $('fecha').value,
    $('hora').value,
    $('horaAcc').value
  );
}

export function handleEstadoChange() {
  const est = $('estado').value;
  const isInicio = !est || est === 'INICIO';

  $('dAcc').classList.toggle('is-hidden', isInicio);
  $('dAcciones').classList.toggle('is-hidden', isInicio);

  const idInput = $('idEvento');
  idInput.readOnly = isInicio;

  if (isInicio) {
    idInput.value = '';
    idInput.placeholder = 'Se generará al guardar...';
    $('horaAcc').value = '';
    $('tiempoAfectacion').value = '';
  } else {
    idInput.value = '';
    idInput.placeholder = 'Ej: EV-I-0000001';
    $('horaAcc').value = new Date().toTimeString().slice(0, 5);
    updateDurationField();
  }
}

let isSubmitting = false;

async function handleRegister(onEventRegistered) {
  if (isSubmitting) return;

  const est = $('estado').value;
  if (!est) {
    showToast('Selecciona el estado del evento', 'alert-triangle');
    return;
  }

  const olt = getSelectedOlts();
  if (!olt || !$('obs').value.trim()) {
    showToast('Selecciona HUB/OLT y escribe la observación', 'alert-triangle');
    return;
  }

  const btn = $('btnRegistrar');
  isSubmitting = true;
  if (btn) btn.disabled = true;

  try {
    let id = $('idEvento').value.trim();
    let corr;

    if (est === 'INICIO' || !id) {
      const allocated = await resolveNewEventId({
        atomicUrl: store.atomicUrl,
        feedUrl: store.feedUrl,
        rows: store.rows,
      });
      corr = allocated.corr;
      id = allocated.id;
    } else {
      const parts = id.split('-');
      corr = parts.length === 3 ? parts[2] : getNextCorrelativo(store.rows);
      id = `EV-${est === 'FINALIZACION' ? 'F' : 'A'}-${corr}`;
      const base = getConsolidated().find((x) => x.corr === corr);
      if (base) {
        $('fecha').value = base.fecha;
        $('hora').value = base.hora;
        $('cat').value = base.tipoFalla;
        $('ticket').value = base.ticket || '';
        $('usu').value = base.usuarios || '';
        $('tarjeta').value = base.tarjeta || '';
        $('pon').value = base.pon || '';
        $('cajaNap').value = base.cajaNap || '';
        $('coord').value = base.coordenadasNap || '';
      }
    }

    const payload = {
      id,
      estado: est,
      analista: $('nAna').value,
      fecha: $('fecha').value,
      hora: $('hora').value,
      horaAccion: est !== 'INICIO' ? $('horaAcc').value : '',
      tipoFalla: $('cat').value,
      olt,
      origen: $('origen').value,
      tarjeta: $('tarjeta').value,
      pon: $('pon').value,
      cajaNap: $('cajaNap').value,
      coordenadasNap: $('coord').value,
      usuarios: $('usu').value,
      ticket: $('ticket').value,
      tiempoAfectacion: est !== 'INICIO' ? $('tiempoAfectacion').value : '',
      observacion: $('obs').value,
      acciones: est !== 'INICIO' ? $('acciones').value : '',
      timestamp: new Date().toISOString(),
      tipoRegistro: est,
    };

    markOwnRecord(payload);
    await sendEventPayload(store.feedUrl, payload);

    const normalized = addLocalRecord(payload);
    pushInboxEntry(id, formatTicketText(normalized));

    $('idEvento').value = '';
    $('obs').value = '';
    $('acciones').value = '';
    $('ticket').value = '';
    $('horaAcc').value = '';
    $('tiempoAfectacion').value = '';
    fillDefaultDateTime();
    resetMultiselect();
    handleEstadoChange();

    showToast(`${id} registrado`, 'check-circle');
    onEventRegistered(normalized);
  } finally {
    isSubmitting = false;
    if (btn) btn.disabled = false;
  }
}

export function initRegisterView({ onEventRegistered, onConfigSaved }) {
  $('cfgFeed').value = store.feedUrl;
  $('cfgAtomic').value = store.atomicUrl;

  $('estado').addEventListener('change', handleEstadoChange);
  $('horaAcc').addEventListener('change', updateDurationField);
  $('fecha').addEventListener('change', updateDurationField);
  $('hora').addEventListener('change', updateDurationField);

  $('btnRegistrar').addEventListener('click', () => handleRegister(onEventRegistered));
  $('btnGuardarCfg').addEventListener('click', () => {
    setConfig($('cfgFeed').value, $('cfgAtomic').value);
    showToast('Configuración guardada', 'check-circle');
    onConfigSaved();
  });
}
