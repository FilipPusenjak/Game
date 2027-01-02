// A blade in front of the rover, and big stones that have to leave a place where a ship wants to stand.
import { clamp, dice } from '../noise';
import type { Rover } from './rover';

/** A stone that lies loose. It moves only when something pushes it. */
export interface Block { x: number; z: number; r: number; /** how far it has rolled, for the picture */ roll: number }
/** "ahead" is where the blade stands, "wide" half of its width, and a place is clear when nothing lies nearer to its middle than "clear" */
export const BLADE = { ahead: 3.1, wide: 2.5, body: 1.75, tail: -2.9, clear: 22, gear: 0.42 };
export interface Spot { x: number; z: number }

/** The stones of a place. They lie apart from each other, and never in the very middle. */
export function blocksAt(s: Spot, seed: number, many = 7): Block[] {
  const r = dice(seed * 331 + 17);
  r();
  const first = r() * 6.28;
  return Array.from({ length: many }, (_, i) => { const a = first + ((i + r() * 0.5) / many) * Math.PI * 2; const d = 7 + r() * 10; return { x: s.x + Math.sin(a) * d, z: s.z + Math.cos(a) * d, r: 0.95 + r() * 0.5, roll: 0 }; });
}
export const inWay = (s: Spot, b: Block) => Math.hypot(b.x - s.x, b.z - s.z) < BLADE.clear;

/** Moves whatever stands in the way of the rover. Says how much hangs on the blade, 0 is nothing. */
export function plough(r: Rover, list: Block[]): [Block[], number] {
  let load = 0;
  const [s, c] = [Math.sin(r.turn), Math.cos(r.turn)];
  let moved = false;
  const out = list.map(b => {
    const [dx, dz] = [b.x - r.x, b.z - r.z];
    if (dx * dx + dz * dz > 60) return b;
    let [a, q] = [dx * s + dz * c, dx * c - dz * s];
    const [a0, q0] = [a, q];
    if (a > 0 && a < BLADE.ahead + b.r && Math.abs(q) < BLADE.wide + b.r * 0.3) {
      a = BLADE.ahead + b.r;
      // The blade is hollow, so a stone stays in front of it.
      if (r.speed > 0.5) q -= clamp(q, -0.02, 0.02);
      load += b.r;
    } else if (a > BLADE.tail - b.r && a < BLADE.ahead && Math.abs(q) < BLADE.body + b.r) {
      if (a < BLADE.tail) { a = BLADE.tail - b.r; load += b.r; } else q = Math.sign(q || 1) * (BLADE.body + b.r);
    }
    if (a === a0 && q === q0) return b;
    moved = true;
    const [x, z] = [r.x + s * a + c * q, r.z + c * a - s * q];
    return { ...b, x, z, roll: b.roll + Math.hypot(x - b.x, z - b.z) / b.r };
  });
  if (!moved) return [list, 0];
  // Two stones are never in the same place.
  for (let i = 0; i < out.length; i++) for (let k = i + 1; k < out.length; k++) {
    const [p, q] = [out[i], out[k]];
    const d = Math.hypot(q.x - p.x, q.z - p.z) || 0.01;
    const room = p.r + q.r - d;
    if (room <= 0) continue;
    // The one that is further from the rover gives way.
    const far = Math.hypot(q.x - r.x, q.z - r.z) > Math.hypot(p.x - r.x, p.z - r.z);
    const [ux, uz] = [(q.x - p.x) / d, (q.z - p.z) / d];
    if (far) out[k] = { ...q, x: q.x + ux * room, z: q.z + uz * room }; else out[i] = { ...p, x: p.x - ux * room, z: p.z - uz * room };
  }
  return [out, load];
}
