// Talks to GitHub: reads the website's files and saves changes as one commit.
// Every failure becomes a GitHubError with a `kind`, so screens can explain it in plain words.

const API = 'https://api.github.com';

export class GitHubError extends Error {
  /** @param {'offline'|'auth'|'forbidden'|'conflict'|'notfound'|'server'} kind */
  constructor(kind, status = 0) {
    super(`GitHub request failed: ${kind}${status ? ` (${status})` : ''}`);
    this.kind = kind;
    this.status = status;
  }
}

function kindFor(status) {
  if (status === 401) return 'auth';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notfound';
  if (status === 409 || status === 422) return 'conflict';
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
  constructor({ repo, branch, token }) {
    this.repo = repo;
    this.branch = branch;
    this.token = token;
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
    if (!response.ok) throw new GitHubError(kindFor(response.status), response.status);
    return response.status === 204 ? null : response.json();
  }

  /** Throws GitHubError('auth') when the login code is wrong or expired. */
  async checkAccess() {
    await this.request('');
  }

  async headCommit() {
    const ref = await this.request(`/git/ref/heads/${this.branch}`);
    const commit = await this.request(`/git/commits/${ref.object.sha}`);
    return { sha: ref.object.sha, treeSha: commit.tree.sha };
  }

  /** All files under the given folders at the latest commit: [{ path, sha }]. */
  async listFiles(folders) {
    const head = await this.headCommit();
    const tree = await this.request(`/git/trees/${head.treeSha}?recursive=1`);
    const files = tree.tree
      .filter((item) => item.type === 'blob' && folders.some((folder) => item.path.startsWith(`${folder}/`)))
      .map(({ path, sha }) => ({ path, sha }));
    return { commit: head.sha, files };
  }

  async readText(blobSha) {
    const blob = await this.request(`/git/blobs/${blobSha}`);
    return decodeBase64Text(blob.content);
  }

  /**
   * Saves all changes as a single commit, so the site never sees half a change.
   * @param {string} message
   * @param {Array<{path: string, text?: string, blob?: Blob, remove?: boolean}>} changes
   * @param {(step: {uploaded: number, total: number}) => void} [onProgress]
   * @returns {Promise<{sha: string, date: string}>} the new commit and when GitHub recorded it
   */
  async commit(message, changes, onProgress = () => {}) {
    const photos = changes.filter((c) => c.blob);
    const entries = [];
    let uploaded = 0;
    for (const change of changes) {
      const entry = { path: change.path, mode: '100644', type: 'blob' };
      if (change.remove) entry.sha = null;
      else if (change.blob) {
        onProgress({ uploaded, total: photos.length });
        const content = await blobToBase64(change.blob);
        entry.sha = (await this.request('/git/blobs', { method: 'POST', body: { content, encoding: 'base64' } })).sha;
        uploaded += 1;
      } else entry.content = change.text;
      entries.push(entry);
    }
    onProgress({ uploaded, total: photos.length });

    // If something else was saved in the meantime, rebuild on top of it and try again.
    for (let attempt = 1; ; attempt += 1) {
      const head = await this.headCommit();
      const tree = await this.request('/git/trees', { method: 'POST', body: { base_tree: head.treeSha, tree: entries } });
      const commit = await this.request('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [head.sha] } });
      try {
        await this.request(`/git/refs/heads/${this.branch}`, { method: 'PATCH', body: { sha: commit.sha, force: false } });
        return { sha: commit.sha, date: commit.committer.date };
      } catch (error) {
        if (error.kind !== 'conflict' || attempt >= 3) throw error;
      }
    }
  }

  /**
   * The website build started by a commit, or undefined when this login isn't allowed to see
   * builds (that needs the token's "Actions: read" permission, which is optional).
   */
  async buildFor(commitSha) {
    try {
      const runs = await this.request(`/actions/runs?head_sha=${commitSha}&per_page=1`);
      return runs.workflow_runs[0] ?? null;
    } catch {
      return undefined;
    }
  }
}
