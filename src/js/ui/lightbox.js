// Full-screen photo viewer built on the native <dialog> (focus trap + Escape for free).
// Slides are a CSS scroll-snap track, so swiping uses the browser's own touch physics.
// Any link with data-lightbox="<group>" opens the viewer at its position in that group;
// without JavaScript the link simply opens the large image.
import { gsap } from 'gsap';
import { EASE_REVEAL, EASE_SNAP, prefersReducedMotion } from '../motion/tokens.js';

function buildSlide(trigger) {
  const slide = document.createElement('div');
  slide.className = 'lightbox__slide';
  const picture = trigger.querySelector('picture').cloneNode(true);
  picture.querySelectorAll('source, img').forEach((node) => node.setAttribute('sizes', '100vw'));
  const img = picture.querySelector('img');
  img.removeAttribute('style'); // drop view-transition-name: names must stay unique per page
  img.loading = 'eager';
  slide.append(picture);
  return slide;
}

export function initLightbox({ dialog, scroller }) {
  if (!dialog) return () => {};
  const track = dialog.querySelector('[data-lightbox-track]');
  const counter = dialog.querySelector('[data-lightbox-count]');
  const closeButton = dialog.querySelector('[data-lightbox-close]');
  const prevButton = dialog.querySelector('[data-lightbox-prev]');
  const nextButton = dialog.querySelector('[data-lightbox-next]');
  let total = 0;
  let frame = 0;

  const currentIndex = () => Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
  const updateCounter = () => {
    const index = currentIndex();
    counter.textContent = `${index + 1} / ${total}`;
    if (prevButton) prevButton.disabled = index <= 0;
    if (nextButton) nextButton.disabled = index >= total - 1;
  };
  const step = (direction) => track.scrollBy({ left: direction * track.clientWidth, behavior: 'smooth' });

  function open(group, index) {
    const triggers = [...document.querySelectorAll(`[data-lightbox="${CSS.escape(group)}"]`)];
    total = triggers.length;
    track.replaceChildren(...triggers.map(buildSlide));
    dialog.classList.toggle('is-single', total < 2);
    dialog.showModal();
    scroller.lock();
    track.scrollLeft = index * track.clientWidth;
    updateCounter();
    if (!prefersReducedMotion()) {
      gsap.fromTo(dialog, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: EASE_SNAP });
      gsap.fromTo(track.children[index], { scale: 0.94 }, { scale: 1, duration: 0.7, ease: EASE_REVEAL });
    }
  }

  function close() {
    if (!dialog.open) return;
    if (prefersReducedMotion()) return dialog.close();
    gsap.to(dialog, { opacity: 0, duration: 0.25, ease: EASE_SNAP, onComplete: () => dialog.close() });
  }

  const onDocumentClick = (e) => {
    const trigger = e.target.closest('[data-lightbox]');
    if (!trigger || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const group = trigger.dataset.lightbox;
    const index = [...document.querySelectorAll(`[data-lightbox="${CSS.escape(group)}"]`)].indexOf(trigger);
    open(group, Math.max(index, 0));
  };
  const onCancel = (e) => {
    e.preventDefault(); // Escape: run the animated close instead of the instant one
    close();
  };
  const onClose = () => {
    scroller.unlock();
    track.replaceChildren();
    gsap.set(dialog, { clearProps: 'opacity' });
  };
  const onScroll = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(updateCounter);
  };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  };
  const onPrev = () => step(-1);
  const onNext = () => step(1);
  const onBackdropTap = (e) => {
    if (e.target.classList.contains('lightbox__slide')) close();
  };

  document.addEventListener('click', onDocumentClick);
  dialog.addEventListener('cancel', onCancel);
  dialog.addEventListener('close', onClose);
  dialog.addEventListener('keydown', onKey);
  dialog.addEventListener('click', onBackdropTap);
  closeButton.addEventListener('click', close);
  prevButton?.addEventListener('click', onPrev);
  nextButton?.addEventListener('click', onNext);
  track.addEventListener('scroll', onScroll, { passive: true });

  return () => {
    document.removeEventListener('click', onDocumentClick);
    dialog.removeEventListener('cancel', onCancel);
    dialog.removeEventListener('close', onClose);
    dialog.removeEventListener('keydown', onKey);
    dialog.removeEventListener('click', onBackdropTap);
    closeButton.removeEventListener('click', close);
    prevButton?.removeEventListener('click', onPrev);
    nextButton?.removeEventListener('click', onNext);
    track.removeEventListener('scroll', onScroll);
    cancelAnimationFrame(frame);
    if (dialog.open) dialog.close();
  };
}
