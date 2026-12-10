// Gallery: add photos, write what each shows, change the order, and pick the home page ones.
import { HOME_GALLERY_COUNT } from '../../../build/rules.js';
import { photoSources } from '../photos.js';
import { photosFromPhone, preparePicked, addPhotosButton } from '../pickers.js';
import { saveChanges } from '../saving.js';
import { h, icon, button, textArea, saveBar, screen, photo, toast, removeWithUndo } from '../ui.js';

export function galleryEditor(ctx) {
  const { store } = ctx;
  const draft = store.draft('gallery');
  draft.photos ??= [];
  const original = JSON.stringify(draft);
  const pending = [];

  const isDirty = () => JSON.stringify(draft) !== original;
  const bar = saveBar({ onSave: save });
  const changed = () => bar.setDirty(isDirty());
  const list = h('ol', { class: 'gallery-list' });
  const homeCount = h('p', { class: 'intro intro--small' });

  const addNew = (prepared) => {
    if (!prepared.length) return;
    pending.push(...prepared);
    // Newest photos go first, where the owner expects to find them.
    draft.photos.unshift(...prepared.map((p) => ({ photo: p.url, caption: '', show_on_home: false })));
    render();
    changed();
    toast(prepared.length === 1 ? 'Photo added. Remember to tap Save.' : `${prepared.length} photos added. Remember to tap Save.`, { tone: 'success' });
  };

  const move = (from, to) => {
    if (to < 0 || to >= draft.photos.length) return;
    draft.photos.splice(to, 0, ...draft.photos.splice(from, 1));
    render();
    changed();
    list.children[to]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const toggleHome = (item) => {
    const onHome = draft.photos.filter((p) => p.show_on_home).length;
    if (!item.show_on_home && onHome >= HOME_GALLERY_COUNT) {
      toast(`Only ${HOME_GALLERY_COUNT} photos can be on the home page. Tap "On home page" on another photo to take it off first.`, { tone: 'error', duration: 6500 });
      return;
    }
    item.show_on_home = !item.show_on_home;
    render();
    changed();
  };

  function render() {
    const onHome = draft.photos.filter((p) => p.show_on_home).length;
    homeCount.textContent = `${onHome} of ${HOME_GALLERY_COUNT} photos chosen for the home page.`;
    list.replaceChildren(
      ...draft.photos.map((item, index) =>
        h(
          'li',
          { class: 'gallery-item' },
          h('div', { class: 'gallery-item__photo' }, photo(photoSources(item.photo, pending), { alt: item.caption }), h('span', { class: 'gallery-item__number' }, index + 1)),
          h(
            'div',
            { class: 'gallery-item__body' },
            h('label', { class: 'field__label field__label--small', for: `caption-${index}` }, 'What is in this photo?'),
            Object.assign(textArea({ value: item.caption ?? '', rows: 1, short: true, placeholder: 'e.g. Ganesha sculpture', onInput: (e) => { item.caption = e.target.value; changed(); } }), { id: `caption-${index}` }),
            h(
              'div',
              { class: 'gallery-item__buttons' },
              h(
                'button',
                { type: 'button', class: `btn btn--small btn--toggle${item.show_on_home ? ' is-on' : ''}`, 'aria-pressed': String(Boolean(item.show_on_home)), onClick: () => toggleHome(item) },
                icon('star', { filled: item.show_on_home }),
                h('span', null, item.show_on_home ? 'On home page' : 'Put on home page'),
              ),
              button('Up', { size: 'small', icon: 'up', disabled: index === 0, onClick: () => move(index, index - 1), 'aria-label': `Move photo ${index + 1} up` }),
              button('Down', { size: 'small', icon: 'down', disabled: index === draft.photos.length - 1, onClick: () => move(index, index + 1), 'aria-label': `Move photo ${index + 1} down` }),
              button('Remove', {
                size: 'small',
                tone: 'danger',
                icon: 'trash',
                onClick: () =>
                  removeWithUndo(draft.photos, index, {
                    message: 'Photo removed.',
                    refresh: () => { render(); changed(); },
                    // Don't go over the home page limit if another photo took its place meanwhile.
                    beforeRestore: (item) => { if (item.show_on_home && draft.photos.filter((p) => p.show_on_home).length >= HOME_GALLERY_COUNT) item.show_on_home = false; },
                  }),
              }),
            ),
          ),
        ),
      ),
    );
    if (!draft.photos.length) list.append(h('li', { class: 'empty' }, 'No photos yet. Tap "Add photos" to put the first one in.'));
  }
  render();

  async function save() {
    if (!isDirty()) return toast('Nothing has changed yet.');
    const content = { gallery: { ...draft, photos: draft.photos.map((p) => ({ ...p, caption: (p.caption ?? '').trim() })) } };
    if (await saveChanges(ctx, { message: 'update gallery', content, photos: pending })) ctx.navigate('#/', { force: true });
  }

  const el = screen(
    { title: 'Gallery', intro: 'Photos show on your Gallery page in this order. Use Up and Down to move them. Tap "Put on home page" to show a photo on your first page.' },
    addPhotosButton('Add photos', async () => addNew(await photosFromPhone('gallery'))),
    homeCount,
    list,
    bar.el,
  );

  // Photos chosen on the first screen's "Add photos" button arrive here.
  const handed = ctx.handoff.galleryFiles;
  if (handed?.length) {
    delete ctx.handoff.galleryFiles;
    requestAnimationFrame(async () => addNew(await preparePicked(handed, 'gallery')));
  }
  return { el, isDirty };
}
