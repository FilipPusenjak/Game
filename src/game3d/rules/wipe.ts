// A panel under dust, and a cloth. Every small square of it knows how much dust still lies there.
import { clamp, mix } from './noise';

/** How many squares a panel has along each side. */
export const CELLS = 40;
export interface Panel {
  /** how wide and how long it is, in metres */
  w: number;
  d: number;
  /** 1 is thick dust, 0 is clean. Row by row, from one corner */
  dust: Float32Array;
}
export const newPanel = (w: number, d: number): Panel => ({ w, d, dust: new Float32Array(CELLS * CELLS).fill(1) });
/** How much of it is clean, 0 to 1. A little haze in the corners counts as clean. */
export function cleanOf(p: Panel): number {
  let n = 0;
  for (const x of p.dust) if (x < 0.35) n++;
  return n / p.dust.length;
}
/** How wide the cloth is, from its middle to its edge. */
export const CLOTH = 0.24;
/** Draws the cloth in a straight line over the panel. The places are measured from its middle. Gives back how much dust came off. */
export function rub(p: Panel, from: { x: number; z: number }, to: { x: number; z: number }, r = CLOTH): number {
  const long = Math.sqrt((to.x - from.x) * (to.x - from.x) + (to.z - from.z) * (to.z - from.z));
  const steps = Math.max(1, Math.ceil(long / (r * 0.35)));
  let off = 0;
  for (let s = 1; s <= steps; s++) {
    const [x, z] = [mix(from.x, to.x, s / steps), mix(from.z, to.z, s / steps)];
    const i0 = Math.max(0, Math.floor(((x - r) / p.w + 0.5) * CELLS));
    const i1 = Math.min(CELLS - 1, Math.ceil(((x + r) / p.w + 0.5) * CELLS));
    const j0 = Math.max(0, Math.floor(((z - r) / p.d + 0.5) * CELLS));
    const j1 = Math.min(CELLS - 1, Math.ceil(((z + r) / p.d + 0.5) * CELLS));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = ((i + 0.5) / CELLS - 0.5) * p.w - x;
      const dz = ((j + 0.5) / CELLS - 0.5) * p.d - z;
      const k = 1 - (dx * dx + dz * dz) / (r * r);
      if (k <= 0) continue;
      const a = j * CELLS + i;
      const was = p.dust[a];
      p.dust[a] = clamp(was - Math.min(1, k * 2.2) * 0.45);
      off += was - p.dust[a];
    }
  }
  return off;
}
/** Where a tidy hand would wipe next: up and down in lanes. "t" goes from 0 to 1. */
export function lane(p: Panel, t: number, r = CLOTH): { x: number; z: number } {
  const lanes = Math.max(1, Math.ceil(p.w / (r * 1.5)));
  const at = clamp(t) * lanes;
  const k = Math.min(lanes - 1, Math.floor(at));
  const u = at - k;
  return { x: ((k + 0.5) / lanes - 0.5) * p.w, z: (k % 2 ? 0.5 - u : u - 0.5) * p.d };
}
