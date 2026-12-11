import {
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
import { getConsolidated, store } from '../state/store.js';
import { $, showToast, syncMonthSelectOptions } from './dom.js';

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

function triggerDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  if (!summaryEl) return;
  const { scope, month, records } = getCurrentSelection();
  const label = scope === 'all' ? 'registro(s) del historial' : 'evento(s) consolidado(s)';
  const monthSuffix = month ? ` (${formatMonthLabel(month)})` : '';
  summaryEl.textContent = `${records.length} ${label}${monthSuffix} listo(s) para descargar.`;
}

export function initExportView() {
  $('eScope').addEventListener('change', updateExportSummary);
  $('eStatus').addEventListener('change', updateExportSummary);
  $('eMonth')?.addEventListener('change', updateExportSummary);
  $('btnExportCsv').addEventListener('click', () => exportDataset('csv'));
  $('btnExportJson').addEventListener('click', () => exportDataset('json'));
  updateExportSummary();
}
