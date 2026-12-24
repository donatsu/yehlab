// The tower behind the page. Cleans the engraving, then prints it once per width and theme.
// Run by art.mjs. Source: Turris Babel, 1679, out of copyright.
import sharp from 'sharp';
import { atkinson } from '../src/lib/leaf.js';

// Stains on the scan, as x, y, radius x, radius y, and where to copy clean paper from.
const stains = [
  [898, 521, 6, 6, 0, 14], [930, 521, 6, 6, 0, 14], [888, 626, 6, 6, 14, 0], [937, 627, 6, 6, 14, 0],
  [809, 668, 5, 5, 0, -12], [1015, 671, 6, 6, 14, 0], [854, 741, 11, 19, -24, 0], [967, 742, 11, 19, 24, 0],
  [860, 771, 14, 7, 0, 16], [960, 772, 14, 7, 0, 14], [909, 846, 14, 7, 0, 14], [909, 892, 16, 7, 0, 15],
  [858, 967, 11, 7, -24, 0], [960, 966, 17, 8, 0, -17], [854, 999, 11, 19, -24, 0], [969, 996, 11, 19, 26, 0],
  [1018, 1066, 6, 6, 0, -13], [897, 1216, 6, 6, 14, 0], [934, 1216, 6, 6, 14, 0],
];
// The signature carved in the foreground wall, as a slanted strip.
const carved = [[880, 1222], [1000, 1194], [1160, 1166], [1168, 1190], [900, 1254]];
const [LEFT, TOP, RIGHT, BOTTOM] = [2, 68, 1272, 1306]; // inside the frame, below the title
const SKY = 40; // empty sky added above the crop

const inside = (x, y, shape) => shape.reduce((hit, [ax, ay], i) => {
  const [bx, by] = shape[(i + 1) % shape.length];
  return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !hit : hit;
}, false);

export async function tower(file) {
  const { data, info } = await sharp(file).greyscale().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, c = info.channels;
  const g = Float32Array.from({ length: w * info.height }, (_, i) => data[i * c]);
  const clean = g.slice();
  for (const [x0, y0, rx, ry, dx, dy] of stains)
    for (let y = y0 - ry; y <= y0 + ry; y++) for (let x = x0 - rx; x <= x0 + rx; x++) {
      const d = Math.hypot((x - x0) / rx, (y - y0) / ry);
      const mix = Math.min(1, Math.max(0, (1.05 - d) * 5));
      clean[y * w + x] += mix * (g[(y + dy) * w + x + dx] - clean[y * w + x]);
    }
  for (let y = 1160; y < 1256; y++) for (let x = 880; x < 1172; x++)
    if (inside(x, y, carved)) clean[y * w + x] = 178 + ((x * 7 + y * 13) % 9);

  const cw = RIGHT - LEFT, ch = BOTTOM - TOP + SKY;
  const out = Buffer.alloc(cw * ch, 255);
  for (let y = SKY; y < ch; y++) for (let x = 0; x < cw; x++) {
    let l = Math.min(1, Math.max(0, (clean[(y - SKY + TOP) * w + x + LEFT] - 34) / 142));
    const fade = Math.min(1, (y - SKY) / 90); // the sky begins as bare paper
    if (x < 400 || x > 655) l = 1 - (1 - l) * fade;
    out[y * cw + x] = l * 255;
  }
  return { out, cw, ch };
}

export async function printTower(file, widths, print, colours) {
  const { out, cw, ch } = await tower(file);
  for (const w of widths) {
    const h = Math.round((w * ch) / cw);
    const px = await sharp(out, { raw: { width: cw, height: ch, channels: 1 } })
      .resize(w, h).sharpen({ sigma: 0.8, m1: 1, m2: 3 }).extractChannel(0).raw().toBuffer();
    const bits = atkinson(Float32Array.from(px, (v) => v / 255), w, h);
    await print(`tower-${w}`, bits, w, h, Object.keys(colours), false, colours);
    console.log(`tower ${w} x ${h}`);
  }
}
