import { escapeHtml } from '../domain/formatters.js';
import { formatMonthLabel } from '../domain/records.js';
import { renderIcon } from './icons.js';

let toastTimer = null;

export function $(id) {
  return document.getElementById(id);
}

export function showToast(message, iconName = 'check-circle') {
  const el = $('toast');
  if (!el) return;
  el.innerHTML = `<span class="toast-inner">${renderIcon(iconName, 'icon-sm')}<span>${escapeHtml(message)}</span></span>`;
  el.className = 'toast show';
  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    el.className = 'toast';
    toastTimer = null;
  }, 2800);
}

function fallbackCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
    showToast('Ticket copiado', 'copy');
  } catch {
    showToast('Copia manual no disponible', 'alert-triangle');
  }
  document.body.removeChild(textarea);
}

export function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(() => showToast('Ticket copiado', 'copy'))
      .catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

/**
 * Synchronizes a <select> element's month options while preserving the active selection.
 */
export function syncMonthSelectOptions(
  selectEl,
  months = [],
  {
    selectedValue = '',
    allLabel = 'Todos los meses',
    allPosition = 'first',
    currentMonth = '',
    extraOptions = [],
  } = {}
) {
  if (!selectEl) return '';
  const list = Array.isArray(months) ? [...months] : [];
  const extras = Array.isArray(extraOptions)
    ? extraOptions.filter((opt) => opt && typeof opt === 'object' && opt.value !== undefined)
    : [];
  const extraValues = new Set(extras.map((opt) => String(opt.value)));

  if (selectedValue && !list.includes(selectedValue) && !extraValues.has(selectedValue)) {
    list.push(selectedValue);
    list.sort((a, b) => b.localeCompare(a));
  }

  const appendOpt = (val, label) => {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = label;
    selectEl.appendChild(opt);
  };

  selectEl.innerHTML = '';
  if (allPosition === 'first') {
    appendOpt('', allLabel);
  }
  extras.forEach((opt) => {
    appendOpt(String(opt.value), String(opt.label ?? opt.value));
  });
  list.forEach((monthKey) => {
    const label = formatMonthLabel(monthKey);
    appendOpt(
      monthKey,
      currentMonth && monthKey === currentMonth ? `${label} (actual)` : label
    );
  });
  if (allPosition === 'last') {
    appendOpt('', allLabel);
  }

  const validValues = new Set(['', ...extraValues, ...list]);
  const nextValue = validValues.has(selectedValue) ? selectedValue : '';
  selectEl.value = nextValue;
  return nextValue;
}

/**
 * Triggers a client-side file download from an in-memory string payload.
 */
export function triggerDownload(content, filename, mimeType) {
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
