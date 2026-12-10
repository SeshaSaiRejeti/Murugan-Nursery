// Masked line-by-line headline reveals using GSAP SplitText (free since GSAP 3.13).
// - mask: "lines" wraps each line in an overflow-clipping element, so lines rise from 105%.
// - autoSplit re-splits when fonts load or the width changes; returning the tween from
//   onSplit lets SplitText kill and rebuild it in sync, so lines never misalign.
// - SplitText adds aria-label to the parent and aria-hidden to the pieces automatically,
//   so screen readers still read the heading as one sentence.
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { EASE_REVEAL } from './tokens.js';

gsap.registerPlugin(SplitText);

export function initTextReveals(root) {
  gsap.utils.toArray('[data-split]', root).forEach((el) => {
    const playOnLoad = el.dataset.split === 'load';
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        gsap.set(el, { visibility: 'visible' });
        return gsap.from(self.lines, {
          yPercent: 105,
          duration: 1,
          ease: EASE_REVEAL,
          stagger: 0.09,
          delay: playOnLoad ? 0.12 : 0,
          scrollTrigger: playOnLoad ? undefined : { trigger: el, start: 'top 90%', once: true },
        });
      },
    });
  });
}
