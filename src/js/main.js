// Entry point: wires UI behaviour (always on) and motion (only when the user hasn't asked
// for reduced motion). Every module returns a cleanup, and all GSAP work lives inside one
// gsap.matchMedia() context, so hot reloads and media changes never leave duplicates.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MEDIA } from './motion/tokens.js';
import { createScroller } from './motion/scroll.js';
import { initReveals, initClipReveals, initCounters } from './motion/reveal.js';
import { initTextReveals } from './motion/text.js';
import { initHeroIntro, initParallax, initProgress } from './motion/scenes.js';
import { initMagnetic } from './motion/magnetic.js';
import { initHeader } from './ui/header.js';
import { initMenu } from './ui/menu.js';
import { initLightbox } from './ui/lightbox.js';
import { initCarousels } from './ui/carousels.js';

gsap.registerPlugin(ScrollTrigger);
// Mobile address-bar show/hide resizes the viewport; don't recalculate triggers for it.
ScrollTrigger.config({ ignoreMobileResize: true });

function debounce(fn, wait) {
  let t = 0;
  return () => {
    clearTimeout(t);
    t = setTimeout(fn, wait);
  };
}

function boot() {
  const doc = document;
  const smooth = matchMedia(MEDIA.motionOk).matches && matchMedia(MEDIA.finePointer).matches;
  const scroller = createScroller({ smooth });

  const cleanups = [
    initHeader({ header: doc.querySelector('[data-header]'), actionBar: doc.querySelector('[data-action-bar]') }),
    initMenu({ toggle: doc.querySelector('[data-menu-toggle]'), menu: doc.querySelector('[data-menu]'), scroller }),
    initLightbox({ dialog: doc.querySelector('[data-lightbox-dialog]'), scroller }),
    initCarousels(doc),
  ];

  const mm = gsap.matchMedia();
  mm.add({ motion: MEDIA.motionOk, fine: MEDIA.finePointer }, (context) => {
    const { motion, fine } = context.conditions;
    if (!motion) return undefined; // reduced motion: CSS shows final states, nothing animates
    initHeroIntro(doc);
    initTextReveals(doc);
    initReveals(doc);
    initClipReveals(doc);
    initCounters(doc);
    initParallax(doc);
    initProgress(doc);
    return fine ? initMagnetic(doc) : undefined;
  });

  doc.documentElement.classList.add('motion-ready');

  // Keep trigger positions exact once web fonts and late images have settled.
  const refresh = debounce(() => ScrollTrigger.refresh(), 150);
  doc.fonts?.ready.then(refresh);
  window.addEventListener('load', refresh, { once: true });

  return {
    destroy() {
      mm.revert();
      cleanups.forEach((fn) => fn());
      scroller.destroy();
      ScrollTrigger.getAll().forEach((t) => t.kill());
    },
  };
}

const app = boot();

if (import.meta.hot) {
  import.meta.hot.accept();
  import.meta.hot.dispose(() => app.destroy());
}
