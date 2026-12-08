import { formatTicketText } from '../domain/formatters.js';
import {
  buildActionDate,
  calculateDuration,
  formatEventId,
  getLocalDateKey,
  isActionBeforeStart,
  normalizeTimeString,
  validateExistingEventReference,
  validateRequiredEventFields,
} from '../domain/records.js';
import { fetchFeed, resolveNewEventId, sendEventPayload } from '../services/api.js';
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
    $('horaAcc').value,
    $('fechaAcc')?.value || ''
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
    if ($('fechaAcc')) $('fechaAcc').value = '';
    $('horaAcc').value = '';
    $('tiempoAfectacion').value = '';
  } else {
    const now = new Date();
    idInput.value = '';
    idInput.placeholder = 'Ej: EV-I-0000001';
    if ($('fechaAcc')) $('fechaAcc').value = getLocalDateKey(now);
    $('horaAcc').value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    updateDurationField();
  }
  clearFieldInvalidState(idInput);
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
  clearFieldInvalidState($('idEvento'));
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

  const refCheck = validateExistingEventReference({
    estado: est,
    rawId,
    consolidated: getConsolidated(),
  });
  if (!refCheck.valid) {
    clearFieldErrors();
    const idEl = $('idEvento');
    if (idEl) {
      idEl.classList.add('field-invalid');
      idEl.setAttribute('aria-invalid', 'true');
      if (typeof idEl.focus === 'function') idEl.focus();
    }
    showToast(refCheck.message, 'alert-triangle');
    return;
  }

  if (refCheck.mode === 'existing' && refCheck.base) {
    if (!$('fecha').value) $('fecha').value = refCheck.base.fecha;
    if (!$('hora').value) $('hora').value = refCheck.base.hora;
    if (!$('cat').value) $('cat').value = refCheck.base.tipoFalla;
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

  if (
    refCheck.mode === 'existing' &&
    refCheck.base &&
    refCheck.base.olt &&
    olt !== refCheck.base.olt
  ) {
    const confirmed = confirm(
      `El ID ${refCheck.base.id} corresponde a "${refCheck.base.olt}" (${refCheck.base.tipoFalla || 'sin tipo'}). ¿Seguro que deseas actualizar ese evento en lugar de registrar uno nuevo?`
    );
    if (!confirmed) return;
  }

  let actionDate = null;
  if (est !== 'INICIO') {
    const startFecha = refCheck.base?.fecha || $('fecha').value;
    const startHora = refCheck.base?.hora || $('hora').value;
    const actionFechaVal = $('fechaAcc')?.value || getLocalDateKey();
    const actionHoraVal = $('horaAcc').value;
    if (actionHoraVal) {
      actionDate = buildActionDate(actionFechaVal, actionHoraVal, new Date());
      if (!actionDate) {
        showToast('Completa la fecha y hora de actualización', 'alert-triangle');
        return;
      }
      if (isActionBeforeStart(startFecha, startHora, actionDate)) {
        showToast('La fecha y hora de actualización no puede ser anterior al inicio del evento', 'alert-triangle');
        return;
      }
    }
  }

  const btn = $('btnRegistrar');
  isSubmitting = true;
  if (btn) btn.disabled = true;

  try {
    let id;
    let corr;

    if (refCheck.mode === 'new') {
      let allocated;
      try {
        allocated = await resolveNewEventId({
          atomicUrl: store.atomicUrl,
          feedUrl: store.feedUrl,
          rows: store.rows,
          fetchFeedFn: fetchFeed,
        });
      } catch {
        showToast('Sin conexión para generar un ID seguro. Intenta de nuevo.', 'alert-triangle');
        return;
      }
      corr = allocated.corr;
      id = formatEventId(est, corr);
    } else {
      corr = refCheck.corr;
      id = formatEventId(est, corr);
      const base = refCheck.base;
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
      horaAccion: est !== 'INICIO' ? normalizeTimeString($('horaAcc').value) : '',
      tipoFalla: $('cat').value,
      olt,
      tarjeta: $('tarjeta').value,
      pon: $('pon').value,
      cajaNap: $('cajaNap').value,
      coordenadasNap: $('coord').value,
      usuarios: $('usu').value,
      ticket: $('ticket').value,
      tiempoAfectacion: est !== 'INICIO' ? $('tiempoAfectacion').value : '',
      observacion: $('obs').value,
      acciones: est !== 'INICIO' ? $('acciones').value : '',
      timestamp: (est !== 'INICIO' && actionDate ? actionDate : new Date()).toISOString(),
      tipoRegistro: est,
    };

    const sendResult = await sendEventPayload(store.feedUrl, payload);
    if (sendResult?.id) {
      payload.id = sendResult.id;
      id = sendResult.id;
    }

    markOwnRecord(payload);
    const normalized = addLocalRecord(payload);
    pushInboxEntry(id, formatTicketText(normalized));

    $('estado').value = '';
    $('cat').value = '';
    $('tarjeta').value = '';
    $('pon').value = '';
    $('cajaNap').value = '';
    $('coord').value = '';
    $('usu').value = '';
    $('idEvento').value = '';
    $('obs').value = '';
    $('acciones').value = '';
    $('ticket').value = '';
    if ($('fechaAcc')) $('fechaAcc').value = '';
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
  $('fechaAcc')?.addEventListener('change', updateDurationField);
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

  $('idEvento')?.addEventListener('input', () => {
    clearFieldInvalidState($('idEvento'));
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
