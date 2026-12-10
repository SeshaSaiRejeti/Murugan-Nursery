// Follows a saved change until it is live on the website, so the owner sees
// "Updating…" → "Live on your website". Remembers the change across page reloads.
import { SITE_ROOT } from './config.js';

const STORAGE_KEY = 'murugan-console-pending';
const POLL_MS = 6000;
const SLOW_AFTER_MS = 6 * 60 * 1000;
const GIVE_UP_AFTER_MS = 40 * 60 * 1000;

/** phase: 'idle' | 'updating' | 'slow' | 'live' | 'failed' */
export class DeployWatcher extends EventTarget {
  /** @param {import('./github.js').GitHubRepo} repo */
  constructor(repo) {
    super();
    this.repo = repo;
    this.phase = 'idle';
    this.timer = null;
  }

  /** Starts following a change saved as commit `sha` at `savedAt` (GitHub's clock). */
  follow(sha, savedAt, startedAt = Date.now()) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sha, savedAt, startedAt }));
    this.sha = sha;
    this.savedAt = savedAt;
    this.startedAt = startedAt;
    this.#set('updating');
    clearTimeout(this.timer);
    this.#poll();
  }

  /** Picks up a change saved before the page was reloaded. */
  resume() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved?.sha) this.follow(saved.sha, saved.savedAt, saved.startedAt);
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  /** Stops checking (on sign-out). The pending change is still picked up after the next sign-in. */
  stop() {
    clearTimeout(this.timer);
    this.stopped = true;
  }

  #set(phase) {
    if (phase === this.phase) return;
    this.phase = phase;
    this.dispatchEvent(new Event('change'));
  }

  #stop(phase) {
    clearTimeout(this.timer);
    localStorage.removeItem(STORAGE_KEY);
    this.#set(phase);
  }

  async #isLive() {
    try {
      const response = await fetch(`${SITE_ROOT}version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) return false;
      const live = await response.json();
      // A build made after this change was saved includes it, even if a later save triggered it.
      return live.commit === this.sha || Date.parse(live.builtAt) > Date.parse(this.savedAt);
    } catch {
      return false;
    }
  }

  async #poll() {
    if (this.stopped) return;
    if (await this.#isLive()) return this.#stop('live');
    const build = await this.repo.buildFor(this.sha);
    if (build?.conclusion === 'failure') return this.#stop('failed');
    const waited = Date.now() - this.startedAt;
    if (waited > GIVE_UP_AFTER_MS) return this.#stop('failed');
    if (waited > SLOW_AFTER_MS) this.#set('slow');
    if (this.stopped) return;
    this.timer = setTimeout(() => this.#poll(), POLL_MS);
  }
}
