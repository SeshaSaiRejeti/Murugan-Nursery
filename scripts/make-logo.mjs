// Builds the brand assets from the client's logo (src/assets/brand/logo-source.jpg).
// The source has a white background. Only the white that is connected to the outer edge is
// made transparent (flood fill), so white parts *inside* the mark (the vibhuti stripes, the
// rings of the peacock eyes) stay white. Shapes and colours are otherwise left untouched.
// Usage: node scripts/make-logo.mjs   (outputs are committed in public/brand/)
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const SRC = 'src/assets/brand/logo-source.jpg';
const OUT = 'public/brand';
const WHITE = 232; // a pixel counts as background white when every channel is above this

const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const px = (x, y) => (y * w + x) * 4;
const isWhite = (i) => data[i] > WHITE && data[i + 1] > WHITE && data[i + 2] > WHITE;

// 1. Flood-fill the background from every edge pixel.
const bg = new Uint8Array(w * h);
const stack = [];
for (let x = 0; x < w; x++) stack.push([x, 0], [x, h - 1]);
for (let y = 0; y < h; y++) stack.push([0, y], [w - 1, y]);
while (stack.length) {
  const [x, y] = stack.pop();
  if (x < 0 || y < 0 || x >= w || y >= h) continue;
  const k = y * w + x;
  if (bg[k] || !isWhite(k * 4)) continue;
  bg[k] = 1;
  stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
}

// 2. Background → transparent. Anti-aliased edge pixels next to it get a soft alpha and are
//    un-blended from white, so the mark has no white halo on the cream or dark backgrounds.
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const k = y * w + x;
    const i = k * 4;
    if (bg[k]) {
      data[i + 3] = 0;
      continue;
    }
    let nearBg = false;
    for (let dy = -2; dy <= 2 && !nearBg; dy++)
      for (let dx = -2; dx <= 2 && !nearBg; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && bg[ny * w + nx]) nearBg = true;
      }
    if (!nearBg) continue;
    const minC = Math.min(data[i], data[i + 1], data[i + 2]);
    const a = Math.min(1, (255 - minC) / 110); // lighter edge pixel = more transparent
    if (a >= 1) continue;
    for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round((data[i + c] - 255 * (1 - a)) / Math.max(a, 0.01))));
    data[i + 3] = Math.round(a * 255);
  }
}

await mkdir(OUT, { recursive: true });
const cut = sharp(data, { raw: { width: w, height: h, channels: 4 } }).png();
const trimmed = await cut.toBuffer().then((b) => sharp(b).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true }));
const meta = trimmed.info;
console.log(`logo trimmed to ${meta.width}x${meta.height}`);

const base = sharp(trimmed.data);
// Header/footer mark: tall image, served at 2 densities.
for (const height of [96, 192, 320]) {
  await base.clone().resize({ height }).png({ compressionLevel: 9, palette: false }).toFile(`${OUT}/logo-${height}.png`);
  await base.clone().resize({ height }).webp({ quality: 92, alphaQuality: 100 }).toFile(`${OUT}/logo-${height}.webp`);
}

// Square icons: the mark centred with breathing room.
async function square(size, file, background) {
  const inner = Math.round(size * 0.86);
  const mark = await base.clone().resize({ width: inner, height: inner, fit: 'inside' }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: mark, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(`${OUT}/${file}`);
}
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
await square(32, 'favicon-32.png', clear);
await square(192, 'icon-192.png', clear);
await square(180, 'apple-touch-icon.png', { r: 243, g: 239, b: 230, alpha: 1 }); // iOS needs opaque
await square(512, 'icon-512.png', { r: 243, g: 239, b: 230, alpha: 1 });
console.log('brand assets written to', OUT);
