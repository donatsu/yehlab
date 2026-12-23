// Turns a colour illustration into brightness for printing: finds the flat wall
// behind the figure, clears it, and stretches what is left to use the full range.
import sharp from 'sharp';

// Options: gaps, spots where the wall shows through the figure, as [x, y] fractions;
// paint, SVG shapes drawn over the picture first.
export async function portrait(file, w, h, { gaps = [], paint = '' } = {}) {
  const k = 3, W = w * k, H = h * k; // work larger than the print, so edges stay clean
  const { width, height } = await sharp(file).metadata();
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${paint}</svg>`);
  const painted = await sharp(file).composite([{ input: svg }]).png().toBuffer();
  const { data } = await sharp(painted).resize(W, H, { fit: 'cover', position: 'top' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (p) => [data[p * 3], data[p * 3 + 1], data[p * 3 + 2]];

  // Spread through the wall, stopping at the drawn outline. The left is flat purple;
  // the right is a navy strip, told apart from the black jacket by its blue cast.
  const wall = new Uint8Array(W * H);
  const at = (x, y) => Math.round(y * H) * W + Math.round(x * W);
  const isWall = (p) => {
    const [r, g, b] = px(p);
    if (r > 90 && r < 148 && b - r > 9 && b - r < 42 && b - g > 20 && b - g < 52) return true;
    return (p % W) / W > 0.855 && b - r > 10 && b - g < 60;
  };
  const stack = [at(0.06, 0.1), at(0.84, 0.2), at(0.84, 0.6), at(0.95, 0.3), at(0.95, 0.8), ...gaps.map(([x, y]) => at(x, y))];
  while (stack.length) {
    const p = stack.pop();
    if (wall[p] || !isWall(p)) continue;
    wall[p] = 1;
    const x = p % W;
    if (x) stack.push(p - 1);
    if (x < W - 1) stack.push(p + 1);
    if (p >= W) stack.push(p - W);
    if (p < W * (H - 1)) stack.push(p + W);
  }

  const figure = new Float32Array(w * h), cover = new Float32Array(w * h);
  for (let p = 0; p < W * H; p++) {
    const x = (p % W) / W;
    if (wall[p] || x < 0.008 || x > 0.992) continue; // the scan has a dark line down each side
    const q = ((p / W / k) | 0) * w + (((p % W) / k) | 0);
    const [r, g, b] = px(p);
    figure[q] += Math.min(1, Math.max(0, ((0.3 * r + 0.59 * g + 0.11 * b) / 255 - 0.07) / 0.72)) ** 0.8 / (k * k);
    cover[q] += 1 / (k * k);
  }
  return { figure, cover };
}

// Moves the loose strands of a finished print by a dot or two. Because whole dots move,
// the pattern inside the hair travels with it and never shimmers.
// turn runs from 0 to 1 over one loop. The weights fade out before the face and jacket.
const ease = (t) => ((t = Math.min(1, Math.max(0, t))), t * t * (3 - 2 * t));
export function sway(bits, w, h, turn) {
  const out = new Uint8Array(bits.length), dot = 1334 / w;
  const air = (lag) => { const a = turn * 2 * Math.PI - lag; return Math.sin(a) + 0.35 * Math.sin(2 * a + 1); };
  for (let Y = 0; Y < h; Y++)
    for (let X = 0; X < w; X++) {
      const x = X * dot, y = Y * dot; // coordinates of the original picture
      const top = ease((x - 950) / 170) * (1 - ease((y - 430) / 130));
      const right = ease((x - 895) / 110) * ease((y - 470) / 260) * (1 - ease((y - 850) / 60));
      const left = ease((400 - x) / 70) * ease((y - 230) / 130) * (1 - ease((y - 680) / 50));
      const dx = Math.round(1.1 * top * air((x - 950) / 200) + 1.6 * right * air(0.6 + (y - 470) / 260) + 1.1 * left * air(0.3 + (y - 230) / 300));
      const from = X - dx;
      out[Y * w + X] = from >= 0 && from < w ? bits[Y * w + from] : 0;
    }
  return out;
}
