// Lets the tower glide behind the page: its top when the page opens, its foot at the end.
// It moves more slowly than the text and eases to a stop just after the scrolling does.
export function glide(layer) {
  const picture = layer.firstElementChild;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let at = null, frame = 0;

  const target = () => {
    const page = document.documentElement.scrollHeight - innerHeight;
    const spare = Math.max(0, picture.offsetHeight - layer.offsetHeight);
    return calm.matches || page <= 0 ? 0 : -spare * Math.min(1, Math.max(0, scrollY / page));
  };
  let last = 0;
  const step = (now) => {
    const goal = target();
    const passed = Math.min(50, now - last);
    last = now;
    at = at === null || calm.matches ? goal : at + (goal - at) * (1 - Math.exp(-passed / 130));
    const still = Math.abs(goal - at) < 0.5;
    if (still) at = goal;
    // Whole dots of the screen only, so the print stays crisp.
    picture.style.transform = `translate3d(0, ${Math.round(at * devicePixelRatio) / devicePixelRatio}px, 0)`;
    frame = still ? 0 : requestAnimationFrame(step);
  };
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake);
  calm.addEventListener('change', wake);
  wake();
}
