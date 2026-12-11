import { MAIL_TO } from '../config.js';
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

export function openMailto(subject, body) {
  location.href = `mailto:${MAIL_TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  showToast('Correo abierto', 'mail');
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
  const extraList = Array.isArray(extraOptions)
    ? extraOptions.filter((item) => item && item.value !== undefined)
    : [];
  const extraValues = new Set(extraList.map((item) => String(item.value)));

  if (selectedValue && !extraValues.has(selectedValue) && !list.includes(selectedValue)) {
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
    extraList.forEach((item) => {
      appendOpt(String(item.value), String(item.label ?? item.value));
    });
  }
  list.forEach((monthKey) => {
    const label = formatMonthLabel(monthKey);
    appendOpt(
      monthKey,
      currentMonth && monthKey === currentMonth ? `${label} (actual)` : label
    );
  });
  if (allPosition === 'last') {
    extraList.forEach((item) => {
      appendOpt(String(item.value), String(item.label ?? item.value));
    });
    appendOpt('', allLabel);
  }

  const validValues = new Set(['', ...extraValues, ...list]);
  const nextValue = validValues.has(selectedValue) ? selectedValue : '';
  selectEl.value = nextValue;
  return nextValue;
}
