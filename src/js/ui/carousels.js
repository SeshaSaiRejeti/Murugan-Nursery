// Swipe rows use native CSS scroll-snap (real touch physics, zero JS cost). JavaScript only
// mirrors the position: active dot on product photos, progress bar on product rails.
// Scroll/resize work is coalesced into one requestAnimationFrame per frame.
function rafThrottle(fn) {
  let id = 0;
  const run = () => {
    cancelAnimationFrame(id);
    id = requestAnimationFrame(fn);
  };
  run.cancel = () => cancelAnimationFrame(id);
  return run;
}

function watch(track, update) {
  const onChange = rafThrottle(update);
  track.addEventListener('scroll', onChange, { passive: true });
  window.addEventListener('resize', onChange);
  update();
  return () => {
    onChange.cancel();
    track.removeEventListener('scroll', onChange);
    window.removeEventListener('resize', onChange);
  };
}

function initPhotoCarousel(carousel) {
  const track = carousel.querySelector('.carousel__track');
  const dots = [...carousel.querySelectorAll('.carousel__dot')];
  if (!track || dots.length < 2) return () => {};
  return watch(track, () => {
    const index = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
    dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
  });
}

function initRail(rail) {
  const track = rail.querySelector('.rail__track');
  const bar = rail.querySelector('[data-rail-bar]');
  if (!track || !bar) return () => {};
  return watch(track, () => {
    const visible = track.clientWidth / Math.max(track.scrollWidth, 1);
    const max = track.scrollWidth - track.clientWidth;
    const progress = max > 0 ? track.scrollLeft / max : 1;
    bar.style.transform = `scaleX(${visible + (1 - visible) * progress})`;
  });
}

export function initCarousels(root) {
  const cleanups = [
    ...[...root.querySelectorAll('[data-carousel]')].map(initPhotoCarousel),
    ...[...root.querySelectorAll('[data-rail]')].map(initRail),
  ];
  return () => cleanups.forEach((fn) => fn());
}
