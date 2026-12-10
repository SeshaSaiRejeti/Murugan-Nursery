// Tiny HTML helpers shared by the template engine and components.
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

/** Markup that is already safe and must not be escaped again. */
class SafeHtml {
  constructor(markup) {
    this.markup = markup;
  }
  toString() {
    return this.markup;
  }
}

export const raw = (markup) => new SafeHtml(markup);

function renderValue(v) {
  if (v instanceof SafeHtml) return v.markup;
  if (Array.isArray(v)) return v.map(renderValue).join('');
  if (v == null || v === false) return '';
  return escapeHtml(v);
}

/**
 * Tagged template: interpolated values are escaped unless they are SafeHtml
 * (the result of another html`` call or raw()). Arrays are rendered item by item.
 */
export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += renderValue(values[i]) + strings[i + 1];
  return new SafeHtml(out);
}
