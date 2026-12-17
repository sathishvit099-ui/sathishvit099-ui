// Turns the photo into an N x N grid of levels: 0 = background (drawn as an
// empty square), 1..7 = photo shade from darkest to brightest.
import path from 'node:path';
import sharp from 'sharp';
import { PROFILE } from './common.mjs';

const PX = 8; // source pixels sampled per grid cell

export async function faceGrid(photo, n = 40) {
  const file = path.join(PROFILE, photo.file);
  const meta = await sharp(file).rotate().metadata();
  const c = photo.crop || {};
  const size = Math.min(c.size ?? Math.min(meta.width, meta.height), meta.width, meta.height);
  const left = Math.max(0, Math.min(c.left ?? (meta.width - size) / 2, meta.width - size));
  const top = Math.max(0, Math.min(c.top ?? 0, meta.height - size));
  const S = n * PX;
  const { data } = await sharp(file)
    .rotate()
    .extract({ left: Math.round(left), top: Math.round(top), width: Math.round(size), height: Math.round(size) })
    .resize(S, S, { kernel: 'lanczos3' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Per cell: mean luminance and how much of it is near-white background.
  const lum = new Float64Array(n * n);
  const white = new Float64Array(n * n);
  for (let cy = 0; cy < n; cy++)
    for (let cx = 0; cx < n; cx++) {
      let sum = 0;
      let w = 0;
      for (let y = 0; y < PX; y++)
        for (let x = 0; x < PX; x++) {
          const i = ((cy * PX + y) * S + cx * PX + x) * 3;
          const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
          sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (Math.min(r, g, b) > 222 && Math.max(r, g, b) - Math.min(r, g, b) < 34) w++;
        }
      lum[cy * n + cx] = sum / (PX * PX) / 255;
      white[cy * n + cx] = w / (PX * PX);
    }

  // Background = near-white cells connected to the edge (so bright spots
  // inside the face stay part of the face).
  const bg = new Uint8Array(n * n);
  const stack = [];
  for (let i = 0; i < n; i++) stack.push([i, 0], [i, n - 1], [0, i], [n - 1, i]);
  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= n || y >= n) continue;
    const k = y * n + x;
    if (bg[k] || white[k] < 0.5) continue;
    bg[k] = 1;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }

  // 7 shades: blend of rank (histogram equalisation) and plain brightness,
  // so features stay readable without crushing the skin tones.
  const idx = [...lum.keys()].filter((k) => !bg[k]);
  const sorted = idx.map((k) => lum[k]).sort((a, b) => a - b);
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))))];
  const lo = q(0.02);
  const hi = q(0.98);
  const rank = (v) => {
    let a = 0;
    let b = sorted.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (sorted[m] < v) a = m + 1;
      else b = m;
    }
    return a / Math.max(1, sorted.length - 1);
  };
  const grid = Array.from({ length: n }, () => new Array(n).fill(0));
  for (const k of idx) {
    const lin = Math.min(1, Math.max(0, (lum[k] - lo) / Math.max(1e-6, hi - lo)));
    const v = 0.55 * rank(lum[k]) + 0.45 * lin;
    grid[Math.floor(k / n)][k % n] = 1 + Math.min(6, Math.floor(v * 7));
  }
  return grid;
}
