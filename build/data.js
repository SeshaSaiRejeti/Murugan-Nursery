// Loads the site content edited through the console (src/content/), fills in sensible
// defaults for anything left empty, validates it, and returns it in the shape the templates
// use. Mistakes fail the build with a plain message, so a broken edit never goes live (the
// previous version simply stays online).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { imageKey, MANIFEST } from './image-key.js';

const ROOT = process.cwd();
const CONTENT = resolve(ROOT, 'src/content');

/** The four availability labels the console offers (fixed wording and badge colour). */
export const AVAILABILITY = {
  available: { label: 'Available Now', tone: 'green' },
  limited: { label: 'Limited Availability', tone: 'marigold' },
  unavailable: { label: 'Currently Unavailable', tone: 'muted' },
  'made-to-order': { label: 'Made to Order', tone: 'soil' },
};

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const text = (value) => (typeof value === 'string' ? value.trim() : '');
const isLink = (url) => /^https?:\/\/\S+$/i.test(text(url));

function fail(message) {
  throw new Error(`[content] ${message}`);
}

/** "Some text. More text." -> first sentence, trimmed to a meta-description length. */
function summary(paragraph, max = 160) {
  const first = text(paragraph).split(/(?<=[.!?])\s/)[0] ?? '';
  return first.length <= max ? first : `${first.slice(0, max - 1).trimEnd()}…`;
}

function digits(value) {
  return text(value).replace(/\D+/g, '');
}

/** Indian numbers typed without a country code get +91. */
function withCountryCode(number) {
  const d = digits(number);
  return d.length === 10 ? `91${d}` : d;
}

function loadSettings(raw) {
  const name = text(raw.name) || fail('Business details: the business name is empty');
  const phoneDigits = withCountryCode(raw.phone);
  if (phoneDigits.length < 11) fail('Business details: the phone number looks incomplete');
  const whatsapp = withCountryCode(raw.whatsapp || raw.phone);
  return {
    name,
    url: text(raw.website_url).replace(/\/+$/, '') || 'https://murugannursery.in',
    phone: `+${phoneDigits}`,
    phoneDisplay: text(raw.phone),
    whatsapp,
    email: text(raw.email),
    yearsExperience: Number(raw.years_experience) || 0,
    address: {
      street: text(raw.street),
      locality: text(raw.area),
      district: text(raw.district),
      region: text(raw.state),
      country: text(raw.country) || 'India',
      countryCode: 'IN',
    },
    mapsUrl: isLink(raw.maps_url) ? text(raw.maps_url) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${text(raw.street)} ${text(raw.area)}`)}`,
    // Only real links are shown; empty or placeholder entries are skipped.
    socials: (raw.socials ?? [])
      .filter((s) => isLink(s?.url))
      .map((s) => ({ label: text(s.platform) || 'Link', url: text(s.url) })),
  };
}

export function loadContent() {
  if (!existsSync(resolve(ROOT, MANIFEST))) fail(`missing ${MANIFEST}. Run "npm run images".`);
  const images = readJson(resolve(ROOT, MANIFEST));

  /** "/uploads/horse.jpg" -> processed image key, checked against the manifest. */
  const photo = (value, where) => {
    if (!text(value)) fail(`${where}: a photo is missing`);
    const key = imageKey(value);
    if (!images[key]) fail(`${where}: photo "${value}" was not found in src/assets/uploads`);
    return key;
  };

  const settings = readJson(resolve(CONTENT, 'settings.json'));
  const achievements = readJson(resolve(CONTENT, 'achievements.json'));
  const homeRaw = readJson(resolve(CONTENT, 'home.json'));
  const galleryRaw = readJson(resolve(CONTENT, 'gallery.json'));

  const site = {
    ...loadSettings(settings),
    availability: AVAILABILITY,
    record: {
      body: text(achievements.recognised_by) || 'International Book of Records',
      detail: text(achievements.details),
    },
  };

  const certificates = (achievements.certificates ?? [])
    .filter((c) => text(c?.photo))
    .map((c, i) => ({ image: photo(c.photo, `Achievements, certificate ${i + 1}`), alt: text(c.caption) || `${site.record.body} certificate`, caption: text(c.caption) }));

  const products = readdirSync(resolve(CONTENT, 'products'))
    .filter((f) => f.endsWith('.json'))
    .map((file) => {
      const slug = file.replace(/\.json$/, '');
      const raw = readJson(resolve(CONTENT, 'products', file));
      const name = text(raw.name) || fail(`Product "${slug}": the name is empty`);
      if (!AVAILABILITY[raw.availability]) fail(`Product "${name}": choose an availability`);
      const description = text(raw.description).split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
      if (!description.length) fail(`Product "${name}": the description is empty`);
      const photos = (raw.photos ?? []).filter((p) => text(typeof p === 'string' ? p : p?.photo));
      if (!photos.length) fail(`Product "${name}": add at least one photo`);
      const alt = text(raw.photo_description) || `${name}, a living plant sculpture by ${site.name}`;
      const added = Date.parse(raw.added) || 0;
      return {
        slug,
        name,
        height: text(raw.height) || null,
        availability: raw.availability,
        short: summary(description[0]),
        description,
        photos: photos.map((p, i) => ({
          image: photo(typeof p === 'string' ? p : p.photo, `Product "${name}"`),
          alt: i === 0 ? alt : `${name}, photo ${i + 1}`,
        })),
        added,
      };
    })
    .sort((a, b) => b.added - a.added || a.name.localeCompare(b.name)); // newest first

  if (!products.length) fail('add at least one product');

  const gallery = (galleryRaw.photos ?? [])
    .filter((g) => text(g?.photo))
    .map((g, i) => ({
      image: photo(g.photo, `Gallery photo ${i + 1}`),
      alt: text(g.caption) || `Living plant sculpture by ${site.name}`,
      home: Boolean(g.show_on_home),
    }));

  const home = {
    hero: {
      image: photo(homeRaw.hero_photo, 'Home page, main photo'),
      alt: text(homeRaw.hero_description) || text(homeRaw.hero_caption) || `Living plant sculpture by ${site.name}`,
      caption: text(homeRaw.hero_caption),
    },
    about: {
      image: photo(homeRaw.about_photo, 'Home page, about photo'),
      alt: text(homeRaw.about_description) || `A sculpture grown at ${site.name}`,
    },
    custom: {
      image: photo(homeRaw.custom_photo, 'Home page, custom creations photo'),
      alt: text(homeRaw.custom_description) || `A custom sculpture by ${site.name}`,
    },
  };

  // "Tallest work shown" in the records band: the tallest height among the products.
  const heights = products.map((p) => parseFloat(p.height)).filter((n) => Number.isFinite(n));
  site.tallestFt = heights.length ? Math.max(...heights) : null;

  return { site, products, gallery, home, images, certificates };
}
