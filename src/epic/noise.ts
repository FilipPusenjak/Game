// Numbers that look like chance and are always the same.
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A row of numbers from 0 to 1 that begins at a seed. */
export function dice(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const P = new Uint8Array(512);
const GX = new Float32Array(256);
const GY = new Float32Array(256);
{
  const r = dice(7);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; GX[i] = Math.cos(a); GY[i] = Math.sin(a); }
}
/** Soft hills from about -1 to 1. With a wrap the pattern repeats after so many steps. */
export function noise(x: number, y: number, wrap = 256): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const w = (n: number) => ((n % wrap) + wrap) % wrap & 255;
  const [x0, x1, y0, y1] = [w(xi), w(xi + 1), w(yi), w(yi + 1)];
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (a: number, b: number, dx: number, dy: number) => { const i = P[P[a] + b]; return GX[i] * dx + GY[i] * dy; };
  const a = g(x0, y0, fx, fy);
  const b = g(x1, y0, fx - 1, fy);
  const c = g(x0, y1, fx, fy - 1);
  const d = g(x1, y1, fx - 1, fy - 1);
  return 1.5 * (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v);
}
export function fbm(x: number, y: number, octaves: number, gain = 0.5, lac = 2.03): number {
  let [sum, a, all] = [0, 1, 0];
  for (let i = 0; i < octaves; i++) { sum += noise(x + i * 17.3, y - i * 9.1) * a; all += a; a *= gain; x *= lac; y *= lac; }
  return sum / all;
}
/** Sharp crests instead of soft hills, from 0 to 1. */
export function ridges(x: number, y: number, octaves: number, gain = 0.5): number {
  let [sum, a, all] = [0, 1, 0];
  for (let i = 0; i < octaves; i++) { const n = 1 - Math.abs(noise(x + i * 31.7, y + i * 11.9)); sum += n * n * a; all += a; a *= gain; x *= 2.07; y *= 2.07; }
  return sum / all;
}
/** Soft noise in space, for cloth and stones. */
export function noise3(x: number, y: number, z: number): number {
  const zi = Math.floor(z);
  const f = z - zi;
  const t = f * f * (3 - 2 * f);
  return mix(noise(x + zi * 37.7, y + zi * 17.1), noise(x + (zi + 1) * 37.7, y + (zi + 1) * 17.1), t) * 1.1;
}
