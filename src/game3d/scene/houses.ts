// Every building of the town, as it came from Earth (cream) or as Olga bakes it (red bricks, rounder, heavier, a bit crooked).
// A building is one heap of clay, plus at most one sheet of glass and one thing that moves.
import * as THREE from 'three';
import { luck } from '../rules/noise';
import { alone, clearGlass, Heap, State, WISH_COLOURS, type Part } from './clay';
import { COLOURS, type Model } from './models';
import { archBand, archBlock, archPane, ball, box, can, cone, dome, hat, heart, pane, pill, pot, ring, round, rows, sheet, slab, upright } from './shapes';
import { NOSE } from './tables';

const C = { ...COLOURS, brick: '#b9482a', pale: '#efd2ae', wood: '#a8683c', rust: '#c4622f', iron: '#55464c', soil: '#6b3526', straw: '#e8b652', sun: '#ffd79a', pink: '#ff86c4', pond: '#3fd0cf', leaf: '#4f9a3f', leaf2: '#7cb544', leaf3: '#2f7d45' };
/** Half of the slab that a building stands on, and how high it is. */
export const SLAB = { half: 5.7, high: 0.24 };
const PI = Math.PI;

/** What a building tells about itself, beside its picture. */
export interface Facts {
  state: State;
  /** where the door is, and which way one looks when one goes in */
  door: { x: number; z: number; turn: number };
  bodies: { x: number; z: number; r: number; high: number }[];
  /** light on the ground around it */
  pools: { x: number; z: number; r: number; long: number; turn: number; color: string; power: number }[];
  puffs: { at: THREE.Vector3; of: 'smoke' | 'steam'; often: number }[];
  /** windows that are never quite dark, such as the canteen's */
  least: number;
  /** parts that turn or slide */
  moving: THREE.Mesh[];
}
interface Plan { h: Heap; glass: Heap; red: boolean; n: number; roll: () => number; facts: Facts; moving: THREE.Mesh[]; move?: (time: number, dt: number) => void; more: Record<string, unknown> }
type At = { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number };

// ---------- parts that many buildings share ----------

/** Smooth, as if turned on a wheel, or laid in bricks. */
function wall(p: { h: Heap; red: boolean }, line: (t: number) => [number, number], at: Part, color = p.red ? C.brick : C.cream, n = 30) {
  if (p.red) p.h.put(rows(line, { n, rough: 0.05 }), color, { of: 'brick', rough: 0.85, ...at });
  else p.h.put(turned(line, n), color, { of: 'panel', rough: 0.5, uv: [10, 2], ...at });
}
const turned = (line: (t: number) => [number, number], n = 30, steps = 9) => new THREE.LatheGeometry(Array.from({ length: steps + 1 }, (_, i) => new THREE.Vector2(...line(i / steps))), n);
/** A straight wall. */
function block(p: { h: Heap; red: boolean }, w: number, h: number, d: number, at: Part, color = p.red ? C.brick : C.cream) {
  p.h.put(box(w, h, d, p.red ? 0.16 : 0.24), color, { ...at, ...(p.red ? { of: 'brick' as const, rough: 0.85, uv: [1 / 0.95, 1 / 0.42] as [number, number] } : {}) });
}
const tiled = (h: Heap, line: (t: number) => [number, number], color: string, at: Part = {}, n = 26) => h.put(rows(line, { row: 0.5, long: 0.72, over: 0.09, n }), color, { of: 'tiles', rough: 0.4, ...at });

/** A round window in the wall, looking towards +z. */
function porthole(h: Heap, r: number, trim: string, at: At, n: number, { deep = 0.1, power = 1 } = {}) {
  h.at(at, () => {
    h.put(can(r + 0.17, r + 0.2, 0.26, 14, true), trim, { rx: PI / 2, z: 0 });
    h.put(pane(r, 14), '#8fb4c6', { z: 0.14 + deep * 0.1, of: 'window', n, r: 1 });
    h.put(ring(r + 0.06, 0.1, 14), trim, { z: 0.14 });
    h.shine(C.sun, 2.2 * r * r * power, { z: 0.4 }, { out: true });
    h.shine(C.sun, 0.5 * r * power, { z: 0.55 });
  });
}
/** A window with a round top and a sill. */
function arched(h: Heap, w: number, hi: number, trim: string, at: At, n: number, { flowers = false, power = 1 } = {}) {
  h.at(at, () => {
    h.put(archPane(w, hi), '#8fb4c6', { z: 0.06, of: 'window', n, r: 1 });
    h.put(archBand(w, hi, 0.2, 0.3), trim, { z: 0.06 });
    h.put(box(w + 0.7, 0.16, 0.5, 0.05), trim, { y: -0.08, z: 0.18 });
    if (flowers) flowerBox(h, w, { y: 0.02, z: 0.42 });
    h.shine(C.sun, 0.9 * w * hi * power, { z: 0.4, y: hi / 2 }, { out: true });
    h.shine(C.sun, 0.22 * power, { z: 0.6, y: hi / 2 });
  });
}
const PETALS = [C.orange, C.amber, '#fff6ea', '#e86a8a'];
function flowerBox(h: Heap, w: number, at: At) {
  h.at(at, () => {
    h.put(box(w, 0.26, 0.34, 0.06), C.rust, {});
    for (let i = 0; i < 4; i++) {
      const x = ((i + 0.5) / 4 - 0.5) * w * 0.9;
      h.put(ball(0.17, 6), i % 2 ? C.leaf : C.leaf2, { x, y: 0.18, of: 'leaf' });
      h.put(ball(0.1, 6), PETALS[i], { x: x + 0.03, y: 0.33, z: 0.08 });
    }
  });
}
/** A lamp on a small arm. It lights what is below it. */
function lamp(h: Heap, at: At, power = 1.6) {
  h.at(at, () => {
    h.put(can(0.1, 0.24, 0.16, 10), C.dark, { y: 0.16 });
    h.put(ball(0.17, 9), '#ffc27a', { of: 'lamp', glow: 2.6 });
    h.shine('#ffb866', power, {});
  });
}
/** A door with a round top in a small porch. It stands at the edge of a round house and looks along +z. */
function porch(p: Plan, at: At, color: string, trim: string, { deep = 1.5, wishes = false } = {}) {
  const { h, red } = p;
  h.at(at, () => {
    h.put(archBlock(2.3, 3.05, deep), red ? C.brick : C.cream, { z: deep / 2 - 0.1, ...(red ? { of: 'brick' as const, rough: 0.85, uv: [1 / 0.95, 1 / 0.42] as [number, number] } : {}) });
    const z = deep - 0.05;
    h.put(archBand(1.5, 2.35, 0.24, 0.34), trim, { z });
    h.put(archBlock(1.5, 2.35, 0.12), color, { z: z - 0.02, rough: 0.45 });
    h.put(box(0.1, 2.2, 0.05, 0.02), trim, { y: 1.15, z: z + 0.07, x: 0.02 });
    h.put(pane(0.3, 14), '#8fb4c6', { y: 1.62, z: z + 0.1, of: 'window', n: 0.05, glow: 1.15 });
    h.put(ring(0.32, 0.06, 14), trim, { y: 1.62, z: z + 0.09 });
    h.put(ball(0.09, 8), C.gold, { x: 0.5, y: 1.05, z: z + 0.12, metal: 0.4, rough: 0.3 });
    h.put(box(2.1, 0.22, 1.1, 0.08), C.stone, { z: z + 0.5, y: 0.1 });
    h.put(box(1.3, 0.06, 0.7, 0.03), C.rust, { z: z + 0.55, y: 0.25, of: 'wood', uv: [3, 1] });
    lamp(h, { y: 2.72, z: z + 0.42 }, 1.9);
    if (wishes) {
      // Three lamps on a board over the door: quiet, green, a yard.
      h.at({ y: 3.42, z: z - 0.32, rx: -0.28 }, () => {
        h.put(box(2.5, 0.92, 0.2, 0.09), C.dark, {});
        h.put(box(2.7, 0.14, 0.34, 0.05), trim, { y: 0.5 }).put(box(2.7, 0.14, 0.34, 0.05), trim, { y: -0.5 });
        Object.values(WISH_COLOURS).forEach((c, i) => {
          const x = (i - 1) * 0.79;
          h.put(ring(0.33, 0.06, 14), C.stone, { x, z: 0.1 });
          h.put(ball(0.31, 12), c, { x, z: 0.16, of: 'wish', n: i, r: 0.27 });
        });
      });
    }
  });
}
function pad(h: Heap, red: boolean, w = SLAB.half * 2, d = w) {
  h.put(slab(w, d, 0.6), red ? '#cf8f6c' : C.stone, { y: SLAB.high - 0.3, of: 'paving', glow: 0, rough: 0.9, uv: red ? [1 / 1.15, 1 / 1.15] : [1 / 1.9, 1 / 1.9] });
}
/** Four small lamps at the corners, so that nobody stumbles at night. */
function corners(h: Heap, skip = -1, r = SLAB.half - 0.55) {
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([x, z], i) => {
    if (i === skip) return;
    h.put(can(0.09, 0.13, 0.42, 7), C.dark, { x: x * r, z: z * r, y: 0.42 });
    h.put(ball(0.15, 7), '#ffb45e', { x: x * r, z: z * r, y: 0.7, of: 'lamp', glow: 1.7 });
  });
}
function chimney(h: Heap, red: boolean, at: At, high = 1.5, trim: string = C.orange) {
  h.at(at, () => {
    if (red) h.put(rows(upright(0.42, 0.34, high), { n: 10, long: 0.7, row: 0.34 }), C.brick, { of: 'brick', rough: 0.9 });
    else h.put(can(0.26, 0.3, high, 12), C.cream, { y: high / 2 });
    h.put(can(red ? 0.5 : 0.4, red ? 0.44 : 0.34, 0.2, 12), trim, { y: high + 0.05 });
    h.put(can(0.2, 0.2, 0.3, 10), C.dark, { y: high + 0.25 });
  });
}

// ---------- small things that stand about ----------

const thingsOutside: ((h: Heap, roll: () => number) => void)[] = [
  function bicycle(h) {
    for (const x of [-0.62, 0.62]) {
      h.put(ring(0.44, 0.07, 18), C.dark, { x, y: 0.5 });
      h.put(can(0.08, 0.08, 0.2, 8), C.amber, { x, y: 0.5, rx: PI / 2 });
      for (const a of [0, 1.05, 2.1]) h.put(can(0.02, 0.02, 0.84, 4), C.steel, { x, y: 0.5, rz: a });
    }
    const bar = (x0: number, y0: number, x1: number, y1: number, c: string) => h.put(can(0.05, 0.05, Math.hypot(x1 - x0, y1 - y0), 6), c, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, rz: Math.atan2(y1 - y0, x1 - x0) - PI / 2 });
    bar(-0.62, 0.5, -0.05, 0.45, C.orange); bar(-0.05, 0.45, -0.25, 1.05, C.orange); bar(-0.62, 0.5, -0.2, 0.95, C.orange); bar(-0.05, 0.45, 0.45, 1, C.orange); bar(-0.22, 0.98, 0.45, 1, C.orange); bar(0.62, 0.5, 0.42, 1.2, C.orange);
    h.put(box(0.34, 0.1, 0.18, 0.04), C.dark, { x: -0.27, y: 1.1 });
    h.put(can(0.03, 0.03, 0.6, 6), C.steel, { x: 0.42, y: 1.22, rx: PI / 2 });
    h.put(box(0.3, 0.24, 0.4, 0.05), C.straw, { x: 0.72, y: 1.05, of: 'wood', uv: [8, 8] });
  },
  function pots(h, roll) {
    for (let i = 0; i < 3; i++) h.at({ x: -0.75 + i * 0.78, z: (i % 2) * 0.45 - 0.2, ry: roll() * 6 }, () => {
      const s = 0.85 + roll() * 0.35;
      h.put(pot('flower', [[0, 0], [0.2, 0], [0.3, 0.42], [0.36, 0.42], [0.36, 0.52], [0.27, 0.52], [0, 0.46]], 12), C.rust, { s });
      const c = PETALS[Math.floor(roll() * 4)];
      h.put(can(0.03, 0.03, 0.5, 5), C.leaf, { y: 0.75 * s });
      h.put(ball(0.16, 6), C.leaf2, { y: 0.62 * s, of: 'leaf', s: [1.3, 0.6, 1.3] });
      for (let k = 0; k < 4; k++) h.put(ball(0.12, 5), c, { x: Math.sin(k * 1.571) * 0.13, z: Math.cos(k * 1.571) * 0.13, y: 1.02 * s, s: [1, 0.6, 1] });
      h.put(ball(0.08, 5), C.amber, { y: 1.06 * s });
      h.put(dome(0.46, 10), C.glass, { y: 0.62 * s, of: 'glint', s: [1, 1.35, 1] });
      h.put(ring(0.46, 0.035, 10), C.cream, { y: 0.62 * s, rx: PI / 2 });
    });
  },
  function telescope(h) {
    for (let i = 0; i < 3; i++) h.put(can(0.035, 0.05, 1.35, 5), C.wood, { x: Math.sin(i * 2.1) * 0.3, z: Math.cos(i * 2.1) * 0.3, y: 0.62, rx: -Math.cos(i * 2.1) * 0.45, rz: Math.sin(i * 2.1) * 0.45 });
    h.at({ y: 1.38, rx: -0.95, ry: 0.5 }, () => {
      h.put(can(0.17, 0.17, 1.1, 14), C.cream, { rx: PI / 2, z: 0.15 });
      h.put(can(0.21, 0.21, 0.24, 14), C.teal, { rx: PI / 2, z: 0.75 });
      h.put(pane(0.17, 12), '#31506a', { z: 0.875, rough: 0.1 });
      h.put(can(0.08, 0.1, 0.34, 10), C.dark, { rx: PI / 2, z: -0.5 });
    });
    h.put(can(0.32, 0.32, 0.4, 10), C.orange, { x: -0.75, z: -0.35, y: 0.2 });
  },
  function chairs(h, roll) {
    const c = roll() < 0.5 ? C.orange : C.teal;
    for (const s of [-1, 1]) h.at({ x: s * 0.85, ry: -s * 0.5 }, () => {
      h.put(box(0.66, 0.1, 0.66, 0.05), c, { y: 0.5, rx: 0.1 });
      h.put(box(0.66, 0.8, 0.1, 0.05), c, { y: 0.88, z: -0.38, rx: -0.3 });
      for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) h.put(can(0.03, 0.03, 0.5, 5), C.dark, { x, z, y: 0.25 });
    });
    h.put(can(0.34, 0.34, 0.06, 14), C.cream, { z: 0.35, y: 0.52 });
    h.put(can(0.05, 0.16, 0.5, 8), C.dark, { z: 0.35, y: 0.25 });
    h.put(can(0.07, 0.06, 0.14, 8), C.amber, { z: 0.3, x: 0.1, y: 0.62 });
    h.put(can(0.07, 0.06, 0.14, 8), C.cream, { z: 0.44, x: -0.12, y: 0.62 });
  },
  function washing(h, roll) { line(h, 2.6, 3, roll); },
  function barrow(h) {
    h.at({ rx: 0.1 }, () => {
      h.put(box(0.9, 0.42, 1.1, 0.12), C.teal, { y: 0.62 });
      h.put(ball(0.45, 9), C.soil, { y: 0.74, s: [0.9, 0.55, 1.05], rough: 1 });
      for (const x of [-0.34, 0.34]) h.put(can(0.04, 0.04, 1.9, 6), C.wood, { x, y: 0.5, z: -0.35, rx: PI / 2 - 0.08 });
    });
    h.put(ring(0.24, 0.1, 14), C.dark, { y: 0.3, z: 0.75, ry: PI / 2 });
    for (let i = 0; i < 3; i++) h.put(ball(0.13, 6), C.leaf2, { x: -0.2 + i * 0.2, y: 1.02, z: 0.1 - i * 0.1, of: 'leaf', s: [1, 1.5, 1] });
  },
  function gnome(h) {
    // A garden gnome in a space suit.
    h.put(ball(0.34, 10), C.orange, { y: 0.34, s: [1, 1.05, 0.9] });
    h.put(ball(0.3, 12), C.cream, { y: 0.84 });
    h.put(ball(0.25, 10), '#3a2130', { y: 0.84, z: 0.1, rough: 0.15 });
    h.put(cone(0.3, 0.75, 12), C.orange, { y: 1.42, rz: -0.12 });
    h.put(can(0.025, 0.025, 1.3, 5), C.wood, { x: 0.42, y: 0.6 });
    h.put(ball(0.1, 7), '#ffc27a', { x: 0.42, y: 1.3, of: 'lamp', glow: 2.2 });
    h.shine('#ffb866', 0.5, { x: 0.42, y: 1.3 });
    for (let i = 0; i < 2; i++) { h.put(can(0.07, 0.09, 0.3, 7), C.cream, { x: -0.7 - i * 0.3, y: 0.15, z: i * 0.25 }); h.put(dome(0.2, 9), C.orange, { x: -0.7 - i * 0.3, y: 0.28, z: i * 0.25, s: [1, 0.8, 1] }); }
  },
  function balls(h) {
    h.put(ball(0.34, 12), C.cream, { y: 0.34 });
    for (const a of [0, PI / 2]) h.put(ring(0.335, 0.03, 16), C.orange, { y: 0.34, ry: a });
    // A goal, as small as the players.
    h.at({ x: -0.2, z: -0.8 }, () => {
      for (const x of [-0.8, 0.8]) h.put(can(0.05, 0.05, 1.05, 6), C.cream, { x, y: 0.52 });
      h.put(can(0.05, 0.05, 1.68, 6), C.cream, { y: 1.05, rz: PI / 2 });
      for (let i = 0; i < 5; i++) h.put(can(0.012, 0.012, 1.15, 3), C.cream, { x: -0.6 + i * 0.3, y: 0.5, z: -0.22, rx: 0.42 });
      for (const y of [0.3, 0.62]) h.put(can(0.012, 0.012, 1.5, 3), C.cream, { y, z: -0.28 + y * 0.2, rz: PI / 2 });
    });
  },
];
const CLOTHES = ['#fff6ea', C.orange, C.teal, C.amber, '#f2b8a0', '#fff6ea', '#9fc6d2', C.orange];
/** Washing on a line between two posts, along x. */
export function line(h: Heap, long: number, many: number, roll: () => number, high = 1.95) {
  for (const s of [-1, 1]) {
    h.put(can(0.06, 0.09, high + 0.1, 7), C.wood, { x: (s * long) / 2, y: high / 2 });
    h.put(box(0.12, 0.1, 0.5, 0.03), C.wood, { x: (s * long) / 2, y: high });
  }
  h.put(can(0.016, 0.016, long, 4), C.cream, { y: high - 0.05, rz: PI / 2 });
  for (let i = 0; i < many; i++) {
    const x = ((i + 0.5) / many - 0.5) * long * 0.9;
    const w = (long / many) * (0.6 + roll() * 0.2);
    const t = 0.7 + roll() * 0.55;
    const c = CLOTHES[Math.floor(roll() * CLOTHES.length)];
    const shirt = roll() < 0.4;
    for (const s of [1, -1]) {
      h.put(sheet(w, t, 4, 4), c, { x, y: high - 0.06 - t / 2, z: s * 0.012, ry: s > 0 ? 0 : PI, of: 'cloth', rough: 0.9 });
      if (shirt) for (const k of [-1, 1]) h.put(sheet(w * 0.34, t * 0.34, 1, 2), c, { x: x + k * w * 0.62, y: high - 0.06 - t * 0.2, z: s * 0.012, rz: k * s * 0.5, ry: s > 0 ? 0 : PI, of: 'cloth', rough: 0.9 });
    }
    for (const k of [-1, 1]) h.put(box(0.05, 0.14, 0.07, 0.01), C.amber, { x: x + k * w * 0.35, y: high - 0.03 });
  }
}

// ---------- homes ----------

/** Four beds. No two look the same: five roofs, two sides for the door, and other things outside. */
function home(p: Plan) {
  const { h, red, n, roll, facts } = p;
  const look = n % 5;
  const side = Math.floor(n / 5 + n * 0.6) % 2 ? -1 : 1;
  const trims = red ? [C.cream, C.teal, C.pale] : [C.orange, C.teal, C.amber];
  const trim = trims[(n + Math.floor(n / 3)) % 3];
  const doorColor = [C.teal, C.orange, C.amber, '#c43f3a'].filter(c => c !== trim)[Math.floor(roll() * 3)];
  const roof = red ? (trim === C.teal ? C.teal : roll() < 0.45 ? C.teal : '#a33d27') : trim;
  const twin = look === 3;
  const R = twin ? 3.35 : 3.95;
  const H = 2.75;
  const [cx, cz] = [-0.55 * side - (twin ? 0.5 * side : 0), -0.6];
  pad(h, red);
  const doorTurn = (side * PI) / 4;
  const windowAt = (i: number, a: number, y = 1.62) => {
    const out = R + (red ? 0.17 : 0.04);
    const at = { x: cx + Math.sin(a) * out, z: cz + Math.cos(a) * out, ry: a };
    if (red) arched(h, 1.02, 1.45, trim, { ...at, y: y - 0.55 }, i / 9, { flowers: i % 3 === 0 });
    else porthole(h, 0.64, trim, { ...at, y }, i / 9);
  };
  facts.bodies = h.bodies;
  h.body(cx, cz, R, 3);
  // The wall. Bricks make a belly.
  wall(p, red ? t => [R + 0.16 * Math.sin(t * PI) + 0.1 * (1 - t), 0.1 + H * t] : upright(R + 0.1, R, H + 0.1), { x: cx, z: cz });
  if (!red) h.put(rows(upright(R + 0.2, R + 0.16, 0.42), { n: 30 }), trim, { x: cx, z: cz, y: 0.1 });
  let k = 0;
  for (let i = 0; i < 8; i++) {
    const a = doorTurn + (i * PI) / 4;
    if (i === 0) continue;
    if (twin && Math.abs(Math.sin(a) - side) < 0.5 && Math.cos(a) < 0.2) continue;
    windowAt(k++, a);
  }
  const top = H + 0.1;
  const garland = (r: number, y: number, many: number, x = cx, z = cz) => {
    for (let i = 0; i < many; i++) { const a = (i / many) * PI * 2; h.put(ball(0.15, 5), '#ffb02e', { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, y: y - 0.1 * Math.abs(Math.sin(a * many * 0.25)), of: 'garland', n: i / many, r: 0.15, glow: 3.2 }); }
  };
  const band = (r: number, y: number) => h.put(ring(r, red ? 0.24 : 0.2, 34), trim, { x: cx, z: cz, y, rx: PI / 2 });
  const smokes = (x: number, y: number, z: number) => facts.puffs.push({ at: new THREE.Vector3(x, y, z), of: 'smoke', often: 1.3 });
  if (look === 0 || twin) {
    wall(p, round(R, R * (red ? 0.86 : 0.74), 0.24), { x: cx, z: cz, y: top });
    band(R + 0.03, top);
    const y = top + R * (red ? 0.86 : 0.74) * 0.97;
    h.put(can(0.95, 1.05, 0.34, 18), trim, { x: cx, z: cz, y: y - 0.02 });
    h.put(dome(0.86, 14), '#ffc27a', { x: cx, z: cz, y: y + 0.12, s: [1, 0.55, 1], of: 'lamp', glow: 1.1, rough: 0.15 });
    garland(R + 0.24, top + 0.02, 16);
  } else if (look === 1) {
    tiled(h, t => { const [r, y] = hat(R + 0.75, 3.7, 1.25)(t); return [r, y]; }, roof, { x: cx, z: cz, y: top - 0.2 });
    h.put(ball(0.26, 10), red ? C.cream : C.cream, { x: cx, z: cz, y: top + 3.55 });
    h.put(turned(t => [R + 0.66 - t * 1.2, t * 0.12], 30, 2), C.dark, { x: cx, z: cz, y: top - 0.34, s: [1, -1, 1] });
    // A small window in the roof, with a roof of its own.
    h.at({ x: cx - side * 0.9, z: cz + 2.1, y: top + 0.55, ry: -side * 0.35 }, () => {
      h.put(archBlock(1.35, 1.5, 1.5), red ? C.pale : C.cream, { z: -0.1 });
      h.put(archPane(0.85, 1.05), '#8fb4c6', { y: 0.22, z: 0.72, of: 'window', n: 0.75, r: 1 });
      h.put(archBand(0.85, 1.05, 0.14, 0.2), trim, { y: 0.22, z: 0.7 });
      h.put(archBand(1.35, 1.5, 0.12, 1.7), roof, { z: -0.05, y: 0.04 });
    });
    chimney(h, red, { x: cx + side * 1.6, z: cz - 1.2, y: top + 1.0 }, 1.9, trim);
    smokes(cx + side * 1.6, top + 3.3, cz - 1.2);
    garland(R + 0.72, top - 0.2, 18);
  } else if (look === 2) {
    // A roof one can sit on.
    h.put(can(R + 0.02, R + 0.02, 0.3, 30), C.wood, { x: cx, z: cz, y: top, of: 'wood', uv: [5, 5] });
    wall(p, upright(R + 0.06, R + 0.06, 0.6), { x: cx, z: cz, y: top });
    wall({ h, red }, t => [R - 0.24, 0.6 * (1 - t)], { x: cx, z: cz, y: top });
    h.put(ring(R - 0.08, 0.2, 34), trim, { x: cx, z: cz, y: top + 0.62, rx: PI / 2, s: [1, 1, 0.8] });
    h.at({ x: cx - side * 1.5, z: cz - 1.5, y: top + 0.1, ry: side * 0.75 }, () => {
      h.put(archBlock(1.5, 2, 1.5), red ? C.brick : C.cream, red ? { of: 'brick', uv: [1, 2.4], rough: 0.85 } : {});
      h.put(archPane(0.95, 1.55), '#8fb4c6', { z: 0.84, y: 0.12, of: 'window', n: 0.75, r: 1 });
      h.put(archBand(0.95, 1.55, 0.14, 0.2), trim, { z: 0.82, y: 0.12 });
      h.shine(C.sun, 1.6, { z: 1.1, y: 1 }, { out: true });
    });
    h.at({ x: cx + side * 1.1, z: cz + 0.9, y: top + 0.14 }, () => {
      h.put(can(0.05, 0.05, 2.3, 6), C.cream, { y: 1.15 });
      for (let i = 0; i < 8; i++) h.put(new THREE.ConeGeometry(1.5, 0.62, 3, 1, true, (i / 8) * PI * 2, PI / 4), i % 2 ? C.cream : trim === C.cream ? C.teal : trim, { y: 2.3 });
      h.put(new THREE.ConeGeometry(1.48, 0.6, 16, 1, true), C.dark, { y: 2.27, s: [-1, 1, 1] });
      thingsOutside[3](h, roll);
    });
    for (let i = 0; i < 3; i++) h.put(ball(0.42, 8), i % 2 ? C.leaf : C.leaf2, { x: cx - side * (2.5 - i * 0.55), z: cz + 1.1 + i * 0.75, y: top + 0.45, of: 'leaf' });
    garland(R + 0.1, top + 0.82, 18);
  } else {
    // A dome with a little tower of glass, and a rocket on top that shows where the wind comes from.
    if (red) tiled(h, round(R + 0.3, 2.5, 0.3), roof, { x: cx, z: cz, y: top - 0.1 });
    else wall(p, round(R, 2.4, 0.3), { x: cx, z: cz, y: top });
    band(R + (red ? 0.2 : 0.03), top - (red ? 0.1 : 0));
    h.at({ x: cx, z: cz, y: top + 2.25 }, () => {
      h.put(can(1.2, 1.35, 0.3, 18), trim, {});
      h.put(can(0.86, 0.86, 1.1, 14), '#ffc27a', { y: 0.65, of: 'lamp', glow: 1.5, rough: 0.15 });
      for (let i = 0; i < 6; i++) h.put(box(0.13, 1.15, 0.13, 0.03), red ? C.cream : C.cream, { x: Math.sin(i * 1.047) * 0.9, z: Math.cos(i * 1.047) * 0.9, y: 0.66, ry: i * 1.047 });
      if (red) tiled(h, hat(1.3, 1.25, 1.1), roof, { y: 1.2 }, 14);
      else h.put(cone(1.25, 1.1, 18), trim, { y: 1.75 });
      h.at({ y: 2.95, ry: 0.7 }, () => {
        h.put(can(0.03, 0.03, 1, 5), C.dark, { y: -0.35 });
        h.put(pill(0.14, 0.5), C.cream, { rz: PI / 2, y: 0.25 });
        h.put(cone(0.14, 0.3, 10), C.orange, { rz: -PI / 2, x: 0.5, y: 0.25 });
        h.put(box(0.3, 0.44, 0.04, 0.01), C.orange, { x: -0.38, y: 0.25 });
      });
    });
    garland(R + 0.3, top, 16);
  }
  if (twin) {
    // A second, smaller room.
    const [x, z, r] = [cx + side * 3.9, cz - 2.1, 2.15];
    h.body(x, z, r, 2.6);
    wall(p, upright(r + 0.08, r, 1.7), { x, z, y: 0.1 }, undefined, 22);
    if (red) tiled(h, round(r + 0.18, r * 0.95, 0.15), roof, { x, z, y: 1.75 }, 20);
    else wall(p, round(r, r * 0.8), { x, z, y: 1.8 }, undefined, 22);
    h.put(ring(r + 0.04, 0.17, 24), trim, { x, z, y: 1.8, rx: PI / 2 });
    for (const a of [side * 0.35, side * 1.7]) porthole(h, 0.4, trim, { x: x + Math.sin(a) * (r + 0.03), z: z + Math.cos(a) * (r + 0.03), ry: a, y: 1.15 }, 0.85);
    chimney(h, red, { x: cx - side * 1.9, z: cz - 1.3, y: top + 1.3 }, 1.6, trim);
    smokes(cx - side * 1.9, top + 3.4, cz - 1.3);
  }
  const out = R - 0.3;
  porch(p, { x: cx + Math.sin(doorTurn) * out, z: cz + Math.cos(doorTurn) * out, y: 0.16, ry: doorTurn }, doorColor, trim, { wishes: true });
  const far = out + 3;
  facts.door = { x: cx + Math.sin(doorTurn) * far, z: cz + Math.cos(doorTurn) * far, turn: doorTurn + PI };
  // What stands outside says who lives there.
  const first = (n * 3 + 1) % thingsOutside.length;
  const second = (n * 3 + 4 + (n >> 3)) % thingsOutside.length;
  h.at({ x: -side * 4.15, z: 4.1, y: SLAB.high, ry: -side * 0.55, s: 1.12 } as At, () => thingsOutside[first](h, roll));
  if (!twin) h.at({ x: side * 4.2, z: -4.2, y: SLAB.high, ry: side * 2.3 }, () => thingsOutside[second](h, roll));
  h.at({ x: side * 4.9, z: 2.5, y: SLAB.high }, () => h.put(pot('bush', [[0, 0], [0.34, 0], [0.42, 0.5], [0, 0.5]], 12), C.rust).put(ball(0.5, 9), C.leaf, { y: 0.85, of: 'leaf' }));
  if (look !== 1 && look !== 2 && !twin) chimney(h, red, { x: cx - side * 2.1, z: cz - 1.6, y: top + 0.9 }, 1.7, trim);
}

// ---------- works ----------

function iceWorks(p: Plan) {
  const { h, red, facts } = p;
  pad(h, red);
  corners(h, 0);
  const blue = '#8fcfe0';
  for (const [x, z, y] of [[-3.3, -3.2, 4.1], [-3.3, 1.9, 3.2]] as const) {
    if (red) {
      wall(p, t => [1.85 + 0.12 * Math.sin(t * PI), y * t], { x, z, y: 0.2 }, undefined, 24);
      h.put(dome(1.95, 24), C.teal, { x, z, y: y + 0.2, s: [1, 0.55, 1], rough: 0.35 });
      for (const k of [0.3, 0.72]) h.put(ring(2.0, 0.11, 24), C.cream, { x, z, y: 0.2 + y * k, rx: PI / 2 });
    } else {
      h.put(can(1.8, 1.8, y, 26), blue, { x, z, y: 0.2 + y / 2, rough: 0.35 });
      h.put(dome(1.8, 24), C.cream, { x, z, y: y + 0.2, s: [1, 0.52, 1] });
      for (const k of [0.08, 0.5, 0.96]) h.put(ring(1.82, 0.12, 24), C.cream, { x, z, y: 0.2 + y * k, rx: PI / 2 });
    }
    h.put(can(0.3, 0.3, 0.5, 10), C.orange, { x, z, y: y + 1.25 });
    // A glass pipe shows how full it is.
    h.put(can(0.14, 0.14, y * 0.72, 8), '#5fd6ff', { x: x + 1.5, z: z + 1.3, y: 0.5 + y * 0.36, of: 'lamp', glow: 0.9 });
    h.body(x, z, 1.9, y);
  }
  for (let i = 0; i < 8; i++) h.put(box(0.06, 0.06, 0.5, 0.02), C.dark, { x: -1.42, z: -3.2, y: 0.6 + i * 0.5 });
  for (const s of [-0.28, 0.28]) h.put(can(0.03, 0.03, 4, 5), C.dark, { x: -1.42, z: -3.2 + s, y: 2.2 });
  // The drill in its tower.
  h.at({ x: 2, z: -1.5, y: 0.2 }, () => {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (red) h.put(box(0.34, 8.3, 0.34, 0.06), C.wood, { x: x * 1.15, z: z * 1.15, y: 4.1, rx: -z * 0.085, rz: x * 0.085, of: 'wood', uv: [3, 1] });
      else h.put(can(0.14, 0.2, 8.4, 8), C.orange, { x: x * 1.15, z: z * 1.15, y: 4.1, rx: -z * 0.085, rz: x * 0.085 });
    }
    for (const y of [2.1, 4.3, 6.3]) for (let i = 0; i < 4; i++) h.put(box(2.9 - y * 0.16, 0.16, 0.16, 0.03), red ? C.wood : C.orange, { y, x: Math.sin((i * PI) / 2) * (1.42 - y * 0.085), z: Math.cos((i * PI) / 2) * (1.42 - y * 0.085), ry: (i * PI) / 2 });
    h.put(box(2.1, 0.5, 2.1, 0.1), red ? C.teal : C.cream, { y: 8.35 });
    tiled(h, hat(1.7, 1.2, 1.05), red ? C.teal : C.orange, { y: 8.55 }, 12);
    h.put(ball(0.2, 9), '#ff4a2e', { y: 9.95, of: 'steady', glow: 2.2, n: 1 });
    h.put(can(1.25, 1.6, 0.7, 20), C.dark, { y: 0.3 });
    h.body(0, 0, 1.9, 9);
    lamp(h, { y: 3.9, z: 1.5 }, 3);
  });
  // A hut, and blocks of ice that wait.
  block(p, 3.7, 2.1, 2.3, { x: 2.9, z: 3.7, y: 1.25 });
  h.put(box(4.1, 0.3, 2.8, 0.14), red ? C.teal : C.orange, { x: 2.9, z: 3.7, y: 2.42, rx: 0.07 });
  if (red) arched(h, 1, 1.2, C.cream, { x: 2.2, z: 4.9, y: 0.95 }, 0.1); else porthole(h, 0.5, C.orange, { x: 2.1, z: 4.88, y: 1.4 }, 0.1);
  h.put(archBlock(0.95, 1.75, 0.14), C.teal, { x: 3.8, z: 4.88, y: 0.25 });
  h.body(2.9, 3.7, 1.9, 2.5);
  ([[0, 0, 0], [0.95, 0.1, 0.2], [0.4, 0.8, 0.1], [0.1, 0.05, 1.05]] as const).forEach(([x, y, z], i) => h.put(box(0.85, 0.75, 0.85, 0.12), '#a8e2f2', { x: -0.9 + x, y: 0.62 + y, z: 4 + z, ry: i * 0.5, of: 'ice' }));
  for (const z of [-3.2, 1.9]) h.put(can(0.22, 0.22, 3.4, 10), C.steel, { x: -0.3, y: 1, z, rz: PI / 2, metal: 0.4, rough: 0.4 });
  h.put(can(0.22, 0.22, 5, 10), C.steel, { x: 0, y: 1, z: -0.6, rx: PI / 2, metal: 0.4, rough: 0.4 });
  const bit = new Heap();
  bit.put(can(0.2, 0.24, 6, 10), C.steel, { metal: 0.5, rough: 0.35 });
  for (let i = 0; i < 8; i++) bit.put(ring(0.42, 0.09, 12), C.steel, { y: -2.8 + i * 0.46, rx: PI / 2 + 0.28, metal: 0.5, rough: 0.35 });
  bit.put(box(1.1, 1, 1.1, 0.2), C.amber, { y: 2.9 });
  const drill = part(p, bit);
  drill.position.set(2, 4, -1.5);
  p.move = t => { drill.position.y = 3.7 + Math.abs(Math.sin(t * 1.9)) * 1.7; drill.rotation.y = t * 7; };
  facts.puffs.push({ at: new THREE.Vector3(-3.3, 5.7, -3.2), of: 'steam', often: 4 });
  facts.door = { x: 3.8, z: 6.3, turn: PI };
}

function greenhouse(p: Plan) {
  const { h, glass, red, roll, facts } = p;
  pad(h, red);
  const [long, r] = [9.6, 4];
  const rib = red ? C.teal : C.cream;
  for (const s of [-1, 1]) block(p, 0.55, 1, long + 0.4, { x: s * r, y: 0.7 });
  if (red) {
    // Walls of brick at both ends, with a round window.
    for (const s of [-1, 1]) {
      h.at({ z: (s * long) / 2, ry: s > 0 ? 0 : PI, y: 0.2 }, () => {
        h.put(archBlock(r * 2 + 0.5, 5.3, 0.5), C.brick, { of: 'brick', rough: 0.85, uv: [1 / 0.95, 1 / 0.42] });
        h.put(archBand(r * 2 + 0.2, 5.15, 0.2, 0.7), C.cream, {});
        porthole(h, 0.95, C.cream, { y: 3.9, z: 0.3 }, 0.4);
      });
    }
  } else for (const s of [-1, 1]) block(p, 8.3, 1, 0.5, { z: (s * long) / 2, y: 0.7 });
  const shell = new THREE.CylinderGeometry(r, r, long, 30, 1, true, -PI / 2, PI);
  glass.put(shell, C.glass, { y: 1.2, rx: -PI / 2 });
  for (const s of [-1, 1]) if (!red) glass.put(new THREE.CircleGeometry(r, 24, 0, PI), C.glass, { y: 1.2, z: (s * long) / 2, ry: s > 0 ? 0 : PI });
  for (let i = 0; i <= 5; i++) h.put(ring(r + 0.02, 0.09, 32, 0.5), rib, { y: 1.2, z: -long / 2 + (i * long) / 5 });
  for (const a of [-0.75, 0, 0.75]) h.put(can(0.08, 0.08, long, 6), rib, { x: Math.sin(a) * r, y: 1.2 + Math.cos(a) * r, rx: PI / 2 });
  h.at({ z: long / 2 + (red ? 0.4 : 0.22) }, () => {
    h.put(archBand(1.5, 2.35, 0.24, 0.5), red ? C.cream : C.green, { y: 0.2 });
    h.put(archBlock(1.5, 2.35, 0.14), red ? C.teal : C.cream, { y: 0.2 });
    h.put(pane(0.36, 14), '#8fb4c6', { y: 1.8, z: 0.12, of: 'window', n: 0.05 });
    lamp(h, { y: 2.95, z: 0.45 }, 1.5);
  });
  // Three beds of earth, and in each of them something else.
  for (let row = 0; row < 3; row++) {
    const x = -2.4 + row * 2.4;
    h.put(box(1.7, 0.55, long - 1, 0.1), red ? C.brick : C.wood, { x, y: 0.5, of: red ? 'brick' : 'wood', uv: red ? [1, 3.4] : [1, 1] });
    h.put(slab(1.45, long - 1.25, 0.2, 7), C.soil, { x, y: 0.72, rough: 1 });
    for (let i = 0; i < 9; i++) {
      const z = -long / 2 + 1 + i * 0.95;
      const [dx, s, turn] = [(roll() - 0.5) * 0.3, 0.8 + roll() * 0.45, roll() * 6];
      h.at({ x: x + dx, z, y: 0.8, ry: turn }, () => {
        if (row === 0) {
          for (let k = 0; k < 5; k++) h.put(ball(0.3, 6), k % 2 ? C.leaf2 : C.leaf, { x: Math.sin(k * 1.26) * 0.3, z: Math.cos(k * 1.26) * 0.3, y: 0.18, s: [s, s * 0.8, s], of: 'leaf' });
          if (i % 2) h.put(ball(0.3, 9), C.orange, { x: 0.45, y: 0.15, s: [1, 0.75, 1] });
        } else if (row === 1) {
          h.put(can(0.03, 0.05, 1.7 * s, 5), C.leaf3, { y: 0.85 * s });
          for (let k = 0; k < 5; k++) h.put(ball(0.26, 6), k % 2 ? C.leaf3 : C.leaf, { x: Math.sin(k * 2.4) * 0.28, z: Math.cos(k * 2.4) * 0.28, y: 0.35 + k * 0.32 * s, s: [1.2, 0.55, 0.9], of: 'leaf' });
          if (i % 3 === 1) { h.put(can(0.34, 0.34, 0.08, 12), C.amber, { y: 1.85 * s, rx: 0.9, z: 0.1 }); h.put(can(0.18, 0.18, 0.1, 10), C.soil, { y: 1.87 * s, rx: 0.9, z: 0.13 }); } else for (let k = 0; k < 3; k++) h.put(ball(0.12, 6), C.orange, { x: Math.sin(k * 2.1 + 1) * 0.34, z: Math.cos(k * 2.1 + 1) * 0.34, y: 0.6 + k * 0.35 });
        } else {
          for (let k = 0; k < 6; k++) h.put(cone(0.12, 0.85 * s, 5), k % 2 ? C.leaf2 : '#a9c94f', { x: Math.sin(k) * 0.16, z: Math.cos(k) * 0.16, y: 0.35, rx: Math.cos(k) * 0.45, rz: -Math.sin(k) * 0.45, of: 'leaf' });
        }
      });
    }
  }
  for (const x of [-1.2, 1.2]) {
    h.put(box(0.26, 0.14, long - 1.2, 0.04), '#ff9ad0', { x, y: 3.9, of: 'lamp', glow: 2.1 });
    for (let i = 0; i < 4; i++) h.shine(C.pink, 1.7, { x, y: 3.6, z: -3.5 + i * 2.35 });
  }
  for (const at of [-2, 0, 2]) h.body(0, at, 3.8, 4.6);
  h.at({ x: 4.9, z: 4.9, y: SLAB.high }, () => h.put(can(0.46, 0.42, 0.95, 12), C.teal, { y: 0.47 }).put(can(0.4, 0.4, 0.04, 12), C.pond, { y: 0.94, rough: 0.1 }));
  facts.pools.push({ x: 0, z: 0, r: 10.5, long: 1, turn: 0, color: '#ff8fc4', power: 0.55 });
  facts.door = { x: 0, z: 6.5, turn: PI };
}

function solarField(p: Plan) {
  const { h, red, facts, roll } = p;
  pad(h, red);
  corners(h);
  const frame = red ? C.wood : C.cream;
  for (const [x, z] of [[-2.8, -2.75], [2.8, -2.75], [-2.8, 2.75], [2.8, 2.75]]) {
    if (red) h.put(rows(upright(0.55, 0.42, 1.9), { n: 12, long: 0.7, row: 0.36 }), C.brick, { x, z, y: 0.2, of: 'brick', rough: 0.85 });
    else h.put(can(0.18, 0.32, 2.3, 12), C.orange, { x, z, y: 1.3 });
    h.put(ball(0.34, 10), C.dark, { x, z, y: 2.45 });
    h.body(x, z, 0.6, 2.5);
  }
  block(p, 1.5, 1.3, 1.5, { y: 0.85 }, red ? C.brick : C.amber);
  h.put(box(1.7, 0.2, 1.7, 0.08), red ? C.teal : C.cream, { y: 1.55 });
  for (let i = 0; i < 3; i++) h.put(ball(0.11, 7), '#a8ff7a', { x: -0.35 + i * 0.35, y: 1, z: 0.78, of: 'steady', glow: 1.3 });
  h.body(0, 0, 1, 1.6);
  // A broom, because there is always dust.
  h.at({ x: 0.95, z: 0.5, y: 0.25, rz: -0.22 }, () => h.put(can(0.035, 0.035, 2, 5), C.wood, { y: 1 }).put(cone(0.2, 0.55, 8), C.straw, { y: 0.25 }));
  const one = new Heap();
  one.put(box(4.95, 0.2, 4.3, 0.08), frame, {});
  one.put(box(4.6, 0.1, 3.95, 0.02), '#1d4285', { y: 0.11, of: 'cells', rough: 0.16, metal: 0.3, uv: [1.088, 1.014] });
  one.put(can(0.14, 0.14, 4.4, 6), C.dark, { y: -0.16, rz: PI / 2 });
  const shape = one.done();
  const all = [[-2.8, -2.75], [2.8, -2.75], [-2.8, 2.75], [2.8, 2.75]].map(([x, z]) => {
    const m = alone(shape);
    m.position.set(x, 2.75, z);
    facts.state.listen(m.geometry);
    p.moving.push(m);
    return { m, own: (roll() - 0.5) * 0.06 };
  });
  p.more.turnTo = (ax: number, az: number) => { for (const { m, own } of all) m.rotation.set(ax + own, 0, az - own); };
  (p.more.turnTo as (a: number, b: number) => void)(0.35, 0);
  facts.door = { x: 0, z: 6.4, turn: PI };
}

function radioMast(p: Plan) {
  const { h, red, facts } = p;
  pad(h, red);
  corners(h, 0);
  block(p, 4.7, 2.5, 3.9, { x: -2.1, y: 1.4, z: -2.6 });
  h.put(box(5.1, 0.3, 4.3, 0.14), red ? C.teal : C.orange, { x: -2.1, y: 2.72, z: -2.6 });
  for (const [i, x] of [-3.5, -1.9].entries()) if (red) arched(h, 1.05, 1.35, C.cream, { x, y: 0.95, z: -0.6 }, 0.2 + i * 0.4); else porthole(h, 0.56, C.orange, { x, y: 1.5, z: -0.62 }, 0.2 + i * 0.4);
  h.put(archBlock(1.05, 2.05, 0.14), C.teal, { x: -0.45, y: 0.22, z: -0.62 });
  h.put(pane(0.2, 12), '#8fb4c6', { x: -0.45, y: 1.6, z: -0.5, of: 'window', n: 0 });
  lamp(h, { x: -0.45, y: 2.45, z: -0.25 }, 1.2);
  h.body(-3.1, -2.6, 2.1, 2.9);
  h.body(-1.1, -2.6, 2.1, 2.9);
  // Four slim legs lean together, and rings hold them.
  const wide = (y: number) => 1.35 - y * 0.07;
  const [mx, mz] = [2.7, 2.5];
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, c: string) => {
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    const m = a.clone().add(b).multiplyScalar(0.5);
    h.put(can(r, r, 1, 6, true), c, { x: m.x, y: m.y, z: m.z, rx: e.x, ry: e.y, rz: e.z, s: [1, a.distanceTo(b) + 0.06, 1] });
  };
  for (let i = 0; i < 7; i++) {
    const [y0, y1] = [0.3 + i * 2.1, 2.4 + i * 2.1];
    const c = i % 2 ? C.cream : C.orange;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const a = new THREE.Vector3(mx + sx * wide(y0), y0, mz + sz * wide(y0));
      rod(a, new THREE.Vector3(mx + sx * wide(y1), y1, mz + sz * wide(y1)), 0.11, c);
      rod(a, new THREE.Vector3(mx + (sx === sz ? -sx : sx) * wide(y1), y1, mz + (sx === sz ? sz : -sz) * wide(y1)), 0.05, c);
    }
  }
  h.put(box(1.1, 0.14, 1.1, 0.05), C.cream, { x: mx, z: mz, y: 15.05 });
  h.put(can(0.07, 0.1, 3.6, 7), C.cream, { x: mx, z: mz, y: 16.8 });
  h.put(ball(0.32, 12), '#ff3a1e', { x: mx, z: mz, y: 18.8, of: 'steady', glow: 4, n: 1 });
  h.put(ball(0.2, 9), '#ff3a1e', { x: mx + 0.75, z: mz + 0.75, y: 8.9, of: 'steady', glow: 2, n: 2 });
  if (red) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) h.put(box(0.8, 0.7, 0.8, 0.1), C.brick, { x: mx + sx * 1.35, z: mz + sz * 1.35, y: 0.45, of: 'brick', uv: [1.2, 2.4], rough: 0.85 });
  h.body(mx, mz, 1.9, 15);
  // Somebody listens here all night. A chair, and a cup.
  h.at({ x: -3.2, z: 3.2, y: SLAB.high, ry: 0.5 }, () => thingsOutside[3](h, p.roll));
  const d = new Heap();
  d.put(can(0.2, 0.34, 1.3, 12), C.dark, { y: 0.6 });
  d.at({ y: 1.7, rx: -0.75 }, () => {
    const bowl = pot('bowl', [[0, 0], [0.8, 0.13], [1.5, 0.45], [2.0, 0.85], [2.35, 1.3]], 26);
    d.put(bowl, C.cream, {});
    d.put(pot('bowlIn', [[2.35, 1.3], [1.96, 0.9], [1.46, 0.5], [0.8, 0.2], [0, 0.06]], 26), '#f3e3d0', {});
    d.put(ring(2.35, 0.09, 28), red ? C.teal : C.orange, { y: 1.3, rx: PI / 2 });
    for (let i = 0; i < 3; i++) d.put(can(0.035, 0.035, 2.2, 5), C.orange, { x: Math.sin(i * 2.1) * 0.8, z: Math.cos(i * 2.1) * 0.8, y: 1.25, rx: -Math.cos(i * 2.1) * 0.82, rz: Math.sin(i * 2.1) * 0.82 });
    d.put(ball(0.2, 9), C.orange, { y: 2 });
  });
  const dish = part(p, d);
  dish.position.set(-2.4, 2.8, -2.7);
  p.move = t => { dish.rotation.y = Math.sin(t * 0.23) * 1.2; };
  facts.door = { x: -0.45, z: 1.1, turn: PI };
}

// ---------- places for everybody ----------

/** The Golden Nose: the tip of Vane's ship lies on its side and has a great round window in front. */
function canteen(p: Plan) {
  const { h, glass, red, facts } = p;
  facts.least = 0.62;
  pad(h, red);
  corners(h, -1, 5.2);
  const gold = '#e9a63a';
  const R = 4.15;
  // Along +y is the tip. It is laid down so that its open side looks south, and up a little.
  h.at({ x: -0.3, y: 2.62, z: 2.5, rx: -PI / 2 - 0.36 }, () => {
    const nose: [number, number][] = [[R, 0], [R, 1.6], [R * 0.97, 2.6], [R * 0.86, 4.2], [R * 0.66, 5.8], [R * 0.4, 7.1], [R * 0.16, 7.9], [0, 8.15]];
    const soft = new THREE.SplineCurve(nose.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(16);
    h.put(new THREE.LatheGeometry(soft, 36), gold, { metal: 0.32, rough: 0.3 });
    h.put(new THREE.LatheGeometry(soft.map(v => new THREE.Vector2(Math.max(0, v.x - 0.16), v.y)).reverse(), 30), '#8a5332', { rough: 0.8, of: 'wood', uv: [26, 3] });
    h.put(ring(R + 0.02, 0.26, 40), C.violet, { rx: PI / 2, rough: 0.35 });
    h.put(ring(R - 0.05, 0.1, 36), C.gold, { rx: PI / 2, y: -0.22, metal: 0.4, rough: 0.3 });
    for (const y of [2.4, 5.3]) { const r = y < 3 ? R * 0.985 : R * 0.735; h.put(ring(r, 0.09, 36), '#c8842a', { rx: PI / 2, y, metal: 0.4, rough: 0.35 }); }
    for (let i = 0; i < 18; i++) { const a = (i / 18) * PI * 2; h.put(ball(0.11, 5), C.gold, { x: Math.sin(a) * (R + 0.02), z: Math.cos(a) * (R + 0.02), y: 0.9, metal: 0.4, rough: 0.3 }); }
    // The window: short bars all round, like a cog, so that nothing stands in front of the faces.
    for (let i = 0; i < 12; i++) h.put(can(0.05, 0.05, 0.78, 6), C.gold, { rz: PI / 2, ry: (i * PI) / 6 - PI / 2, x: Math.sin((i * PI) / 6) * (R - 0.42), z: Math.cos((i * PI) / 6) * (R - 0.42), y: 0.02, metal: 0.4, rough: 0.3 });
    h.put(ring(R - 0.82, 0.05, 34), C.gold, { rx: PI / 2, y: 0.02, metal: 0.4, rough: 0.3 });
    glass.put(new THREE.CircleGeometry(R - 0.05, 36), C.glass, { rx: PI / 2, y: -0.02 });
    h.put(ball(0.36, 12), C.violet, { y: 8.25, rough: 0.3 });
  });
  // Inside: a floor, a round table, a lamp over it, and something warm in every bowl.
  h.at({ x: NOSE.x, z: NOSE.z, y: 0.3 }, () => {
    h.put(can(3.3, 3.3, 0.16, 28), C.wood, { z: 0.35, of: 'wood', uv: [6, 6] });
    h.put(can(2.75, 2.75, 0.05, 28), '#c9512f', { y: 0.1 });
    h.put(ring(2.66, 0.05, 30), C.amber, { y: 0.13, rx: PI / 2 });
    h.put(slabRound(NOSE.r), '#b9743f', { y: 1.02, of: 'paint', rough: 0.45 });
    h.put(can(0.25, 0.7, 0.9, 12), C.dark, { y: 0.5 });
    for (const [i, a] of NOSE.turns.entries()) {
      const [x, z] = [Math.sin(a), Math.cos(a)];
      h.put(can(0.3, 0.24, 0.62, 10), i % 2 ? C.orange : C.teal, { x: x * NOSE.sits, z: z * NOSE.sits, y: 0.4 });
      h.put(pot('bowl2', [[0, 0], [0.12, 0], [0.24, 0.16], [0.2, 0.16], [0, 0.05]], 10), C.cream, { x: x * 1.32, z: z * 1.32, y: 1.1 });
      h.put(can(0.17, 0.17, 0.02, 9), C.orange, { x: x * 1.32, z: z * 1.32, y: 1.2 });
    }
    h.put(can(0.44, 0.38, 0.5, 14), C.dark, { y: 1.35 });
    h.put(can(0.38, 0.38, 0.03, 12), '#ef8a3a', { y: 1.59 });
    h.put(can(0.025, 0.025, 2, 4), C.dark, { y: 4.1 });
    h.put(pot('shade', [[0.95, 0], [0.5, 0.42], [0.18, 0.55]], 18), C.orange, { y: 2.95 });
    h.put(pot('shadeIn', [[0.18, 0.5], [0.46, 0.38], [0.9, 0]], 18), C.cream, { y: 2.94 });
    h.put(ball(0.26, 10), '#ffcf8a', { y: 2.98, of: 'lamp', glow: 3.4 });
    h.shine('#ffa94e', 13, { y: 2.6 });
    h.shine('#ffa94e', 4, { y: 2.2, z: -2.4 });
  });
  facts.pools.push({ x: 0, z: 8.4, r: 7.5, long: 1.05, turn: 0, color: '#ffae4e', power: 1.3 });
  // The kitchen stands behind, and smells as far as the landing place.
  h.at({ x: 4.05, z: -3.75 }, () => {
    wall(p, upright(1.65, 1.55, 2.6), { y: 0.15 }, undefined, 22);
    tiled(h, hat(2.05, 1.6, 1.1), red ? C.teal : C.orange, { y: 2.6 }, 18);
    for (const [i, a] of [0.5, 1.7].entries()) porthole(h, 0.42, C.cream, { x: Math.sin(a) * 1.64, z: Math.cos(a) * 1.64, y: 1.6, ry: a }, 0.1 + i * 0.2);
    chimney(h, red, { x: 0.3, z: -0.9, y: 2.9 }, 2.2, C.orange);
    h.body(0, 0, 1.65, 4);
  });
  facts.puffs.push({ at: new THREE.Vector3(4.35, 5.6, -4.65), of: 'smoke', often: 2.4 });
  h.body(-0.3, 0.6, 3.9, 6.5);
  h.body(-0.3, -3, 2.8, 4);
  // The door, at the side of the window.
  porch({ ...p, h }, { x: 3.6, z: 2.3, y: 0.16, ry: PI / 4 }, C.violet, C.gold, { deep: 1.3 });
  h.at({ x: -4.5, z: 4.5, y: SLAB.high, ry: 0.5 }, () => {
    // Today's menu. It is soup.
    h.put(box(0.95, 1.35, 0.08, 0.03), C.wood, { y: 0.8, rx: -0.2 });
    h.put(box(0.78, 1.12, 0.06, 0.01), '#2b3a38', { y: 0.82, z: 0.04, rx: -0.2 });
    for (let i = 0; i < 3; i++) h.put(box(0.5 - i * 0.1, 0.06, 0.03, 0.01), C.cream, { x: -0.05 * i, y: 1.1 - i * 0.24, z: 0.03 + i * 0.05, rx: -0.2 });
  });
  facts.door = { x: 5.35, z: 4.05, turn: PI + PI / 4 };
}
/** A round table top with many points, because light falls on it. */
const slabRound = (r: number) => pot(`table${r}`, [[0, 0], [r - 0.1, 0], [r, 0.05], [r, 0.11], [r - 0.06, 0.15], [r * 0.66, 0.15], [r * 0.33, 0.15], [0, 0.15]], 28);

/** A fat bottle of bricks, with fire inside. */
function kiln(p: Plan) {
  const { h, red, facts, roll } = p;
  pad(h, red);
  corners(h, 0);
  const brick = red ? C.brick : '#e2c6a0';
  const [x, z] = [-0.5, -0.6];
  const belly = (t: number): [number, number] => {
    const y = t * 7.6;
    const r = y < 2 ? 3.25 + 0.14 * Math.sin((y / 2) * PI) : 0.98 + 2.27 * (1 - (y - 2) / 5.6) ** 1.7;
    return [r + (t > 0.93 ? (t - 0.93) * 3.2 : 0), y];
  };
  h.put(rows(belly, { n: 30, rough: 0.06 }), brick, { x, z, y: 0.15, of: 'brick', rough: 0.88 });
  h.put(can(0.95, 0.95, 0.1, 18), '#ff7a2a', { x, z, y: 7.45, of: 'fire', glow: 1.6 });
  for (const [y, r] of [[2.25, 3.33], [4.5, 2.12]]) h.put(ring(r, 0.13, 30), red ? C.teal : C.orange, { x, z, y, rx: PI / 2 });
  h.body(x, z, 3.4, 7);
  for (const a of [PI / 4, PI / 4 + PI * 0.55, PI / 4 - PI * 0.5]) h.at({ x: x + Math.sin(a) * 3.42, z: z + Math.cos(a) * 3.42, y: 0.2, ry: a }, () => {
    h.put(archBand(1.25, 1.75, 0.36, 0.6), red ? C.pale : C.orange, {});
    h.put(archPane(1.25, 1.75), '#ff5a14', { z: 0.06, of: 'fire', glow: 2 });
    for (let i = 0; i < 4; i++) h.put(can(0.06, 0.06, 1.6, 5), C.dark, { x: -0.45 + i * 0.3, y: 0.8, z: 0.2 });
    h.shine('#ff7a2a', 7, { z: 0.7, y: 0.8 }, { out: true, fire: true });
    h.shine('#ff7a2a', 1.3, { z: 0.9, y: 1.1 }, { fire: true });
    facts.pools.push({ x: x + Math.sin(a) * 6.9, z: z + Math.cos(a) * 6.9, r: 3.4, long: 1.5, turn: a, color: '#ff8a3a', power: 1 });
  });
  h.shine('#ff7a2a', 1.6, { x, z, y: 8.1 }, { fire: true });
  // New bricks lie in rows, and tiles dry on a shelf.
  for (let k = 0; k < 3; k++) for (let i = 0; i < 4 - k; i++) for (let j = 0; j < 2; j++) h.put(box(0.66, 0.3, 0.34, 0.05), ['#c24f2c', '#a63f26', '#d2683e'][Math.floor(roll() * 3)], { x: -4.9 + i * 0.72 + k * 0.36, y: 0.4 + k * 0.31, z: 4.1 + j * 0.42, ry: (roll() - 0.5) * 0.12 });
  h.at({ x: 4.3, z: -4.2, y: SLAB.high, ry: -PI / 4 }, () => {
    for (const s of [-1, 1]) h.put(box(0.14, 2, 0.9, 0.03), C.wood, { x: s * 1.1, y: 1, of: 'wood' });
    for (let i = 0; i < 3; i++) {
      h.put(box(2.3, 0.1, 0.9, 0.03), C.wood, { y: 0.45 + i * 0.68, of: 'wood', uv: [1, 3] });
      for (let k = 0; k < 4; k++) h.put(pot('jug', [[0, 0], [0.16, 0], [0.24, 0.2], [0.13, 0.38], [0.17, 0.44]], 9), [C.rust, C.teal, C.cream, C.orange][(i + k) % 4], { x: -0.78 + k * 0.52, y: 0.5 + i * 0.68 });
    }
  });
  h.at({ x: 4.6, z: 1.9, y: SLAB.high, ry: 0.9 }, () => thingsOutside[5](h, roll));
  facts.puffs.push({ at: new THREE.Vector3(x, 8.1, z), of: 'smoke', often: 7 });
  facts.door = { x: 4.9, z: 4.9, turn: PI + PI / 4 };
}

/** A little tower with a bell, a room with great windows, and the quickest way down. */
function school(p: Plan) {
  const { h, red, facts, roll } = p;
  pad(h, red);
  corners(h, 0);
  const trim = red ? C.cream : C.teal;
  const roof = red ? C.teal : C.orange;
  // The class room.
  block(p, 5.6, 2.9, 4.2, { x: 1.9, y: 1.6, z: -2.9 });
  h.at({ x: 1.9, z: -2.9, y: 3.05 }, () => {
    h.put(gable(6.3, 1.9, 4.9), roof, { of: 'tiles', uv: [1.3, 1.9], rough: 0.4 });
    for (const s of [-1, 1]) h.put(gableEnd(4.3, 1.75), red ? C.pale : C.cream, { x: s * 2.78, ry: PI / 2 });
  });
  for (let i = 0; i < 3; i++) arched(h, 1.15, 1.75, trim, { x: 0.35 + i * 1.62, y: 0.85, z: -0.78 }, 0.1 + i * 0.2, { flowers: i === 1, power: 0.8 });
  arched(h, 1.15, 1.75, trim, { x: 4.72, y: 0.85, z: -2.9, ry: PI / 2 }, 0.7, { power: 0.8 });
  h.body(0.5, -2.9, 2.2, 4.5); h.body(3.3, -2.9, 2.2, 4.5);
  // The tower.
  const [x, z] = [-2.7, -1.9];
  wall(p, red ? t => [2.05 + 0.12 * Math.sin(t * PI), 6.2 * t] : upright(2.1, 1.9, 6.2), { x, z, y: 0.15 }, undefined, 26);
  for (const y of [3.1, 6.35]) h.put(ring(y < 4 ? 2.06 : 2.02, 0.16, 26), trim, { x, z, y, rx: PI / 2 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.2; h.put(can(0.11, 0.11, 1.3, 7), C.cream, { x: x + Math.sin(a) * 1.5, z: z + Math.cos(a) * 1.5, y: 7.05 }); }
  h.put(can(1.95, 1.95, 0.14, 24), C.wood, { x, z, y: 6.4, of: 'wood', uv: [4, 4] });
  tiled(h, hat(2.5, 2.9, 1.25), roof, { x, z, y: 7.5 }, 22);
  h.put(ball(0.24, 9), C.gold, { x, z, y: 10.5, metal: 0.4, rough: 0.3 });
  h.put(pot('bell', [[0, 0.95], [0.2, 0.92], [0.42, 0.72], [0.5, 0.3], [0.68, 0.04], [0.62, 0], [0.4, 0.28], [0, 0.6]], 16), C.gold, { x, z, y: 6.65, metal: 0.45, rough: 0.28 });
  h.body(x, z, 2.1, 7);
  for (const [i, a] of [PI * 0.06, PI, PI * 1.5].entries()) porthole(h, 0.5, trim, { x: x + Math.sin(a) * 2, z: z + Math.cos(a) * 2, y: 4.7, ry: a }, 0.5 + i * 0.15);
  porthole(h, 0.5, trim, { x: x + Math.sin(-PI / 2) * 2.06, z, y: 1.7, ry: -PI / 2 }, 0.3);
  // The door is in the tower, and the slide begins above it.
  porch(p, { x: x + 0.75, z: z + 1.72, y: 0.16, ry: 0.35 }, C.orange, trim, { deep: 1.2 });
  h.at({ x: x - 1.35, z: z + 1.15, y: 4.1, ry: -0.9 }, () => {
    h.put(archBand(1.1, 1.5, 0.2, 0.4), trim, { z: 0.1, y: -0.2 });
    h.put(archPane(1.1, 1.5), '#3a2130', { z: 0.02, y: -0.2 });
  });
  const way = new THREE.CatmullRomCurve3([[x - 1.1, 4.5, z + 0.95], [x - 2, 4.2, z + 2], [x - 1.75, 3.35, z + 3.9], [x - 0.1, 2.5, z + 4.7], [x + 1.2, 1.75, z + 5.6], [x + 2.6, 0.95, z + 6.2], [x + 4, 0.72, z + 6.3]].map(([a, b, c]) => new THREE.Vector3(a, b, c)));
  h.put(new THREE.TubeGeometry(way, 30, 0.62, 10), C.amber, { rough: 0.35 });
  h.put(new THREE.TubeGeometry(way, 30, 0.55, 10), '#7a3d1c', { s: 1, rough: 0.6 });
  for (const t of [0.06, 0.3, 0.55, 0.78, 0.995]) {
    const at = way.getPoint(t);
    const to = way.getTangent(t);
    h.put(ring(0.64, 0.1, 16), C.orange, { x: at.x, y: at.y, z: at.z, ry: Math.atan2(to.x, to.z), rx: -Math.asin(to.y) });
    if (t > 0.1 && t < 0.9) h.put(can(0.08, 0.1, at.y, 7), C.dark, { x: at.x, y: at.y / 2, z: at.z });
  }
  // Somebody has drawn a game on the ground.
  for (let i = 0; i < 6; i++) h.put(box(0.66, 0.03, 0.66, 0.01), [C.cream, C.amber, C.teal][i % 3], { x: 3.6 + (i % 3 === 1 ? 0.37 : i % 3 === 2 ? -0.37 : 0), y: SLAB.high + 0.02, z: 1.1 + i * 0.5 });
  h.at({ x: -4.7, z: -4.8, y: SLAB.high }, () => thingsOutside[7](h, roll));
  facts.door = { x: x + 1.65, z: z + 4.4, turn: PI + 0.35 };
}
/** A roof with two sides, along x. */
const gable = (w: number, h: number, d: number) => {
  const g = new THREE.BufferGeometry();
  const [a, b, t] = [w / 2, d / 2, 0.16];
  const l = Math.hypot(h, b);
  const pos: number[] = [];
  const uv: number[] = [];
  const face = (p: number[][], u: number[][]) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); uv.push(...u[i]); } };
  face([[-a, 0, b], [a, 0, b], [a, h, 0], [-a, h, 0]], [[0, 0], [w, 0], [w, l], [0, l]]);
  face([[a, 0, -b], [-a, 0, -b], [-a, h, 0], [a, h, 0]], [[0, 0], [w, 0], [w, l], [0, l]]);
  face([[a, -t, b], [-a, -t, b], [-a, h - t, 0], [a, h - t, 0]], [[0, 0], [0, 0], [0, 0], [0, 0]]);
  face([[-a, -t, -b], [a, -t, -b], [a, h - t, 0], [-a, h - t, 0]], [[0, 0], [0, 0], [0, 0], [0, 0]]);
  face([[-a, -t, b], [a, -t, b], [a, 0, b], [-a, 0, b]], [[0, 0], [0, 0], [0, 0], [0, 0]]);
  face([[a, -t, b], [a, h - t, 0], [a, h, 0], [a, 0, b]], [[0, 0], [0, 0], [0, 0], [0, 0]]);
  face([[-a, h - t, 0], [-a, -t, b], [-a, 0, b], [-a, h, 0]], [[0, 0], [0, 0], [0, 0], [0, 0]]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
};
const gableEnd = (w: number, h: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06);
};

function clinic(p: Plan) {
  const { h, red, facts, roll } = p;
  pad(h, red);
  corners(h, 0);
  const trim = red ? C.cream : C.teal;
  const [x, z] = [-0.6, -1.5];
  const r = 2.75;
  // A long round house, like a pill.
  h.body(x - 2.2, z, r + 0.1, 4); h.body(x + 1.9, z, r + 0.1, 4);
  for (const s of [-1, 1]) {
    const at = { x: x + s * 2.1, z, y: 0.1 };
    if (red) h.put(rows(upright(r + 0.14, r, 1.9), { n: 18, part: PI, from: s > 0 ? 0 : PI, rough: 0.05 }), C.brick, { ...at, of: 'brick', rough: 0.85 });
    else h.put(rows(upright(r + 0.08, r, 1.9), { n: 18, part: PI, from: s > 0 ? 0 : PI, row: 2 }), C.cream, at);
    if (red) h.put(rows(round(r + 0.1, r * 0.95), { n: 18, part: PI, from: s > 0 ? 0 : PI, row: 0.5, long: 0.72, over: 0.07 }), C.teal, { ...at, y: 2, of: 'tiles', rough: 0.4 });
    else h.put(rows(round(r, r * 0.86), { n: 18, part: PI, from: s > 0 ? 0 : PI, row: 0.6 }), C.cream, { ...at, y: 2 });
    h.put(ring(r + 0.04, 0.16, 32, 0.5), trim, { x: x + s * 2.1, z, y: 2.02, rx: PI / 2, rz: s > 0 ? -PI / 2 : PI / 2 });
  }
  block(p, 4.3, 1.9, r * 2 + 0.06, { x, z, y: 1.05 });
  h.put(new THREE.CylinderGeometry(r, r, 4.3, 24, 1, true, 0, PI).rotateZ(PI / 2), red ? C.teal : C.cream, { x, z, y: 2, s: [1, red ? 0.97 : 0.86, 1], ...(red ? { of: 'tiles' as const, uv: [12, 6] as [number, number], rough: 0.4 } : {}) });
  for (const s of [-1, 1]) h.put(can(0.15, 0.15, 4.3, 8), trim, { x, z: z + s * (r + 0.04), y: 2.02, rz: PI / 2 });
  for (const [i, dx] of [-2.55, -1.0, 0.55].entries()) h.at({ x: x + dx, z: z + r + 0.04, y: 1.12 }, () => red ? arched(h, 1, 1.25, trim, { y: -0.3 }, 0.1 + i * 0.25, { flowers: i === 0 }) : porthole(h, 0.52, trim, {}, 0.1 + i * 0.25));
  for (const [i, a] of [PI / 2, PI / 4 + 0.15, -PI / 2].entries()) porthole(h, 0.46, trim, { x: x + Math.sign(Math.sin(a)) * 2.1 + Math.sin(a) * (r + 0.05), z: z + Math.cos(a) * (r + 0.05), y: 1.15, ry: a }, 0.7 + i * 0.1);
  // A heart on a round shield, so that one finds the way with closed eyes.
  h.at({ x: x + 0.2, z: z + 0.6, y: 5.0, rx: -0.5 }, () => {
    h.put(can(0.1, 0.1, 1.4, 8), C.dark, { y: -1.1, z: -0.1, rx: 0.5 });
    h.put(can(1.28, 1.28, 0.2, 26), '#fff1dc', { rx: PI / 2, of: 'lamp', glow: 0.55 });
    h.put(ring(1.28, 0.13, 28), trim, {});
    h.put(heart(0.66, 0.18), C.orange, { z: 0.16, y: 0.02, of: 'lamp', glow: 0.9 });
  });
  h.at({ x: x + 3.2, z: z + 1.9 }, () => porch(p, { y: 0.16, ry: PI / 4 }, C.cream, C.orange, { deep: 1.5 }));
  // A bed on wheels, and a bench to wait on.
  h.at({ x: -3.6, z: 3.7, y: SLAB.high, ry: 0.25 }, () => {
    h.put(box(2.1, 0.18, 0.85, 0.07), C.cream, { y: 0.8 });
    h.put(box(1.3, 0.14, 0.9, 0.06), C.teal, { y: 0.9, x: 0.3 });
    h.put(box(0.5, 0.18, 0.62, 0.08), '#fff', { y: 0.95, x: -0.72 });
    for (const a of [-0.85, 0.85]) for (const b of [-0.32, 0.32]) { h.put(can(0.035, 0.035, 0.6, 5), C.steel, { x: a, z: b, y: 0.45 }); h.put(ring(0.1, 0.05, 9), C.dark, { x: a, z: b, y: 0.14 }); }
  });
  h.at({ x: 4.4, z: -4.6, y: SLAB.high }, () => thingsOutside[1](h, roll));
  facts.door = { x: x + 3.2 + Math.sin(PI / 4) * 2.7, z: z + 1.9 + Math.cos(PI / 4) * 2.7, turn: PI + PI / 4 };
}

/** Warm water under a glass roof. One sees the steam from far away. */
function bathHouse(p: Plan) {
  const { h, glass, red, facts, roll } = p;
  pad(h, red);
  corners(h, 0);
  const [x, z, R, r] = [-0.4, -0.5, 4.2, 2.65];
  h.body(x, z, R, 3.4);
  wall(p, red ? t => [R + 0.12 * Math.sin(t * PI), 2.2 * t] : upright(R + 0.06, R - 0.02, 2.2), { x, z, y: 0.1 });
  tiled(h, t => [R + 0.4 - (R + 0.4 - r - 0.1) * t, 1.05 * t + 0.1 * Math.sin(t * PI)], red ? C.teal : C.teal, { x, z, y: 2.15 }, 32);
  h.put(ring(r + 0.02, 0.2, 32), C.cream, { x, z, y: 3.25, rx: PI / 2 });
  h.put(turned(t => [r - 0.03, 3.2 - t * 1.05], 28, 2), '#d9efe6', { x, z, of: 'paving', uv: [26, 5] });
  h.put(can(r, r, 0.1, 28), '#1fb3ba', { x, z, y: 2.35, of: 'water', glow: 1 });
  h.shine('#48e0dc', 7, { x, z, y: 2.9 });
  glass.put(dome(r + 0.04, 26), C.glass, { x, z, y: 3.25, s: [1, 0.72, 1] });
  for (let i = 0; i < 4; i++) h.put(ring(r + 0.05, 0.07, 40, 0.5), C.cream, { x, z, y: 3.25, ry: (i * PI) / 4, s: [1, 0.72, 1] });
  h.put(can(0.34, 0.42, 0.34, 12), C.cream, { x, z, y: 5.18 });
  // Two ducks.
  for (const [dx, dz, a] of [[0.9, 0.6, 0.6], [-0.7, 1.1, 2.4]]) h.at({ x: x + dx, z: z + dz, y: 2.42, ry: a }, () => h.put(ball(0.28, 9), C.amber, { y: 0.1, s: [0.8, 0.7, 1.2] }).put(ball(0.17, 8), C.amber, { y: 0.38, z: 0.2 }).put(box(0.1, 0.05, 0.14, 0.02), C.orange, { y: 0.36, z: 0.4 }));
  for (let i = 1; i < 8; i++) {
    const a = PI / 4 + (i * PI) / 4;
    porthole(h, 0.44, C.cream, { x: x + Math.sin(a) * (R + 0.06), z: z + Math.cos(a) * (R + 0.06), y: 1.32, ry: a }, i / 8);
  }
  porch(p, { x: x + Math.sin(PI / 4) * (R - 0.35), z: z + Math.cos(PI / 4) * (R - 0.35), y: 0.16, ry: PI / 4 }, C.orange, C.cream);
  for (const a of [PI * 0.9, PI * 1.35, PI * 1.72]) {
    h.at({ x: x + Math.sin(a) * 3.55, z: z + Math.cos(a) * 3.55, y: 2.5 }, () => chimney(h, red, {}, 1.1, C.orange));
    facts.puffs.push({ at: new THREE.Vector3(x + Math.sin(a) * 3.55, 4.2, z + Math.cos(a) * 3.55), of: 'steam', often: 3 });
  }
  facts.puffs.push({ at: new THREE.Vector3(x, 5.5, z), of: 'steam', often: 5 });
  h.at({ x: -4.1, z: 4.3, y: SLAB.high, ry: -0.45 }, () => line(h, 2.5, 3, roll, 1.7));
  h.at({ x: 4.5, z: -4.5, y: SLAB.high }, () => h.put(pot('tub', [[0, 0], [0.75, 0], [0.9, 0.75], [0.8, 0.75], [0.7, 0.55], [0, 0.55]], 14), C.wood, { of: 'wood', uv: [14, 1] }).put(can(0.72, 0.72, 0.04, 14), C.pond, { y: 0.58, of: 'water', glow: 0.5 }));
  facts.door = { x: x + Math.sin(PI / 4) * (R + 2.4), z: z + Math.cos(PI / 4) * (R + 2.4), turn: PI + PI / 4 };
}

/** Light for the night, kept in jars. They go out one by one when it runs low. */
function powerBank(p: Plan) {
  const { h, red, facts } = p;
  pad(h, red);
  corners(h, 0);
  const many = 18;
  let k = 0;
  for (let row = 0; row < 3; row++) {
    const [y, z] = [0.9 + row * 1.25, 1.7 - row * 1.75];
    block(p, 9.4, y * 1, 1.7, { x: 0, y: y / 2 + 0.15, z }, red ? C.brick : row % 2 ? C.cream : C.cream);
    h.put(box(9.6, 0.16, 1.85, 0.06), red ? C.teal : C.orange, { y: y + 0.2, z });
    for (let i = 0; i < 6; i++) {
      const x = -3.95 + i * 1.58;
      const n = (k++ + 0.5) / many;
      h.put(pot('jarfoot', [[0, 0], [0.58, 0], [0.58, 0.18], [0.5, 0.24]], 14), C.dark, { x, z, y: y + 0.28 });
      h.put(pot('jar', [[0.5, 0], [0.56, 0.16], [0.56, 0.95], [0.4, 1.2], [0.3, 1.26]], 14), '#ffc22e', { x, z, y: y + 0.45, of: 'jar', n, glow: 2.1 });
      h.put(can(0.36, 0.36, 0.24, 12), C.cream, { x, z, y: y + 1.8 });
      h.put(can(0.05, 0.05, 0.3, 6), C.orange, { x, z, y: y + 2 });
      if (i % 2 === 0) h.shine('#ffb52e', 1.1, { x: x + 0.79, z: z + 0.9, y: y + 1.1 });
    }
    h.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3(-3.95 + i * 0.79, y + (i % 2 ? 1.95 : 2.15), z))), 36, 0.045, 5), C.dark, {});
  }
  h.body(-2.7, -0.3, 2.9, 4); h.body(0, -0.3, 2.9, 4); h.body(2.7, -0.3, 2.9, 4);
  // A switch that somebody made larger than it has to be.
  h.at({ x: 4.3, z: 4.1, y: SLAB.high, ry: 0.5 }, () => {
    block(p, 1.1, 1.5, 0.7, { y: 0.75 }, red ? C.brick : C.teal);
    h.put(can(0.07, 0.07, 1, 7), C.steel, { y: 1.65, z: 0.1, rz: -0.5, x: 0.2 });
    h.put(ball(0.2, 10), C.orange, { y: 2.1, x: 0.45, z: 0.1 });
    for (let i = 0; i < 3; i++) h.put(ball(0.09, 7), [C.amber, '#a8ff7a', '#a8ff7a'][i], { x: -0.3 + i * 0.3, y: 1, z: 0.38, of: 'steady', glow: 1.5 });
  });
  facts.pools.push({ x: 0, z: 1.5, r: 11, long: 1, turn: 0, color: '#ffb840', power: 0.8 });
  facts.door = { x: 3.5, z: 6.4, turn: PI };
}

/** One of Ben's hens. It looks along +z. */
export function hen(h: Heap, at: At & { s?: number }, color = '#fff6ea') {
  h.at(at as Part, () => {
    h.put(ball(0.34, 10), color, { y: 0.48, s: [0.85, 0.85, 1.15] });
    h.put(cone(0.2, 0.5, 8), color, { y: 0.68, z: -0.38, rx: -0.9 });
    h.put(ball(0.18, 9), color, { y: 0.86, z: 0.28 });
    h.put(cone(0.06, 0.16, 6), C.amber, { y: 0.85, z: 0.5, rx: PI / 2 });
    h.put(ball(0.08, 6), C.orange, { y: 1.04, z: 0.26, s: [0.5, 1, 1.6] });
    for (const x of [-0.12, 0.12]) { h.put(can(0.02, 0.02, 0.24, 4), C.amber, { x, y: 0.12 }); h.put(ball(0.025, 5), C.dark, { x: x * 0.95, y: 0.9, z: 0.42 }); }
  });
}
function henHouse(p: Plan) {
  const { h, glass, red, facts } = p;
  pad(h, red);
  corners(h, 0);
  // The house on its four legs.
  h.at({ x: -2.3, z: -2.2, y: 0.2 }, () => {
    for (const [x, z] of [[-1.6, -1.3], [1.6, -1.3], [-1.6, 1.3], [1.6, 1.3]]) h.put(can(0.16, 0.2, 1.2, 8), C.wood, { x, z, y: 0.6 });
    if (red) block(p, 4.1, 2.3, 3.4, { y: 2.2 }); else h.put(box(4.1, 2.3, 3.4, 0.12), C.amber, { y: 2.2, of: 'wood', uv: [2.2, 1] });
    for (const s of [-1, 1]) for (const t of [-1, 1]) h.put(box(0.24, 2.4, 0.24, 0.05), C.cream, { x: s * 2, z: t * 1.66, y: 2.2 });
    h.put(gable(4.9, 1.8, 4.5), red ? C.teal : C.orange, { y: 3.32, of: 'tiles', uv: [1.35, 1.9], rough: 0.4 });
    for (const s of [-1, 1]) h.put(gableEnd(3.5, 1.45), red ? C.pale : C.cream, { x: s * 2, y: 3.3, ry: PI / 2 });
    h.put(archBand(0.95, 1.15, 0.16, 0.2), C.cream, { x: 0.9, y: 1.3, z: 1.74 });
    h.put(archPane(0.95, 1.15), '#2a1a1c', { x: 0.9, y: 1.3, z: 1.73 });
    porthole(h, 0.42, C.cream, { x: -0.85, y: 2.3, z: 1.72 }, 0.1);
    porthole(h, 0.34, C.cream, { x: 2.05, y: 2.4, ry: PI / 2 }, 0.3);
    h.at({ x: 0.9, y: 0.68, z: 2.75, rx: 0.52 }, () => {
      h.put(box(0.95, 0.1, 2.4, 0.03), C.wood, { of: 'wood' });
      for (let i = 0; i < 6; i++) h.put(box(0.95, 0.1, 0.09, 0.02), C.cream, { y: 0.08, z: -0.95 + i * 0.38 });
    });
    h.at({ y: 5.2, ry: 0.6 }, () => { h.put(can(0.03, 0.03, 0.9, 5), C.dark, { y: -0.05 }); hen(h, { y: 0.3, s: 0.8 }, C.gold); });
    h.body(0, 0, 2.3, 5);
  });
  // Straw under a round glass, where they scratch.
  const [x, z, r] = [1.5, 1.5, 3.7];
  h.put(can(r + 0.1, r + 0.15, 0.5, 30, true), red ? C.brick : C.cream, { x, z, y: 0.42, ...(red ? { of: 'brick' as const, uv: [26, 1.2] as [number, number], rough: 0.85 } : {}) });
  h.put(ring(r + 0.06, 0.13, 32), red ? C.cream : C.orange, { x, z, y: 0.68, rx: PI / 2 });
  h.put(pot('straw', [[0, 0.12], [1.2, 0.13], [2.4, 0.1], [r, 0.02], [r, 0]].reverse() as [number, number][], 24), C.straw, { x, z, y: 0.25, rough: 1, of: 'leaf' });
  glass.put(dome(r, 30), C.glass, { x, z, y: 0.68, s: [1, 0.66, 1] });
  for (let i = 0; i < 4; i++) h.put(ring(r + 0.02, 0.065, 44, 0.5), C.cream, { x, z, y: 0.68, ry: (i * PI) / 4 + 0.2, s: [1, 0.66, 1] });
  h.put(can(0.4, 0.5, 0.22, 12), C.cream, { x, z, y: 3.14 });
  hen(h, { x: x - 0.7, z: z + 1.2, y: 0.34, ry: 0.5 });
  hen(h, { x: x + 1.5, z: z + 0.7, y: 0.34, ry: -1.3 }, '#c9743f');
  hen(h, { x: x + 0.4, z: z - 1.1, y: 0.34, ry: 2.4 });
  hen(h, { x: x - 1.8, z: z - 0.1, y: 0.34, ry: 1.5, s: 0.9 }, '#5b3a3a');
  h.at({ x: x + 0.9, z: z + 2.1, y: 0.34 }, () => { h.put(ring(0.34, 0.1, 12), C.wood, { rx: PI / 2, y: 0.1 }); for (let i = 0; i < 3; i++) h.put(ball(0.13, 7), '#fff1dc', { x: Math.sin(i * 2.1) * 0.13, z: Math.cos(i * 2.1) * 0.13, y: 0.16, s: [1, 1.2, 1] }); });
  h.put(can(0.4, 0.4, 0.1, 12), C.teal, { x: x - 1.1, z: z + 2.3, y: 0.42 });
  lamp(h, { x, z, y: 2.75 }, 4.5);
  h.body(x, z, r + 0.1, 3);
  facts.pools.push({ x, z, r: 7, long: 1, turn: 0, color: '#ffb866', power: 0.7 });
  facts.door = { x: 5.3, z: 5.3, turn: PI + PI / 4 };
}

/** The iron star: a lump that fell from the sky, hung in a frame of wood. Whoever rings it calls everybody to the table. */
function bellTower(p: Plan) {
  const { h, red, facts, more } = p;
  pad(h, red, 9.6);
  corners(h, 0, 4.2);
  const brick = red ? C.brick : '#c9593a';
  h.put(rows(upright(3.15, 2.95, 0.72), { n: 28 }), brick, { y: 0.1, of: 'brick', rough: 0.85 });
  h.put(pot('step', [[0, 0], [1, 0], [2, 0], [2.95, 0], [3.02, -0.06]].reverse() as [number, number][], 26), '#d9a27e', { y: 0.86, of: 'paint', rough: 0.9 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) h.put(box(0.46, 6.6, 0.46, 0.08), C.wood, { x: x * 1.75, z: z * 1.45, y: 4, rx: -z * 0.13, rz: x * 0.13, of: 'wood', uv: [3.5, 1] });
  for (const s of [-1, 1]) {
    h.put(box(3.5, 0.34, 0.34, 0.07), C.wood, { z: s * 1.0, y: 6.75, of: 'wood', uv: [1, 4], });
    h.put(box(0.34, 0.3, 2.6, 0.07), C.wood, { x: s * 1.35, y: 6.6, of: 'wood', uv: [1, 4] });
    for (const t of [-1, 1]) h.put(box(0.2, 1.5, 0.2, 0.05), C.wood, { x: s * 0.95, z: t * 1.12, y: 6.15, rz: -s * 0.8, of: 'wood', uv: [5, 1] });
  }
  h.put(can(0.2, 0.2, 3.2, 10), C.iron, { y: 6.7, rz: PI / 2, metal: 0.5, rough: 0.4 });
  h.put(gable(4.5, 1.55, 3.9), C.teal, { y: 7.0, of: 'tiles', uv: [1.35, 1.9], rough: 0.4 });
  for (const s of [-1, 1]) h.put(gableEnd(3.1, 1.25), C.wood, { x: s * 1.95, y: 7, ry: PI / 2, of: 'wood', uv: [3, 1] });
  h.put(box(4.7, 0.2, 0.24, 0.06), C.cream, { y: 8.56 });
  lamp(h, { x: 1.35, z: 1.5, y: 5.6 }, 4.5);
  lamp(h, { x: -1.35, z: 1.5, y: 5.6 }, 4.5);
  h.body(0, 0, 3.1, 0.9);
  for (const [x, z] of [[-2, -1.7], [2, -1.7], [-2, 1.7], [2, 1.7]]) h.body(x, z, 0.4, 7);
  // The lump. Falling through the air has pressed thumbs into it.
  const star = new THREE.IcosahedronGeometry(1.28, 5);
  star.deleteAttribute('uv');
  const a = star.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(a.count);
  const roll = luck(91);
  const thumbs = Array.from({ length: 26 }, () => new THREE.Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize());
  const v = new THREE.Vector3();
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i).normalize();
    let deep = 0;
    for (const [k, t] of thumbs.entries()) { const d = v.angleTo(t) / (0.3 + (k % 4) * 0.06); if (d < 1) deep = Math.max(deep, (1 - d * d) * 0.16); }
    const l = 1.28 * (1 + 0.12 * Math.sin(v.x * 2.7 + 1) * Math.sin(v.y * 3.1) + 0.07 * Math.sin(v.z * 4)) * (1 - deep);
    shade[i] = 1 - deep * 4;
    a.setXYZ(i, v.x * l, v.y * l * 1.22, v.z * l * 0.95);
  }
  star.computeVertexNormals();
  // Corners that lie on the same spot share one direction, or it would look cut like a jewel.
  const sum = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${a.getX(i).toFixed(3)},${a.getY(i).toFixed(3)},${a.getZ(i).toFixed(3)}`;
  const nn = star.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < a.count; i++) { const s = sum.get(key(i)) ?? new THREE.Vector3(); s.add(v.fromBufferAttribute(nn, i)); sum.set(key(i), s); }
  for (let i = 0; i < a.count; i++) { const s = sum.get(key(i))!.normalize(); nn.setXYZ(i, s.x, s.y, s.z); }
  star.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  const b = new Heap();
  b.put(star, '#77757f', { y: -2.75, metal: 0.5, rough: 0.3 });
  b.put(ring(1.36, 0.1, 26), C.gold, { y: -2.3, rx: PI / 2, s: [1, 0.95, 1], metal: 0.4, rough: 0.3 });
  for (const s of [-1, 1]) b.put(can(0.06, 0.06, 2.1, 7), C.iron, { x: s * 0.62, y: -1.1, rz: s * 0.62, metal: 0.4, rough: 0.4 });
  b.put(ring(0.3, 0.09, 14), C.iron, { y: -0.18, metal: 0.4, rough: 0.4 });
  b.put(can(0.05, 0.05, 1.3, 6), C.straw, { y: -4.75, x: 0.1, rough: 1 });
  b.put(ball(0.16, 8), C.orange, { y: -5.4, x: 0.1 });
  const lump = part(p, b);
  lump.position.y = 6.7;
  /** seconds since it was struck */
  more.swing = (t: number) => { lump.rotation.x = t < 0 || t > 14 ? 0 : Math.sin(t * 2.5) * 0.3 * Math.exp(-t * 0.28) * Math.min(1, t * 3); };
  facts.door = { x: 0, z: 4.1, turn: PI };
}

/** The pilot's own ship. Somebody has cut it off, and somebody has put a garden on top. */
function shipHouse(p: Plan) {
  const { h, red, facts, roll } = p;
  pad(h, red);
  corners(h, 0);
  const [x, z] = [-0.5, -0.7];
  const H = 8.1;
  h.body(x, z, 3.2, H);
  if (red) h.put(rows(upright(3.5, 3.3, 1), { n: 30 }), C.brick, { x, z, y: 0.15, of: 'brick', rough: 0.85 });
  else h.put(can(3.3, 3.5, 0.9, 30), C.stone, { x, z, y: 0.55 });
  h.at({ x, z, y: 0.7 }, () => {
    const hull = new THREE.SplineCurve([[2.3, 0], [2.8, 0.7], [3, 2], [3.02, 5], [3, H]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(14);
    h.put(new THREE.LatheGeometry(hull, 36), C.cream, { rough: 0.42 });
    h.put(ring(3.0, 0.16, 36), C.orange, { y: 2.3, rx: PI / 2 });
    h.put(can(3.06, 3.06, 1.35, 36, true), C.orange, { y: 6.2, rough: 0.45 });
    // Where it was cut, the edge is not quite straight, and has been sewn up with rivets.
    h.put(ring(3.02, 0.2, 36), C.dark, { y: H, rx: PI / 2 });
    for (let i = 0; i < 20; i++) h.put(ball(0.09, 5), C.steel, { x: Math.sin(i * 0.314) * 3.08, z: Math.cos(i * 0.314) * 3.08, y: H - 0.42, metal: 0.4, rough: 0.35 });
    // The three windows it had, and new ones.
    for (let i = 0; i < 3; i++) porthole(h, 0.46, C.orange, { x: Math.sin(-0.35 + i * 0.5) * 3.02, z: Math.cos(-0.35 + i * 0.5) * 3.02, y: 4.7, ry: -0.35 + i * 0.5 }, 0.15 + i * 0.12);
    for (const [i, a] of [1.7, 2.6, 3.7, 4.7].entries()) porthole(h, 0.5, C.teal, { x: Math.sin(a) * 3.02, z: Math.cos(a) * 3.02, y: i % 2 ? 3.4 : 4.7, ry: a }, 0.5 + i * 0.1);
    porthole(h, 0.62, C.teal, { x: Math.sin(-0.12) * 2.98, z: Math.cos(-0.12) * 2.98, y: 1.6, ry: -0.12 }, 0.05, { power: 1.3 });
  });
  // Feet that do not fold any more.
  for (const a of [PI * 0.78, PI * 1.25, PI * 1.72]) h.at({ x: x + Math.sin(a) * 3.1, z: z + Math.cos(a) * 3.1, ry: a }, () => { h.put(can(0.18, 0.24, 2.9, 9), C.dark, { y: 1.3, z: 0.62, rx: -0.42 }); h.put(can(0.62, 0.72, 0.2, 14), C.orange, { y: 0.3, z: 1.2 }); });
  porch(p, { x: x + Math.sin(PI / 4) * 2.75, z: z + Math.cos(PI / 4) * 2.75, y: 0.16, ry: PI / 4 }, C.teal, C.orange, { deep: 1.5 });
  // The ladder to the roof.
  h.at({ x: x + Math.sin(-0.9) * 3.35, z: z + Math.cos(-0.9) * 3.35, y: 0.2, ry: -0.9 }, () => {
    for (const s of [-0.34, 0.34]) h.put(can(0.055, 0.055, 9.4, 6), C.amber, { x: s, y: 4.6 });
    for (let i = 0; i < 15; i++) h.put(can(0.04, 0.04, 0.68, 5), C.amber, { y: 0.5 + i * 0.6, rz: PI / 2 });
  });
  // The garden.
  h.at({ x, z, y: 0.7 + H }, () => {
    h.put(pot('lawn', [[0, 0.02], [1, 0.02], [2, 0], [2.9, -0.06]].reverse() as [number, number][], 26), '#6fae45', { of: 'leaf', rough: 1 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2 + 0.13; h.put(can(0.05, 0.05, 0.95, 6), C.cream, { x: Math.sin(a) * 2.95, z: Math.cos(a) * 2.95, y: 0.45 }); }
    for (const y of [0.55, 0.93]) h.put(ring(2.95, 0.05, 36), C.cream, { y, rx: PI / 2 });
    h.at({ x: -1.35, z: -1 }, () => tree(h, roll, 0.62, C.amber));
    h.at({ x: 1, z: -0.3, ry: 0.5 }, () => {
      // A deck chair that looks at the sky.
      h.put(box(0.8, 0.07, 1.5, 0.03), C.orange, { y: 0.42, rx: 0.12 });
      h.put(box(0.8, 0.07, 1, 0.03), C.orange, { y: 0.78, z: -0.98, rx: 0.85 });
      for (const s of [-0.34, 0.34]) h.put(box(0.07, 0.07, 1.8, 0.02), C.wood, { x: s, y: 0.28, z: -0.2, rx: -0.2, of: 'wood' });
    });
    for (let i = 0; i < 7; i++) { const a = -0.8 + i * 0.28; h.put(ball(0.24, 7), i % 2 ? C.leaf : C.leaf2, { x: Math.sin(a) * 2.5, z: Math.cos(a) * 2.5, y: 0.14, of: 'leaf' }); h.put(ball(0.1, 6), PETALS[i % 4], { x: Math.sin(a) * 2.55, z: Math.cos(a) * 2.55, y: 0.38 }); }
    // Small lamps on a string from the tree to the rail.
    for (let i = 0; i < 9; i++) { const t = i / 8; h.put(ball(0.1, 6), '#ffc27a', { x: -1.35 + t * 3.9, z: -1 + t * 2.2, y: 2.15 - 1.15 * t - Math.sin(t * PI) * 0.35, of: 'bulb', n: t, glow: 2.6 }); }
    h.put(can(0.02, 0.02, 1, 4), C.dark, { y: 1, x: 2.55, z: 1.2 });
    h.shine('#ffb866', 3, { y: 1.7, x: 0.3 });
  });
  h.at({ x: -4.2, z: 4.3, y: SLAB.high, ry: 0.5 }, () => thingsOutside[2](h, roll));
  h.at({ x: 4.4, z: -4.4, y: SLAB.high, ry: 2.3 }, () => thingsOutside[0](h, roll));
  facts.door = { x: x + Math.sin(PI / 4) * 5.3, z: z + Math.cos(PI / 4) * 5.3, turn: PI + PI / 4 };
}

/** A small round tree with fruit. */
export function tree(h: Heap, roll: () => number, s = 1, fruit: string = C.orange) {
  h.put(pot('trunk', [[0.42, 0], [0.26, 0.35], [0.19, 1.2], [0.26, 2.1]], 9), '#7a4a30', { s });
  for (const [a, l] of [[0.6, 0.9], [2.5, 1], [4.4, 0.8]]) h.put(can(0.07, 0.13, 1.2, 6), '#7a4a30', { x: Math.sin(a) * 0.4 * s, z: Math.cos(a) * 0.4 * s, y: 2.35 * s, rx: Math.cos(a) * 0.7, rz: -Math.sin(a) * 0.7, s: [s, s * l, s] });
  const crown: [number, number, number, number][] = [[0, 3.5, 0, 1.25], [1, 3, 0.35, 0.95], [-0.9, 3.05, 0.5, 0.95], [0.1, 3, -1, 0.95], [-0.35, 2.85, 1.05, 0.8], [0.65, 3.9, -0.3, 0.8], [-0.6, 3.95, -0.35, 0.75]];
  crown.forEach(([x, y, z, r], i) => h.put(ball(r, 11), [C.leaf, C.leaf2, C.leaf3][i % 3], { x: x * s, y: y * s, z: z * s, s: [s, s * 0.88, s], of: 'leaf', rough: 0.8 }));
  for (let i = 0; i < 15; i++) {
    const [x, y, z, r] = crown[i % crown.length];
    const a = roll() * 6.28;
    const u = roll() * 1.3 - 0.45;
    const c = Math.sqrt(Math.max(0, 1 - u * u));
    h.put(ball(0.17, 7), fruit, { x: (x + Math.sin(a) * c * r) * s, y: (y + u * r * 0.88) * s, z: (z + Math.cos(a) * c * r) * s, s, rough: 0.35 });
  }
}

// ---------- putting it together ----------

/** A moving part, glued into one piece. */
function part(p: Plan, h: Heap) {
  const m = h.mesh();
  p.facts.state.listen(m.geometry);
  p.moving.push(m);
  return m;
}
const KINDS: Record<string, (p: Plan) => void> = { home, iceWorks, greenhouse, solarField, radioMast, canteen, kiln, school, clinic, bathHouse, powerBank, henHouse, bellTower, shipHouse };
export const KIND_NAMES = Object.keys(KINDS);
/** The colour of the straps round a crate says what is inside. */
export const WRAP: Record<string, string> = { home: C.orange, iceWorks: '#8fd0e2', greenhouse: C.green, solarField: '#1f4583', radioMast: C.amber, canteen: C.gold, kiln: C.rust, school: C.teal, clinic: '#ffffff', bathHouse: C.pond, powerBank: '#a8d84a', henHouse: C.straw, bellTower: C.iron, shipHouse: C.orange };

export interface House extends Model { facts: Facts }
/** One building. "n" makes every home a different one, and "red" means baked on Mars. */
export function makeBuilding(id: string, n = 0, red = false): House {
  const h = new Heap();
  const glass = new Heap();
  const facts: Facts = { state: new State(), door: { x: 0, z: 6.6, turn: PI }, bodies: h.bodies, pools: [], puffs: [], least: 0, moving: [] };
  const p: Plan = { h, glass, red, n, roll: luck(n * 97 + 13), facts, moving: facts.moving, more: {} };
  (KINDS[id] ?? home)(p);
  const g = new THREE.Group() as unknown as House;
  // A wide soft light all round, and brighter patches before the windows and the door.
  for (const w of h.windows) {
    const d = 1.7 + w.y * 0.45;
    facts.pools.push({ x: w.x + w.dx * d, z: w.z + w.dz * d, r: 2.3 + w.power * 0.3, long: 1.25, turn: Math.atan2(w.dx, w.dz), color: '#ffbf6e', power: 0.28 + Math.min(1, w.power) * 0.3 });
  }
  if (!['kiln', 'greenhouse', 'powerBank', 'solarField', 'radioMast'].includes(id)) facts.pools.push({ x: 0, z: 0, r: 12.5, long: 1, turn: 0, color: '#ffb25c', power: 0.42 });
  if (id !== 'kiln') facts.pools.push({ x: facts.door.x, z: facts.door.z, r: 3.6, long: 1, turn: 0, color: '#ffc27a', power: 0.5 });
  const body = h.mesh(red ? 1 : 0, n + 1);
  facts.state.listen(body.geometry);
  g.add(body, ...p.moving);
  if (!glass.empty) {
    const m = alone(glass.done(red ? 1 : 0, n + 1), clearGlass);
    m.renderOrder = 3;
    g.add(m);
  }
  g.facts = facts;
  g.userData = { ...p.more, move: p.move };
  return g;
}

/** A tunnel between two buildings that stand side by side, half in the ground, so that one can jump over it. */
export function tunnelClay(red: boolean): THREE.BufferGeometry {
  const h = new Heap();
  const at: Part = { y: 0.22, rz: PI / 2 };
  // Only the upper half is ever seen.
  if (red) h.put(rows(upright(1.02, 1.02, 6.4), { n: 12, row: 0.8, long: 0.42, part: PI * 1.2, from: -PI * 0.1 }), C.brick, { ...at, x: 3.2, rx: 0, of: 'brick', rough: 0.85 });
  else h.put(new THREE.CylinderGeometry(1, 1, 6.4, 12, 1, true, -PI * 0.1, PI * 1.2), C.cream, { ...at, of: 'panel', uv: [5, 4], rough: 0.5 });
  for (const x of [-2.5, -0.9, 0.9, 2.5]) h.put(ring(1.02, 0.13, 22, 0.56), red ? C.cream : C.stone, { x, y: 0.22, ry: PI / 2, rx: 0 });
  for (const s of [-1, 1]) h.at({ y: 0.22, rx: s * 0.72 }, () => {
    h.put(can(0.4, 0.44, 0.2, 12), red ? C.teal : C.orange, { y: 1.0 });
    h.put(pane(0.34, 12), '#8fb4c6', { y: 1.11, rx: -PI / 2, of: 'window', n: 0.3, r: 1 });
  });
  return h.done(0);
}
