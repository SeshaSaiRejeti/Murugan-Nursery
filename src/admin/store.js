// The website's content as the console sees it: loaded from GitHub, edited on screens as
// copies, and saved back as one commit per "Save" tap.
import { CONTENT_FILES, PRODUCTS_DIR, UPLOADS_DIR, UPLOADS_URL } from './config.js';
import { slugify, photoUrl, photoUrlsIn, newestFirst } from '../../build/rules.js';

/** The folders a save depends on (see GitHubRepo's `watched` option). */
export const CONTENT_FOLDERS = ['src/content', UPLOADS_DIR];

const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`;
const fileName = (path) => path.split('/').pop();
export const copy = (value) => structuredClone(value);
const byNewest = (a, b) => newestFirst(a.data, b.data);

export class ContentStore {
  /** @param {import('./github.js').GitHubRepo} repo */
  constructor(repo) {
    this.repo = repo;
    this.base = null; // the snapshot (commit + file shas) the content was loaded from
    this.content = null; // { settings, home, gallery, achievements }
    this.products = []; // [{ slug, data }]
    this.uploads = new Set(); // "/uploads/<file>" paths that exist in the repo
  }

  async load() {
    const base = await this.repo.snapshot();
    const readJson = async (path) => {
      const sha = base.files.get(path);
      if (!sha) throw new Error(`The file ${path} is missing from the website.`);
      return JSON.parse(await this.repo.readText(sha));
    };
    const productPaths = [...base.files.keys()].filter((path) => path.startsWith(`${PRODUCTS_DIR}/`) && path.endsWith('.json'));
    const [settings, home, gallery, achievements, products] = await Promise.all([
      readJson(CONTENT_FILES.settings),
      readJson(CONTENT_FILES.home),
      readJson(CONTENT_FILES.gallery),
      readJson(CONTENT_FILES.achievements),
      Promise.all(productPaths.map(async (path) => ({ slug: fileName(path).replace(/\.json$/, ''), data: await readJson(path) }))),
    ]);
    for (const product of products) product.data.photos = (product.data.photos ?? []).map(photoUrl).filter(Boolean);
    this.base = base;
    this.content = { settings, home, gallery, achievements };
    this.products = products.sort(byNewest);
    this.uploads = new Set([...base.files.keys()].filter((path) => path.startsWith(`${UPLOADS_DIR}/`)).map((path) => UPLOADS_URL + fileName(path)));
  }

  /** A copy of one content file ("settings", "home", "gallery", "achievements") to edit. */
  draft(name) {
    return copy(this.content[name]);
  }

  /** A copy of one product to edit, or null if there is no such product. */
  draftProduct(slug) {
    const found = this.products.find((p) => p.slug === slug);
    return found ? copy(found.data) : null;
  }

  /** A file name for a new product that no other product uses. */
  newProductSlug(name) {
    const base = slugify(name) || 'product';
    const taken = new Set(this.products.map((p) => p.slug));
    let slug = base;
    for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;
    return slug;
  }

  /** Captions the owner already wrote for a photo, to reuse as its description elsewhere. */
  captionFor(photo) {
    const inGallery = this.content.gallery.photos?.find((g) => g.photo === photo)?.caption;
    const inProduct = this.products.find((p) => p.data.photos?.[0] === photo)?.data.photo_description;
    return inGallery || inProduct || '';
  }

  /**
   * Saves one screen's changes, plus any new photos, as one commit. Photos that nothing on the
   * website uses any more are deleted in the same commit.
   * Fails with GitHubError 'out-of-date' if the content changed elsewhere since it was loaded.
   * @param {object} change
   * @param {string} change.message                    what changed, for the history
   * @param {object} [change.content]                  edited content files by name
   * @param {{slug: string, data: object}} [change.product]  a product to add or update
   * @param {string} [change.removeProduct]            slug of a product to delete
   * @param {Array<import('./photos.js').PreparedPhoto>} [change.photos]  new photos
   * @param {(step: {uploaded: number, total: number}) => void} [onProgress]
   * @returns {Promise<{sha: string, date: string}>}
   */
  async save(change, onProgress) {
    const content = { ...this.content, ...copy(change.content ?? {}) };
    let products = this.products.filter((p) => p.slug !== change.removeProduct && p.slug !== change.product?.slug);
    if (change.product) products = [...products, copy(change.product)];
    products.sort(byNewest);

    const used = photoUrlsIn(content, products.map((p) => p.data));
    const newPhotos = (change.photos ?? []).filter((photo) => used.has(photo.url));
    const changes = [
      ...newPhotos.map((photo) => ({ path: photo.repoPath, blob: photo.blob })),
      ...Object.keys(change.content ?? {}).map((name) => ({ path: CONTENT_FILES[name], text: toJson(content[name]) })),
      ...(change.product ? [{ path: `${PRODUCTS_DIR}/${change.product.slug}.json`, text: toJson(change.product.data) }] : []),
      ...(change.removeProduct ? [{ path: `${PRODUCTS_DIR}/${change.removeProduct}.json`, remove: true }] : []),
      ...[...this.uploads].filter((url) => !used.has(url)).map((url) => ({ path: `${UPLOADS_DIR}/${fileName(url)}`, remove: true })),
    ];

    const saved = await this.repo.commit(`Console: ${change.message}`, changes, { base: this.base, onProgress });
    // The commit is saved now; failing to re-read it only means a later save may ask to reload.
    this.base = await this.repo.snapshot({ sha: saved.sha, treeSha: saved.treeSha }).catch(() => ({ commit: saved.sha, files: this.base.files }));
    this.content = content;
    this.products = products;
    this.uploads = new Set([...[...this.uploads].filter((url) => used.has(url)), ...newPhotos.map((p) => p.url)]);
    return saved;
  }
}
