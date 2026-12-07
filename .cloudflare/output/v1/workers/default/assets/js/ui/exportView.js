import {
  buildCsv,
  buildExportFilename,
  buildJson,
  filterExportRecords,
} from '../domain/export.js';
import { getConsolidated, store } from '../state/store.js';
import { $, showToast } from './dom.js';

function getCurrentSelection() {
  const scope = $('eScope').value;
  const status = $('eStatus').value;
  const records = filterExportRecords({
    rows: store.rows,
    consolidated: getConsolidated(),
    scope,
    status,
  });
  return { scope, status, records };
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
  const { scope, records } = getCurrentSelection();
  if (!records.length) {
    showToast('No hay registros para exportar', 'alert-triangle');
    return;
  }

  if (format === 'csv') {
    const csv = buildCsv(records);
    triggerDownload(
      csv,
      buildExportFilename(scope, 'csv'),
      'text/csv;charset=utf-8;'
    );
    showToast(`Exportados ${records.length} registro(s) en CSV`, 'download');
    return;
  }

  const json = buildJson(records);
  triggerDownload(
    json,
    buildExportFilename(scope, 'json'),
    'application/json;charset=utf-8;'
  );
  showToast(`Exportados ${records.length} registro(s) en JSON`, 'download');
}

export function updateExportSummary() {
  const summaryEl = $('eSummary');
  if (!summaryEl) return;
  const { scope, records } = getCurrentSelection();
  const label = scope === 'all' ? 'registro(s) del historial' : 'evento(s) consolidado(s)';
  summaryEl.textContent = `${records.length} ${label} listo(s) para descargar.`;
}

export function initExportView() {
  $('eScope').addEventListener('change', updateExportSummary);
  $('eStatus').addEventListener('change', updateExportSummary);
  $('btnExportCsv').addEventListener('click', () => exportDataset('csv'));
  $('btnExportJson').addEventListener('click', () => exportDataset('json'));
  updateExportSummary();
}
