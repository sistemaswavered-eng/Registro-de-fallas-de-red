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
