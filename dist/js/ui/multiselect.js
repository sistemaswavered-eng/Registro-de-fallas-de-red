import { OLT_GROUPS } from '../config.js';
import { escapeHtml } from '../domain/formatters.js';
import { groupEquipments, joinOltSelection, matchesOltSearch } from '../domain/olt.js';
import { $ } from './dom.js';
import { renderIcon } from './icons.js';

function getCheckedOlts() {
  return Array.from(document.querySelectorAll('#msOpts input:checked')).map((cb) => cb.value);
}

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
  let visibleOptions = 0;
  document.querySelectorAll('#msOpts .ms-opt').forEach((opt) => {
    const match = matchesOltSearch(opt.dataset.txt || '', queryText);
    opt.classList.toggle('hide', !match);
    if (match) visibleOptions += 1;
  });
  $('msEmpty')?.classList.toggle('is-hidden', visibleOptions > 0);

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

/**
 * Renders grouped OLT/HUB checkboxes from the MySQL equipment catalog (falling back to OLT_GROUPS)
 * plus any uncatalogued equipment names found in synced rows under DEL REGISTRO.
 */
export function populateOlts(rows = [], catalogEquipos = []) {
  const optsEl = $('msOpts');
  if (!optsEl) return;

  const selectedSet = new Set(getCheckedOlts());
  const safeRows = Array.isArray(rows) ? rows : [];
  const extra = Array.from(
    new Set(
      safeRows
        .map((r) => r?.olt)
        .filter(Boolean)
        .flatMap((o) => String(o).split(' / ').map((s) => s.trim()).filter(Boolean))
    )
  );

  const baseGroups = groupEquipments(catalogEquipos, OLT_GROUPS);
  const known = new Set(Object.values(baseGroups).flat());
  const groups = { ...baseGroups, 'DEL REGISTRO': extra.filter((x) => !known.has(x)) };

  optsEl.innerHTML = Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([groupName, items]) => {
      const opts = items
        .map((olt) => {
          const safeOlt = escapeHtml(olt);
          const safeLower = escapeHtml(olt.toLowerCase());
          const checkedAttr = selectedSet.has(olt) ? ' checked' : '';
          return `<label class="ms-opt" data-txt="${safeLower}"><input type="checkbox" value="${safeOlt}"${checkedAttr}> ${safeOlt}</label>`;
        })
        .join('');
      return `<div class="ms-group">${escapeHtml(groupName)}</div>${opts}`;
    })
    .join('');

  filterOptions($('msSearch')?.value || '');
  updateChips();
}

export function getSelectedOlts() {
  return joinOltSelection(getCheckedOlts());
}

export function resetMultiselect() {
  document.querySelectorAll('#msOpts input').forEach((cb) => {
    cb.checked = false;
  });
  $('msSearch').value = '';
  filterOptions('');
  updateChips();
}

export function initMultiselect() {
  const ms = $('msOlt');
  const trigger = $('msTrigger');
  const search = $('msSearch');
  const opts = $('msOpts');
  const chips = $('msChips');

  trigger.addEventListener('click', (event) => {
    event.stopPropagation();
    ms.classList.toggle('open');
    if (ms.classList.contains('open')) {
      search.focus();
    }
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
}
