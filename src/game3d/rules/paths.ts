// The way on foot from one place to another, round the buildings and the tunnels between them.
import { CELL } from './land';
import { isBeside, middle, type Spot } from './town';

export interface Place { x: number; z: number }
/** Half of the side of a building, with room for a shoulder. */
export const SIDE = 6.3;
const TUNNEL = 1.7;
/** Half of the side of the net on which one looks for a way, in half squares. */
const WIDE = 11;

interface Block { x0: number; x1: number; z0: number; z1: number }
/** What stands in the way: one block for each building, and one for each tunnel. */
export function blocks(town: Spot[]): Block[] {
  const all: Block[] = town.map(s => { const { x, z } = middle(s); return { x0: x - SIDE, x1: x + SIDE, z0: z - SIDE, z1: z + SIDE }; });
  town.forEach((a, k) => town.slice(k + 1).forEach(b => {
    if (!isBeside(a, b)) return;
    const [p, q] = [middle(a), middle(b)];
    const [x, z] = [(p.x + q.x) / 2, (p.z + q.z) / 2];
    const [w, d] = p.z === q.z ? [CELL / 2 - SIDE, TUNNEL] : [TUNNEL, CELL / 2 - SIDE];
    all.push({ x0: x - w, x1: x + w, z0: z - d, z1: z + d });
  }));
  return all;
}
export const inside = (p: Place, b: Block) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1;
/** True if one can walk straight from a to b. */
export function clear(a: Place, b: Place, all: Block[]): boolean {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  for (const k of all) {
    let [t0, t1] = [0, 1];
    let miss = false;
    for (const [from, d, lo, hi] of [[a.x, dx, k.x0, k.x1], [a.z, dz, k.z0, k.z1]]) {
      if (Math.abs(d) < 1e-9) { if (from <= lo || from >= hi) { miss = true; break; } continue; }
      const [p, q] = [(lo - from) / d, (hi - from) / d];
      t0 = Math.max(t0, Math.min(p, q));
      t1 = Math.min(t1, Math.max(p, q));
    }
    if (!miss && t1 - t0 > 1e-6) return false;
  }
  return true;
}
/** The nearest place outside of whatever one stands in. */
export function outside(p: Place, all: Block[]): Place {
  for (let i = 0; i < 4; i++) {
    const b = all.find(k => inside(p, k));
    if (!b) return p;
    const ways: [number, Place][] = [[p.x - b.x0, { x: b.x0, z: p.z }], [b.x1 - p.x, { x: b.x1, z: p.z }], [p.z - b.z0, { x: p.x, z: b.z0 }], [b.z1 - p.z, { x: p.x, z: b.z1 }]];
    ways.sort((a, c) => a[0] - c[0]);
    // Not into the house next door.
    p = (ways.find(w => !all.some(k => k !== b && inside(w[1], k))) ?? ways[0])[1];
  }
  return p;
}

/** All the corners where one turns. The last one is the goal. */
export function findPath(from: Place, to: Place, town: Spot[]): Place[] {
  const all = blocks(town);
  const [a, b] = [outside(from, all), outside(to, all)];
  const ends = b === to ? [to] : [b, to];
  const begins = a === from ? [] : [a];
  if (clear(a, b, all)) return [...begins, ...ends];
  const H = CELL / 2;
  const nodes: Place[] = [];
  for (let i = -WIDE; i <= WIDE; i++) for (let j = -WIDE; j <= WIDE; j++) {
    const p = { x: i * H, z: j * H };
    if (!all.some(k => inside(p, k))) nodes.push(p);
  }
  nodes.push(b);
  const goal = nodes.length - 1;
  const far = nodes.map(n => Math.hypot(n.x - b.x, n.z - b.z));
  const cost = nodes.map(() => Infinity);
  const before = nodes.map(() => -1);
  const done = nodes.map(() => false);
  // From far outside one may reach any free place at the edge, so the first step is as long as it has to be.
  nodes.forEach((n, i) => { if (clear(a, n, all)) cost[i] = Math.hypot(n.x - a.x, n.z - a.z); });
  for (;;) {
    let best = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < Infinity && (best < 0 || cost[i] + far[i] < cost[best] + far[best])) best = i;
    if (best < 0) return [...begins, ...ends];
    if (best === goal) break;
    done[best] = true;
    const n = nodes[best];
    for (let i = 0; i < nodes.length; i++) {
      if (done[i]) continue;
      const d = Math.hypot(nodes[i].x - n.x, nodes[i].z - n.z);
      if (d > H * 1.5 && i !== goal) continue;
      if (cost[best] + d >= cost[i] || !clear(n, nodes[i], all)) continue;
      cost[i] = cost[best] + d;
      before[i] = best;
    }
  }
  const way: Place[] = [];
  for (let i = goal; i >= 0; i = before[i]) way.unshift(nodes[i]);
  // Nobody walks in zigzag if they can see the next corner.
  const out: Place[] = [...begins];
  let at = a;
  for (let i = 0; i < way.length - 1; i++) if (!clear(at, way[i + 1], all)) { out.push(way[i]); at = way[i]; }
  return [...out, ...ends];
}
