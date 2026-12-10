// Vite plugin that turns the HTML templates + src/content (edited via the console) into the static site.
//  - Generates one products/<slug>.html shell per product from src/templates/product.html
//  - Renders @page/@include/@block/{{token}} markup in every HTML entry (dev and build)
//  - Watches content/partials and live-reloads the browser
//  - Builds the owner's console (admin/index.html, code in src/admin/)
//  - Emits sitemap.xml, robots.txt and version.json on build
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';
import { loadContent } from './data.js';
import { extractPageMeta, renderTemplate } from './template.js';
import { blocks, configureBase } from './components.js';

const ROOT = process.cwd();
const STATIC_PAGES = ['index', 'products', 'custom-creations', 'gallery', 'about'];
const CONSOLE_PAGE = 'admin/index';
const PRODUCT_DIR = resolve(ROOT, 'products');
const PRODUCT_TEMPLATE = resolve(ROOT, 'src/templates/product.html');
// Preview deployments (e.g. GitHub Pages before launch) set SITE_NOINDEX=1 so search engines
// don't index placeholder content.
const NOINDEX = process.env.SITE_NOINDEX === '1';
let base = '/';
const WATCHED_DIRS = ['src/content', 'src/generated', 'src/partials', 'src/templates'].map((d) => resolve(ROOT, d));

function generateProductPages(content) {
  rmSync(PRODUCT_DIR, { recursive: true, force: true });
  mkdirSync(PRODUCT_DIR, { recursive: true });
  const template = readFileSync(PRODUCT_TEMPLATE, 'utf8');
  for (const p of content.products) {
    writeFileSync(resolve(PRODUCT_DIR, `${p.slug}.html`), template.replaceAll('__SLUG__', p.slug));
  }
  return content.products.map((p) => `products/${p.slug}`);
}

function urlPathFor(filename) {
  const rel = relative(ROOT, filename).split(sep).join('/');
  return rel === 'index.html' ? '/' : `/${rel}`;
}

function buildContext(content, meta, urlPath) {
  const { site } = content;
  const page = { ...meta, path: urlPath };
  const ctx = { ...content, page, base };
  page.robots = NOINDEX ? 'noindex, nofollow' : 'index, follow';
  if (meta.id === 'product') {
    const product = content.products.find((p) => p.slug === meta.slug);
    if (!product) throw new Error(`[site] no product with slug "${meta.slug}"`);
    ctx.product = product;
    page.title = `${product.name} · Living Plant Sculpture | ${site.name}`;
    page.description = product.short;
    page.ogImage = product.photos[0].image;
  }
  page.canonical = site.url + urlPath;
  page.ogImageUrl = `${site.url}/images/${page.ogImage ?? content.home.hero.image}-960.jpg`;
  return ctx;
}

function renderPage(html, filename) {
  const { meta, body } = extractPageMeta(html);
  if (!meta) return html;
  const content = loadContent();
  return renderTemplate(body, buildContext(content, meta, urlPathFor(filename)), blocks);
}

function sitemap(content) {
  const urls = [...STATIC_PAGES.map((p) => (p === 'index' ? '/' : `/${p}.html`)), ...content.products.map((p) => `/products/${p.slug}.html`)];
  const today = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${content.site.url}${u}</loc><lastmod>${today}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`;
}

export function sitePages() {
  return {
    name: 'murugan-site-pages',

    config() {
      const productPages = generateProductPages(loadContent());
      const input = Object.fromEntries(
        [...STATIC_PAGES, ...productPages, CONSOLE_PAGE].map((name) => [name.replace('/', '-'), resolve(ROOT, `${name}.html`)]),
      );
      return { build: { rolldownOptions: { input } } };
    },

    configResolved(config) {
      base = config.base;
      configureBase(base);
    },

    transformIndexHtml: {
      order: 'pre',
      handler: (html, ctx) => renderPage(html, ctx.filename),
    },

    configureServer(server) {
      server.watcher.add(WATCHED_DIRS);
      const onChange = (file) => {
        if (!WATCHED_DIRS.some((dir) => file.startsWith(dir))) return;
        try {
          if (/[\\/]products[\\/]|images\.json$|product\.html$/.test(file)) generateProductPages(loadContent());
          server.ws.send({ type: 'full-reload' });
        } catch (err) {
          server.config.logger.error(err.message);
        }
      };
      server.watcher.on('change', onChange);
      server.watcher.on('add', onChange);
    },

    generateBundle() {
      const content = loadContent();
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(content) });
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: NOINDEX
          ? 'User-agent: *\nDisallow: /\n'
          : `User-agent: *\nDisallow: /admin/\n\nSitemap: ${content.site.url}/sitemap.xml\n`,
      });
      // The console polls this to tell the owner when a saved change is live on the site.
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ commit: process.env.GITHUB_SHA || 'local', builtAt: new Date().toISOString() }),
      });
    },
  };
}
