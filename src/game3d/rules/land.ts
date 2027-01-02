// The land: a flat place for a town inside an old crater, high ground, ice, a landing place, and a canyon that
// leads far out to where somebody is waiting. Everything that stands, lands or drives asks here how high the ground is.
import { clamp, hills, luck, mix, noise, smooth } from './noise';

/** The land reaches this far in each direction, and is measured every STEP. */
export const HALF = 450;
export const STEP = 2;
const N = (HALF * 2) / STEP;

/** One square of the town. */
export const CELL = 14;
export const PAD = { x: -92, z: 34, r: 24 };
/** From one square's middle to another's: x from and to, z from and to. */
export const ICE = { x0: -49, x1: -21, z0: -35, z1: -7 };
export const HIGH = { x0: 21, x1: 49, z0: -49, z1: -21, up: 5 };
/** The way through the canyon, from the town to the end. */
export const CANYON: [number, number][] = [[58, 16], [92, 24], [128, 8], [166, 26], [206, 12], [236, -30], [214, -84], [238, -136], [290, -152], [334, -122], [372, -158]];
export const END = { x: 372, z: -158, r: 27 };

export interface Boulder { x: number; z: number; r: number; turn: number }
export interface Land {
  /** how high the ground is, exactly as it is drawn */
  at(x: number, z: number): number;
  /** which way is up there */
  up(x: number, z: number): [number, number, number];
  /** heights at every measured point, row by row */
  heights: Float32Array;
  across: number;
  /** rocks that are too big to drive over */
  boulders: Boulder[];
  /** also beyond the edge of what was measured, for mountains far away */
  far(x: number, z: number): number;
}

/** How far a place is from the middle of the canyon, and how much of the way lies behind it (0 to 1). */
export function alongCanyon(x: number, z: number): { off: number; way: number } {
  let off = Infinity;
  let way = 0;
  const parts = CANYON.length - 1;
  for (let i = 0; i < parts; i++) {
    const [ax, az] = CANYON[i];
    const [bx, bz] = CANYON[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const ex = x - ax - dx * t;
    const ez = z - az - dz * t;
    const d = Math.sqrt(ex * ex + ez * ez);
    if (d < off) {
      off = d;
      way = (i + t) / parts;
    }
  }
  return { off, way };
}
/** A place in the middle of the canyon. */
export function inCanyon(way: number): [number, number] {
  const k = clamp(way) * (CANYON.length - 1);
  const i = Math.min(CANYON.length - 2, Math.floor(k));
  return [mix(CANYON[i][0], CANYON[i + 1][0], k - i), mix(CANYON[i][1], CANYON[i + 1][1], k - i)];
}

const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** 1 inside the rectangle, 0 when further than "soft" outside. */
const inside = (x: number, z: number, b: { x0: number; x1: number; z0: number; z1: number }, soft: number) =>
  1 - smooth(0, soft, length(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)));

function shape(x: number, z: number, seed: number): number {
  const r = length(x, z);
  const dunes = (hills(x / 74, z / 74, seed, 4) - 0.5) * 13;
  // The edge of an old crater, worn down in places.
  const turn = hills(x / 90 + 40, z / 90, seed + 5, 2);
  const rim = smooth(118, 168, r) * (1 - smooth(178, 262, r)) * (10 + 26 * turn);
  const { off, way } = alongCanyon(x, z);
  // Table mountains, and real mountains behind them.
  const mesa = smooth(0.53, 0.6, hills(x / 120 + 9, z / 120 + 3, seed + 31, 3)) * 36 * smooth(190, 270, r) * mix(0.35, 1, smooth(30, 90, off));
  const back = smooth(330, 620, r) * (30 + 120 * Math.abs(hills(x / 210, z / 210, seed + 77, 4) - 0.5) * 2.4);
  let h = 3 + dunes + rim + mesa + back;
  // Flat ground for the town and for ships.
  const flat = Math.max(1 - smooth(68, 104, r), 1 - smooth(PAD.r, PAD.r + 30, length(x - PAD.x, z - PAD.z)));
  h = mix(h, 0, flat);
  h = mix(h, HIGH.up, inside(x, z, HIGH, 7));
  h -= inside(x, z, ICE, 6) * 0.5;
  // The canyon. Its walls climb in steps, one for every layer of rock.
  const wide = 12 + 7 * noise(way * 23, 3, seed + 3);
  const floor = -17 * smooth(0.02, 0.2, way) - 4 * way + (hills(x / 21, z / 21, seed + 9, 3) - 0.5) * 4.6 * smooth(0.02, 0.1, way);
  const t = smooth(wide, wide + 13, off);
  const steps = t * 3;
  const step = Math.floor(steps);
  const wall = mix(t, (step + smooth(0.3, 0.8, steps - step)) / 3, 0.75);
  const begins = smooth(0, 0.04, way) * (way > 0 ? 1 : 0);
  const cut = mix(floor, Math.max(h, floor), wall);
  h = mix(h, off < wide + 13 ? cut : h, way > 0 ? Math.max(begins, 0) : 0);
  // A wide round place at the end.
  const e = length(x - END.x, z - END.z);
  return mix(floor - 0.5, h, smooth(END.r, END.r + 15, e));
}

export function makeLand(seed = 2044): Land {
  const across = N + 1;
  const heights = new Float32Array(across * across);
  for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) heights[j * across + i] = shape(i * STEP - HALF, j * STEP - HALF, seed);
  // Walls that are too sharp for the grid look like a comb. Two soft passes outside the town take that away.
  for (let pass = 0; pass < 2; pass++) {
    const old = heights.slice();
    for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) {
      const x = i * STEP - HALF;
      const z = j * STEP - HALF;
      if (x * x + z * z < 62 * 62) continue;
      const k = j * across + i;
      heights[k] = old[k] * 0.4 + (old[k - 1] + old[k + 1] + old[k - across] + old[k + across]) * 0.15;
    }
  }
  const at = (x: number, z: number): number => {
    const u = clamp((x + HALF) / STEP, 0, N - 0.001);
    const v = clamp((z + HALF) / STEP, 0, N - 0.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fx = u - i;
    const fz = v - j;
    const a = heights[j * across + i];
    const b = heights[j * across + i + 1];
    const c = heights[(j + 1) * across + i];
    const d = heights[(j + 1) * across + i + 1];
    // Each square is drawn as two triangles, and this is the one that the place lies in.
    return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  };
  const up = (x: number, z: number): [number, number, number] => {
    const dx = (at(x + 1.2, z) - at(x - 1.2, z)) / 2.4;
    const dz = (at(x, z + 1.2) - at(x, z - 1.2)) / 2.4;
    const l = Math.sqrt(dx * dx + dz * dz + 1);
    return [-dx / l, 1 / l, -dz / l];
  };
  const roll = luck(seed + 1);
  const boulders: Boulder[] = [];
  for (let i = 0; i < 2600 && boulders.length < 230; i++) {
    const x = (roll() * 2 - 1) * (HALF - 30);
    const z = (roll() * 2 - 1) * (HALF - 30);
    const r = 1.1 + roll() * roll() * 3.4;
    const { off } = alongCanyon(x, z);
    // The town, the landing place, the middle of the canyon and steep walls stay free.
    if (length(x, z) < 92 || length(x - PAD.x, z - PAD.z) < 48 || off < 7.5 + r || length(x - END.x, z - END.z) < 20 || up(x, z)[1] < 0.86) continue;
    boulders.push({ x, z, r, turn: roll() * 6.28 });
  }
  return { at, up, heights, across, boulders, far: (x, z) => shape(x, z, seed) };
}
