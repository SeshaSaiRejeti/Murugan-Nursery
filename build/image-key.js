// One rule, shared by the photo optimiser and the site build, for naming processed photos.
// Console uploads are stored as "/uploads/<file>"; the key keeps the extension
// ("horse.jpg" -> "horse-jpg") so "horse.jpg" and a later "horse.webp" never collide.
export const UPLOADS_DIR = 'src/assets/uploads';
export const UPLOADS_URL = '/uploads/';
export const MANIFEST = 'src/generated/images.json';

/** Widths the optimiser makes of every photo; the smallest doubles as the console's thumbnail.
 *  Close steps let each phone download a file near the size it shows (a 3x phone showing a
 *  photo full width needs ~1170 px: it gets 1280, not 1600). */
export const IMAGE_WIDTHS = [480, 720, 960, 1280, 1600];
export const THUMB_WIDTH = IMAGE_WIDTHS[0];

export function imageKey(fileOrPath) {
  const file = String(fileOrPath).split('/').pop();
  return file
    .toLowerCase()
    .replace(/\.([a-z0-9]+)$/, '-$1')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
