// Long tables for supper.
import { luck } from '../rules/noise';
import { Heap } from './clay';
import { COLOURS } from './models';
import { ball, box, can, pane, pot, ring } from './shapes';

export interface Table { x: number; z: number; /** true: it stands along x */ along: boolean }
export interface Seat { x: number; z: number; turn: number; /** how high one sits, and how high the floor is there */ high: number; floor: number }

/** The round table inside the Golden Nose, seen from the middle of its square. Nobody sits in front of the window, and everybody has the face to it. */
export const NOSE = { x: -0.3, z: -0.45, r: 1.72, sits: 2.3, high: 0.6, floor: 0.41, turns: Array.from({ length: 8 }, (_, i) => 1.12 + (i * (2 * Math.PI - 2.24)) / 7) };

const LONG = 4.9;
const BENCH = { out: 0.98, high: 0.56 };

/** Eight people sit at each, four on every side. */
export function seatsAt(t: Table, floor: (x: number, z: number) => number): Seat[] {
  const out: Seat[] = [];
  for (let k = 0; k < 4; k++) for (const s of [1, -1]) {
    const on = (k - 1.5) * 1.16;
    const [x, z] = t.along ? [t.x + on, t.z + s * BENCH.out] : [t.x + s * BENCH.out, t.z + on];
    out.push({ x, z, turn: t.along ? (s > 0 ? Math.PI : 0) : (-s * Math.PI) / 2, high: BENCH.high, floor: floor(t.x, t.z) });
  }
  return out;
}
/** All tables as one piece. The origin is the middle of the world. */
export function makeTables(list: Table[], ground: (x: number, z: number) => number, seed = 1): Heap {
  const h = new Heap();
  const roll = luck(seed * 31 + 5);
  const C = COLOURS;
  list.forEach((t, n) => h.at({ x: t.x, z: t.z, y: ground(t.x, t.z), ry: t.along ? 0 : Math.PI / 2 }, () => {
    for (let i = 0; i < 2; i++) h.put(box(LONG, 0.09, 0.47, 0.03), i ? '#d49c66' : '#c98d57', { y: 1, z: -0.235 + i * 0.47, of: 'wood', uv: [1, 3] });
    // A cloth down the middle, another colour on each.
    h.put(box(LONG + 0.02, 0.015, 0.44, 0.005), [C.orange, C.teal, C.amber, C.cream][n % 4], { y: 1.053 });
    for (const x of [-1, 1]) {
      h.put(box(0.12, 0.96, 0.7, 0.03), '#9a6238', { x: x * (LONG / 2 - 0.5), y: 0.48 });
      for (const z of [-1, 1]) h.put(box(0.1, BENCH.high - 0.06, 0.28, 0.02), '#9a6238', { x: x * (LONG / 2 - 0.5), y: (BENCH.high - 0.06) / 2, z: z * BENCH.out });
    }
    for (const z of [-1, 1]) h.put(box(LONG, 0.08, 0.4, 0.03), '#d8a06a', { y: BENCH.high - 0.04, z: z * BENCH.out, of: 'wood', uv: [1, 3] });
    for (let k = 0; k < 4; k++) for (const s of [1, -1]) {
      h.put(pot('bowl2', [[0, 0], [0.12, 0], [0.24, 0.16], [0.2, 0.16], [0, 0.05]], 10), k % 2 ? C.cream : C.teal, { x: (k - 1.5) * 1.16 + roll() * 0.1, z: s * 0.3, y: 1.06 });
      h.put(pane(0.17, 9), '#e8863a', { x: (k - 1.5) * 1.16 + roll() * 0.1, z: s * 0.3, y: 1.19, rx: -Math.PI / 2, rough: 0.3 });
    }
    // A lantern at each end of the cloth, and a pot in the middle of every second table.
    for (const x of [-1.16, 1.16]) {
      h.put(can(0.11, 0.13, 0.05, 10), C.dark, { x, y: 1.085 });
      h.put(can(0.085, 0.085, 0.2, 10), '#ffd28a', { x, y: 1.2, of: 'bulb', glow: 2.5, n: roll() });
      h.put(can(0.03, 0.12, 0.07, 10), C.dark, { x, y: 1.335 });
      h.shine('#ffb765', 1.5, { x, y: 1.5 });
    }
    if (n % 2 === 0) { h.put(can(0.26, 0.22, 0.3, 14), C.dark, { y: 1.2 }); h.put(pane(0.23, 12), '#ef8a3a', { y: 1.352, rx: -Math.PI / 2 }); h.put(ring(0.26, 0.025, 16), C.steel, { y: 1.35, rx: Math.PI / 2 }); }
    else for (let i = 0; i < 4; i++) h.put(ball(0.09, 8), i % 2 ? '#c5442e' : '#8fbf4a', { x: -0.14 + (i % 2) * 0.2, z: -0.06 + Math.floor(i / 2) * 0.16, y: 1.14 });
  }));
  return h;
}
