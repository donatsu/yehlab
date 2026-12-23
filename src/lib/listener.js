// The portrait blinks now and then. The hair moves in CSS (see "sway" in site.css).
// Frames are printed by scripts/art.mjs.

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const between = (a, b) => a + Math.random() * (b - a);

export function liven(portrait) {
  const lids = portrait.querySelector('i');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let inView = false;
  new IntersectionObserver(([entry]) => (inView = entry.isIntersecting)).observe(portrait);
  const awake = () => inView && !document.hidden && !calm.matches;

  async function blink() {
    for (const [lid, ms] of [['half', 50], ['shut', 110], ['half', 70], ['', 0]]) {
      lids.className = lid;
      await wait(ms);
    }
  }
  (async () => {
    await wait(2200);
    for (;;) {
      if (awake()) {
        await blink();
        if (Math.random() < 0.2) { await wait(130); await blink(); } // sometimes twice
      }
      await wait(between(2800, 7000));
    }
  })();
  return blink;
}
