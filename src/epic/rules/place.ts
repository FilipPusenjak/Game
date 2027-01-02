// Where everything is on the first night.
import type { Solid } from './land';

/** Where the ship is meant to come down. */
export const PAD = { x: 200, z: -500 };
/** The torn lower half of the Amity lies on its side. "turn" is where its torn end points. */
export const TAIL = { x: 1900, z: -1680, turn: -2.35, from: 7, to: 35.5 };
/** Its nose, at the edge of the canyon. */
export const NOSE = { x: 640, z: -1735, turn: 0.75, from: 40, to: 55 };
const on = (p: { x: number; z: number; turn: number }, d: number, side = 0) => ({ x: p.x + Math.sin(p.turn) * d + Math.cos(p.turn) * side, z: p.z + Math.cos(p.turn) * d - Math.sin(p.turn) * side });
/** The reactor stands in front of the torn end, where the crash has thrown it. */
export const CORE = { ...on(TAIL, 43, 1.5), turn: TAIL.turn + 0.5 };
/** What still holds it: three bands, and somebody has to stand beside each one. */
export const BANDS = [[1.5, 0.4], [-1.5, 0.3], [0.1, -2.1]].map(([a, b]) => ({ x: CORE.x + Math.cos(CORE.turn) * a + Math.sin(CORE.turn) * b, z: CORE.z - Math.sin(CORE.turn) * a + Math.cos(CORE.turn) * b }));
/** Somebody sits against the wall of the nose. */
export const PARK = { ...on(NOSE, 43, 7.4), turn: NOSE.turn + Math.PI / 2 };

/** What has fallen out of it. */
export const CRATES = [[TAIL, 51, -9, 1], [TAIL, 46, 12, 2], [TAIL, 58, 7, 3], [TAIL, 30, 13, 4], [TAIL, 41, -14, 5], [NOSE, 60, 9, 6], [NOSE, 36, -9, 7]].map(([p, d, side, seed]) => ({ ...on(p as typeof TAIL, d as number, side as number), turn: (seed as number) * 1.7, seed: seed as number }));

/** The things of a landed ship that stand in the way, and where its rover, its ring for the reactor and its plug are. */
export function camp(s: { x: number; z: number }) {
  const solids: Solid[] = [{ x: s.x, z: s.z, r: 5.6, name: 'ship' }];
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI * 2; solids.push({ x: s.x + Math.sin(a) * 11.6, z: s.z + Math.cos(a) * 11.6, r: 1.5, high: 1, name: 'foot' }); }
  for (const p of PIECES) if (Math.hypot(p.x - s.x, p.z - s.z) > 50) solids.push({ x: p.x, z: p.z, r: p.r * 0.7, name: 'piece' });
  return { solids, start: { x: s.x + 8, z: s.z + 17, turn: 0.9 }, rover: { x: s.x + 24, z: s.z + 21, turn: 1.9 }, ring: { x: s.x + 27, z: s.z + 2, r: 9 }, plug: { x: s.x + 13.6, z: s.z + 2.5 } };
}
export const WRECKS: Solid[] = [...[TAIL, NOSE].map((p, i) => { const [a, b] = [on(p, p.from + 5), on(p, p.to - (i ? 4 : 5))]; return { x: a.x, z: a.z, x2: b.x, z2: b.z, r: i ? 4.9 : 5.8, name: i ? 'nose' : 'tail' }; }), ...CRATES.map(c => ({ x: c.x, z: c.z, r: 1.15, high: 1.4, name: 'crate' }))];
/** Pieces of the other ship that still glow. They lie between the camp and the wreck, and show the way. */
export const PIECES = [[0.09, 46, 1.2], [0.17, -58, 2.1], [0.27, 34, 1.5], [0.36, -42, 2.6], [0.45, 70, 1.3], [0.53, -24, 1.9], [0.62, 47, 2.4], [0.7, -61, 1.4], [0.78, 28, 1.8], [0.86, -38, 2.8], [0.93, 40, 2.2]].map(([t, side, r]) => { const [dx, dz] = [TAIL.x - PAD.x, TAIL.z - PAD.z]; const d = Math.hypot(dx, dz); return { x: PAD.x + dx * t - (dz / d) * side, z: PAD.z + dz * t + (dx / d) * side, r }; });
/** Where stones would be in the way. */
export const LEVEL = [{ ...PAD, r: 24 }, { ...on(TAIL, 24), r: 30 }, { ...on(NOSE, 47), r: 16 }];
/** Nobody wants a rock inside a wreck. */
export function freeOf(ship: { x: number; z: number }) {
  const c = camp(ship);
  const no: [number, number, number][] = [[ship.x, ship.z, 15], [c.rover.x, c.rover.z, 6], [c.ring.x, c.ring.z, 8], [CORE.x, CORE.z, 9], [PARK.x, PARK.z, 3]];
  for (const [p, r] of [[TAIL, 8], [NOSE, 7]] as const) for (let d = p.from; d < p.to + 3; d += 4) { const q = on(p, d); no.push([q.x, q.z, r]); }
  return (x: number, z: number, size: number) => no.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + size) && (size < 1 || Math.hypot(x - ship.x, z - ship.z) > 60);
}
