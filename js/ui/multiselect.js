import { OLT_GROUPS } from '../config.js';
import { escapeHtml } from '../domain/formatters.js';
import { $ } from './dom.js';
import { renderIcon } from './icons.js';

function updateChips() {
  const selected = Array.from(document.querySelectorAll('#msOpts input:checked')).map(
    (cb) => cb.value
  );
  const container = $('msChips');
  if (!container) return;

  if (!selected.length) {
    container.innerHTML = '<span class="ms-ph">-- Seleccionar OLT/HUB --</span>';
    return;
  }

  container.innerHTML = selected
    .map((val) => {
      const safe = escapeHtml(val);
      return `<span class="ms-chip" title="${safe}"><span>${safe}</span><b class="ms-chip-remove" role="button" tabindex="0" data-remove-olt="${safe}">${renderIcon('x', 'icon-xs')}</b></span>`;
    })
    .join('');
}

function filterOptions(queryText) {
  const query = queryText.toLowerCase().trim();
  document.querySelectorAll('#msOpts .ms-opt').forEach((opt) => {
    const match = query === '' || (opt.dataset.txt || '').includes(query);
    opt.classList.toggle('hide', !match);
  });

  document.querySelectorAll('#msOpts .ms-group').forEach((groupEl) => {
    let sibling = groupEl.nextElementSibling;
    let visibleCount = 0;
    while (sibling && !sibling.classList.contains('ms-group')) {
      if (sibling.classList.contains('ms-opt') && !sibling.classList.contains('hide')) {
        visibleCount += 1;
      }
      sibling = sibling.nextElementSibling;
    }
    groupEl.classList.toggle('is-hidden', visibleCount === 0);
  });
}

export function populateOlts(rows) {
  const extra = Array.from(
    new Set(
      rows
        .map((r) => r.olt)
        .filter(Boolean)
        .flatMap((o) => o.split(' / ').map((s) => s.trim()).filter(Boolean))
    )
  );

  const known = new Set(Object.values(OLT_GROUPS).flat());
  const groups = { ...OLT_GROUPS, 'DEL REGISTRO': extra.filter((x) => !known.has(x)) };

  $('msOpts').innerHTML = Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([groupName, items]) => {
      const opts = items
        .map((olt) => {
          const safeOlt = escapeHtml(olt);
          const safeLower = escapeHtml(olt.toLowerCase());
          return `<label class="ms-opt" data-txt="${safeLower}"><input type="checkbox" value="${safeOlt}"> ${safeOlt}</label>`;
        })
        .join('');
      return `<div class="ms-group">${escapeHtml(groupName)}</div>${opts}`;
    })
    .join('');

  updateChips();
}

export function getSelectedOlts() {
  const checked = Array.from(document.querySelectorAll('#msOpts input:checked')).map(
    (cb) => cb.value
  );
  const other = $('nOltOtro').value.trim();
  return checked.concat(other ? [other] : []).join(' / ');
}

export function resetMultiselect() {
  document.querySelectorAll('#msOpts input').forEach((cb) => {
    cb.checked = false;
  });
  $('nOltOtro').value = '';
  $('nOltOtro').classList.add('is-hidden');
  updateChips();
}

export function initMultiselect() {
  const ms = $('msOlt');
  const trigger = $('msTrigger');
  const search = $('msSearch');
  const opts = $('msOpts');
  const chips = $('msChips');
  const btnOtro = $('btnOtroEquipo');

  trigger.addEventListener('click', (event) => {
    event.stopPropagation();
    ms.classList.toggle('open');
  });

  document.addEventListener('click', (event) => {
    if (!ms.contains(event.target)) {
      ms.classList.remove('open');
    }
  });

  search.addEventListener('click', (event) => event.stopPropagation());
  search.addEventListener('input', (event) => filterOptions(event.target.value));

  opts.addEventListener('change', (event) => {
    if (event.target.matches('input[type="checkbox"]')) {
      updateChips();
    }
  });

  chips.addEventListener('click', (event) => {
    const removeBtn = event.target.closest('[data-remove-olt]');
    if (!removeBtn) return;
    event.stopPropagation();
    const targetVal = removeBtn.closest('.ms-chip')?.getAttribute('title') || '';
    const cb = Array.from(document.querySelectorAll('#msOpts input')).find(
      (item) => item.value === targetVal
    );
    if (cb) {
      cb.checked = false;
      updateChips();
    }
  });

  btnOtro.addEventListener('click', () => {
    const inputOtro = $('nOltOtro');
    const willShow = inputOtro.classList.contains('is-hidden');
    inputOtro.classList.toggle('is-hidden', !willShow);
    if (willShow) {
      inputOtro.focus();
    }
  });
}
