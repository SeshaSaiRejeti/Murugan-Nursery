# Murugan Nursery: static showcase website

A static, mobile-first showcase site for Murugan Nursery's living plant sculptures.
There's no shop: every product leads to a WhatsApp, call or email enquiry.

## Commands

```bash
npm install
npm run dev       # live dev server at http://localhost:5173 (also on your LAN, so you can open it on a phone)
npm run images    # regenerate optimised photos after adding to src/assets/originals/
npm run build     # fetch fonts + optimise images + build the static site into dist/
npm run preview   # serve dist/ locally
```

## Editing content (no HTML needed)

| What | Where |
|---|---|
| Phone, WhatsApp, email, address, social links, record text | `src/data/site.json` |
| Products (name, height, availability, description, photos) | `src/data/products.json` |
| Gallery photos | `src/data/gallery.json` |
| Homepage hero, about and custom-creations images | `src/data/home.json` |

**To add a photo:** put the original in `src/assets/originals/` (for example `elephant.jpg`), run `npm run images`, then
refer to it as `"image": "elephant"` in the JSON. Photos are resized only, never cropped or edited.

**Availability values:** `available`, `limited`, `unavailable`, `made-to-order`.

Each product gets its own page at `/products/<slug>.html`, generated automatically.

## Fonts and brand

- **Typefaces:** Recia (headings) and Synonym (text) by Indian Type Foundry, from Fontshare, under the ITF Free Font
  License (`src/assets/fonts/LICENSE-ITF-FFL.txt`). The licence allows self-hosting on this website but not sharing the
  font files through a public repository, so the `.woff2` files are git-ignored. `scripts/fetch-fonts.mjs` downloads
  them before `dev` and `build`.
- **Logo:** `src/assets/brand/logo-source.jpg` is the client's original. `node scripts/make-logo.mjs` regenerates
  `public/brand/` (transparent logo, favicon, app icons). Only the outer white background is removed.

## How it's built

- **Vite** multi-page build. `build/site-plugin.js` renders the HTML templates using the data files.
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

Replace the placeholders in `src/data/site.json`: phone, WhatsApp, email, domain (`url`), social links and record details.
Also confirm product names, heights and availability in `src/data/products.json`.
