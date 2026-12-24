// The terminal is the front of a slowly turning cube. Point at it, tap it or type in it and it
// turns to face you and holds still; leave it and it moves on.
const TURN = 40; // seconds for one full turn
const TILT = -14; // degrees, enough to see the lid

export function cube(box) {
  const body = box.firstElementChild;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let yaw = 0, tilt = 0, speed = 0, frame = 0, last = 0;
  let over = false, touched = false, seen = true, started = false;

  const held = () => over || touched || !!box.querySelector('input:focus, :focus-visible');
  // While it turns it also stands further back, so its corners stay clear of the headline.
  const draw = () => {
    body.style.transform = yaw || tilt ? `translateZ(calc(var(--side) * ${(-0.75 * tilt / TILT).toFixed(4)})) rotateX(${tilt.toFixed(3)}deg) rotateY(${yaw.toFixed(3)}deg)` : 'none';
  };
  const step = (now) => {
    const passed = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame = 0;
    const still = held() || !started;
    if (calm.matches) {
      [yaw, tilt, speed] = still ? [0, 0, 0] : [-28, TILT, 0]; // a cube at rest
      return draw();
    }
    if (still) {
      const near = Math.round(yaw / 360) * 360;
      const ease = 1 - Math.exp(-passed * 7);
      yaw += (near - yaw) * ease;
      tilt -= tilt * ease;
      speed = 0;
      // Exactly flat at the end, so the text is as sharp as on any other part of the page.
      if (Math.abs(near - yaw) < 0.05 && Math.abs(tilt) < 0.05) { yaw = tilt = 0; return draw(); }
    } else {
      speed += (-360 / TURN - speed) * (1 - Math.exp(-passed * 1.5));
      yaw = (yaw + speed * passed) % 360;
      tilt += (TILT - tilt) * (1 - Math.exp(-passed * 1.5));
    }
    draw();
    if (seen) frame = requestAnimationFrame(step);
  };
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };

  box.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') { over = true; wake(); } });
  box.addEventListener('pointerleave', () => { over = false; wake(); });
  document.addEventListener('pointerdown', (event) => {
    touched = event.pointerType !== 'mouse' && box.contains(event.target);
    wake();
  });
  box.addEventListener('focusin', wake);
  box.addEventListener('focusout', () => setTimeout(wake));
  calm.addEventListener('change', wake);
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (!seen) touched = false;
    else wake();
  }).observe(box);
  setTimeout(() => { started = true; wake(); }, calm.matches ? 0 : 5000); // after the opening lines
}
