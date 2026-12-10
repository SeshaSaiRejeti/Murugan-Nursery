// One rule, shared by the photo optimiser and the site build, for naming processed photos.
// Console uploads are stored as "/uploads/<file>"; the key keeps the extension
// ("horse.jpg" -> "horse-jpg") so "horse.jpg" and a later "horse.webp" never collide.
export const UPLOADS_DIR = 'src/assets/uploads';
export const UPLOADS_URL = '/uploads/';
export const MANIFEST = 'src/generated/images.json';

export function imageKey(fileOrPath) {
  const file = String(fileOrPath).split('/').pop();
  return file
    .toLowerCase()
    .replace(/\.([a-z0-9]+)$/, '-$1')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
