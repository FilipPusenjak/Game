// Where everything is in the canyon: the edge with the winch, the wall, the gully, the floor, and the ice under it.
import { Carved, type Carving, type Way } from '../carve';
import data from '../data/deep.json';
import { noise, smooth } from '../noise';
import type { Solid } from './land';

/** The edge of the wall. The rope comes over it here, and the rover hangs on it. */
export const EDGE = { x: 2150, z: -1985, h: -4 };
/** Half as wide as the floor of the gully is, from place to place: wide in the bends, narrow between them. */
const wide = (i: number) => 14.5 + 3.5 * Math.sin(i * 0.31) + (i < 4 ? 4 : 0) + (i > 118 ? (i - 118) * 1.6 : 0);
export const GULLY: Way = { pts: data.gully.map((p, i) => [p[0], p[1], p[2], wide(i)]) };
/** An old river bed leads from there along the foot of the wall, first through a narrow gap, to the ice. */
export const BED: Way = { pts: [[2192, -4490, -2122, 24], [2120, -4508, -2108, 20], [2020, -4492, -2094, 15], [1910, -4508, -2084, 14], [1800, -4478, -2077, 15], [1690, -4430, -2072, 21], [1560, -4418, -2068, 26], [1420, -4386, -2068, 27], [1280, -4366, -2077, 26], [1140, -4388, -2090, 25], [1010, -4362, -2093, 22], [900, -4318, -2088, 18], [810, -4312, -2094, 17], [720, -4282, -2118, 20], [636, -4262, -2140, 26], [560, -4262, -2148, 28]] };
export const CARVING: Carving = {
  ways: [GULLY, BED],
  walls: [
    { x: EDGE.x, z: EDGE.z, way: -1, half: 62, fades: 90, line: [[-46, 3], [-6, -1], [0, -4], [5, -11], [28, -103], [43, -108], [72, -232], [84, -243], [122, -408], [139, -414], [172, -532], [190, -545], [212, -549], [243, -553], [300, -566]] },
    { x: 640, z: -4082, way: 1, half: 190, fades: 190, line: [[-60, -2139], [0, -2130], [5, -2120], [32, -2034], [41, -2024], [66, -1972], [90, -1960], [170, -1950], [330, -1830]] },
  ],
};
/** The foot of the wall, where the gully begins. */
export const SHELF = { x: 2150, z: -2205, h: -548 };
/** The end of the rope, on the floor. */
export const END = { x: 2193, z: -4497 };
/** Where the ice comes closest to the surface, under the wall that never sees the sun. */
export const ICE = { x: 636, z: -4262 };
export const carved = new Carved(CARVING);

/** How deep the ice lies under a place, in metres. It comes up towards one point, but not evenly. */
export function iceAt(x: number, z: number) {
  const d = Math.hypot(x - ICE.x, z - ICE.z);
  return 5.2 + 24 * smooth(0, 190, d) + (noise(x / 27, z / 27) * 3.4 + noise(x / 11, z / 11) * 1.1) * smooth(4, 60, d);
}
/** Where stones would be in the way. */
export function freeOf(x: number, z: number, size: number) {
  if (Math.abs(x - EDGE.x) < 120 && z < EDGE.z + 42 && z > EDGE.z - 250) return size < (z > EDGE.z + 4 ? 0.25 : 0);
  const n = carved.near(x, z);
  if (n && n.d < n.w + size + 3) return size < (n.way ? 0.62 : 0.32);
  if (Math.hypot(x - ICE.x, z - ICE.z) < 12 + size) return size < 0.3;
  return Math.hypot(x - END.x, z - END.z) > 9 + size;
}
/** How far down the gully its rocks lie, how far from its middle, and how large they are. */
const ROCKS: [number, number, number][] = [
  [235, 0.15, 2.4], [395, -0.6, 2.6], [560, 0.5, 3.0], [700, -0.35, 2.8], [860, 0.6, 2.4], [985, -0.1, 3.2], [1130, 0.55, 2.6], [1250, -0.5, 2.5], [1395, 0.2, 3.0],
  [1540, -0.6, 2.6], [1690, 0.45, 2.8], [1840, -0.15, 3.1], [1985, 0.6, 2.5], [2120, -0.5, 2.7], [2290, 0.3, 2.9], [2440, -0.55, 2.6], [2590, 0.1, 3.0], [2760, -0.45, 2.6], [2900, 0.5, 2.8],
];
/** A place in the gully: so far along it, and so far from its middle as a part of its width. */
export function along(s: number, off = 0, way = 0) {
  const p = lines[way];
  let i = Math.min(p.length - 2, Math.max(0, lineAt(s, way)));
  while (i > 0 && p[i][4] > s) i--;
  while (i < p.length - 2 && p[i + 1][4] < s) i++;
  const [a, b] = [p[i], p[i + 1]];
  const t = Math.min(1, Math.max(0, (s - a[4]) / (b[4] - a[4] || 1)));
  const turn = Math.atan2(b[0] - a[0], b[1] - a[1]);
  const w = (a[3] + (b[3] - a[3]) * t) * off;
  return { x: a[0] + (b[0] - a[0]) * t + Math.cos(turn) * w, z: a[1] + (b[1] - a[1]) * t - Math.sin(turn) * w, h: a[2] + (b[2] - a[2]) * t, turn };
}
const lines = [0, 1].map(way => carved.middle(way).map(b => [b.x, b.z, b.h, b.w, b.s]));
const lineAt = (s: number, way: number) => Math.floor((s / carved.long[way]) * (lines[way].length - 1));
export const BOULDERS: Solid[] = ROCKS.map(([s, off, r]) => { const q = along(s, off); return { x: q.x, z: q.z, r, high: r * 1.1, name: 'rock' }; });
/** Where the rocks of the gully lie, along it and in metres from its middle. */
const LANES = ROCKS.map(([s, off, r], i) => { const q = along(s); const b = BOULDERS[i]; return { s, r, side: (b.x - q.x) * Math.cos(q.turn) - (b.z - q.z) * Math.sin(q.turn), off }; });
/** The best line through the gully from here: a place to steer for. */
export function lineFor(x: number, z: number, speed: number) {
  const n = carved.near(x, z);
  const s = n?.s ?? 0;
  const look = 15 + Math.abs(speed) * 1.25;
  let side = 0;
  for (const b of LANES) {
    const far = b.s - s;
    if (far < -3 || far > look + 62) continue;
    const room = b.r + 6.6;
    if (Math.abs(side - b.side) < room) side = b.side + (b.side > 0 ? -1 : 1) * room;
  }
  const g = along(Math.min(carved.long[0], s + look));
  const h = along(Math.min(carved.long[0], s + look * 2.4));
  return { s, x: g.x + Math.cos(g.turn) * side, z: g.z - Math.sin(g.turn) * side, turn: h.turn };
}
/** The same for the river bed. "back" is home, from the ice to the rope. */
export function bedFor(x: number, z: number, speed: number, back: boolean) {
  const n = carved.near(x, z);
  const s = n?.way === 1 ? n.s : far1(x, z) ;
  const q = along(Math.min(carved.long[1], Math.max(0, s + (back ? -1 : 1) * (20 + Math.abs(speed) * 1.1))), 0, 1);
  return { s, x: q.x, z: q.z };
}
/** From farther away: the nearest place in its middle. */
function far1(x: number, z: number) { let [best, d] = [0, 1e12]; for (const p of lines[1]) { const q = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (q < d) { d = q; best = p[4]; } } return best; }
