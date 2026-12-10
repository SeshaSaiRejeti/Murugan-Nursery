// Awards & certificates: who recognised the work, the details, and photos of certificates.
import { text } from '../../../build/rules.js';
import { photoSources } from '../photos.js';
import { photosFromPhone, addPhotosButton } from '../pickers.js';
import { saveChanges } from '../saving.js';
import { h, button, field, textInput, textArea, saveBar, screen, card, photo, reportProblems, toast } from '../ui.js';

export function awardsEditor(ctx) {
  const { store } = ctx;
  const draft = store.draft('achievements');
  draft.certificates ??= [];
  const original = JSON.stringify(draft);
  const pending = [];
  const isDirty = () => JSON.stringify(draft) !== original;
  const bar = saveBar({ onSave: save });
  const changed = () => bar.setDirty(isDirty());

  const recognisedBy = field(
    { label: 'Recognised by', required: true, hint: 'For example: International Book of Records' },
    textInput({ value: draft.recognised_by ?? '', onInput: (e) => { draft.recognised_by = e.target.value; changed(); } }),
  );
  const details = field(
    { label: 'Details', optional: true, hint: 'The record title and year, written exactly as on the certificate.' },
    textArea({ value: draft.details ?? '', rows: 3, onInput: (e) => { draft.details = e.target.value; changed(); } }),
  );

  const list = h('div', { class: 'cert-list' });
  function render() {
    list.replaceChildren(
      ...draft.certificates.map((cert, index) =>
        h(
          'div',
          { class: 'cert' },
          photo(photoSources(cert.photo, pending), { alt: cert.caption, className: 'cert__photo' }),
          h(
            'div',
            { class: 'cert__body' },
            field({ label: 'Caption', optional: true }, textInput({ value: cert.caption ?? '', placeholder: 'e.g. International Book of Records, 2025', onInput: (e) => { cert.caption = e.target.value; changed(); } })).el,
            button('Remove', {
              size: 'small',
              tone: 'danger',
              iconName: 'trash',
              onClick: () => {
                const [removed] = draft.certificates.splice(index, 1);
                render();
                changed();
                toast('Certificate removed.', { action: { label: 'Undo', run: () => { draft.certificates.splice(index, 0, removed); render(); changed(); } } });
              },
            }),
          ),
        ),
      ),
    );
    if (!draft.certificates.length) list.append(h('p', { class: 'empty' }, 'No certificate photos yet.'));
  }
  render();

  const addCertificates = async () => {
    const added = await photosFromPhone('certificate');
    if (!added.length) return;
    pending.push(...added);
    draft.certificates.push(...added.map((p) => ({ photo: p.url, caption: '' })));
    render();
    changed();
  };

  async function save() {
    if (!isDirty()) return toast('Nothing has changed yet.');
    if (!reportProblems(text(draft.recognised_by) ? [] : [{ field: recognisedBy, message: 'Please type who recognised your work.' }])) return;
    const achievements = { ...draft, recognised_by: text(draft.recognised_by), details: text(draft.details), certificates: draft.certificates.map((c) => ({ ...c, caption: text(c.caption) })) };
    if (await saveChanges(ctx, { message: 'update awards', content: { achievements }, photos: pending })) ctx.navigate('#/', { force: true });
  }

  const el = screen(
    { title: 'Awards & certificates', intro: 'Only add what is written on your certificates.' },
    card(recognisedBy.el, details.el),
    card(h('h2', { class: 'card__title' }, 'Certificate photos'), list, addPhotosButton('Add certificate photo', addCertificates)),
    bar.el,
  );
  return { el, isDirty };
}
