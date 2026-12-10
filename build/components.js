// Render functions for every data-driven piece of markup. Each block receives the page
// context ({ site, products, gallery, home, images, page, product }) and returns SafeHtml.
import { html, raw } from './html.js';
import { RECENT_COUNT, HOME_GALLERY_COUNT } from './rules.js';

/* ---------- Primitives ---------- */

export const icon = (name, cls = 'icon') =>
  html`<svg class="${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;

// Site base path ("/" locally, "/<repo>/" on GitHub Pages), set once by the Vite plugin.
// Vite rewrites image/script URLs in HTML itself; only links (<a href>) need it applied here.
let BASE = '/';
export function configureBase(base) {
  BASE = base.endsWith('/') ? base : `${base}/`;
}
const link = (path) => BASE + path.replace(/^\//, '');

const productUrl = (slug) => link(`/products/${slug}.html`);
/** Grid photos in the first two rows (two per row on phones) are fetched without waiting. */
const FIRST_SCREEN_ITEMS = 4;
const largeImageUrl = (images, key) => link(`/images/${key}-${images[key].widths.at(-1)}.jpg`);

// How soon a photo is fetched: 'high' for the main photo of a page (fetched first),
// 'eager' for others on the first screen, 'lazy' (default) for photos further down.
const LOADING = {
  high: raw('loading="eager" fetchpriority="high"'),
  eager: raw('loading="eager"'),
  lazy: raw('loading="lazy"'),
};
// Marks the photo as arrived so it fades in over its blurred preview (see .frame in components.css).
const ON_LOAD = raw(`onload="this.classList.add('is-loaded')" onerror="this.classList.add('is-loaded')"`);

/**
 * Responsive <picture> (AVIF → WebP → JPEG). width/height come from the image manifest,
 * so the browser reserves the exact box before the file arrives (no layout shift).
 * A tiny blurred preview of the photo (inline, ~300 bytes) shows until the photo loads.
 */
export function picture(images, { image, alt, sizes = '100vw', priority = 'lazy', vtName = null }) {
  const meta = images[image];
  const set = (ext) => meta.widths.map((w) => `/images/${image}-${w}.${ext} ${w}w`).join(', ');
  const fallback = meta.widths.includes(960) ? 960 : meta.widths.at(-1);
  const loading = LOADING[priority];
  const vt = vtName ? raw(` style="view-transition-name:${vtName}"`) : '';
  const preview = meta.placeholder ? raw(` style="background-image:url(${meta.placeholder})"`) : '';
  // A page's main photo is drawn as soon as it arrives (no fade), so it shows sooner and the
  // card-to-page photo morph always has a picture to move.
  const shown = priority === 'high' ? raw(' class="is-loaded"') : '';
  return html`<picture${preview}>
      <source type="image/avif" srcset="${set('avif')}" sizes="${sizes}">
      <source type="image/webp" srcset="${set('webp')}" sizes="${sizes}">
      <img src="/images/${image}-${fallback}.jpg" srcset="${set('jpg')}" sizes="${sizes}" width="${meta.width}" height="${meta.height}" alt="${alt}"${shown} ${loading} decoding="async" ${ON_LOAD}${vt}>
    </picture>`;
}

/**
 * Frame that keeps the photo's own aspect ratio, so nothing is ever cropped.
 * With `href`, the frame itself is the link (opens the photo viewer), keeping layout identical.
 */
function nativeFrame(images, image, inner, { cls = '', attrs = '', href = null, label = '' } = {}) {
  const { width, height } = images[image];
  const style = `aspect-ratio:${width} / ${height}`;
  if (href) {
    return html`<a class="frame ${cls}" style="${style}" href="${href}" aria-label="${label}" ${raw(attrs)}>${inner}</a>`;
  }
  return html`<div class="frame ${cls}" style="${style}" ${raw(attrs)}>${inner}</div>`;
}

/* ---------- Contact links ---------- */

const ENQUIRY = {
  general: (site) => `Hello ${site.name}, I found your website and would like to know more about your plant sculptures.`,
  custom: (site) =>
    `Hello ${site.name}, I would like to discuss a custom plant sculpture.\nDesign idea: \nQuantity (minimum 15): \nMy city: `,
  product: (site, p) =>
    `Hello ${site.name}, I am interested in the ${p.name}.\nQuantity: \nMy city: \nPlease share availability and price.`,
};

export const whatsappUrl = (site, text) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
export const telUrl = (site) => `tel:${site.phone}`;
export const mailUrl = (site, subject) => `mailto:${site.email}?subject=${encodeURIComponent(subject)}`;

function enquiryText(ctx, purpose) {
  if (purpose === 'product' && ctx.product) return ENQUIRY.product(ctx.site, ctx.product);
  return (ENQUIRY[purpose] ?? ENQUIRY.general)(ctx.site);
}

function contactButtons(ctx, { purpose = 'general', compact = false } = {}) {
  const { site } = ctx;
  const subject = ctx.product ? `Enquiry: ${ctx.product.name}` : purpose === 'custom' ? 'Custom sculpture enquiry' : 'Website enquiry';
  return html`<div class="contact-buttons${compact ? ' contact-buttons--compact' : ''}">
    <a class="btn btn--whatsapp" href="${whatsappUrl(site, enquiryText(ctx, purpose))}" target="_blank" rel="noopener" data-magnetic>
      ${icon('whatsapp')}<span>Chat on WhatsApp</span>
    </a>
    <div class="contact-buttons__row">
      <a class="btn btn--outline" href="${telUrl(site)}">${icon('phone')}<span>Call</span></a>
      <a class="btn btn--outline" href="${mailUrl(site, subject)}">${icon('mail')}<span>Email</span></a>
    </div>
  </div>`;
}

function actionBar(ctx) {
  const purpose = ctx.product ? 'product' : ctx.page.id === 'custom-creations' ? 'custom' : 'general';
  return html`<a class="action-bar__btn action-bar__btn--wa" href="${whatsappUrl(ctx.site, enquiryText(ctx, purpose))}" target="_blank" rel="noopener">
      ${icon('whatsapp')}<span>WhatsApp</span>
    </a>
    <a class="action-bar__btn action-bar__btn--call" href="${telUrl(ctx.site)}">${icon('phone')}<span>Call</span></a>`;
}

function headerWhatsapp(ctx) {
  return html`<a class="header__wa" href="${whatsappUrl(ctx.site, enquiryText(ctx, 'general'))}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${icon('whatsapp')}<span class="header__wa-label" aria-hidden="true">WhatsApp us</span></a>`;
}

function contactList({ site }) {
  const a = site.address;
  return html`<ul class="contact-list">
    <li>${icon('pin')}<div><strong>${site.name}</strong><br>${a.street},<br>${a.locality}, ${a.district},<br>${a.region}, ${a.country}<br>
      <a class="link-arrow" href="${site.mapsUrl}" target="_blank" rel="noopener">Get directions ${icon('arrow')}</a></div></li>
    <li>${icon('phone')}<a href="${telUrl(site)}">${site.phoneDisplay}</a></li>
    <li>${icon('mail')}<a href="${mailUrl(site, 'Website enquiry')}">${site.email}</a></li>
  </ul>`;
}

/** Footer "Follow" column: only shown once at least one real social link is filled in. */
function socialColumn({ site }) {
  if (!site.socials.length) return '';
  return html`<div>
    <p class="footer__label">Follow</p>
    <ul class="socials">${site.socials.map((s) => html`<li><a href="${s.url}" target="_blank" rel="noopener">${s.label}</a></li>`)}</ul>
  </div>`;
}

/* ---------- Navigation ---------- */

const NAV = [
  { id: 'index', label: 'Home', href: '/' },
  { id: 'products', label: 'Products', href: '/products.html' },
  { id: 'custom-creations', label: 'Custom Creations', href: '/custom-creations.html' },
  { id: 'gallery', label: 'Gallery', href: '/gallery.html' },
  { id: 'about', label: 'About Us', href: '/about.html' },
];

function nav(ctx, { variant = 'menu' } = {}) {
  const active = ctx.page.id === 'product' ? 'products' : ctx.page.id;
  return html`<ul class="nav nav--${variant}">${NAV.map(
    (item, i) => html`<li><a href="${link(item.href)}"${item.id === active ? raw(' aria-current="page"') : ''}>
      ${variant === 'menu' ? html`<span class="nav__num">0${i + 1}</span>` : ''}<span class="nav__label">${item.label}</span></a></li>`,
  )}</ul>`;
}

/* ---------- Products ---------- */

function badge(site, key) {
  const a = site.availability[key];
  return html`<span class="badge badge--${a.tone}"><span class="badge__dot"></span>${a.label}</span>`;
}

function productCard(ctx, p, { sizes = '(max-width: 560px) 46vw, (min-width: 1024px) 400px, 260px', vt = true, priority = 'lazy' } = {}) {
  const ph = p.photos[0];
  return html`<article class="card" data-reveal>
    <a class="card__link" href="${productUrl(p.slug)}" data-press>
      <div class="frame frame--mat">${picture(ctx.images, { image: ph.image, alt: ph.alt, sizes, priority, vtName: vt ? `p-${p.slug}` : null })}</div>
      <div class="card__body">
        ${badge(ctx.site, p.availability)}
        <h3 class="card__title">${p.name}</h3>
        <p class="card__meta">${p.height ? html`<span>${p.height}</span><span aria-hidden="true">·</span>` : ''}<span>Contact for price</span></p>
      </div>
    </a>
  </article>`;
}

function rail(ctx, items, label) {
  return html`<div class="rail" data-rail>
    <ul class="rail__track" aria-label="${label}">${items.map(
      (p) => html`<li class="rail__item">${productCard(ctx, p, { sizes: '(max-width: 560px) 68vw, 360px' })}</li>`,
    )}</ul>
    <div class="rail__progress" aria-hidden="true"><span class="rail__bar" data-rail-bar></span></div>
  </div>`;
}

/** "Recent creations": the newest products (sorted newest first when the content loads). */
function featuredProducts(ctx) {
  return rail(ctx, ctx.products.slice(0, RECENT_COUNT), 'Recent creations');
}

function productGrid(ctx) {
  // The first row is on screen straight away, so it shouldn't wait for lazy loading.
  return html`<ul class="grid" role="list">${ctx.products.map((p, i) => html`<li>${productCard(ctx, p, { priority: i < FIRST_SCREEN_ITEMS ? 'eager' : 'lazy' })}</li>`)}</ul>`;
}

const productCount = (ctx) => String(ctx.products.length);

function relatedProducts(ctx) {
  const others = ctx.products.filter((p) => p.slug !== ctx.product.slug).slice(0, 4);
  return rail(ctx, others, 'More creations');
}

function productDetail(ctx) {
  const p = ctx.product;
  const { site, images } = ctx;
  const slides = p.photos.map(
    (ph, i) => html`<a class="carousel__slide frame frame--mat" href="${largeImageUrl(images, ph.image)}" data-lightbox="product" aria-label="Open photo ${i + 1} of ${p.photos.length}">
        ${picture(images, { image: ph.image, alt: ph.alt, sizes: '(max-width: 560px) 100vw, (min-width: 1024px) 600px, 560px', priority: i === 0 ? 'high' : 'lazy', vtName: i === 0 ? `p-${p.slug}` : null })}
      </a>`,
  );
  const dots = p.photos.length > 1
    ? html`<div class="carousel__dots" aria-hidden="true">${p.photos.map((_, i) => html`<span class="carousel__dot${i === 0 ? ' is-active' : ''}"></span>`)}</div>`
    : '';
  return html`<article class="product">
    <div class="carousel" data-carousel>
      <div class="carousel__track">${slides}</div>
      ${dots}
    </div>
    <div class="product__info container">
      <div class="product__head">
        ${badge(site, p.availability)}
        <h1 class="product__title" data-split>${p.name}</h1>
        <p class="product__price">Contact for price</p>
      </div>
      <div class="product__desc" data-reveal>${p.description.map((d) => html`<p>${d}</p>`)}</div>
      <dl class="specs" data-reveal>
        ${p.height ? html`<div><dt>Height</dt><dd>${p.height}</dd></div>` : ''}
        <div><dt>Made from</dt><dd>Living Malpighia on an iron frame</dd></div>
        <div><dt>Availability</dt><dd>${site.availability[p.availability].label}</dd></div>
        <div><dt>Price</dt><dd>On request</dd></div>
      </dl>
      <div data-reveal>${contactButtons(ctx, { purpose: 'product' })}</div>
      <p class="note" data-reveal>${icon('truck')}<span>We don't arrange transport. Collect from the nursery or send your own transporter.</span></p>
    </div>
  </article>`;
}

/* ---------- Gallery & images ---------- */

function galleryItems(ctx, items, group, { firstScreen = false } = {}) {
  return items.map((g, i) =>
    html`<a class="masonry__item" href="${largeImageUrl(ctx.images, g.image)}" data-lightbox="${group}" data-reveal>
      ${nativeFrame(ctx.images, g.image, picture(ctx.images, { image: g.image, alt: g.alt, sizes: '(max-width: 560px) 48vw, (min-width: 1024px) 420px, 270px', priority: firstScreen && i < FIRST_SCREEN_ITEMS ? 'eager' : 'lazy' }), { cls: 'frame--clip' })}
    </a>`,
  );
}

const galleryGrid = (ctx) => html`<div class="masonry">${galleryItems(ctx, ctx.gallery, 'gallery', { firstScreen: true })}</div>`;
/** Home page gallery: photos ticked "Show on home page" (first four), else the first four. */
function galleryPreview(ctx) {
  const picked = ctx.gallery.filter((g) => g.home);
  const items = (picked.length ? picked : ctx.gallery).slice(0, HOME_GALLERY_COUNT);
  return html`<div class="masonry">${galleryItems(ctx, items, 'preview')}</div>`;
}

/** Records band figures; "tallest work" is computed from product heights and hidden if none. */
function recordStats({ site }) {
  const stat = (num, small, label) =>
    html`<li class="stat" data-reveal><span class="stat__num"><span data-count="${num}">${num}</span>${small ? html`<small>${small}</small>` : ''}</span><span class="stat__label">${label}</span></li>`;
  return html`<ul class="stats" role="list">
    ${site.yearsExperience ? stat(String(site.yearsExperience), '', 'Years of craft') : ''}
    ${site.tallestFt ? stat(String(site.tallestFt), 'ft', 'Tallest work shown') : ''}
    ${stat('100', '%', 'Living plants')}
  </ul>`;
}

/** Record certificates uploaded in the console (Achievements); nothing is shown until there are some. */
function certificates(ctx) {
  if (!ctx.certificates.length) return '';
  return html`<div class="certificates">${ctx.certificates.map(
    (c) => html`<figure class="certificate" data-reveal>
      ${nativeFrame(ctx.images, c.image, picture(ctx.images, { image: c.image, alt: c.alt, sizes: '(max-width: 560px) 44vw, 260px' }), {
        href: largeImageUrl(ctx.images, c.image),
        label: `View certificate: ${c.alt}`,
        attrs: 'data-lightbox="certificates"',
      })}
      ${c.caption ? html`<figcaption>${c.caption}</figcaption>` : ''}
    </figure>`,
  )}</div>`;
}

/** A hero/feature image from home.json, framed at its native ratio. */
// clip: "up" = full wipe reveal on scroll; "soft" = starts mostly visible (used for the
// LCP hero image so it is painted immediately and only the edges animate).
function homeImage(ctx, { slot, sizes = '(max-width: 560px) 100vw, 560px', eager = false, parallax = false, clip = 'up', cls = '' }) {
  const img = ctx.home[slot];
  const inner = picture(ctx.images, { image: img.image, alt: img.alt, sizes, priority: eager ? 'high' : 'lazy' });
  const attrs = `data-clip="${clip}"${parallax ? ' data-parallax' : ''} data-lightbox="photo-${slot}"`;
  return nativeFrame(ctx.images, img.image, inner, {
    cls: `frame--clip ${cls}`,
    attrs,
    href: largeImageUrl(ctx.images, img.image),
    label: `View photo: ${img.alt}`,
  });
}

const homeCaption = (ctx, { slot }) => ctx.home[slot].caption ?? '';

const RULER_MARKS = 6;
/**
 * Marks on the ruler beside the main home photo. They are labelled only when the photo is of a
 * product with a known height (the top mark is that height), so the ruler never suggests a
 * size nobody has confirmed. Unlabelled marks keep the same spacing, so the layout is unchanged.
 */
function heroRuler(ctx) {
  const product = ctx.products.find((p) => p.photos.some((ph) => ph.image === ctx.home.hero.image));
  const height = parseFloat(product?.height);
  const label = (i) => {
    if (!Number.isFinite(height)) return '';
    const value = Math.round((height * (RULER_MARKS - i)) / RULER_MARKS * 2) / 2; // nearest half foot
    return `${value} ft`;
  };
  return html`<ol>${Array.from({ length: RULER_MARKS }, (_, i) => html`<li>${label(i)}</li>`)}</ol>`;
}

/* ---------- SEO ---------- */

function jsonLd(ctx) {
  const { site, page } = ctx;
  if (!['index', 'about'].includes(page.id)) return raw('');
  const a = site.address;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: site.name,
    description: 'Decorative living plant sculptures grown from Malpighia plants on hand-made iron frameworks.',
    url: site.url,
    telephone: site.phone,
    email: site.email,
    image: `${site.url}/images/${ctx.home.hero.image}-960.jpg`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: a.street,
      addressLocality: a.locality,
      addressRegion: a.region,
      addressCountry: a.countryCode,
    },
    sameAs: site.socials.map((s) => s.url).filter((u) => u.startsWith('http')),
  };
  return raw(`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`);
}

const year = () => String(new Date().getFullYear());

export const blocks = {
  nav,
  headerWhatsapp,
  actionBar,
  contactButtons,
  contactList,
  socialColumn,
  recordStats,
  certificates,
  featuredProducts,
  productGrid,
  productCount,
  productDetail,
  relatedProducts,
  galleryGrid,
  galleryPreview,
  homeImage,
  homeCaption,
  heroRuler,
  icon: (_ctx, { name }) => icon(name),
  jsonLd,
  year,
};
