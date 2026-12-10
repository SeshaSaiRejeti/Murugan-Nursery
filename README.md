# Murugan Nursery: static showcase website

A static, mobile-first showcase site for Murugan Nursery's living plant sculptures.
There's no shop: every product leads to a WhatsApp, call or email enquiry.

## Commands

```bash
npm install
npm run dev       # live dev server at http://localhost:5173 (also on your LAN, so you can open it on a phone)
npm run images    # regenerate optimised photos from src/assets/uploads/
npm run build     # fetch fonts + optimise images + build the static site into dist/
npm run preview   # serve dist/ locally
```

## Editing content: the console

The owner edits everything at **`/admin/`** (for example
`https://seshasairejeti.github.io/Murugan-Nursery/admin/`). It runs [Sveltia CMS](https://sveltiacms.app), which is free
and needs no server. Each save is a commit to `main`, and GitHub Actions rebuilds the site within a few minutes. If an
edit is invalid (a missing photo, an empty name), the build stops with a plain message and the previous version stays live.

| In the console | File |
|---|---|
| Products (name, availability, height, description, photos, date added) | `src/content/products/*.json` |
| Website → Home page photos | `src/content/home.json` |
| Website → Gallery (order, captions, "show on home page") | `src/content/gallery.json` |
| Website → Achievements & records, certificate photos | `src/content/achievements.json` |
| Website → Business & contact details, social links | `src/content/settings.json` |

- Console settings: `public/admin/config.yml`. Field names must match `build/data.js`.
- Uploaded photos go to `src/assets/uploads/` (shrunk to at most 2400 px WebP in the browser first). The build makes
  AVIF/WebP/JPEG sizes from them. Photos are resized only, never cropped or edited.
- "Recent creations" on the home page shows the 4 newest products by date added.
- Availability values: `available`, `limited`, `unavailable`, `made-to-order`.
- Each product gets its own page at `/products/<file-name>.html`.

**Signing in.** The owner needs write access to the repository.
- *Now:* a fine-grained GitHub token limited to this repository, with Contents: Read and write. Send the owner a
  one-tap login link, `https://seshasairejeti.github.io/Murugan-Nursery/admin/#login=<token>`. Opening it saves the
  token on that device and removes it from the address bar (see `public/admin/index.html`). Pasting the token into
  "Sign In Using Access Token" does the same. To cut off access, revoke the token on GitHub.
- *Later (optional):* a GitHub OAuth app plus the free [sveltia-cms-auth](https://github.com/sveltia/sveltia-cms-auth)
  Cloudflare Worker. Then set `auth_methods: [oauth, token]` and `base_url: <worker URL>` under `backend`.

**Editing locally:** run `npm run dev`, open `http://localhost:5173/admin/index.html` in Chrome or Edge, choose
"Work with Local Repository" and pick this folder.

## Fonts and brand

- **Typefaces:** Recia (headings) and Synonym (text) by Indian Type Foundry, from Fontshare, under the ITF Free Font
  License (`src/assets/fonts/LICENSE-ITF-FFL.txt`). The licence allows self-hosting on this website but not sharing the
  font files through a public repository, so the `.woff2` files are git-ignored. `scripts/fetch-fonts.mjs` downloads
  them before `dev` and `build`.
- **Logo:** `src/assets/brand/logo-source.jpg` is the client's original. `node scripts/make-logo.mjs` regenerates
  `public/brand/` (transparent logo, favicon, app icons). Only the outer white background is removed.

## How it's built

- **Vite** multi-page build. `build/site-plugin.js` renders the HTML templates from `src/content/`.
  - Pages: `*.html` in the project root.
  - Shared pieces: `src/partials/`.
  - Product page template: `src/templates/product.html`.
- **Layout:** mobile-first. Tablet (768px+) and desktop (1024px+) layouts live in `src/styles/desktop.css`, inside
  min-width media queries only, so changes there never affect phones.
- **Motion:** GSAP (ScrollTrigger and SplitText), plus Lenis smooth scrolling for mouse and trackpad. Phones keep native scrolling.
  - All motion code is in `src/js/motion/`. Interface behaviour is in `src/js/ui/`.
- **Stability rules:**
  - Only transform, opacity and clip-path are animated.
  - Every image reserves its size before it loads, so nothing shifts.
  - Hidden starting states apply only when JavaScript runs.
  - Reduced-motion users get static content.
- **Page transitions:** native View Transitions, including the photo morphing from a product card into the product page.

## Before launch

In the console: replace the placeholder phone, WhatsApp and email, add social links and record details, and confirm
product names, heights and availability. When a domain is bought, update "Website address" and `site_url` in
`public/admin/config.yml`, and remove `SITE_NOINDEX` from `.github/workflows/deploy.yml`.
