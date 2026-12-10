// List of products, newest first (the same order as the website).
import { AVAILABILITY, RECENT_COUNT } from '../../../build/rules.js';
import { photoSources } from '../photos.js';
import { h, icon, button, photo, screen } from '../ui.js';

export function availabilityBadge(value) {
  const choice = AVAILABILITY[value];
  return choice ? h('span', { class: `badge badge--${choice.tone}` }, choice.label) : null;
}

export function productList(ctx) {
  const rows = ctx.store.products.map((product, index) =>
    h(
      'a',
      { class: 'row row--product', href: `#/product/${product.slug}` },
      photo(photoSources(product.data.photos?.[0] ?? ''), { alt: '', className: 'row__photo' }),
      h(
        'span',
        { class: 'row__text' },
        h('strong', null, product.data.name),
        h('span', { class: 'row__meta' }, availabilityBadge(product.data.availability), index < RECENT_COUNT && h('span', { class: 'tag' }, 'On home page')),
      ),
      h('span', { class: 'row__edit' }, icon('edit'), 'Edit'),
    ),
  );

  const el = screen(
    { title: 'Products', intro: `Newest first. The first ${RECENT_COUNT} also show on your home page under "Recent creations". Tap a product to change it.` },
    button('Add a new product', { tone: 'primary', size: 'big', iconName: 'plus', onClick: () => ctx.navigate('#/product/new') }),
    h('div', { class: 'rows' }, rows),
  );
  return { el };
}
