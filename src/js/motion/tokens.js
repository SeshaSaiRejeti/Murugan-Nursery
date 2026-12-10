// Motion tokens. These mirror the CSS custom properties in src/styles/tokens.css.
import { gsap } from 'gsap';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(CustomEase);

/** Entrance/reveal curve: smooth deceleration (600–900ms+ macro motion). */
export const EASE_REVEAL = 'reveal';
/** Micro-interaction curve: snappy, zero bounce (150–300ms). */
export const EASE_SNAP = 'snap';

CustomEase.create(EASE_REVEAL, '0.22,1,0.36,1');
CustomEase.create(EASE_SNAP, '0.25,1,0.5,1');

export const DURATION = {
  press: 0.12,
  micro: 0.2,
  ui: 0.3,
  reveal: 0.85,
  hero: 1.4,
};

export const MEDIA = {
  motionOk: '(prefers-reduced-motion: no-preference)',
  reducedMotion: '(prefers-reduced-motion: reduce)',
  finePointer: '(hover: hover) and (pointer: fine)',
};

export const prefersReducedMotion = () => window.matchMedia(MEDIA.reducedMotion).matches;
