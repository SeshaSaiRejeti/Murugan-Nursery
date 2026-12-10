// Full-screen menu: a circular clip-path wipe from the toggle button, then staggered links.
// Accessible: aria-expanded, inert when closed, Escape to close, focus moves in and back out.
import { gsap } from 'gsap';
import { EASE_REVEAL, EASE_SNAP, prefersReducedMotion } from '../motion/tokens.js';

const CLIP_CLOSED = 'circle(0% at calc(100% - 42px) 32px)';
const CLIP_OPEN = 'circle(150% at calc(100% - 42px) 32px)';
// From this width the header shows the links inline and the menu toggle is hidden.
const INLINE_NAV = '(min-width: 1024px)';

export function initMenu({ toggle, menu, scroller }) {
  if (!toggle || !menu) return () => {};
  const root = document.documentElement;
  const label = toggle.querySelector('[data-menu-label]');
  const links = menu.querySelectorAll('.nav--menu a');
  const foot = menu.querySelector('.menu__foot');
  let isOpen = false;
  let timeline = null;

  function finishClose() {
    menu.classList.remove('is-open');
    menu.inert = true;
    gsap.set([menu, links, foot], { clearProps: 'all' });
  }

  function setOpen(open) {
    if (open === isOpen) return;
    isOpen = open;
    toggle.setAttribute('aria-expanded', String(open));
    if (label) label.textContent = open ? 'Close menu' : 'Open menu';
    root.classList.toggle('menu-open', open);
    timeline?.kill();
    const reduce = prefersReducedMotion();

    if (open) {
      menu.inert = false;
      menu.classList.add('is-open');
      scroller.lock();
      if (!reduce) {
        timeline = gsap
          .timeline()
          .fromTo(menu, { clipPath: CLIP_CLOSED }, { clipPath: CLIP_OPEN, duration: 0.85, ease: EASE_REVEAL })
          .fromTo(links, { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: EASE_REVEAL, stagger: 0.055 }, 0.1)
          .fromTo(foot, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, ease: EASE_REVEAL }, 0.3);
      }
      links[0]?.focus({ preventScroll: true });
    } else {
      scroller.unlock();
      if (menu.contains(document.activeElement)) toggle.focus({ preventScroll: true });
      if (reduce) finishClose();
      else timeline = gsap.to(menu, { clipPath: CLIP_CLOSED, duration: 0.5, ease: EASE_SNAP, onComplete: finishClose });
    }
  }

  const onToggle = () => setOpen(!isOpen);
  const onKey = (e) => e.key === 'Escape' && isOpen && setOpen(false);
  const onMenuClick = (e) => e.target.closest('a') && setOpen(false);

  toggle.addEventListener('click', onToggle);
  document.addEventListener('keydown', onKey);
  menu.addEventListener('click', onMenuClick);
  // Restore a clean state if the page is shown again from the back/forward cache.
  const onPageShow = (e) => e.persisted && isOpen && setOpen(false);
  window.addEventListener('pageshow', onPageShow);
  // If the window is widened past the inline-nav breakpoint, close the overlay (its toggle disappears).
  const inlineNav = window.matchMedia(INLINE_NAV);
  const onInlineNav = (e) => e.matches && isOpen && setOpen(false);
  inlineNav.addEventListener('change', onInlineNav);

  return () => {
    toggle.removeEventListener('click', onToggle);
    document.removeEventListener('keydown', onKey);
    menu.removeEventListener('click', onMenuClick);
    window.removeEventListener('pageshow', onPageShow);
    inlineNav.removeEventListener('change', onInlineNav);
    timeline?.kill();
    if (isOpen) scroller.unlock();
    root.classList.remove('menu-open');
    finishClose();
  };
}
