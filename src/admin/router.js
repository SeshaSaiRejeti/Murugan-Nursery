// Moves between screens using the address after "#", so the phone's back button works.
// Asks before leaving a screen with changes that are not saved.
import { ask } from './ui.js';

export class Router {
  /**
   * @param {HTMLElement} root
   * @param {Array<[RegExp, (...params: string[]) => {el: HTMLElement, isDirty?: () => boolean}]>} routes
   */
  constructor(root, routes) {
    this.root = root;
    this.routes = routes;
    this.current = null;
    this.currentHash = '';
    this.listeners = new AbortController();
  }

  start() {
    const { signal } = this.listeners;
    window.addEventListener('hashchange', () => this.#onHashChange(), { signal });
    window.addEventListener('beforeunload', (event) => this.current?.isDirty?.() && event.preventDefault(), { signal });
    this.#render();
  }

  /** Stops listening (on sign-out), so a later sign-in starts clean. */
  stop() {
    this.listeners.abort();
    this.current = null;
  }

  /** Goes to a screen. `force` skips the "not saved" question (used right after saving). */
  navigate(hash, { force = false } = {}) {
    if (force) this.current = null;
    if (location.hash === hash) this.#render();
    else location.hash = hash;
  }

  async #onHashChange() {
    if (this.current?.isDirty?.()) {
      history.pushState(null, '', this.currentHash || '#/'); // stay put while asking
      const answer = await ask({
        title: 'Leave without saving?',
        message: 'You changed things on this page but did not tap Save.',
        buttons: [
          { label: 'Stay here', value: 'stay', tone: 'primary' },
          { label: 'Leave without saving', value: 'leave', tone: 'danger' },
        ],
      });
      if (answer !== 'leave') return;
      // The entry before the one just pushed is the one the owner wanted: going back to it
      // avoids leaving the abandoned screen in the history for the next Back press.
      this.current = null;
      history.back();
      return;
    }
    this.#render();
  }

  #render() {
    const hash = location.hash || '#/';
    for (const [pattern, makeScreen] of this.routes) {
      const match = hash.match(pattern);
      if (!match) continue;
      this.current = makeScreen(...match.slice(1));
      this.currentHash = hash;
      this.root.replaceChildren(this.current.el);
      window.scrollTo(0, 0);
      return;
    }
    location.replace('#/');
  }
}
