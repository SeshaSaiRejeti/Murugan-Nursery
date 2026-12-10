// Shown when this phone is not signed in yet (or the login stopped working).
import { h, icon, button, field, textInput } from '../ui.js';

export function loginScreen({ problem, onCode }) {
  const code = field({ label: 'Login code' }, textInput({ placeholder: 'github_pat_…' }));
  const signIn = () => {
    const value = code.control.value.trim();
    if (!value) return code.setError('Please paste the login code first.');
    onCode(value);
  };
  return h(
    'div',
    { class: 'screen screen--login' },
    h(
      'main',
      { class: 'login' },
      h('img', { class: 'login__logo', src: `${import.meta.env.BASE_URL}brand/logo-192.png`, alt: '', width: 96, height: 96 }),
      h('h1', { class: 'login__title' }, 'Edit your website'),
      problem && h('p', { class: 'notice notice--bad' }, icon('alert'), h('span', null, problem)),
      h('p', { class: 'login__text' }, 'To start, open the login link your website developer sent you on WhatsApp. You only need to do this once on this phone.'),
      h('details', { class: 'help' }, h('summary', null, 'I have a login code instead'), code.el, button('Sign in', { tone: 'primary', size: 'big', onClick: signIn })),
    ),
  );
}

export function messageScreen({ title, message, actionLabel, onAction }) {
  return h(
    'div',
    { class: 'screen screen--login' },
    h('main', { class: 'login' }, h('h1', { class: 'login__title' }, title), h('p', { class: 'login__text' }, message), actionLabel && button(actionLabel, { tone: 'primary', size: 'big', iconName: 'sync', onClick: onAction })),
  );
}

export function loadingScreen(message) {
  return h('div', { class: 'screen screen--login' }, h('main', { class: 'login' }, h('div', { class: 'spinner' }), h('p', { class: 'login__text' }, message)));
}
