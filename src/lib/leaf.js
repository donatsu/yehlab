// Grows a leaf and prints it in one ink. Runs in Node (scripts/art.mjs) and in the browser.
//
// Leaf space: u runs 0..1 from stem to tip, v is the signed distance from the midrib,
// both in units of leaf length.

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1. Shape and veins ---------------------------------------------------------

export function grow(seed, density = 2600) {
  const rnd = random(seed);
  const width = 0.25 + rnd() * 0.07;
  const belly = 0.62 + rnd() * 0.16;
  const bend = (0.1 + rnd() * 0.12) * (rnd() < 0.5 ? -1 : 1);
  const half = (u) =>
    u <= 0 || u >= 1 ? 0 : width * Math.pow(Math.sin(Math.PI * Math.pow(u, belly)), 0.85) * (1 - 0.35 * u * u);

  const nodes = []; // { u, v, parent, load, order }
  const add = (u, v, parent, order) => nodes.push({ u, v, parent, load: 0, order }) - 1;

  const step = 0.0075;
  const rib = [];
  for (let u = 0; u <= 0.985; u += step) rib.push(add(u, 0, rib.at(-1) ?? -1, 0));

  // Side veins leave the midrib in loose pairs and arch towards the tip.
  const pairs = 9 + Math.floor(rnd() * 4);
  for (let i = 0; i < pairs; i++) {
    for (const side of [-1, 1]) {
      const at = 0.02 + (0.86 * (i + (side > 0 ? 0.35 : 0) + rnd() * 0.18)) / pairs;
      let parent = rib[Math.min(rib.length - 1, Math.round(at / step))];
      let { u, v } = nodes[parent];
      let angle = 1.0 - at * 0.35 + rnd() * 0.08;
      for (let k = 0; k < 90; k++) {
        u += Math.cos(angle) * step;
        v += Math.sin(angle) * step * side;
        if (Math.abs(v) > half(u) * 0.93) break;
        angle -= 0.011;
        parent = add(u, v, parent, 1);
      }
    }
  }

  // Fine veins: every point left on the blade pulls the nearest vein towards it.
  const cell = 0.03;
  const key = (u, v) => Math.floor(u / cell) * 1000 + Math.floor(v / cell) + 500;
  const grid = new Map();
  const file = (i) => {
    const k = key(nodes[i].u, nodes[i].v);
    grid.has(k) ? grid.get(k).push(i) : grid.set(k, [i]);
  };
  nodes.forEach((_, i) => file(i));
  const nearest = (u, v) => {
    let best = -1, d2 = Infinity;
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++)
        for (const i of grid.get(key(u + a * cell, v + b * cell)) ?? []) {
          const d = (nodes[i].u - u) ** 2 + (nodes[i].v - v) ** 2;
          if (d < d2) (d2 = d), (best = i);
        }
    return [best, Math.sqrt(d2)];
  };

  let food = [];
  while (food.length < density) {
    const u = rnd(), v = (rnd() * 2 - 1) * width;
    if (Math.abs(v) < half(u) * 0.96) food.push([u, v]);
  }
  const reach = 0.005, kill = 0.0085;
  for (let round = 0; round < 60 && food.length; round++) {
    const pull = new Map();
    food = food.filter(([u, v]) => {
      const [i, d] = nearest(u, v);
      if (i < 0) return true;
      if (d < kill) return false;
      const p = pull.get(i) ?? [0, 0];
      p[0] += (u - nodes[i].u) / d;
      p[1] += (v - nodes[i].v) / d;
      pull.set(i, p);
      return true;
    });
    if (!pull.size) break;
    for (const [i, [a, b]] of pull) {
      const l = Math.hypot(a, b) || 1;
      file(add(nodes[i].u + (a / l) * reach, nodes[i].v + (b / l) * reach, i, 2));
    }
  }
  for (let i = nodes.length - 1; i > 0; i--) if (nodes[i].parent >= 0) nodes[nodes[i].parent].load += nodes[i].load + 1;
  return { nodes, half, bend };
}

// 2. Light -------------------------------------------------------------------

// Returns a w*h array of brightness, 0 (ink) to 1 (paper).
export function shade(leaf, w, h) {
  const { nodes, half, bend } = leaf;
  const angle = -1.02; // stem bottom left, tip top right
  const L = Math.min(h / 1.07, w / 0.83);
  const ox = w * 0.5 - (Math.cos(angle) * L) / 2;
  const oy = h * 0.475 - (Math.sin(angle) * L) / 2;
  const spine = (u) => {
    const s = u * L, c = bend * L * (4 * u * (1 - u) - 0.5) * 0.5;
    return [ox + Math.cos(angle) * s - Math.sin(angle) * c, oy + Math.sin(angle) * s + Math.cos(angle) * c];
  };
  const N = 240, from = -0.14;
  const pts = [], nor = [];
  for (let i = 0; i <= N; i++) pts.push(spine(from + ((1 - from) * i) / N));
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    nor.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l]);
  }
  const at = (u) => Math.max(0, Math.min(N, ((u - from) / (1 - from)) * N));
  const place = (u, v) => {
    const f = at(u), i = Math.min(N - 1, Math.floor(f)), t = f - i;
    const m = (k) => pts[i][k] + (pts[i + 1][k] - pts[i][k]) * t + (nor[i][k] + (nor[i + 1][k] - nor[i][k]) * t) * v * L;
    return [m(0), m(1)];
  };

  const U = new Float32Array(w * h), V = new Float32Array(w * h), mask = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let best = 0, d2 = Infinity;
      for (let i = 0; i <= N; i += 2) {
        const d = (pts[i][0] - x) ** 2 + (pts[i][1] - y) ** 2;
        if (d < d2) (d2 = d), (best = i);
      }
      const u = from + ((1 - from) * best) / N;
      const v = ((x - pts[best][0]) * nor[best][0] + (y - pts[best][1]) * nor[best][1]) / L;
      const p = y * w + x;
      U[p] = u; V[p] = v;
      const edge = half(u) * (1 + 0.012 * Math.sin(u * 190));
      if (Math.abs(v) < edge && Math.sqrt(d2) < edge * L + 1.5) mask[p] = 1;
      else if (u < 0.02 && Math.sqrt(d2) < 0.0065 * L * (1 + Math.max(0, -u - 0.09) * 14)) mask[p] = 2;
    }

  // Distance from each pixel to the nearest strong and fine vein.
  const R = Math.ceil(L * 0.05);
  const strong = new Float32Array(w * h).fill(R), fine = new Float32Array(w * h).fill(R);
  for (const n of nodes) {
    if (n.parent < 0) continue;
    const q = nodes[n.parent];
    const [x0, y0] = place(n.u, n.v), [x1, y1] = place(q.u, q.v);
    const thick = n.order === 0 ? 0.0055 * (1 - n.u * 0.75) * L : n.order === 1 ? (0.0008 + 0.00011 * Math.sqrt(n.load)) * L : 0;
    const map = n.order < 2 ? strong : fine, r = n.order < 2 ? R : Math.ceil(R / 3);
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let s = 0; s < steps; s++) {
      const cx = x0 + ((x1 - x0) * s) / steps, cy = y0 + ((y1 - y0) * s) / steps;
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, cy + r); y++)
        for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, cx + r); x++) {
          const d = Math.max(0, Math.hypot(x - cx, y - cy) - thick);
          const p = y * w + x;
          if (d < map[p]) map[p] = d;
        }
    }
  }

  // The blade swells between veins; light comes from the upper left.
  const k = L * 0.02, H = new Float32Array(w * h);
  for (let p = 0; p < H.length; p++) if (mask[p] === 1) H[p] = (1 - Math.exp(-strong[p] / k)) * k * 1.1 + Math.min(fine[p], L * 0.006) * 0.35;
  const out = new Float32Array(w * h).fill(1);
  const sx = Math.round(L * 0.035), sy = Math.round(L * 0.05);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!mask[p]) {
        // soft cast shadow
        let s = 0, n = 0;
        for (let a = -4; a <= 4; a += 2)
          for (let b = -4; b <= 4; b += 2) {
            const X = x - sx + a * L * 0.004, Y = y - sy + b * L * 0.004;
            n++;
            if (X >= 0 && Y >= 0 && X < w && Y < h && mask[(Y | 0) * w + (X | 0)]) s++;
          }
        out[p] = 1 - 0.42 * (s / n);
        continue;
      }
      if (mask[p] === 2) { out[p] = 0.12; continue; }
      const gx = x && x < w - 1 && mask[p - 1] === 1 && mask[p + 1] === 1 ? H[p + 1] - H[p - 1] : 0;
      const gy = y && y < h - 1 && mask[p - w] === 1 && mask[p + w] === 1 ? H[p + w] - H[p - w] : 0;
      const side = V[p] < 0 ? 0.36 : 0.19; // the two halves fold away from each other
      const across = Math.abs(V[p]) / (half(U[p]) || 1);
      let g = side + 0.1 * (1 - across) - (gx * 0.6 + gy * 0.8) * -0.17;
      if (fine[p] < 0.7) g += 0.3;
      if (strong[p] < 0.7) g = 0.97;
      out[p] = Math.max(0.02, Math.min(1, g));
    }
  return out;
}

// 3. Ink ---------------------------------------------------------------------

export function shrink(gray, w, h, n) {
  const W = Math.floor(w / n), H = Math.floor(h / n), out = new Float32Array(W * H);
  for (let y = 0; y < H * n; y++) for (let x = 0; x < W * n; x++) out[((y / n) | 0) * W + ((x / n) | 0)] += gray[y * w + x] / (n * n);
  return { gray: out, w: W, h: H };
}

// Each returns a Uint8Array, 1 = ink.
export function threshold(gray) {
  return Uint8Array.from(gray, (g) => (g < 0.4 ? 1 : 0));
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function ordered(gray, w) {
  return Uint8Array.from(gray, (g, i) => (g < 0.99 && g < (BAYER[(((i / w) | 0) % 4) * 4 + ((i % w) % 4)] + 0.5) / 16 ? 1 : 0));
}

export function atkinson(gray, w, h) {
  const g = Float32Array.from(gray), out = new Uint8Array(w * h);
  const push = (x, y, e) => { if (x >= 0 && x < w && y < h) g[y * w + x] += e; };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = y * w + x, on = g[p] < 0.5;
      out[p] = on ? 1 : 0;
      const e = (g[p] - (on ? 0 : 1)) / 8;
      push(x + 1, y, e); push(x + 2, y, e);
      push(x - 1, y + 1, e); push(x, y + 1, e); push(x + 1, y + 1, e);
      push(x, y + 2, e);
    }
  return out;
}
