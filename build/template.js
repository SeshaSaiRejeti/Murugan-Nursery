// A minimal HTML template engine for the static pages.
//   <!-- @page {...json} -->         page metadata (id, title, description, slug)
//   <!-- @include name -->            inlines src/partials/name.html (recursive)
//   <!-- @block name {...json} -->    calls a render function from components.js
//   {{ path.to.value }}               HTML-escaped value from the render context
// Unknown includes, blocks or tokens throw so that mistakes fail the build instead of shipping.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { escapeHtml } from './html.js';

const PARTIALS_DIR = resolve(process.cwd(), 'src/partials');
const PAGE_RE = /<!--\s*@page\s+(\{[\s\S]*?\})\s*-->\s*/;
const INCLUDE_RE = /<!--\s*@include\s+([\w-]+)\s*-->/g;
const BLOCK_RE = /<!--\s*@block\s+([\w-]+)(?:\s+(\{[\s\S]*?\}))?\s*-->/g;
const TOKEN_RE = /\{\{\s*([\w.]+)\s*\}\}/g;
const MAX_INCLUDE_DEPTH = 6;

export function extractPageMeta(html) {
  const match = html.match(PAGE_RE);
  if (!match) return { meta: null, body: html };
  return { meta: JSON.parse(match[1]), body: html.replace(PAGE_RE, '') };
}

function expandIncludes(html, depth = 0) {
  if (depth > MAX_INCLUDE_DEPTH) throw new Error('[template] include depth exceeded (circular include?)');
  return html.replace(INCLUDE_RE, (_, name) => {
    const partial = readFileSync(resolve(PARTIALS_DIR, `${name}.html`), 'utf8');
    return expandIncludes(partial, depth + 1);
  });
}

function lookup(ctx, path) {
  const value = path.split('.').reduce((obj, key) => (obj == null ? undefined : obj[key]), ctx);
  if (value === undefined) throw new Error(`[template] unknown token {{ ${path} }}`);
  return value;
}

export function renderTemplate(html, ctx, blocks) {
  const withIncludes = expandIncludes(html);
  const withBlocks = withIncludes.replace(BLOCK_RE, (_, name, args) => {
    const block = blocks[name];
    if (!block) throw new Error(`[template] unknown block "${name}"`);
    return String(block(ctx, args ? JSON.parse(args) : {}));
  });
  return withBlocks.replace(TOKEN_RE, (_, path) => escapeHtml(lookup(ctx, path)));
}
