// Add or change one product: photos first, then name, availability, height and description.
import { AVAILABILITY, text } from '../../../build/rules.js';
import { photoSources } from '../photos.js';
import { photosFromPhone, addPhotosButton } from '../pickers.js';
import { saveChanges } from '../saving.js';
import { h, icon, button, field, textInput, textArea, reportProblems, saveBar, screen, card, photo, ask, toast } from '../ui.js';

const AVAILABILITY_HELP = {
  available: 'Ready to sell',
  limited: 'Only a few left',
  unavailable: 'Sold out for now',
  'made-to-order': 'Made when someone orders',
};

const emptyProduct = () => ({
  name: '',
  availability: 'available',
  height: '',
  description: '',
  photos: [],
  photo_description: '',
  added: new Date().toISOString(),
});

/** "6 ft" -> "6"; anything without a number -> "". */
const heightNumber = (value) => (String(value ?? '').match(/\d+(\.\d+)?/) ?? [''])[0];

export function productEditor(ctx, slug) {
  const { store } = ctx;
  const isNew = !slug;
  const draft = isNew ? emptyProduct() : store.product(slug);
  if (!draft) {
    ctx.navigate('#/products');
    return { el: document.createElement('div') };
  }
  const original = JSON.stringify(draft);
  const pending = []; // photos picked on this screen, not saved yet
  let alsoInGallery = true;

  const isDirty = () => JSON.stringify(draft) !== original;
  const bar = saveBar({ onSave: save, label: isNew ? 'Save new product' : 'Save changes' });
  const changed = () => bar.setDirty(isDirty());

  // ---------------------------------------------------------------- photos
  const grid = h('div', { class: 'photo-grid' });
  const galleryToggle = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: true, onChange: (e) => (alsoInGallery = e.target.checked) }), h('span', null, 'Also show the new photos in the Gallery'));
  const photosField = field({ label: 'Photos', required: true, hint: 'The first photo is the main one. Add as many as you like.' }, h('div', null, grid, galleryToggle));

  const addPhotos = async () => {
    const added = await photosFromPhone(draft.name || 'product');
    if (!added.length) return;
    pending.push(...added);
    draft.photos.push(...added.map((p) => p.url));
    photosField.clearError();
    renderPhotos();
    changed();
  };

  function renderPhotos() {
    galleryToggle.hidden = !draft.photos.some((url) => pending.some((p) => p.url === url));
    grid.replaceChildren(
      ...draft.photos.map((url, index) =>
        h(
          'figure',
          { class: 'photo-tile' },
          photo(photoSources(url, pending), { alt: index === 0 ? 'Main photo' : `Photo ${index + 1}` }),
          index === 0 && h('span', { class: 'photo-tile__main' }, icon('star', { filled: true }), 'Main photo'),
          h(
            'div',
            { class: 'photo-tile__buttons' },
            index > 0 &&
              button('Make main', {
                size: 'small',
                iconName: 'star',
                onClick: () => {
                  draft.photos.unshift(...draft.photos.splice(index, 1));
                  renderPhotos();
                  changed();
                },
              }),
            button('Remove', {
              size: 'small',
              tone: 'danger',
              iconName: 'trash',
              onClick: () => {
                const [removed] = draft.photos.splice(index, 1);
                renderPhotos();
                changed();
                toast('Photo removed.', { action: { label: 'Undo', run: () => { draft.photos.splice(index, 0, removed); renderPhotos(); changed(); } } });
              },
            }),
          ),
        ),
      ),
      addPhotosButton(draft.photos.length ? 'Add more photos' : 'Add photos', addPhotos, { tile: true }),
    );
  }
  renderPhotos();

  // ---------------------------------------------------------------- details
  const nameField = field(
    { label: 'Product name', required: true, hint: 'For example: Horse Head Sculpture' },
    textInput({ value: draft.name, autocomplete: 'off', onInput: (e) => { draft.name = e.target.value; changed(); } }),
  );

  const availabilityChoices = h(
    'div',
    { class: 'choices', role: 'radiogroup' },
    Object.entries(AVAILABILITY).map(([value, { label, tone }]) =>
      h(
        'label',
        { class: 'choice' },
        h('input', { type: 'radio', name: 'availability', value, checked: draft.availability === value, onChange: () => { draft.availability = value; changed(); } }),
        h('span', { class: `choice__dot badge--${tone}` }),
        h('span', { class: 'choice__text' }, h('strong', null, label), h('span', null, AVAILABILITY_HELP[value])),
      ),
    ),
  );
  const availabilityField = field({ label: 'Can people buy it now?', required: true }, availabilityChoices);

  const heightInput = textInput({
    value: heightNumber(draft.height),
    inputmode: 'decimal',
    placeholder: 'e.g. 6',
    onInput: (e) => {
      const n = e.target.value.trim();
      draft.height = n ? `${n} ft` : '';
      changed();
    },
  });
  const heightField = field({ label: 'Height in feet', optional: true }, h('div', { class: 'suffix' }, heightInput, h('span', null, 'feet')));

  const descriptionField = field(
    { label: 'About this product', required: true, hint: 'A few lines about it: what it shows and how it was made. Press Enter twice to start a new paragraph.' },
    textArea({ value: draft.description, rows: 5, onInput: (e) => { draft.description = e.target.value; changed(); } }),
  );

  const photoDescriptionField = field(
    { label: 'What does the main photo show?', optional: true, hint: 'One sentence. It helps Google and people who cannot see the photo.' },
    textInput({ value: draft.photo_description ?? '', placeholder: 'e.g. Horse head sculpture with an orange bridle', onInput: (e) => { draft.photo_description = e.target.value; changed(); } }),
  );

  const moveToTop = button('Show this product first', {
    iconName: 'up',
    onClick: () => {
      draft.added = new Date().toISOString();
      changed();
      toast('This product will show first after you save.', { tone: 'success' });
    },
  });

  // ---------------------------------------------------------------- save / delete
  function problems() {
    const list = [];
    if (!draft.photos.length) list.push({ field: photosField, message: 'Please add at least one photo of this product.' });
    if (!text(draft.name)) list.push({ field: nameField, message: 'Please type a name for this product.' });
    if (draft.height && !/^\d+(\.\d+)?$/.test(heightInput.value.trim())) list.push({ field: heightField, message: 'Please type only a number here, for example 6 or 5.5.' });
    if (!text(draft.description)) list.push({ field: descriptionField, message: 'Please write a few words about this product.' });
    return list;
  }

  async function save() {
    if (!isDirty() && !isNew) return toast('Nothing has changed yet.');
    if (!reportProblems(problems())) return;
    const targetSlug = isNew ? store.newProductSlug(draft.name) : slug;
    const data = { ...draft, name: text(draft.name), description: text(draft.description), photo_description: text(draft.photo_description) };
    const change = { message: `${isNew ? 'add' : 'update'} product "${data.name}"`, product: { slug: targetSlug, data }, photos: pending };

    const newPhotos = draft.photos.filter((url) => pending.some((p) => p.url === url));
    if (alsoInGallery && newPhotos.length) {
      const gallery = store.draft('gallery');
      gallery.photos = [...newPhotos.map((url) => ({ photo: url, caption: data.name, show_on_home: false })), ...(gallery.photos ?? [])];
      change.content = { gallery };
    }
    if (await saveChanges(ctx, change)) {
      bar.setDirty(false);
      ctx.navigate('#/products', { force: true });
    }
  }

  async function remove() {
    const answer = await ask({
      title: `Delete "${draft.name}"?`,
      message: 'It will be taken off your website. Its photos stay in the Gallery if they are there.',
      buttons: [
        { label: 'Yes, delete it', value: 'delete', tone: 'danger', icon: 'trash' },
        { label: 'No, keep it', value: 'keep', tone: 'secondary' },
      ],
    });
    if (answer !== 'delete') return;
    if (await saveChanges(ctx, { message: `delete product "${draft.name}"`, removeProduct: slug })) ctx.navigate('#/products', { force: true });
  }

  const el = screen(
    { title: isNew ? 'New product' : draft.name, back: '#/products' },
    card(photosField.el),
    card(nameField.el, availabilityField.el, heightField.el, descriptionField.el),
    h('details', { class: 'card more' }, h('summary', null, 'More options'), photoDescriptionField.el, !isNew && h('div', { class: 'field' }, h('p', { class: 'field__hint' }, 'Products are shown newest first. Tap below to move this one to the front.'), moveToTop)),
    !isNew && h('div', { class: 'danger-zone' }, button('Delete this product', { tone: 'danger', iconName: 'trash', onClick: remove })),
    bar.el,
  );
  return { el, isDirty };
}
