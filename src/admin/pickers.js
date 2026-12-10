// The two ways to get a photo: from the phone, or from photos already on the website.
import { pickPhotos, preparePhotos, photoSources } from './photos.js';
import { ask, busy, h, icon, photo, button } from './ui.js';

/**
 * Opens the phone's photos, then gets the chosen ones ready. Call it straight from a tap
 * (phones only open the picker in response to one).
 * @returns {Promise<import('./photos.js').PreparedPhoto[]>}
 */
export async function photosFromPhone(label, { multiple = true } = {}) {
  const files = await pickPhotos({ multiple });
  return preparePicked(files, label);
}

/** Gets photos the owner already picked ready to upload, explaining any that failed. */
export async function preparePicked(files, label) {
  if (!files.length) return [];
  const cover = busy(files.length === 1 ? 'Getting your photo ready…' : `Getting photo 1 of ${files.length} ready…`);
  const { prepared, failed } = await preparePhotos(files, label, (done, total) => {
    if (total > 1) cover.update(`Getting photo ${done + 1} of ${total} ready…`);
  });
  cover.close();
  if (failed.length) {
    await ask({
      title: failed.length === 1 ? 'One photo could not be added' : `${failed.length} photos could not be added`,
      message: `${failed.join(' ')} Photos from your phone's camera or gallery work best.`,
      buttons: [{ label: 'OK', tone: 'primary' }],
    });
  }
  return prepared;
}

/**
 * Shows every photo already on the website (plus ones added but not yet saved) and resolves
 * with the one the owner taps, or null.
 */
export function photoFromWebsite(store, pending = []) {
  const urls = [...new Set([...pending.map((p) => p.url), ...store.uploads])];
  return new Promise((resolve) => {
    const dialog = h(
      'dialog',
      { class: 'dialog dialog--wide' },
      h('h2', { class: 'dialog__title' }, 'Tap the photo you want'),
      h(
        'div',
        { class: 'chooser' },
        urls.map((url) => h('button', { type: 'button', class: 'chooser__item', onClick: () => dialog.close(url) }, photo(photoSources(url, pending), { alt: store.captionFor(url) }))),
      ),
      h('div', { class: 'dialog__buttons' }, button('Cancel', { size: 'big', onClick: () => dialog.close('') })),
    );
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue || null);
      dialog.remove();
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** Big "Add photos" tile/button used on the editing screens. */
export function addPhotosButton(label, onClick, { tile = false } = {}) {
  return h('button', { type: 'button', class: tile ? 'add-tile' : 'btn btn--primary btn--big', onClick }, icon(tile ? 'plus' : 'camera'), h('span', null, label));
}
