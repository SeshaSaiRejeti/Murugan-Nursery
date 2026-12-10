// Talks to GitHub: reads the website's files and saves changes as one commit.
// Every failure becomes a GitHubError whose `kind` says what went wrong, and describeError()
// turns that into plain words for the owner.

const API = 'https://api.github.com';

/**
 * kind:
 *  - 'offline'      no internet connection
 *  - 'login'        the login code is wrong, expired or cancelled
 *  - 'not-allowed'  the login works but may not change this website
 *  - 'rate-limited' GitHub asked us to slow down
 *  - 'out-of-date'  the website changed since this page loaded; reload before saving
 *  - 'busy'         another save landed at the same moment; trying again is safe
 *  - 'server'       anything else
 */
export class GitHubError extends Error {
  constructor(kind, status = 0) {
    super(`GitHub request failed: ${kind}${status ? ` (${status})` : ''}`);
    this.kind = kind;
    this.status = status;
  }
}

export function describeError(error) {
  switch (error?.kind) {
    case 'offline':
      return 'There is no internet connection right now. Check your mobile data or Wi-Fi, then try again.';
    case 'login':
      return 'Your login has expired. Ask your website developer for a new login link.';
    case 'not-allowed':
      return 'This login is not allowed to make changes. Ask your website developer for a new login link.';
    case 'rate-limited':
      return 'Too many changes were sent in a short time. Wait 5 minutes, then try again.';
    case 'out-of-date':
      return 'Your website was changed from another phone or computer since you opened this page.';
    case 'busy':
      return 'Another change was being saved at the same moment. Please try again.';
    default:
      return 'Something went wrong while talking to the website. Wait a minute, then try again.';
  }
}

function kindFor(response) {
  const { status, headers } = response;
  if (status === 401) return 'login';
  if (status === 429 || (status === 403 && (headers.get('x-ratelimit-remaining') === '0' || headers.has('retry-after')))) return 'rate-limited';
  if (status === 403) return 'not-allowed';
  return 'server';
}

function decodeBase64Text(base64) {
  const bytes = Uint8Array.from(atob(base64.replace(/\s/g, '')), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export class GitHubRepo {
  /**
   * @param {object} options
   * @param {string[]} options.watched  folders whose files a save depends on; if any of them
   *   changed on GitHub since loading, saving stops with 'out-of-date' instead of overwriting
   */
  constructor({ repo, branch, token, watched }) {
    this.repo = repo;
    this.branch = branch;
    this.token = token;
    this.watched = watched;
  }

  async request(path, { method = 'GET', body } = {}) {
    let response;
    try {
      response = await fetch(`${API}/repos/${this.repo}${path}`, {
        method,
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new GitHubError('offline');
    }
    if (!response.ok) throw new GitHubError(kindFor(response), response.status);
    return response.status === 204 ? null : response.json();
  }

  /** Fails with 'login' or 'not-allowed' before the owner starts editing, not at the first save. */
  async checkAccess() {
    let info;
    try {
      info = await this.request('');
    } catch (error) {
      if (error.status === 404) throw new GitHubError('login', 404); // a code for another repository
      throw error;
    }
    if (info.permissions && !info.permissions.push) throw new GitHubError('not-allowed');
  }

  async headCommit() {
    const ref = await this.request(`/git/ref/heads/${this.branch}`);
    const commit = await this.request(`/git/commits/${ref.object.sha}`);
    return { sha: ref.object.sha, treeSha: commit.tree.sha };
  }

  /**
   * The watched folders' files at the latest commit.
   * @returns {Promise<{commit: string, files: Map<string, string>}>} files maps path → blob sha
   */
  async snapshot(head) {
    head ??= await this.headCommit();
    const tree = await this.request(`/git/trees/${head.treeSha}?recursive=1`);
    const files = new Map(
      tree.tree
        .filter((item) => item.type === 'blob' && this.watched.some((folder) => item.path.startsWith(`${folder}/`)))
        .map((item) => [item.path, item.sha]),
    );
    return { commit: head.sha, files };
  }

  async readText(blobSha) {
    const blob = await this.request(`/git/blobs/${blobSha}`);
    return decodeBase64Text(blob.content);
  }

  /**
   * Saves all changes as a single commit, so the website never sees half a change.
   * If GitHub moved on since `base` was loaded, the commit is rebuilt on top only when nothing
   * in the watched folders changed; otherwise it fails with 'out-of-date' rather than overwrite.
   * @param {string} message
   * @param {Array<{path: string, text?: string, blob?: Blob, remove?: boolean}>} changes
   * @param {object} options
   * @param {{commit: string, files: Map<string, string>}} options.base  the snapshot the edits were made on
   * @param {(step: {uploaded: number, total: number}) => void} [options.onProgress]
   * @returns {Promise<{sha: string, treeSha: string, date: string}>} the new commit and when GitHub recorded it
   */
  async commit(message, changes, { base, onProgress = () => {} }) {
    const total = changes.filter((c) => c.blob).length;
    const entries = [];
    let uploaded = 0;
    for (const change of changes) {
      const entry = { path: change.path, mode: '100644', type: 'blob' };
      if (change.remove) entry.sha = null;
      else if (change.blob) {
        onProgress({ uploaded, total });
        const content = await blobToBase64(change.blob);
        entry.sha = (await this.request('/git/blobs', { method: 'POST', body: { content, encoding: 'base64' } })).sha;
        uploaded += 1;
      } else entry.content = change.text;
      entries.push(entry);
    }
    onProgress({ uploaded, total });

    for (let attempt = 1; ; attempt += 1) {
      const head = await this.headCommit();
      if (head.sha !== base.commit) {
        const now = await this.snapshot(head);
        const changed = now.files.size !== base.files.size || [...now.files].some(([path, sha]) => base.files.get(path) !== sha);
        if (changed) throw new GitHubError('out-of-date');
      }
      const tree = await this.request('/git/trees', { method: 'POST', body: { base_tree: head.treeSha, tree: entries } });
      const commit = await this.request('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [head.sha] } });
      try {
        await this.request(`/git/refs/heads/${this.branch}`, { method: 'PATCH', body: { sha: commit.sha, force: false } });
        return { sha: commit.sha, treeSha: tree.sha, date: commit.committer.date };
      } catch (error) {
        // 422 here means "not a fast-forward": another commit landed between our reads and now.
        if (error.status !== 422) throw error;
        if (attempt >= 3) throw new GitHubError('busy', 422);
      }
    }
  }

  /**
   * How the website build for a commit is going: 'running', 'failed', 'done', or 'unknown'
   * (no build seen yet, or this login may not see builds, which needs "Actions: read").
   */
  async buildState(commitSha) {
    try {
      const runs = await this.request(`/actions/runs?head_sha=${commitSha}&per_page=1`);
      const run = runs.workflow_runs[0];
      if (!run) return 'unknown';
      if (run.status !== 'completed') return 'running';
      return ['failure', 'timed_out', 'startup_failure'].includes(run.conclusion) ? 'failed' : 'done';
    } catch (error) {
      if (error.status === 403 || error.status === 404) return 'unknown';
      throw error;
    }
  }
}
