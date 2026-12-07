import { formatTicketText } from '../domain/formatters.js';
import {
  calculateDuration,
  getNextCorrelativo,
  validateRequiredEventFields,
} from '../domain/records.js';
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

const REQUIRED_FIELD_TARGETS = {
  estado: 'estado',
  fecha: 'fecha',
  hora: 'hora',
  tipoFalla: 'cat',
  olt: 'msTrigger',
  observacion: 'obs',
};

function clearFieldInvalidState(el) {
  if (!el) return;
  el.classList.remove('field-invalid');
  el.removeAttribute('aria-invalid');
}

function clearFieldErrors() {
  Object.values(REQUIRED_FIELD_TARGETS).forEach((id) => {
    clearFieldInvalidState($(id));
  });
}

function markInvalidFields(missing) {
  let firstEl = null;
  missing.forEach(({ field }) => {
    const el = $(REQUIRED_FIELD_TARGETS[field]);
    if (!el) return;
    el.classList.add('field-invalid');
    el.setAttribute('aria-invalid', 'true');
    if (!firstEl) firstEl = el;
  });

  if (firstEl) {
    if (typeof firstEl.scrollIntoView === 'function') {
      firstEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (typeof firstEl.focus === 'function') {
      firstEl.focus();
    }
  }
}

let isSubmitting = false;

async function handleRegister(onEventRegistered) {
  if (isSubmitting) return;

  const est = $('estado').value;
  const olt = getSelectedOlts();
  const rawId = $('idEvento').value.trim();

  if (est && est !== 'INICIO' && rawId) {
    const parts = rawId.split('-');
    if (parts.length === 3) {
      const base = getConsolidated().find((x) => x.corr === parts[2]);
      if (base) {
        if (!$('fecha').value) $('fecha').value = base.fecha;
        if (!$('hora').value) $('hora').value = base.hora;
        if (!$('cat').value) $('cat').value = base.tipoFalla;
      }
    }
  }

  const validation = validateRequiredEventFields({
    estado: est,
    fecha: $('fecha').value,
    hora: $('hora').value,
    tipoFalla: $('cat').value,
    olt,
    observacion: $('obs').value,
  });

  if (!validation.valid) {
    clearFieldErrors();
    markInvalidFields(validation.missing);
    showToast(validation.message, 'alert-triangle');
    return;
  }

  clearFieldErrors();

  const btn = $('btnRegistrar');
  isSubmitting = true;
  if (btn) btn.disabled = true;

  try {
    let id = rawId;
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

  ['estado', 'fecha', 'hora', 'cat', 'obs'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    const eventName = el.tagName === 'SELECT' || el.type === 'date' || el.type === 'time' ? 'change' : 'input';
    el.addEventListener(eventName, () => {
      if (String(el.value ?? '').trim() !== '') {
        clearFieldInvalidState(el);
      }
    });
  });

  $('msOpts')?.addEventListener('change', () => {
    if (getSelectedOlts()) {
      clearFieldInvalidState($('msTrigger'));
    }
  });

  $('btnRegistrar').addEventListener('click', () => handleRegister(onEventRegistered));
  $('btnGuardarCfg').addEventListener('click', () => {
    setConfig($('cfgFeed').value, $('cfgAtomic').value);
    showToast('Configuración guardada', 'check-circle');
    onConfigSaved();
  });
}
