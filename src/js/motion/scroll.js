// Smooth inertial scrolling for mouse/trackpad users; native scrolling for touch.
// Phones keep their own momentum scroll: emulating it (syncTouch) causes iOS jank, and native
// touch scrolling already feels right. Lenis is driven by GSAP's ticker so ScrollTrigger and
// Lenis share a single rAF loop and never drift out of sync.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * @param {{ smooth: boolean }} options
 * @returns {{ lock(): void, unlock(): void, destroy(): void }}
 */
export function createScroller({ smooth }) {
  const root = document.documentElement;
  let lenis = null;
  let onTick = null;

  if (smooth) {
    lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      syncTouch: false,
      anchors: { offset: -72 },
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
    });
    lenis.on('scroll', ScrollTrigger.update);
    onTick = (time) => lenis.raf(time * 1000); // GSAP ticker gives seconds; Lenis wants ms
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);
  }

  // Reference-counted lock so overlapping overlays (menu + lightbox) can't unlock early.
  let locks = 0;
  return {
    lock() {
      if (locks++ > 0) return;
      lenis?.stop();
      root.classList.add('is-scroll-locked');
    },
    unlock() {
      if (locks === 0 || --locks > 0) return;
      lenis?.start();
      root.classList.remove('is-scroll-locked');
    },
    destroy() {
      if (onTick) gsap.ticker.remove(onTick);
      lenis?.destroy();
      root.classList.remove('is-scroll-locked');
    },
  };
}
