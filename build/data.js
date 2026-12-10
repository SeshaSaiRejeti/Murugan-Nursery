// Loads and validates all site content. Content lives in src/data/*.json so a git-based CMS
// can edit it later without touching templates.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DATA_DIR = resolve(process.cwd(), 'src/data');

function readJson(name) {
  return JSON.parse(readFileSync(resolve(DATA_DIR, `${name}.json`), 'utf8'));
}

function assert(condition, message) {
  if (!condition) throw new Error(`[content] ${message}`);
}

function validate({ site, products, gallery, home, images }) {
  const knownImage = (key, where) => assert(images[key], `${where}: unknown image "${key}". Run "npm run images".`);
  const slugs = new Set();
  for (const p of products) {
    assert(p.slug && !slugs.has(p.slug), `duplicate or missing product slug "${p.slug}"`);
    slugs.add(p.slug);
    assert(site.availability[p.availability], `${p.slug}: unknown availability "${p.availability}"`);
    assert(p.photos?.length > 0, `${p.slug}: needs at least one photo`);
    p.photos.forEach((ph) => knownImage(ph.image, p.slug));
  }
  gallery.forEach((g) => knownImage(g.image, 'gallery'));
  Object.entries(home).forEach(([slot, v]) => knownImage(v.image, `home.${slot}`));
}

export function loadContent() {
  const content = {
    site: readJson('site'),
    products: readJson('products'),
    gallery: readJson('gallery'),
    home: readJson('home'),
    images: readJson('images'),
  };
  validate(content);
  return content;
}
