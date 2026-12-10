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
`https://seshasairejeti.github.io/Murugan-Nursery/admin/`). It's a small, phone-first editor built for this site:
big buttons, plain words, no technical terms. Each save becomes one commit on `main`, and GitHub Actions rebuilds
the site in about a minute. The console shows "Updating…" until the new build is live, by checking
`version.json`, which the build writes.

| Console screen | File |
|---|---|
| Products (photos, name, availability, height, description) | `src/content/products/*.json` |
| Gallery (photos, captions, order, "on home page") | `src/content/gallery.json` |
| Home page pictures | `src/content/home.json` |
| Phone, WhatsApp & address, social links | `src/content/settings.json` |
| Awards & certificates | `src/content/achievements.json` |

- **Code:**
  - `admin/index.html` is the page and `src/admin/` holds the code: the screens are in `screens/`, GitHub access is
    in `github.js`, and loading and saving are in `store.js`.
  - Rules shared with the build (availability labels, counts, phone and link checks) live in `build/rules.js`.
    Photo naming lives in `build/image-key.js`.
- **Checks before saving:** every save checks the form first. Problems are explained in plain words, and the first
  one is scrolled to, highlighted and focused. The build re-checks everything (`build/data.js`), so a bad edit never
  goes live.
- **Photos:** uploads are shrunk in the browser to at most 2400 px WebP, never cropped. They're stored in
  `src/assets/uploads/`, and the build makes AVIF/WebP/JPEG sizes from them. A photo that nothing uses any more is
  deleted in the same commit.
- **Home page:** "Recent creations" shows the 4 newest products by date added.

**Signing in.** Create a fine-grained GitHub token for this repository only, with Contents: Read and write. Adding
Actions: Read is optional and lets the console report failed builds. Send the owner the login link
`https://seshasairejeti.github.io/Murugan-Nursery/admin/#login=<token>`. Opening it once keeps the phone signed in
and removes the token from the address bar. To cut off access, revoke the token on GitHub.

**Developing the console:** run `npm run dev` and open `http://localhost:5173/admin/`. The local console still
reads and saves the real repository on GitHub.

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
product names, heights and availability. When a domain is bought, set `website_url` in `src/content/settings.json`
and remove `SITE_NOINDEX` from `.github/workflows/deploy.yml`.
