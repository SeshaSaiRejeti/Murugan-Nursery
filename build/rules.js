// Content rules shared by the site build (build/data.js, build/components.js) and the owner's
// console (src/admin/). Pure functions and constants only, so both Node and the browser can
// import this file. Change a rule here and both sides follow.
import { UPLOADS_URL } from './image-key.js';

/** The four availability choices, with the wording and badge colour shown on the site. */
export const AVAILABILITY = {
  available: { label: 'Available Now', tone: 'green' },
  limited: { label: 'Limited Availability', tone: 'marigold' },
  unavailable: { label: 'Currently Unavailable', tone: 'muted' },
  'made-to-order': { label: 'Made to Order', tone: 'soil' },
};

/** How many of the newest products appear under "Recent creations" on the home page. */
export const RECENT_COUNT = 4;

/** How many gallery photos appear in the home page gallery preview. */
export const HOME_GALLERY_COUNT = 4;

export const text = (value) => (typeof value === 'string' ? value.trim() : '');

export const digits = (value) => text(String(value ?? '')).replace(/\D+/g, '');

/** Indian numbers typed without a country code get 91 in front. Returns digits only. */
export function withCountryCode(number) {
  const d = digits(number);
  return d.length === 10 ? `91${d}` : d;
}

/** A phone number is usable once it has a 10-digit Indian number (with or without +91). */
export const isPhoneNumber = (value) => withCountryCode(value).length >= 12;

export const isLink = (url) => /^https?:\/\/\S+$/i.test(text(url));

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(value));

/** "Horse Head Sculpture!" -> "horse-head-sculpture" (used for product file names and photos). */
export function slugify(value) {
  return text(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/**
 * Every photo the content refers to, as "/uploads/<file>" paths. It looks through all values
 * rather than a list of field names, so a photo field added later is found automatically.
 * The console deletes uploads that are not in this set, so it must never miss one.
 */
export function photoUrlsIn(...values) {
  const found = new Set();
  const walk = (value) => {
    if (typeof value === 'string') {
      if (value.startsWith(UPLOADS_URL)) found.add(value);
    } else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  values.forEach(walk);
  return found;
}

/** A product photo entry, stored either as "/uploads/x.jpg" or as { photo: "/uploads/x.jpg" }. */
export const photoUrl = (entry) => (typeof entry === 'string' ? entry : entry?.photo ?? '');

const addedTime = (added) => (typeof added === 'number' ? added : Date.parse(added) || 0);

/** The order products are shown in, everywhere: newest first, then by name. */
export const newestFirst = (a, b) => addedTime(b.added) - addedTime(a.added) || text(a.name).localeCompare(text(b.name));

/** Product descriptions keep paragraphs apart with an empty line. */
export function paragraphs(value) {
  return text(value)
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
}
