// Downloads the site's typefaces (Recia, Synonym) from Fontshare into src/assets/fonts/.
// The ITF Free Font License allows self-hosting on our own website but not redistributing the
// files through a public repository, so the .woff2 files are git-ignored and fetched here,
// before dev and build. Files already present are kept, so this only downloads once.
// The font files are extracted byte-for-byte from the official package (no modification).
import { mkdir, writeFile, access } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
import { join } from 'node:path';

const OUT = 'src/assets/fonts';
const FONTS = [
  { family: 'recia', files: ['Recia-Variable.woff2', 'Recia-VariableItalic.woff2'] },
  { family: 'synonym', files: ['Synonym-Variable.woff2'] },
];

const exists = (path) => access(path).then(() => true, () => false);

/** Minimal zip reader: finds entries via the central directory (stored or deflated). */
function readZipEntries(buf) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('Not a zip archive');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    entries.set(name.split('/').pop(), () => {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      if (method === 0) return data;
      if (method === 8) return inflateRawSync(data);
      throw new Error(`Unsupported zip compression for ${name}`);
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

await mkdir(OUT, { recursive: true });
for (const { family, files } of FONTS) {
  const missing = [];
  for (const f of files) if (!(await exists(join(OUT, f)))) missing.push(f);
  if (!missing.length) continue;

  const res = await fetch(`https://api.fontshare.com/v2/fonts/download/${family}`);
  if (!res.ok) throw new Error(`Could not download ${family} from Fontshare (HTTP ${res.status})`);
  const entries = readZipEntries(Buffer.from(await res.arrayBuffer()));
  for (const f of missing) {
    const read = entries.get(f);
    if (!read) throw new Error(`${f} not found in the ${family} package from Fontshare`);
    await writeFile(join(OUT, f), read());
    console.log(`fonts: downloaded ${f}`);
  }
}
