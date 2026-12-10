// Turns every photo in src/assets/uploads (where the content console saves them) into
// responsive AVIF/WebP/JPEG files.
// Photos are only resized, never cropped, filtered or recoloured, so the work is shown exactly as photographed.
// Writes src/generated/images.json (intrinsic width/height per image) so every <img> can reserve
// its space before load (CLS = 0), plus a tiny blurred preview shown while the photo loads.
// The preview is ~16 px wide (a few hundred bytes), so it can sit inside the HTML itself.
//
// Unchanged photos are skipped: each source's content hash is recorded in public/images/.hashes.json
// (content, not file dates, because a fresh git checkout resets dates). CI caches public/images.
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readdir, mkdir, writeFile, readFile, access, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { imageKey, UPLOADS_DIR, MANIFEST, IMAGE_WIDTHS } from '../build/image-key.js';

const SRC_DIR = UPLOADS_DIR;
const OUT_DIR = 'public/images';
const HASHES = join(OUT_DIR, '.hashes.json');
const WIDTHS = IMAGE_WIDTHS;
const FORMATS = {
  avif: (img) => img.avif({ quality: 52, effort: 6 }),
  webp: (img) => img.webp({ quality: 74 }),
  jpg: (img) => img.jpeg({ quality: 78, mozjpeg: true }),
};

const exists = (path) => access(path).then(() => true, () => false);
const readJson = (path) => readFile(path, 'utf8').then(JSON.parse, () => ({}));

async function optimizeOne(file, hashes) {
  const srcPath = join(SRC_DIR, file);
  const name = imageKey(file);
  const hash = createHash('sha1').update(await readFile(srcPath)).digest('hex');
  const unchanged = hashes[name] === hash;
  // .rotate() applies EXIF orientation so portrait phone photos stay upright.
  const meta = await sharp(srcPath).rotate().metadata();
  const portraitSwap = meta.orientation >= 5;
  const width = portraitSwap ? meta.height : meta.width;
  const height = portraitSwap ? meta.width : meta.height;
  const widths = WIDTHS.filter((w) => w <= width);
  if (widths.length === 0) widths.push(width);

  for (const w of widths) {
    for (const [ext, encode] of Object.entries(FORMATS)) {
      const out = join(OUT_DIR, `${name}-${w}.${ext}`);
      expected.add(out);
      if (unchanged && (await exists(out))) continue;
      await encode(sharp(srcPath).rotate().resize({ width: w, withoutEnlargement: true })).toFile(out);
    }
  }
  hashes[name] = hash;
  // Made from the smallest output (quick to decode), at the photo's own shape.
  const preview = await sharp(join(OUT_DIR, `${name}-${widths[0]}.webp`)).resize({ width: 16 }).webp({ quality: 40 }).toBuffer();
  return [name, { width, height, widths, placeholder: `data:image/webp;base64,${preview.toString('base64')}` }];
}

await mkdir(OUT_DIR, { recursive: true });
await mkdir('src/generated', { recursive: true });
const files = (await readdir(SRC_DIR)).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f));
const hashes = await readJson(HASHES);
const expected = new Set();
const entries = [];
for (const f of files) {
  entries.push(await optimizeOne(f, hashes));
  console.log(`✓ ${f}`);
}
// Remove outputs of photos that were deleted or renamed, so they stop being published.
for (const f of await readdir(OUT_DIR)) {
  const path = join(OUT_DIR, f);
  if (f !== '.hashes.json' && !expected.has(path)) await rm(path);
}
const current = new Set(entries.map(([name]) => name));
for (const name of Object.keys(hashes)) if (!current.has(name)) delete hashes[name];
await writeFile(HASHES, JSON.stringify(hashes, null, 2) + '\n');
await writeFile(MANIFEST, JSON.stringify(Object.fromEntries(entries.sort()), null, 2) + '\n');
console.log(`Wrote ${MANIFEST} (${entries.length} images)`);
