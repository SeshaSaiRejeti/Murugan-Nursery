// Where the console reads and saves the website's content.
import { UPLOADS_DIR, UPLOADS_URL } from '../../build/image-key.js';

export const REPO = 'SeshaSaiRejeti/Murugan-Nursery';
export const BRANCH = 'main';

/** Address of the live website. In development, point at the published copy so that
 *  "See my website" and the "is it live yet?" check have something real to look at. */
export const SITE_ROOT = import.meta.env.DEV
  ? 'https://seshasairejeti.github.io/Murugan-Nursery/'
  : new URL(import.meta.env.BASE_URL, location.origin).href;

export const CONTENT_FILES = {
  settings: 'src/content/settings.json',
  home: 'src/content/home.json',
  gallery: 'src/content/gallery.json',
  achievements: 'src/content/achievements.json',
};
export const PRODUCTS_DIR = 'src/content/products';

export { UPLOADS_DIR, UPLOADS_URL };
