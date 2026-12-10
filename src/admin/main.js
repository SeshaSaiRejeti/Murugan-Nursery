// The owner's console: sign in, load the website's content, and show the screens.
import './admin.css';
import { REPO, BRANCH } from './config.js';
import { GitHubRepo, describeError } from './github.js';
import { ContentStore, CONTENT_FOLDERS } from './store.js';
import { DeployWatcher } from './deploy.js';
import { Router } from './router.js';
import { ask } from './ui.js';
import { loginScreen, messageScreen, loadingScreen } from './screens/login.js';
import { dashboard } from './screens/dashboard.js';
import { productList } from './screens/products.js';
import { productEditor } from './screens/product.js';
import { galleryEditor } from './screens/gallery.js';
import { homePhotosEditor } from './screens/home-photos.js';
import { contactEditor } from './screens/contact.js';
import { awardsEditor } from './screens/awards.js';

const TOKEN_KEY = 'murugan-console-token';
const app = document.getElementById('app');
const show = (el) => app.replaceChildren(el);
let session = null; // { router, deploy } while signed in

/** A login link ends in "#login=<code>": keep the code on this phone and hide it from the address bar. */
function takeCodeFromLink() {
  const match = location.hash.match(/^#login=([\w-]+)$/);
  if (!match) return;
  localStorage.setItem(TOKEN_KEY, match[1]);
  history.replaceState(null, '', `${location.pathname}${location.search}#/`);
}

function savedCode() {
  // Codes left by the old test console are never used: they are usually expired test tokens.
  localStorage.removeItem('sveltia-cms.user');
  return localStorage.getItem(TOKEN_KEY);
}

async function signOut() {
  const answer = await ask({
    title: 'Sign out of this phone?',
    message: 'You will need your login link again to make changes.',
    buttons: [
      { label: 'Sign out', value: 'out', tone: 'danger', icon: 'logout' },
      { label: 'Cancel', value: 'cancel' },
    ],
  });
  if (answer !== 'out') return;
  localStorage.removeItem(TOKEN_KEY);
  start();
}

async function start(problem) {
  session?.router.stop();
  session?.deploy.pause();
  session = null;
  const code = savedCode();
  if (!code) {
    show(loginScreen({ problem, onCode: (value) => { localStorage.setItem(TOKEN_KEY, value); start(); } }));
    return;
  }

  show(loadingScreen('Opening your website editor…'));
  const repo = new GitHubRepo({ repo: REPO, branch: BRANCH, token: code, watched: CONTENT_FOLDERS });
  const store = new ContentStore(repo);
  try {
    await repo.checkAccess();
    await store.load();
  } catch (error) {
    console.error(error);
    if (error.kind === 'login' || error.kind === 'not-allowed') {
      localStorage.removeItem(TOKEN_KEY);
      start(error.kind === 'login' ? 'This login no longer works. Ask your website developer for a new login link.' : describeError(error));
      return;
    }
    show(messageScreen({ title: 'Could not open the editor', message: error.kind ? describeError(error) : error.message, actionLabel: 'Try again', onAction: () => start() }));
    return;
  }

  const deploy = new DeployWatcher(repo);
  /** What every screen gets. Screens return { el, isDirty? } (see router.js). */
  const ctx = { store, deploy, handoff: {}, signOut, reload: () => start(), navigate: (hash, options) => router.navigate(hash, options) };
  const router = new Router(app, [
    [/^#\/?$/, () => dashboard(ctx)],
    [/^#\/products$/, () => productList(ctx)],
    [/^#\/product\/new$/, () => productEditor(ctx, null)],
    [/^#\/product\/([\w-]+)$/, (slug) => productEditor(ctx, slug)],
    [/^#\/gallery$/, () => galleryEditor(ctx)],
    [/^#\/home-photos$/, () => homePhotosEditor(ctx)],
    [/^#\/contact$/, () => contactEditor(ctx)],
    [/^#\/awards$/, () => awardsEditor(ctx)],
  ]);
  session = { router, deploy };
  router.start();
  deploy.resume();
}

takeCodeFromLink();
start();
