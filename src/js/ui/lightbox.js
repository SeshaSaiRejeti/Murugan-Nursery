// Full-screen photo viewer built on the native <dialog> (focus trap + Escape for free).
// Slides are a CSS scroll-snap track, so swiping uses the browser's own touch physics.
// Any link with data-lightbox="<group>" opens the viewer at its position in that group;
// without JavaScript the link simply opens the large image.
//
// Motion (skipped for reduced motion):
//  - open: the photo flies from its place on the page to full screen (FLIP) while the
//    backdrop fades in; close: it flies back to wherever that photo sits on the page
//  - while viewing: neighbouring photos tilt, shrink and fade as they slide in and out
import { gsap } from 'gsap';
import { EASE_REVEAL, EASE_SNAP, prefersReducedMotion } from '../motion/tokens.js';

const FLY_IN = 0.8;
const FLY_OUT = 0.6;

function buildSlide(trigger) {
  const slide = document.createElement('div');
  slide.className = 'lightbox__slide';
  const thumb = trigger.querySelector('img');
  const picture = trigger.querySelector('picture').cloneNode(true);
  picture.style.backgroundImage = ''; // the slide shows the sharper page thumbnail instead (below)
  picture.querySelectorAll('source, img').forEach((node) => node.setAttribute('sizes', '100vw'));
  const img = picture.querySelector('img');
  img.removeAttribute('style'); // drop view-transition-name: names must stay unique per page
  img.loading = 'eager';
  img.classList.add('is-loaded'); // the viewer has its own loading look
  // Known ratio = known box before the large file arrives (needed for the fly-in).
  img.style.setProperty('--r', String(Number(img.getAttribute('width')) / Number(img.getAttribute('height'))));
  // Show the already-loaded thumbnail underneath until the large photo has downloaded.
  if (thumb?.currentSrc) img.style.backgroundImage = `url("${thumb.currentSrc}")`;
  slide.append(picture);
  return slide;
}

/** The visible box of a photo on the page (frames may letterbox it with object-fit: contain). */
function photoBox(trigger) {
  const frame = trigger.matches('.frame') ? trigger : (trigger.querySelector('.frame') ?? trigger);
  const img = frame.querySelector('img');
  const r = frame.getBoundingClientRect();
  const nw = Number(img?.getAttribute('width')) || r.width;
  const nh = Number(img?.getAttribute('height')) || r.height;
  const s = Math.min(r.width / nw, r.height / nh);
  const width = nw * s;
  const height = nh * s;
  return { frame, left: r.left + (r.width - width) / 2, top: r.top + (r.height - height) / 2, width, height };
}

const isOnScreen = (b) =>
  b.width > 0 && b.top < window.innerHeight && b.top + b.height > 0 && b.left < window.innerWidth && b.left + b.width > 0;

/** Transform that places `img` exactly over `box` (used as the start/end of a flight). */
function flightTo(box, img) {
  const to = img.getBoundingClientRect();
  return {
    x: box.left - to.left,
    y: box.top - to.top,
    scaleX: box.width / Math.max(to.width, 1),
    scaleY: box.height / Math.max(to.height, 1),
    transformOrigin: '0 0',
  };
}

export function initLightbox({ dialog, scroller }) {
  if (!dialog) return () => {};
  const backdrop = dialog.querySelector('[data-lightbox-backdrop]');
  const track = dialog.querySelector('[data-lightbox-track]');
  const counter = dialog.querySelector('[data-lightbox-count]');
  const closeButton = dialog.querySelector('[data-lightbox-close]');
  const prevButton = dialog.querySelector('[data-lightbox-prev]');
  const nextButton = dialog.querySelector('[data-lightbox-next]');
  const chrome = [...dialog.querySelectorAll('.lightbox__bar, .lightbox__nav')];
  let triggers = [];
  let total = 0;
  let frame = 0;
  let closing = false;
  let hidden = null; // the page photo hidden while its copy is in flight

  const currentIndex = () => Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
  const updateCounter = () => {
    const index = currentIndex();
    counter.textContent = `${index + 1} / ${total}`;
    if (prevButton) prevButton.disabled = index <= 0;
    if (nextButton) nextButton.disabled = index >= total - 1;
  };
  const step = (direction) => track.scrollBy({ left: direction * track.clientWidth, behavior: 'smooth' });

  // Slides tilt, shrink and fade with their distance from the centre while swiping.
  const updateSlides = () => {
    if (prefersReducedMotion()) return;
    const width = Math.max(track.clientWidth, 1);
    for (const slide of track.children) {
      const d = Math.max(-1, Math.min(1, (slide.offsetLeft - track.scrollLeft) / width));
      const a = Math.abs(d);
      slide.style.transform =
        a < 0.002 ? '' : `perspective(1400px) rotateY(${(d * -14).toFixed(2)}deg) scale(${(1 - a * 0.16).toFixed(4)})`;
      slide.style.opacity = a < 0.002 ? '' : (1 - a * 0.6).toFixed(3);
    }
  };

  const showSource = () => {
    if (hidden) hidden.style.visibility = '';
    hidden = null;
  };
  const hideSource = (el) => {
    showSource();
    hidden = el.querySelector('picture') ?? el;
    hidden.style.visibility = 'hidden';
  };

  function open(group, index) {
    triggers = [...document.querySelectorAll(`[data-lightbox="${CSS.escape(group)}"]`)];
    total = triggers.length;
    track.replaceChildren(...triggers.map(buildSlide));
    dialog.classList.toggle('is-single', total < 2);
    dialog.showModal();
    scroller.lock();
    track.scrollLeft = index * track.clientWidth;
    updateCounter();
    updateSlides();
    if (prefersReducedMotion()) return;

    const img = track.children[index].querySelector('img');
    const from = photoBox(triggers[index]);
    gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: EASE_SNAP });
    gsap.fromTo(chrome, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 0.3, ease: EASE_SNAP, clearProps: 'opacity' });
    if (isOnScreen(from)) {
      hideSource(from.frame);
      gsap.fromTo(img, flightTo(from, img), {
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        duration: FLY_IN,
        ease: EASE_REVEAL,
        clearProps: 'transform,transformOrigin',
        onComplete: showSource,
      });
    } else {
      gsap.fromTo(img, { scale: 0.92, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: EASE_REVEAL, clearProps: 'transform,opacity' });
    }
  }

  function close() {
    if (!dialog.open || closing) return;
    if (prefersReducedMotion()) return dialog.close();
    closing = true;
    const index = currentIndex();
    const slide = track.children[index];
    const img = slide?.querySelector('img');
    const to = triggers[index] ? photoBox(triggers[index]) : null;
    gsap.killTweensOf([img, backdrop, ...chrome]);
    const tl = gsap.timeline({ onComplete: () => dialog.close() });
    tl.to(chrome, { opacity: 0, duration: 0.2, ease: EASE_SNAP }, 0).to(backdrop, { opacity: 0, duration: 0.5, ease: EASE_SNAP }, 0.05);
    if (img && to && isOnScreen(to)) {
      slide.style.transform = '';
      slide.style.opacity = '';
      gsap.set(img, { clearProps: 'transform' });
      hideSource(to.frame);
      tl.to(img, { ...flightTo(to, img), duration: FLY_OUT, ease: EASE_REVEAL }, 0);
    } else {
      tl.to(track, { opacity: 0, scale: 0.96, duration: 0.3, ease: EASE_SNAP }, 0);
    }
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
    closing = false;
    scroller.unlock();
    showSource();
    track.replaceChildren();
    gsap.killTweensOf([backdrop, track, ...chrome]);
    gsap.set([backdrop, track, ...chrome], { clearProps: 'opacity,transform' });
  };
  const onScroll = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      updateCounter();
      updateSlides();
    });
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
    showSource();
    if (dialog.open) dialog.close();
  };
}
