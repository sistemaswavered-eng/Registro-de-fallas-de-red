import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STORAGE_KEY } from '../js/config.js';
import {
  THEME_COLORS,
  applyTheme,
  getNextTheme,
  initTheme,
  normalizeTheme,
} from '../js/ui/theme.js';

function createAttrTarget() {
  const attrs = new Map();
  return {
    setAttribute(name, value) {
      attrs.set(name, String(value));
    },
    removeAttribute(name) {
      attrs.delete(name);
    },
    getAttribute(name) {
      return attrs.has(name) ? attrs.get(name) : null;
    },
  };
}

function createMockDocument() {
  const documentElement = createAttrTarget();
  const meta = createAttrTarget();
  const btn = createAttrTarget();
  const listeners = new Map();

  btn.addEventListener = (type, fn) => {
    if (!listeners.has(type)) listeners.set(type, []);
    listeners.get(type).push(fn);
  };
  btn.click = () => {
    for (const fn of listeners.get('click') || []) {
      fn();
    }
  };

  return {
    documentElement,
    meta,
    btn,
    getElementById(id) {
      return id === 'btnThemeToggle' ? btn : null;
    },
    querySelector(selector) {
      return selector === 'meta[name="theme-color"]' ? meta : null;
    },
  };
}

function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, val) => data.set(key, String(val)),
  };
}

describe('theme controller', () => {
  it('normalizes theme values safely', () => {
    assert.equal(normalizeTheme('dark'), 'dark');
    assert.equal(normalizeTheme('light'), 'light');
    assert.equal(normalizeTheme(null), 'light');
    assert.equal(normalizeTheme(undefined), 'light');
    assert.equal(normalizeTheme('sepia'), 'light');
  });

  it('computes the next theme', () => {
    assert.equal(getNextTheme('light'), 'dark');
    assert.equal(getNextTheme('dark'), 'light');
  });

  it('applies dark and light theme attributes, meta theme-color, and switch ARIA state', () => {
    const doc = createMockDocument();

    assert.equal(applyTheme('dark', doc), 'dark');
    assert.equal(doc.documentElement.getAttribute('data-theme'), 'dark');
    assert.equal(doc.meta.getAttribute('content'), THEME_COLORS.dark);
    assert.equal(doc.btn.getAttribute('aria-checked'), 'true');
    assert.equal(doc.btn.getAttribute('aria-label'), 'Desactivar modo oscuro');

    assert.equal(applyTheme('light', doc), 'light');
    assert.equal(doc.documentElement.getAttribute('data-theme'), null);
    assert.equal(doc.meta.getAttribute('content'), THEME_COLORS.light);
    assert.equal(doc.btn.getAttribute('aria-checked'), 'false');
    assert.equal(doc.btn.getAttribute('aria-label'), 'Activar modo oscuro');
  });

  it('initializes from saved theme and persists toggles on click', () => {
    const doc = createMockDocument();
    const storage = createMemoryStorage({ [`${STORAGE_KEY}_theme`]: 'dark' });

    const initial = initTheme({ doc, storage });
    assert.equal(initial, 'dark');
    assert.equal(doc.documentElement.getAttribute('data-theme'), 'dark');
    assert.equal(doc.btn.getAttribute('aria-checked'), 'true');

    doc.btn.click();
    assert.equal(doc.documentElement.getAttribute('data-theme'), null);
    assert.equal(doc.btn.getAttribute('aria-checked'), 'false');
    assert.equal(storage.getItem(`${STORAGE_KEY}_theme`), 'light');

    doc.btn.click();
    assert.equal(doc.documentElement.getAttribute('data-theme'), 'dark');
    assert.equal(doc.btn.getAttribute('aria-checked'), 'true');
    assert.equal(storage.getItem(`${STORAGE_KEY}_theme`), 'dark');
  });

  it('falls back to light and toggles in memory when storage throws', () => {
    const doc = createMockDocument();
    const throwingStorage = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('SecurityError');
      },
    };

    const initial = initTheme({ doc, storage: throwingStorage });
    assert.equal(initial, 'light');
    assert.equal(doc.documentElement.getAttribute('data-theme'), null);

    doc.btn.click();
    assert.equal(doc.documentElement.getAttribute('data-theme'), 'dark');
    assert.equal(doc.btn.getAttribute('aria-checked'), 'true');

    doc.btn.click();
    assert.equal(doc.documentElement.getAttribute('data-theme'), null);
    assert.equal(doc.btn.getAttribute('aria-checked'), 'false');
  });
});
