// The three big pictures on the home page, each changeable from the phone or from website photos.
import { photoSources } from '../photos.js';
import { photosFromPhone, photoFromWebsite } from '../pickers.js';
import { saveChanges } from '../saving.js';
import { h, button, field, textInput, saveBar, screen, card, photo, toast } from '../ui.js';

const SLOTS = [
  { photoKey: 'hero_photo', describeKey: 'hero_description', title: 'Big picture at the top', help: 'The first thing people see when they open your website.', captionKey: 'hero_caption' },
  { photoKey: 'about_photo', describeKey: 'about_description', title: '"About us" picture', help: 'Shown next to the story of your nursery.' },
  { photoKey: 'custom_photo', describeKey: 'custom_description', title: '"Custom creations" picture', help: 'Shown where people learn about ordering their own design.' },
];

export function homePhotosEditor(ctx) {
  const { store } = ctx;
  const draft = store.draft('home');
  const original = JSON.stringify(draft);
  const pending = [];
  const isDirty = () => JSON.stringify(draft) !== original;
  const bar = saveBar({ onSave: save });
  const changed = () => bar.setDirty(isDirty());

  const slotCard = (slot) => {
    const frame = h('div', { class: 'big-photo' });
    const show = () => frame.replaceChildren(photo(photoSources(draft[slot.photoKey], pending), { alt: slot.title, className: 'big-photo__img' }));
    const use = (url, description) => {
      draft[slot.photoKey] = url;
      draft[slot.describeKey] = description;
      show();
      changed();
      toast('Picture changed. Remember to tap Save.', { tone: 'success' });
    };
    show();
    return card(
      h('h2', { class: 'card__title' }, slot.title),
      h('p', { class: 'field__hint' }, slot.help),
      frame,
      h(
        'div',
        { class: 'button-pair' },
        button('From my phone', {
          iconName: 'camera',
          onClick: async () => {
            const [added] = await photosFromPhone('home', { multiple: false });
            if (!added) return;
            pending.push(added);
            use(added.url, '');
          },
        }),
        button('From my website', {
          iconName: 'grid',
          onClick: async () => {
            const url = await photoFromWebsite(store, pending);
            if (url) use(url, store.captionFor(url));
          },
        }),
      ),
      slot.captionKey &&
        field(
          { label: 'Words shown on this picture', optional: true, hint: 'A short label, for example: Horse Head · 6 ft' },
          textInput({ value: draft[slot.captionKey] ?? '', onInput: (e) => { draft[slot.captionKey] = e.target.value; changed(); } }),
        ).el,
    );
  };

  async function save() {
    if (!isDirty()) return toast('Nothing has changed yet.');
    if (await saveChanges(ctx, { message: 'update home page pictures', content: { home: draft }, photos: pending })) ctx.navigate('#/', { force: true });
  }

  const el = screen({ title: 'Home page pictures', intro: 'Choose the pictures for your first page. Your photos are never cut or changed.' }, SLOTS.map(slotCard), bar.el);
  return { el, isDirty };
}
