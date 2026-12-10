// The website's content as the console sees it: loaded once from GitHub, edited on screens
// as copies, and saved back as one commit per "Save" tap.
import { CONTENT_FILES, PRODUCTS_DIR, UPLOADS_DIR, UPLOADS_URL } from './config.js';
import { slugify } from '../../build/rules.js';

const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`;
const fileName = (path) => path.split('/').pop();
export const copy = (value) => structuredClone(value);

/** Every photo the website still uses, as "/uploads/<file>" paths. */
function photosInUse({ home, gallery, achievements }, products) {
  const used = new Set([home.hero_photo, home.about_photo, home.custom_photo]);
  for (const item of gallery.photos ?? []) used.add(item.photo);
  for (const item of achievements.certificates ?? []) used.add(item.photo);
  for (const product of products) for (const photo of product.data.photos ?? []) used.add(photo);
  used.delete(undefined);
  used.delete('');
  return used;
}

const newestFirst = (a, b) => (Date.parse(b.data.added) || 0) - (Date.parse(a.data.added) || 0) || a.data.name.localeCompare(b.data.name);

export class ContentStore {
  /** @param {import('./github.js').GitHubRepo} repo */
  constructor(repo) {
    this.repo = repo;
    this.content = null; // { settings, home, gallery, achievements }
    this.products = []; // [{ slug, data }]
    this.uploads = new Set(); // "/uploads/<file>" paths that exist in the repo
  }

  async load() {
    const { files } = await this.repo.listFiles(['src/content', UPLOADS_DIR]);
    const readJson = async (path) => {
      const file = files.find((f) => f.path === path);
      if (!file) throw new Error(`The file ${path} is missing from the website.`);
      return JSON.parse(await this.repo.readText(file.sha));
    };
    const productFiles = files.filter((f) => f.path.startsWith(`${PRODUCTS_DIR}/`) && f.path.endsWith('.json'));
    const [settings, home, gallery, achievements, products] = await Promise.all([
      readJson(CONTENT_FILES.settings),
      readJson(CONTENT_FILES.home),
      readJson(CONTENT_FILES.gallery),
      readJson(CONTENT_FILES.achievements),
      Promise.all(productFiles.map(async (f) => ({ slug: fileName(f.path).replace(/\.json$/, ''), data: await readJson(f.path) }))),
    ]);
    this.content = { settings, home, gallery, achievements };
    this.products = products.sort(newestFirst);
    this.uploads = new Set(files.filter((f) => f.path.startsWith(`${UPLOADS_DIR}/`)).map((f) => UPLOADS_URL + fileName(f.path)));
  }

  /** A copy of one content file ("settings", "home", "gallery", "achievements") to edit. */
  draft(name) {
    return copy(this.content[name]);
  }

  product(slug) {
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
    const content = { ...this.content, ...change.content };
    let products = this.products.filter((p) => p.slug !== change.removeProduct && p.slug !== change.product?.slug);
    if (change.product) products = [...products, copy(change.product)];
    products.sort(newestFirst);

    const used = photosInUse(content, products);
    const newPhotos = (change.photos ?? []).filter((photo) => used.has(photo.url));
    const changes = [
      ...newPhotos.map((photo) => ({ path: photo.repoPath, blob: photo.blob })),
      ...Object.entries(change.content ?? {}).map(([name, value]) => ({ path: CONTENT_FILES[name], text: toJson(value) })),
      ...(change.product ? [{ path: `${PRODUCTS_DIR}/${change.product.slug}.json`, text: toJson(change.product.data) }] : []),
      ...(change.removeProduct ? [{ path: `${PRODUCTS_DIR}/${change.removeProduct}.json`, remove: true }] : []),
      ...[...this.uploads].filter((url) => !used.has(url)).map((url) => ({ path: `${UPLOADS_DIR}/${fileName(url)}`, remove: true })),
    ];

    const saved = await this.repo.commit(`Console: ${change.message}`, changes, onProgress);
    this.content = content;
    this.products = products;
    this.uploads = new Set([...[...this.uploads].filter((url) => used.has(url)), ...newPhotos.map((p) => p.url)]);
    return saved;
  }
}
