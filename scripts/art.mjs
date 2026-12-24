// Prints every picture on the homepage. Run with: npm run art
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { portrait, sway } from './portrait.mjs';
import { printTower } from './tower.mjs';
import { grow, shade, shrink, threshold, ordered, atkinson } from '../src/lib/leaf.js';

const BLACK = [0x16, 0x17, 0x15], PALE = [0xdc, 0xdd, 0xd8], BLUE = [0x00, 0x00, 0xaa];
const COLOURS = { light: { ink: BLACK, paper: PALE }, dark: { ink: PALE, paper: BLACK } };
await mkdir('public/art', { recursive: true });

async function print(name, bits, w, h, modes = ['light', 'dark'], opaque = false, colours = COLOURS) {
  for (const mode of modes) {
    const { ink, paper } = colours[mode];
    const px = Buffer.alloc(w * h * 4);
    bits.forEach((on, i) => (on || opaque) && px.set([...(on ? ink : paper), 255], i * 4));
    await sharp(px, { raw: { width: w, height: h, channels: 4 } })
      .png({ palette: true, colours: 2, compressionLevel: 9 })
      .toFile(`public/art/${name}-${mode}.png`);
  }
}

const W = 400, H = 464;
const leaf = grow(7);
const gray = shade(leaf, W, H);
await print('leaf-1', atkinson(gray, W, H), W, H);
for (const n of [2, 4, 8]) {
  const s = shrink(gray, W, H, n);
  await print(`leaf-${n}`, atkinson(s.gray, s.w, s.h), s.w, s.h);
}

// The same crop of the same leaf, printed three ways.
const cw = 200, ch = 464, cx = 110, cy = 0;
const crop = new Float32Array(cw * ch);
for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) crop[y * cw + x] = gray[(y + cy) * W + x + cx];
await print('ink-threshold', threshold(crop), cw, ch);
await print('ink-ordered', ordered(crop, cw), cw, ch);
await print('ink-atkinson', atkinson(crop, cw, ch), cw, ch);

// The listener. On paper the figure is inked; in dark mode only the lit parts are.
const pw = 300, ph = 400;
const gaps = [[0.289, 0.888], [0.262, 0.843], [0.637, 0.393], [0.66, 0.427], [0.019, 0.984], [0.6, 0.382]];
const file = 'src/art/listener.webp';
const onPaper = ({ figure, cover }) => figure.map((g, i) => g + 1 - cover[i]);
const ink = (f, mode, n = 1) => {
  const s = shrink(mode === 'light' ? onPaper(f) : f.figure, pw, ph, n);
  const bits = atkinson(s.gray, s.w, s.h);
  return { ...s, bits: mode === 'light' ? bits : bits.map((x) => 1 - x) };
};

const open = await portrait(file, pw, ph, { gaps });
const steps = 16; // frames in one loop of the hair; also in site.css

// Eyelids, drawn in the original's own coordinates.
const skin = 'fill="#fbc2a5"', line = 'fill="none" stroke="#120d18" stroke-linecap="round"';
const covers = `<path ${skin} d="M618 446 Q640 431 672 428 Q712 429 734 448 L740 490 Q705 516 668 514 Q632 502 618 446Z"/>
  <path ${skin} d="M820 474 Q850 452 890 446 L902 458 Q894 500 876 526 Q846 532 826 522 Q814 500 820 474Z"/>`;
const lids = [
  // half closed: the lower part of each eye still shows
  `<path ${skin} d="M618 446 Q640 431 672 428 Q712 429 734 448 L738 478 Q672 462 620 472Z"/>
   <path ${skin} d="M820 474 Q850 452 890 446 L902 458 L892 484 Q850 478 820 492Z"/>
   <path ${line} stroke-width="12" d="M620 470 Q672 460 734 478"/><path ${line} stroke-width="11" d="M822 490 Q852 474 890 480"/>`,
  // closed
  `${covers}<path ${line} stroke-width="10" d="M620 474 Q668 514 732 488"/><path ${line} stroke-width="9" d="M822 498 Q852 526 888 494"/>
   <path ${line} stroke-width="4" d="M634 452 Q676 438 722 456"/><path ${line} stroke-width="4" d="M836 476 Q864 460 890 462"/>`,
];
const blink = [];
for (const paint of lids) blink.push(await portrait(file, pw, ph, { gaps, paint }));
const eyes = { x: 134, y: 92, w: 72, h: 30 }; // also in site.css

// The figure's outline in plain paper, one frame per step, so the tower never shows through.
const outline = Uint8Array.from(open.cover, (c) => (c > 0.5 ? 1 : 0));
const back = new Uint8Array(pw * ph * steps);
for (let n = 0; n < steps; n++) back.set(sway(outline, pw, ph, n / steps), n * pw * ph);
await print('listener-back', back, pw, ph * steps, ['light', 'dark', 'blue'], false, { light: { ink: PALE }, dark: { ink: BLACK }, blue: { ink: BLUE } });

for (const mode of ['light', 'dark']) {
  const rest = ink(open, mode).bits;
  const sheet = new Uint8Array(pw * ph * steps);
  for (let n = 0; n < steps; n++) sheet.set(sway(rest, pw, ph, n / steps), n * pw * ph);
  await print('listener-1', sheet, pw, ph * steps, [mode]);

  const lid = new Uint8Array(eyes.w * eyes.h * blink.length);
  blink.forEach((f, n) => {
    const bits = ink(f, mode).bits, moved = near(f.figure, open.figure, 1);
    for (let y = 0; y < eyes.h; y++)
      for (let x = 0; x < eyes.w; x++) {
        const i = (y + eyes.y) * pw + x + eyes.x;
        lid[(n * eyes.h + y) * eyes.w + x] = moved[i] ? bits[i] : rest[i];
      }
  });
  await print('listener-eyes', lid, eyes.w, eyes.h * blink.length, [mode], true);
  // The blue theme shares the dark prints, but the lids are opaque and need its paper.
  if (mode === 'dark') await print('listener-eyes', lid, eyes.w, eyes.h * blink.length, ['blue'], true, { blue: { ink: PALE, paper: BLUE } });
  for (const n of [2, 4]) { const s = ink(open, mode, n); await print(`listener-${n}`, s.bits, s.w, s.h, [mode]); }
}

// Marks every dot within r of a change in brightness.
function near(a, b, r) {
  const out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i] - b[i]) < 0.03) continue;
    const x = i % pw, y = (i / pw) | 0;
    for (let Y = Math.max(0, y - r); Y <= Math.min(ph - 1, y + r); Y++)
      for (let X = Math.max(0, x - r); X <= Math.min(pw - 1, x + r); X++) out[Y * pw + X] = 1;
  }
  return out;
}

// The desk. Its source is already cut out and scrambled by desk-scrub.py.
for (const w of [640, 320]) {
  const { data, info } = await sharp('src/art/desk.png').resize(w).sharpen({ sigma: 0.8, m1: 1, m2: 3 }).raw().toBuffer({ resolveWithObject: true });
  const h = info.height, lit = new Float32Array(w * h), paper = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4);
    const l = Math.min(1, Math.max(0, ((0.3 * r + 0.59 * g + 0.11 * b) / 255 - 0.16) / 0.55));
    lit[i] = l * (a / 255);
    paper[i] = lit[i] + 1 - a / 255;
  }
  // The Contact block is inverted, so its light and dark prints swap places too.
  await print(`desk-${w}`, atkinson(paper, w, h), w, h, ['light']);
  await print(`desk-${w}`, atkinson(paper, w, h), w, h, ['blue'], false, { blue: { ink: BLUE } });
  await print(`desk-${w}`, atkinson(lit, w, h).map((x) => 1 - x), w, h, ['dark']);
  console.log(`desk ${w} x ${h}`);
}

// The tower behind the page, in an ink close to the paper so text stays easy to read.
await printTower('src/art/tower.jpg', [960, 560], print, {
  light: { ink: [0xc3, 0xc4, 0xbe] }, dark: { ink: [0x30, 0x32, 0x2e] }, blue: { ink: [0x24, 0x28, 0xbc] },
});
