// "Is my change on the website yet?" A card that follows the DeployWatcher.
import { SITE_ROOT } from './config.js';
import { h, icon } from './ui.js';

const MESSAGES = {
  idle: { tone: 'ok', icon: 'check', title: 'Your website is up to date.' },
  updating: { tone: 'busy', icon: 'sync', title: 'Updating your website…', text: 'Your saved changes will appear in about 1 to 2 minutes.' },
  slow: { tone: 'busy', icon: 'sync', title: 'Still updating…', text: 'This takes a few more minutes when many photos were added. You can close this page.' },
  live: { tone: 'ok', icon: 'check', title: 'Your changes are live on your website.', link: true },
  failed: {
    tone: 'bad',
    icon: 'alert',
    title: 'Your last change did not reach the website.',
    text: 'Your website is still showing the old version. Please tell your website developer.',
  },
};

/**
 * @param {import('./deploy.js').DeployWatcher} watcher
 * @param {{ compact?: boolean }} options  compact cards hide the "up to date" state
 */
export function deployStatus(watcher, { compact = false } = {}) {
  const el = h('div', { class: 'status', role: 'status' });
  const render = () => {
    if (!el.isConnected && el.dataset.mounted) return watcher.removeEventListener('change', render);
    const message = MESSAGES[watcher.phase];
    el.hidden = compact && watcher.phase === 'idle';
    el.className = `status status--${message.tone}${compact ? ' status--compact' : ''}`;
    el.replaceChildren(
      icon(message.icon),
      h(
        'div',
        { class: 'status__body' },
        h('strong', null, message.title),
        message.text && !compact && h('span', null, message.text),
        message.link && h('a', { href: SITE_ROOT, target: '_blank', rel: 'noopener' }, 'See my website'),
      ),
    );
  };
  watcher.addEventListener('change', render);
  render();
  requestAnimationFrame(() => (el.dataset.mounted = '1'));
  return el;
}
