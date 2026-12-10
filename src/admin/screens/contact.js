// Phone, WhatsApp, email, address, map and social media links.
import { digits, isEmail, isLink, isPhoneNumber, text } from '../../../build/rules.js';
import { saveChanges } from '../saving.js';
import { h, field, textInput, saveBar, screen, card, reportProblems, toast } from '../ui.js';

const SOCIALS = [
  { platform: 'Instagram', example: 'https://instagram.com/yourpage' },
  { platform: 'Facebook', example: 'https://facebook.com/yourpage' },
  { platform: 'YouTube', example: 'https://youtube.com/@yourchannel' },
  { platform: 'Google Business', example: 'https://g.page/yourbusiness' },
  { platform: 'X (Twitter)', example: 'https://x.com/yourname' },
];

/** "instagram.com/abc" -> "https://instagram.com/abc" */
const withHttps = (value) => {
  const v = text(value);
  return !v || /^https?:\/\//i.test(v) ? v : `https://${v}`;
};

export function contactEditor(ctx) {
  const { store } = ctx;
  const draft = store.draft('settings');
  draft.socials ??= [];
  const original = JSON.stringify(draft);
  const isDirty = () => JSON.stringify(draft) !== original;
  const bar = saveBar({ onSave: save });
  const changed = () => bar.setDirty(isDirty());

  /** A text field bound to draft[key]. */
  const bound = (key, label, options = {}, inputOptions = {}) =>
    field({ label, ...options }, textInput({ value: draft[key] ?? '', ...inputOptions, onInput: (e) => { draft[key] = e.target.value; changed(); } }));

  const name = bound('name', 'Business name', { required: true });
  const phone = bound('phone', 'Phone number', { required: true, hint: 'Customers tap this to call you. For example: 98765 43210' }, { type: 'tel', inputmode: 'tel', autocomplete: 'tel' });

  let sameWhatsapp = !text(draft.whatsapp) || digits(draft.whatsapp).slice(-10) === digits(draft.phone).slice(-10);
  const whatsapp = bound('whatsapp', 'WhatsApp number', { required: true }, { type: 'tel', inputmode: 'tel' });
  whatsapp.el.hidden = sameWhatsapp;
  const sameBox = h(
    'label',
    { class: 'check check--big' },
    h('input', {
      type: 'checkbox',
      checked: sameWhatsapp,
      onChange: (e) => {
        sameWhatsapp = e.target.checked;
        whatsapp.el.hidden = sameWhatsapp;
        draft.whatsapp = sameWhatsapp ? '' : draft.whatsapp || draft.phone;
        whatsapp.control.value = draft.whatsapp;
        changed();
      },
    }),
    h('span', null, 'My WhatsApp number is the same as my phone number'),
  );

  const email = bound('email', 'Email', { optional: true }, { type: 'email', inputmode: 'email', placeholder: 'name@gmail.com' });
  const years = bound('years_experience', 'Years of experience', { optional: true }, { inputmode: 'numeric', placeholder: 'e.g. 4' });

  const street = bound('street', 'Street and village', { optional: true });
  const area = bound('area', 'Mandal', { optional: true });
  const district = bound('district', 'District', { optional: true });
  const state = bound('state', 'State', { optional: true });
  const maps = bound('maps_url', 'Google Maps link', { optional: true }, { type: 'url', inputmode: 'url', placeholder: 'https://maps.app.goo.gl/…' });
  const mapsHelp = h(
    'details',
    { class: 'help' },
    h('summary', null, 'How do I get this link?'),
    h('ol', null, h('li', null, 'Open Google Maps and find your nursery.'), h('li', null, 'Tap Share.'), h('li', null, 'Tap Copy link.'), h('li', null, 'Come back here and paste it in the box above.')),
  );

  const socialFields = SOCIALS.map(({ platform, example }) => {
    const current = draft.socials.find((s) => s.platform === platform)?.url ?? '';
    const f = field({ label: platform, optional: true }, textInput({ value: current, type: 'url', inputmode: 'url', placeholder: example, onInput: () => { syncSocials(); changed(); } }));
    return { platform, f };
  });
  function syncSocials() {
    const known = new Set(SOCIALS.map((s) => s.platform));
    const others = draft.socials.filter((s) => !known.has(s.platform));
    draft.socials = [...socialFields.filter(({ f }) => text(f.control.value)).map(({ platform, f }) => ({ platform, url: text(f.control.value) })), ...others];
  }

  function problems() {
    const list = [];
    if (!text(draft.name)) list.push({ field: name, message: 'Please type the name of your business.' });
    if (!isPhoneNumber(draft.phone)) list.push({ field: phone, message: 'Please type the full 10-digit phone number, for example 98765 43210.' });
    if (!sameWhatsapp && !isPhoneNumber(draft.whatsapp)) list.push({ field: whatsapp, message: 'Please type the full 10-digit WhatsApp number.' });
    if (text(draft.email) && !isEmail(draft.email)) list.push({ field: email, message: 'This email looks incomplete. It should look like name@gmail.com.' });
    if (text(String(draft.years_experience ?? '')) && !/^\d{1,3}$/.test(String(draft.years_experience).trim())) list.push({ field: years, message: 'Please type only a number, for example 4.' });
    if (text(draft.maps_url) && !isLink(withHttps(draft.maps_url))) list.push({ field: maps, message: 'This does not look like a link. Copy it from Google Maps using Share, then Copy link.' });
    for (const { platform, f } of socialFields) {
      const value = withHttps(f.control.value);
      if (value && !(isLink(value) && value.includes('.'))) list.push({ field: f, message: `This does not look like a ${platform} link. Open your page in the ${platform} app, tap Share, then Copy link.` });
    }
    return list;
  }

  async function save() {
    if (!isDirty()) return toast('Nothing has changed yet.');
    if (!reportProblems(problems())) return;
    const settings = {
      ...draft,
      name: text(draft.name),
      phone: text(draft.phone),
      whatsapp: sameWhatsapp ? '' : text(draft.whatsapp),
      email: text(draft.email),
      years_experience: Number(draft.years_experience) || 0,
      maps_url: withHttps(draft.maps_url),
      socials: draft.socials.map((s) => ({ ...s, url: withHttps(s.url) })),
    };
    if (await saveChanges(ctx, { message: 'update business details', content: { settings } })) ctx.navigate('#/', { force: true });
  }

  const el = screen(
    { title: 'Phone, WhatsApp & address', intro: 'How customers reach you. These show on every page of your website.' },
    card(h('h2', { class: 'card__title' }, 'Contact'), name.el, phone.el, sameBox, whatsapp.el, email.el, years.el),
    card(h('h2', { class: 'card__title' }, 'Address'), street.el, area.el, district.el, state.el, maps.el, mapsHelp),
    card(h('h2', { class: 'card__title' }, 'Social media'), h('p', { class: 'field__hint' }, 'Paste the link to each page you have. Leave the others empty.'), socialFields.map(({ f }) => f.el)),
    bar.el,
  );
  return { el, isDirty };
}
