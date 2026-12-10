// Turns every photo in src/assets/originals into responsive AVIF/WebP/JPEG files.
// Photos are only resized, never cropped, filtered or recoloured, so the work is shown exactly as photographed.
// Writes src/data/images.json (intrinsic width/height per image) so every <img> can reserve
// its space before load (CLS = 0).
import sharp from 'sharp';
import { readdir, mkdir, writeFile, stat } from 'node:fs/promises';
import { join, parse } from 'node:path';

const SRC_DIR = 'src/assets/originals';
const OUT_DIR = 'public/images';
const MANIFEST = 'src/data/images.json';
const WIDTHS = [480, 960, 1600];
const FORMATS = {
  avif: (img) => img.avif({ quality: 52, effort: 6 }),
  webp: (img) => img.webp({ quality: 74 }),
  jpg: (img) => img.jpeg({ quality: 78, mozjpeg: true }),
};

async function isFresh(outFile, srcMtime) {
  try {
    return (await stat(outFile)).mtimeMs >= srcMtime;
  } catch {
    return false;
  }
}

async function optimizeOne(file) {
  const srcPath = join(SRC_DIR, file);
  const { name } = parse(file);
  const srcMtime = (await stat(srcPath)).mtimeMs;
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
      if (await isFresh(out, srcMtime)) continue;
      await encode(sharp(srcPath).rotate().resize({ width: w, withoutEnlargement: true })).toFile(out);
    }
  }
  return [name, { width, height, widths }];
}

await mkdir(OUT_DIR, { recursive: true });
const files = (await readdir(SRC_DIR)).filter((f) => /\.(jpe?g|png|webp|heic)$/i.test(f));
const entries = [];
for (const f of files) {
  entries.push(await optimizeOne(f));
  console.log(`✓ ${f}`);
}
await writeFile(MANIFEST, JSON.stringify(Object.fromEntries(entries.sort()), null, 2) + '\n');
console.log(`Wrote ${MANIFEST} (${entries.length} images)`);
