import { MAIL_TO } from '../config.js';
import { escapeHtml } from '../domain/formatters.js';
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
