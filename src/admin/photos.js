// Photos from the owner's phone: shrunk in the browser before upload (never cropped or
// filtered), and shown as thumbnails while editing.
import { imageKey, THUMB_WIDTH } from '../../build/image-key.js';
import { slugify } from '../../build/rules.js';
import { REPO, BRANCH, SITE_ROOT, UPLOADS_DIR, UPLOADS_URL } from './config.js';

const MAX_SIDE = 2400; // the site's largest size is 1600 px; keep headroom for future layouts
const QUALITY = 0.9;

export class PhotoError extends Error {}

/**
 * @typedef {object} PreparedPhoto
 * @property {string} url       "/uploads/<file>", as stored in the content files
 * @property {string} repoPath  where the file goes in the repository
 * @property {Blob} blob
 * @property {string} preview   object URL for showing it before it is saved
 */

async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Older Safari: decode through an <img>, which also applies the photo's rotation.
    const img = new Image();
    img.src = URL.createObjectURL(file);
    try {
      await img.decode();
      return img;
    } catch {
      throw new PhotoError(`"${file.name}" could not be opened. Please choose a different photo.`);
    }
  }
}

function encode(canvas, type) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

let counter = 0;
function uniqueName(label, extension) {
  const now = new Date();
  const stamp = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join('');
  counter += 1;
  return `${slugify(label) || 'photo'}-${stamp}-${counter}.${extension}`;
}

/**
 * Turns a photo picked on the phone into a web-sized file ready to save.
 * @param {File} file
 * @param {string} label  used in the file name, e.g. the product name or "gallery"
 * @returns {Promise<PreparedPhoto>}
 */
export async function preparePhoto(file, label) {
  if (!file.type.startsWith('image/')) throw new PhotoError(`"${file.name}" is not a photo.`);
  const image = await decode(file);
  const width = image.width;
  const height = image.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close?.();

  // WebP where the browser can make it, otherwise high-quality JPEG.
  let blob = await encode(canvas, 'image/webp');
  let extension = 'webp';
  if (!blob || blob.type !== 'image/webp') {
    blob = await encode(canvas, 'image/jpeg');
    extension = 'jpg';
  }
  if (!blob) throw new PhotoError(`"${file.name}" could not be prepared. Please try again.`);

  const name = uniqueName(label, extension);
  return { url: UPLOADS_URL + name, repoPath: `${UPLOADS_DIR}/${name}`, blob, preview: URL.createObjectURL(blob) };
}

/**
 * Prepares several photos one after another (phones run out of memory doing them all at once).
 * @param {(done: number, total: number) => void} onProgress
 */
export async function preparePhotos(files, label, onProgress = () => {}) {
  const prepared = [];
  const failed = [];
  for (const [index, file] of files.entries()) {
    onProgress(index, files.length);
    try {
      prepared.push(await preparePhoto(file, label));
    } catch (error) {
      failed.push(error instanceof PhotoError ? error.message : `"${file.name}" could not be opened.`);
    }
  }
  return { prepared, failed };
}

/** Opens the phone's photo picker. Resolves with the chosen files (empty if cancelled). */
export function pickPhotos({ multiple = true } = {}) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = multiple;
    input.addEventListener('change', () => resolve([...input.files]), { once: true });
    input.addEventListener('cancel', () => resolve([]), { once: true });
    input.click();
  });
}

/**
 * Sources for showing a saved photo: the site's small copy first, then the original file
 * (used right after saving, before the website has finished making its small copies).
 */
export function photoSources(url, pending) {
  const local = pending?.find((p) => p.url === url);
  if (local) return [local.preview];
  const file = url.split('/').pop();
  return [`${SITE_ROOT}images/${imageKey(file)}-${THUMB_WIDTH}.webp`, `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${UPLOADS_DIR}/${file}`];
}
