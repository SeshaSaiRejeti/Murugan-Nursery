// Page-specific scroll scenes: hero intro, in-frame parallax and the growth ruler.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE_REVEAL, DURATION } from './tokens.js';

/** Hero: the photo opens from a soft inset while the height ruler "grows" bottom-up. */
export function initHeroIntro(root) {
  const frame = root.querySelector('[data-clip="soft"]');
  const rulerFill = root.querySelector('[data-hero-ruler] .hero__ruler-fill');
  if (!frame && !rulerFill) return;
  const tl = gsap.timeline({ defaults: { ease: EASE_REVEAL } });
  if (frame) {
    tl.fromTo(
      frame,
      { clipPath: 'inset(6% 8% 6% 8% round 26px)' },
      { clipPath: 'inset(0% 0% 0% 0% round 26px)', duration: DURATION.hero },
      0.1,
    );
  }
  if (rulerFill) tl.fromTo(rulerFill, { scaleY: 0 }, { scaleY: 1, duration: 1.8 }, 0.35);
}

/**
 * Subtle parallax *inside* a frame: the photo is scaled 6% and drifts ±2.5%, so the frame
 * edge never reveals a gap and the sculpture itself stays fully in view.
 */
export function initParallax(root) {
  gsap.utils.toArray('[data-parallax]', root).forEach((frame) => {
    const img = frame.querySelector('img');
    if (!img) return;
    gsap.fromTo(
      img,
      { yPercent: -2.5, scale: 1.06 },
      {
        yPercent: 2.5,
        scale: 1.06,
        ease: 'none', // linear is correct here: the motion is tied 1:1 to scroll position
        scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true },
      },
    );
  });
}

/** Growth ruler: the fill scrubs with scroll and each step lights up as it is reached. */
export function initProgress(root) {
  gsap.utils.toArray('[data-progress]', root).forEach((body) => {
    const fill = body.querySelector('[data-progress-fill]');
    if (fill) {
      gsap.fromTo(
        fill,
        { scaleY: 0 },
        { scaleY: 1, ease: 'none', scrollTrigger: { trigger: body, start: 'top 72%', end: 'bottom 55%', scrub: 0.6 } },
      );
    }
    body.querySelectorAll('[data-step]').forEach((step) => {
      ScrollTrigger.create({
        trigger: step,
        start: 'top 78%',
        onEnter: () => step.classList.add('is-active'),
        onLeaveBack: () => step.classList.remove('is-active'),
      });
    });
  });
}
