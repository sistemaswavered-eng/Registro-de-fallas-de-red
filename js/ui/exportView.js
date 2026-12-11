import {
  buildCierresCsv,
  buildCierresExportFilename,
  buildCierresJson,
  buildCsv,
  buildExportFilename,
  buildJson,
  filterExportRecords,
} from '../domain/export.js';
import {
  formatMonthLabel,
  getAvailableMonths,
  getLocalMonthKey,
} from '../domain/records.js';
import { fetchCierres } from '../services/api.js';
import { getConsolidated, store } from '../state/store.js';
import { $, showToast, syncMonthSelectOptions, triggerDownload } from './dom.js';

let isExportingCierres = false;

function syncExportMonthOptions() {
  const monthEl = $('eMonth');
  if (!monthEl) return '';
  const months = getAvailableMonths(store.rows, { includeCurrentMonth: true });
  return syncMonthSelectOptions(monthEl, months, {
    selectedValue: monthEl.value || '',
    allLabel: 'Todos los meses',
    allPosition: 'first',
    currentMonth: getLocalMonthKey(),
  });
}

function getCurrentSelection() {
  const scope = $('eScope').value;
  const status = $('eStatus').value;
  const month = syncExportMonthOptions();
  const records = filterExportRecords({
    rows: store.rows,
    consolidated: getConsolidated(),
    scope,
    status,
    month,
  });
  return { scope, status, month, records };
}

function exportDataset(format) {
  const { scope, month, records } = getCurrentSelection();
  if (!records.length) {
    showToast('No hay registros para exportar', 'alert-triangle');
    return;
  }

  if (format === 'csv') {
    const csv = buildCsv(records);
    triggerDownload(
      csv,
      buildExportFilename(scope, 'csv', new Date(), month),
      'text/csv;charset=utf-8;'
    );
    showToast(`Exportados ${records.length} registro(s) en CSV`, 'download');
    return;
  }

  const json = buildJson(records);
  triggerDownload(
    json,
    buildExportFilename(scope, 'json', new Date(), month),
    'application/json;charset=utf-8;'
  );
  showToast(`Exportados ${records.length} registro(s) en JSON`, 'download');
}

export function updateExportSummary() {
  const summaryEl = $('eSummary');
  if (summaryEl) {
    const { scope, month, records } = getCurrentSelection();
    const label = scope === 'all' ? 'registro(s) del historial' : 'evento(s) consolidado(s)';
    const monthSuffix = month ? ` (${formatMonthLabel(month)})` : '';
    summaryEl.textContent = `${records.length} ${label}${monthSuffix} listo(s) para descargar.`;
  }
  updateCierreExportSummary();
}

function syncExportCierreMonthOptions() {
  const monthEl = $('eCierreMonth');
  if (!monthEl) return '';
  const months = getAvailableMonths(store.rows, { includeCurrentMonth: true });
  return syncMonthSelectOptions(monthEl, months, {
    selectedValue: monthEl.value || '',
    allLabel: 'Todos los meses',
    allPosition: 'first',
    currentMonth: getLocalMonthKey(),
  });
}

export function updateCierreExportSummary() {
  const month = syncExportCierreMonthOptions();
  const date = ($('eCierreDate')?.value || '').trim();
  const summaryEl = $('eCierreSummary');
  if (!summaryEl) return;

  if (date) {
    summaryEl.textContent = `Cierres de jornada filtrados por fecha ${date} listos para descargar.`;
    return;
  }
  if (month) {
    summaryEl.textContent = `Cierres de jornada (${formatMonthLabel(month)}) listos para descargar.`;
    return;
  }
  summaryEl.textContent = 'Todos los cierres de jornada guardados listos para descargar.';
}

async function exportCierresDataset(format) {
  if (isExportingCierres) return;
  const csvBtn = $('btnExportCierresCsv');
  const jsonBtn = $('btnExportCierresJson');
  const selectedDate = ($('eCierreDate')?.value || '').trim();
  const selectedMonth = ($('eCierreMonth')?.value || '').trim();
  const queryMonth = selectedDate ? selectedDate.slice(0, 7) : selectedMonth;

  isExportingCierres = true;
  if (csvBtn) csvBtn.disabled = true;
  if (jsonBtn) jsonBtn.disabled = true;

  try {
    const res = await fetchCierres(store.apiBaseUrl, {
      limit: 200,
      ...(queryMonth ? { month: queryMonth } : {}),
    });
    let items = Array.isArray(res?.data) ? res.data : [];
    if (selectedDate) {
      items = items.filter(
        (item) => (item?.fechaIso || String(item?.createdAt || '').slice(0, 10)) === selectedDate
      );
    }

    if (!items.length) {
      showToast('No hay cierres guardados para el filtro seleccionado', 'alert-triangle');
      return;
    }

    if (format === 'csv') {
      const csv = buildCierresCsv(items);
      const filename = buildCierresExportFilename('csv', {
        month: selectedMonth,
        date: selectedDate,
      });
      triggerDownload(csv, filename, 'text/csv;charset=utf-8;');
      showToast(`Exportados ${items.length} cierre(s) en CSV`, 'download');
      return;
    }

    const json = buildCierresJson(items, {
      month: selectedMonth || null,
      date: selectedDate || null,
    });
    const filename = buildCierresExportFilename('json', {
      month: selectedMonth,
      date: selectedDate,
    });
    triggerDownload(json, filename, 'application/json;charset=utf-8;');
    showToast(`Exportados ${items.length} cierre(s) en JSON`, 'download');
  } catch (err) {
    showToast(err?.message || 'Error al exportar cierres', 'alert-triangle');
  } finally {
    isExportingCierres = false;
    if (csvBtn) csvBtn.disabled = false;
    if (jsonBtn) jsonBtn.disabled = false;
  }
}

export function initExportView() {
  $('eScope').addEventListener('change', updateExportSummary);
  $('eStatus').addEventListener('change', updateExportSummary);
  $('eMonth')?.addEventListener('change', updateExportSummary);
  $('btnExportCsv').addEventListener('click', () => exportDataset('csv'));
  $('btnExportJson').addEventListener('click', () => exportDataset('json'));
  $('eCierreMonth')?.addEventListener('change', updateCierreExportSummary);
  $('eCierreDate')?.addEventListener('change', updateCierreExportSummary);
  $('btnExportCierresCsv')?.addEventListener('click', () => exportCierresDataset('csv'));
  $('btnExportCierresJson')?.addEventListener('click', () => exportCierresDataset('json'));
  updateExportSummary();
}
