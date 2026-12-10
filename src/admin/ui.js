// Small building blocks for the console's screens: elements, icons, fields with error
// messages, dialogs, toasts, the save bar and photo thumbnails.

const PROPERTIES = new Set(['value', 'checked', 'disabled', 'hidden', 'open', 'multiple']);

/** h('button', { class: 'btn', onClick }, 'Save') → <button class="btn">Save</button> */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (PROPERTIES.has(key)) el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const PATHS = {
  back: 'M15 18l-6-6 6-6',
  next: 'M9 18l6-6-6-6',
  plus: 'M12 5v14M5 12h14',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  leaf: 'M5 19c0-8 6-14 15-14 0 9-6 15-14 15 M5 19c3-4 6-7 10-9',
  grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  home: 'M4 11l8-7 8 7 M6 9.5V20h12V9.5',
  phone: 'M6 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z',
  award: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M8.5 13.5L7 21l5-3 5 3-1.5-7.5',
  trash: 'M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
  star: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.3L12 17.5 6.5 20.4l1-6.3L3 9.7l6.2-.9z',
  up: 'M12 19V5 M6 11l6-6 6 6',
  down: 'M12 5v14 M6 13l6 6 6-6',
  check: 'M5 12.5l4.5 4.5L19 7',
  alert: 'M12 8v5 M12 16.5v.5 M10.3 3.8L2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0z',
  open: 'M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6',
  logout: 'M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10',
  sync: 'M20 11a8 8 0 0 0-14.6-4.5L4 8 M4 4v4h4 M4 13a8 8 0 0 0 14.6 4.5L20 16 M20 20v-4h-4',
  edit: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
};

export function icon(name, { filled = false } = {}) {
  const span = h('span', { class: 'icon', 'aria-hidden': 'true' });
  span.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${PATHS[name]}"/></svg>`;
  return span;
}

export function button(label, { icon: iconName, tone = 'secondary', size, onClick, type = 'button', ...rest } = {}) {
  return h('button', { type, class: ['btn', `btn--${tone}`, size && `btn--${size}`].filter(Boolean).join(' '), onClick, ...rest }, iconName && icon(iconName), h('span', null, label));
}

// ------------------------------------------------------------------ fields and errors

let fieldId = 0;

/**
 * A labelled box around any control, with a hint and a red error message when needed.
 * @returns {{ el: HTMLElement, control: HTMLElement, setError(message: string): void, clearError(): void }}
 */
export function field({ label, hint, required = false, optional = false }, control) {
  const id = control.id || `field-${(fieldId += 1)}`;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(control.tagName)) control.id = id;
  const error = h('p', { class: 'field__error', id: `${id}-error`, hidden: true }, icon('alert'), h('span'));
  const el = h(
    'div',
    { class: 'field' },
    h('label', { class: 'field__label', for: id }, label, required && h('span', { class: 'field__req' }, ' (needed)'), optional && h('span', { class: 'field__opt' }, ' (you can leave this empty)')),
    hint && h('p', { class: 'field__hint' }, hint),
    control,
    error,
  );
  const api = {
    el,
    control,
    setError(message) {
      el.classList.add('field--error');
      error.querySelector('span').textContent = message;
      error.hidden = false;
      control.setAttribute?.('aria-invalid', 'true');
      control.setAttribute?.('aria-describedby', error.id);
    },
    clearError() {
      el.classList.remove('field--error');
      error.hidden = true;
      control.removeAttribute?.('aria-invalid');
    },
  };
  control.addEventListener('input', () => api.clearError());
  control.addEventListener('change', () => api.clearError());
  return api;
}

export function textInput({ value = '', placeholder = '', type = 'text', inputmode, autocomplete = 'off', onInput } = {}) {
  return h('input', { class: 'input', type, value, placeholder, inputmode, autocomplete, onInput });
}

export function textArea({ value = '', placeholder = '', rows = 5, short = false, onInput } = {}) {
  const area = h('textarea', { class: `input input--area${short ? ' input--short' : ''}`, rows, placeholder, onInput });
  area.value = value;
  const grow = () => {
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight + 2}px`;
  };
  area.addEventListener('input', grow);
  requestAnimationFrame(grow);
  return area;
}

/**
 * Marks every problem, scrolls to the first one, focuses it and shakes it gently.
 * @param {Array<{ field: ReturnType<typeof field>, message: string }>} problems
 * @returns {boolean} true when there were no problems
 */
export function reportProblems(problems) {
  if (!problems.length) return true;
  for (const { field: f, message } of problems) f.setError(message);
  const first = problems[0].field;
  first.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  first.el.classList.remove('field--shake');
  void first.el.offsetWidth; // restart the animation
  first.el.classList.add('field--shake');
  const focusable = first.el.querySelector('input, textarea, button');
  setTimeout(() => focusable?.focus({ preventScroll: true }), 450);
  toast(problems.length === 1 ? 'Almost done. One thing needs fixing: see the red box.' : `Almost done. ${problems.length} things need fixing: see the red boxes.`, { tone: 'error' });
  return false;
}

// ------------------------------------------------------------------ toast, dialogs, busy

let toastHost;
export function toast(message, { tone = 'info', action, duration = 4500 } = {}) {
  toastHost ??= document.body.appendChild(h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }));
  const el = h(
    'div',
    { class: `toast toast--${tone}` },
    icon(tone === 'error' ? 'alert' : 'check'),
    h('span', { class: 'toast__text' }, message),
    action && h('button', { type: 'button', class: 'toast__action', onClick: () => { action.run(); el.remove(); } }, action.label),
  );
  toastHost.replaceChildren(el);
  setTimeout(() => el.remove(), action ? duration + 3000 : duration);
}

/**
 * A simple question with big answer buttons. Resolves with the chosen button's value, or null
 * when the owner taps outside or presses back.
 */
export function ask({ title, message, buttons }) {
  return new Promise((resolve) => {
    const dialog = h(
      'dialog',
      { class: 'dialog' },
      h('h2', { class: 'dialog__title' }, title),
      message && h('p', { class: 'dialog__text' }, message),
      h('div', { class: 'dialog__buttons' }, buttons.map((b) => button(b.label, { tone: b.tone ?? 'secondary', size: 'big', icon: b.icon, onClick: () => dialog.close(b.value ?? b.label) }))),
    );
    dialog.addEventListener('click', (event) => event.target === dialog && dialog.close(''));
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue || null);
      dialog.remove();
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** Covers the screen while something slow happens, so nothing is tapped twice. */
export function busy(message) {
  const text = h('p', { class: 'busy__text' }, message);
  const el = h('div', { class: 'busy', role: 'alertdialog', 'aria-live': 'assertive' }, h('div', { class: 'spinner' }), text, h('p', { class: 'busy__note' }, 'Please keep this page open.'));
  document.body.append(el);
  return { update: (next) => (text.textContent = next), close: () => el.remove() };
}

// ------------------------------------------------------------------ layout pieces

/** Top bar with a big back button and the screen title. */
export function screen({ title, back = '#/', intro }, ...content) {
  return h(
    'div',
    { class: 'screen' },
    h('header', { class: 'topbar' }, h('a', { class: 'topbar__back', href: back }, icon('back'), h('span', null, 'Back')), h('h1', { class: 'topbar__title' }, title)),
    h('main', { class: 'screen__body' }, intro && h('p', { class: 'intro' }, intro), content),
  );
}

export function card(...children) {
  return h('section', { class: 'card' }, children);
}

/** The always-visible Save button at the bottom of an editing screen. */
export function saveBar({ onSave, label = 'Save changes' }) {
  const save = button(label, { tone: 'primary', size: 'big', icon: 'check', onClick: onSave });
  const note = h('p', { class: 'savebar__note' });
  const el = h('div', { class: 'savebar' }, note, save);
  const api = {
    el,
    setDirty(dirty) {
      el.classList.toggle('savebar--dirty', dirty);
      note.textContent = dirty ? 'You have changes that are not saved yet.' : 'No changes yet.';
    },
  };
  api.setDirty(false);
  return api;
}

/**
 * Takes an item out of a list and offers Undo. Undo puts it back next to the item that used
 * to follow it, so it lands in the right place even if other items moved in the meantime.
 * @param {(item: any) => void} [beforeRestore]  e.g. to undo a choice that is no longer allowed
 */
export function removeWithUndo(list, index, { message, refresh, beforeRestore }) {
  const [removed] = list.splice(index, 1);
  const next = list[index];
  refresh();
  toast(message, {
    action: {
      label: 'Undo',
      run: () => {
        beforeRestore?.(removed);
        const at = next ? list.indexOf(next) : -1;
        list.splice(at === -1 ? list.length : at, 0, removed);
        refresh();
      },
    },
  });
}

/** A photo that falls back to the next source if one isn't available yet. Shimmers while loading. */
export function photo(sources, { alt = '', className = 'thumb' } = {}) {
  const img = h('img', { class: `${className} is-loading`, alt, loading: 'lazy', decoding: 'async' });
  let index = 0;
  img.addEventListener('load', () => img.classList.remove('is-loading'));
  img.addEventListener('error', () => {
    index += 1;
    if (index < sources.length) img.src = sources[index];
    else img.classList.replace('is-loading', 'thumb--missing');
  });
  img.src = sources[0];
  return img;
}
