// Scroll-driven entrances. Start states come from CSS (gated behind html.js), so these
// tweens only animate *to* the natural state: transform, opacity and clip-path only.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE_REVEAL, DURATION } from './tokens.js';

/** Staggered fade-up for [data-reveal], batched so items entering together cascade. */
export function initReveals(root) {
  const items = gsap.utils.toArray('[data-reveal]', root);
  if (!items.length) return;
  ScrollTrigger.batch(items, {
    start: 'top 92%',
    once: true,
    onEnter: (batch) =>
      gsap.to(batch, {
        opacity: 1,
        y: 0,
        duration: DURATION.reveal,
        ease: EASE_REVEAL,
        stagger: 0.08,
        overwrite: true,
      }),
  });
}

/** Wipe-up reveal for framed photos marked data-clip="up". */
export function initClipReveals(root) {
  gsap.utils.toArray('[data-clip="up"]', root).forEach((frame) => {
    gsap.fromTo(
      frame,
      { clipPath: 'inset(100% 0% 0% 0%)' },
      {
        // Keep the end state inline: clearing it would re-apply the CSS start state (hidden).
        clipPath: 'inset(0% 0% 0% 0%)',
        duration: 1.2,
        ease: EASE_REVEAL,
        scrollTrigger: { trigger: frame, start: 'top 90%', once: true },
      },
    );
  });
}

/** Count-up for [data-count]. The final number is in the HTML, so no-JS readers see it. */
export function initCounters(root) {
  gsap.utils.toArray('[data-count]', root).forEach((el) => {
    const end = Number(el.dataset.count);
    const decimals = (el.dataset.count.split('.')[1] ?? '').length; // "5.5" counts up as 0.0 -> 5.5
    if (!Number.isFinite(end)) return;
    // Reserve the final width (tabular figures) so counting never shifts the layout.
    el.style.display = 'inline-block';
    el.style.minWidth = `${String(end).length}ch`;
    const state = { value: 0 };
    el.textContent = '0';
    gsap.to(state, {
      value: end,
      duration: 1.6,
      ease: EASE_REVEAL,
      onUpdate: () => (el.textContent = state.value.toFixed(decimals)),
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
    });
  });
}
