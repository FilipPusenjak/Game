// Landscape noise and luck. The same seed always gives the same land. No browser, no clock, no Math.random.
export function luck(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const corner = (x: number, z: number, seed: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
/** Goes softly from 0 at a to 1 at b. */
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Soft hills between 0 and 1. */
export function noise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  return mix(mix(corner(ix, iz, seed), corner(ix + 1, iz, seed), u), mix(corner(ix, iz + 1, seed), corner(ix + 1, iz + 1, seed), u), v);
}
/** Hills upon hills, between 0 and 1. */
export function hills(x: number, z: number, seed: number, layers: number): number {
  let sum = 0;
  let loud = 0.5;
  let all = 0;
  for (let i = 0; i < layers; i++) {
    sum += noise(x, z, seed + i * 17) * loud;
    all += loud;
    loud *= 0.5;
    x = x * 2.03 + 11.7;
    z = z * 2.03 - 5.3;
  }
  return sum / all;
}
