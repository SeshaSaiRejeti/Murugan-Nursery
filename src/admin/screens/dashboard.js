// The console's first screen: two big "add" buttons and a plain list of what can be changed.
import { SITE_ROOT } from '../config.js';
import { pickPhotos } from '../photos.js';
import { deployStatus } from '../status.js';
import { h, icon, button } from '../ui.js';

function bigAction(title, subtitle, iconName, onClick) {
  return h('button', { type: 'button', class: 'action', onClick }, icon(iconName), h('span', { class: 'action__title' }, title), h('span', { class: 'action__sub' }, subtitle));
}

function menuRow(href, iconName, title, subtitle) {
  return h('a', { class: 'row', href }, h('span', { class: 'row__icon' }, icon(iconName)), h('span', { class: 'row__text' }, h('strong', null, title), h('span', null, subtitle)), icon('next'));
}

export function dashboard(ctx) {
  const { store } = ctx;
  const { settings, gallery, achievements } = store.content;

  // The picker must open straight from the tap; the chosen photos are handed to the Gallery screen.
  const addToGallery = async () => {
    const files = await pickPhotos();
    if (!files.length) return;
    ctx.handoff.galleryFiles = files;
    ctx.navigate('#/gallery');
  };

  const el = h(
    'div',
    { class: 'screen screen--home' },
    h(
      'header',
      { class: 'hello' },
      h('img', { class: 'hello__logo', src: `${import.meta.env.BASE_URL}brand/logo-192.png`, alt: '', width: 56, height: 56 }),
      h('div', null, h('p', { class: 'hello__name' }, settings.name), h('h1', { class: 'hello__title' }, 'Edit your website')),
    ),
    h(
      'main',
      { class: 'screen__body' },
      deployStatus(ctx.deploy),
      h('h2', { class: 'section-title' }, 'Add something new'),
      h(
        'div',
        { class: 'actions' },
        bigAction('Add photos', 'to the Gallery', 'camera', addToGallery),
        bigAction('Add a product', 'with photos and details', 'plus', () => ctx.navigate('#/product/new')),
      ),
      h('h2', { class: 'section-title' }, 'Change what is on your website'),
      h(
        'nav',
        { class: 'rows', 'aria-label': 'Parts of your website' },
        menuRow('#/products', 'leaf', 'Products', `${store.products.length} products: names, photos, details`),
        menuRow('#/gallery', 'grid', 'Gallery', `${gallery.photos?.length ?? 0} photos`),
        menuRow('#/home-photos', 'home', 'Home page pictures', 'The big pictures on your first page'),
        menuRow('#/contact', 'phone', 'Phone, WhatsApp & address', settings.phone || 'How customers reach you'),
        menuRow('#/awards', 'award', 'Awards & certificates', achievements.recognised_by || 'Your records'),
      ),
      h(
        'div',
        { class: 'home-foot' },
        h('a', { class: 'btn btn--secondary btn--big', href: SITE_ROOT, target: '_blank', rel: 'noopener' }, icon('open'), h('span', null, 'See my website')),
        button('Sign out of this phone', { tone: 'quiet', iconName: 'logout', onClick: ctx.signOut }),
      ),
    ),
  );
  return { el };
}
