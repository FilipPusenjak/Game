// Patterns that repeat without a seam: sand, broken rock, worn metal and cloth. All of them are worked out here, nothing is a photograph.
import * as THREE from 'three';
import { clamp, dice, fbm, noise, ridges, smooth } from './noise';

type Height = Float32Array;
/** Patterns that were worked out before, when the page was built. */
export const shelf: { get?: (name: string) => { h: Height; last: (i: number) => number } | undefined; put?: (name: string, h: Height, last: (i: number) => number) => void } = {};
const made = new Map<string, THREE.DataTexture>();
function take(name: string, n: number, strong: number, make: () => [Height, (i: number) => number]): THREE.DataTexture {
  const key = `${name}${n}`;
  const old = made.get(key);
  if (old) return old;
  const s = shelf.get?.(name);
  const [h, last] = s ? [s.h, s.last] : make();
  if (!s) shelf.put?.(name, h, last);
  const t = paint(n, h, strong, last);
  made.set(key, t);
  return t;
}
/** Red and green are the slope, blue is the height, and the last one is whatever the pattern wants to say. */
function paint(n: number, h: Height, strong: number, last: (i: number) => number): THREE.DataTexture {
  const d = new Uint8Array(n * n * 4);
  let [lo, hi] = [Infinity, -Infinity];
  for (const x of h) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    const dx = (h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)]) * strong;
    const dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * strong;
    const l = Math.hypot(dx, dy, 1);
    d[i * 4] = (-dx / l) * 127 + 128;
    d[i * 4 + 1] = (-dy / l) * 127 + 128;
    d[i * 4 + 2] = ((h[i] - lo) / (hi - lo)) * 255;
    d[i * 4 + 3] = clamp(last(i)) * 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
const each = (n: number, f: (u: number, v: number) => number): Height => { const h = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = f(x / n, y / n); return h; };
/** Noise that fits together at the edges. */
const loop = (u: number, v: number, k: number, octaves: number, gain = 0.5) => { let [s, a, all] = [0, 1, 0]; for (let i = 0; i < octaves; i++) { s += noise(u * k, v * k, k) * a; all += a; a *= gain; k *= 2; if (k > 256) break; } return s / all; };

/** Sand with small stones in it, two and a half metres wide. */
export const sand = (n = 1024) => take('sand', n, 3.2, () => {
  const h = each(n, (u, v) => loop(u, v, 8, 5, 0.62) * 0.35 + loop(u, v, 128, 2) * 0.16);
  const stone = new Float32Array(n * n);
  const r = dice(3);
  for (let k = 0; k < 2600; k++) {
    const size = (0.0016 + 0.011 * r() ** 7) * n;
    const [cx, cy, turn, flat, tone] = [r() * n, r() * n, r() * 6.28, 0.55 + r() * 0.45, 0.35 + r() * 0.65];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const edge = 3 + Math.floor(r() * 4);
    for (let y = Math.floor(cy - size * 1.3); y <= cy + size * 1.3; y++) for (let x = Math.floor(cx - size * 1.3); x <= cx + size * 1.3; x++) {
      const [a, b] = [((x - cx) * c + (y - cy) * s) / size, ((y - cy) * c - (x - cx) * s) / size / flat];
      const d = Math.hypot(a, b) * (1 + 0.13 * Math.sin(Math.atan2(b, a) * edge));
      if (d >= 1) continue;
      const i = (((y % n) + n) % n) * n + (((x % n) + n) % n);
      h[i] = Math.max(h[i], h[i] * 0.3 + Math.min(1, (1 - d) * 2.4) * size * 0.06 + 0.05);
      stone[i] = tone;
    }
  }
  return [h, i => stone[i]];
});
/** Broken rock with cracks and hard layers, for walls and for stones. */
export const rock = (n = 512) => take('rock', n, 5, () => {
  const h = each(n, (u, v) => {
    const a = loop(u, v, 4, 6, 0.55);
    const crack = Math.abs(loop(u + 0.37, v, 6, 3)) ** 0.5;
    const chip = Math.abs(loop(u, v + 0.51, 16, 3)) ** 0.7;
    return a * 0.55 + Math.min(crack, 0.45) * 0.9 + chip * 0.25;
  });
  return [h, i => h[i] * 0.5 + 0.5];
});
/** Metal that has been through a lot: scratches, dents and dust in the corners. Blue is wear, the last one is dust. */
export const metal = (n = 512) => take('metal', n, 2.2, () => {
  const h = each(n, (u, v) => loop(u, v, 3, 4) * 0.16 + loop(u, v, 64, 2) * 0.02);
  const r = dice(9);
  for (let k = 0; k < 260; k++) {
    let [x, y] = [r() * n, r() * n];
    const a = r() * 6.28;
    const [l, deep] = [10 + r() ** 3 * 200, 0.02 + r() * 0.05];
    for (let s = 0; s < l; s++) { x += Math.cos(a + Math.sin(s * 0.02) * 0.3); y += Math.sin(a + Math.sin(s * 0.02) * 0.3); h[(((y | 0) % n) + n) % n * n + ((((x | 0) % n) + n) % n)] -= deep; }
  }
  const dust = each(n, (u, v) => smooth(-0.25, 0.5, loop(u + 0.2, v, 5, 5, 0.6)));
  return [h, i => dust[i]];
});
/** Woven cloth with soft creases. */
export const cloth = (n = 512) => take('cloth', n, 2.6, () => {
  const h = each(n, (u, v) => {
    const weave = Math.sin(u * n * 0.785) * Math.sin(v * n * 0.785) * 0.012;
    return loop(u, v, 5, 4) * 0.42 + Math.abs(loop(u + 0.3, v + 0.1, 7, 2)) * -0.35 + weave;
  });
  const dirt = each(n, (u, v) => smooth(-0.35, 0.55, loop(u, v, 4, 6, 0.62)));
  return [h, i => dirt[i]];
});
/** Cloudy noise in four kinds, for the ground. Worked out once it costs nothing, and the picture asks for it at every point. */
export const mist = (n = 512) => {
  const old = made.get('mist');
  if (old) return old;
  const d = new Uint8Array(n * n * 4);
  for (let c = 0; c < 4; c++) { const [k, o] = [[8, 5], [8, 5], [16, 4], [64, 2]][c]; const h = each(n, (u, v) => loop(u + c * 0.27, v + c * 0.41, k, o)); for (let i = 0; i < n * n; i++) d[i * 4 + c] = clamp(h[i] * 0.62 + 0.5) * 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  made.set('mist', t);
  return t;
};
export { fbm, ridges };
