// Magnetic pull for primary buttons. Fine pointers only: touch gets CSS press states instead.
// gsap.quickTo retargets one persistent tween, so rapid movement never queues animations.
import { gsap } from 'gsap';

const STRENGTH = { x: 0.22, y: 0.32 };

export function initMagnetic(root) {
  const cleanups = gsap.utils.toArray('[data-magnetic]', root).map((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
    let rect = null;
    const enter = () => (rect = el.getBoundingClientRect()); // measured once: no feedback loop
    const move = (e) => {
      if (!rect) enter();
      xTo((e.clientX - rect.left - rect.width / 2) * STRENGTH.x);
      yTo((e.clientY - rect.top - rect.height / 2) * STRENGTH.y);
    };
    const leave = () => {
      rect = null;
      xTo(0);
      yTo(0);
    };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      gsap.set(el, { clearProps: 'x,y' });
    };
  });
  return () => cleanups.forEach((fn) => fn());
}
