import { loadTheme, saveTheme } from '../services/storage.js';

export const THEME_COLORS = {
  light: '#112236',
  dark: '#0b1220',
};

/**
 * Normalizes any raw theme value to 'dark' or 'light'.
 */
export function normalizeTheme(value) {
  return value === 'dark' ? 'dark' : 'light';
}

/**
 * Returns the opposite theme from the current one.
 */
export function getNextTheme(current) {
  return normalizeTheme(current) === 'dark' ? 'light' : 'dark';
}

/**
 * Applies the normalized theme to the document root, theme-color meta, and sidebar toggle.
 */
export function applyTheme(theme, doc = document) {
  const normalized = normalizeTheme(theme);
  const isDark = normalized === 'dark';

  const root = doc?.documentElement;
  if (root) {
    if (isDark) {
      root.setAttribute('data-theme', 'dark');
    } else {
      root.removeAttribute('data-theme');
    }
  }

  const meta = doc?.querySelector?.('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', THEME_COLORS[normalized]);
  }

  const toggleBtn = doc?.getElementById?.('btnThemeToggle');
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-checked', String(isDark));
    toggleBtn.setAttribute(
      'aria-label',
      isDark ? 'Desactivar modo oscuro' : 'Activar modo oscuro'
    );
  }

  return normalized;
}

/**
 * Initializes the theme from storage and wires the sidebar dark mode toggle switch.
 */
export function initTheme({
  doc = document,
  storage = globalThis.localStorage,
} = {}) {
  let current = applyTheme(loadTheme(storage), doc);

  const toggleBtn = doc?.getElementById?.('btnThemeToggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      current = applyTheme(getNextTheme(current), doc);
      saveTheme(current, storage);
    });
  }

  return current;
}
