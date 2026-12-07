/**
 * Renders an inline <svg><use> referencing a symbol in index.html.
 */
export function renderIcon(name, extraClass = '') {
  const cls = extraClass ? `icon ${extraClass}` : 'icon';
  return `<svg class="${cls}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
}
