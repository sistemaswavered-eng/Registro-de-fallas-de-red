/**
 * Lowercases, strips accents and collapses whitespace for simple searching.
 */
export function normalizeSearchText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns true when every word of the query appears in the OLT/HUB name.
 */
export function matchesOltSearch(name, query) {
  const words = normalizeSearchText(query).split(' ').filter(Boolean);
  if (!words.length) return true;
  const haystack = normalizeSearchText(name);
  return words.every((word) => haystack.includes(word));
}

/**
 * Joins checked OLTs and extra custom equipment (trimmed, non-empty, unique) with " / ".
 */
export function joinOltSelection(checked = [], extras = []) {
  const seen = new Set();
  const result = [];
  [...checked, ...extras].forEach((item) => {
    const clean = String(item ?? '').trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  });
  return result.join(' / ');
}

const EQUIPMENT_GROUP_ORDER = [
  'HUBS',
  'OLT HUAWEI',
  'OLT ZONAS',
  'HUB VSOL',
  'SERVICIOS DE ANTENA',
  'OTROS',
];

/**
 * Classifies an equipment/HUB/OLT name into a canonical UI group.
 */
export function classifyEquipmentGroup(name) {
  const normalized = normalizeSearchText(name).toUpperCase();
  if (!normalized) {
    return 'OTROS';
  }
  if (normalized.includes('OLT-HUAWEI') || normalized.includes('OLT HUAWEI')) {
    return 'OLT HUAWEI';
  }
  if (normalized.includes('HUB VSOL') || normalized.includes('HUB-VSOL')) {
    return 'HUB VSOL';
  }
  if (/^NODO\b/.test(normalized)) {
    return 'SERVICIOS DE ANTENA';
  }
  if (/^(?:OLT\d|OLT-)/.test(normalized)) {
    return 'OLT ZONAS';
  }
  if (normalized.includes('HUB')) {
    return 'HUBS';
  }
  return 'OTROS';
}

function cloneGroups(groups) {
  if (!groups || typeof groups !== 'object') {
    return {};
  }
  const copy = {};
  for (const [groupName, items] of Object.entries(groups)) {
    if (!Array.isArray(items)) continue;
    const seen = new Set();
    const cleanItems = [];
    items.forEach((item) => {
      const clean = String(item ?? '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        cleanItems.push(clean);
      }
    });
    if (cleanItems.length > 0) {
      copy[groupName] = cleanItems;
    }
  }
  return copy;
}

/**
 * Groups catalog equipment items ({ id, descripcion } or strings) into ordered OLT/HUB groups.
 */
export function groupEquipments(equipos = [], fallbackGroups = null) {
  const list = Array.isArray(equipos) ? equipos : [];
  const buckets = new Map(EQUIPMENT_GROUP_ORDER.map((group) => [group, []]));
  const seen = new Set();

  list.forEach((entry) => {
    const rawName =
      typeof entry === 'string'
        ? entry
        : entry && typeof entry === 'object'
          ? (entry.descripcion ?? entry.nombre ?? '')
          : '';
    const clean = String(rawName ?? '').trim();
    if (!clean || seen.has(clean)) {
      return;
    }
    seen.add(clean);
    buckets.get(classifyEquipmentGroup(clean)).push(clean);
  });

  if (seen.size === 0) {
    return fallbackGroups ? cloneGroups(fallbackGroups) : {};
  }

  const grouped = {};
  for (const group of EQUIPMENT_GROUP_ORDER) {
    const items = buckets.get(group);
    if (items.length > 0) {
      grouped[group] = items;
    }
  }
  return grouped;
}
