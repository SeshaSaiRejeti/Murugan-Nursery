// Header gains a frosted background once the page scrolls. The bottom WhatsApp/Call bar
// slides away while reading downwards and returns on any upward scroll or near the end.
// Both effects are class toggles animated by CSS (opacity / transform only).
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const SCROLLED_AT = 8;
const HIDE_BAR_AFTER = 260;

export function initHeader({ header, actionBar }) {
  if (!header && !actionBar) return () => {};
  const apply = (y, direction, progress) => {
    header?.classList.toggle('is-scrolled', y > SCROLLED_AT);
    const hide = direction === 1 && y > HIDE_BAR_AFTER && progress < 0.97;
    actionBar?.classList.toggle('is-hidden', hide);
  };
  const trigger = ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => apply(self.scroll(), self.direction, self.progress),
  });
  apply(window.scrollY, 0, 0);
  return () => trigger.kill();
}
