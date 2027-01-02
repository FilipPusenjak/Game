// On foot, in a suit that is as heavy as its wearer, where everything weighs a third.
import { clamp } from '../noise';
import { outOf, slopeAt, type Land } from './land';

export interface Foot {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** where the body looks, 0 is towards +z */
  turn: number;
  ground: boolean;
  /** how far the legs have gone, in steps */
  steps: number;
  /** how hard it has just come down */
  lands: number;
}
export const LEGS = { walk: 2.3, run: 5.4, slow: 1.5, jump: 3.2, falls: 3.71, r: 0.36 };
export const newFoot = (x: number, z: number, turn: number, l: Land): Foot => ({ x, y: l.at(x, z), z, vx: 0, vy: 0, vz: 0, turn, ground: true, steps: 0, lands: 0 });
/** How long one step is. On Mars one does not run as on Earth: everything weighs a third, so the steps get long and slow, and between them one flies. */
export const stride = (v: number) => 0.6 + v * 0.17 + Math.max(0, v - 2.3) * 0.2;
/** "x" and "z" say where one wants to go, in the world, at most 1 long. */
export interface Go { x: number; z: number; run: boolean; jump: boolean; /** carries something heavy */ load?: boolean }
export function walk(f: Foot, g: Go, l: Land, dt: number): Foot {
  const n: Foot = { ...f, lands: 0 };
  const long = Math.min(1, Math.hypot(g.x, g.z));
  const top = g.load ? LEGS.slow * (g.run ? 1.5 : 1) : g.run ? LEGS.run : LEGS.walk;
  const [gx, gz] = slopeAt(l, f.x, f.z, 0.5);
  const up = long > 0.01 ? (g.x * gx + g.z * gz) / long : 0;
  // Uphill is slow, and a wall is a wall.
  const k = clamp(1 - Math.max(0, up) * 0.9, 0, 1) * (up > 1.15 ? 0 : 1);
  const [wx, wz] = [g.x * top * k, g.z * top * k];
  const hold = f.ground ? (long > 0.01 ? 6.5 : 9) : 0.7;
  n.vx += (wx - f.vx) * Math.min(1, hold * dt);
  n.vz += (wz - f.vz) * Math.min(1, hold * dt);
  const steep = Math.hypot(gx, gz);
  if (f.ground && steep > 1.1) { n.vx -= (gx / steep) * 6 * dt * 2; n.vz -= (gz / steep) * 6 * dt * 2; }
  if (f.ground && g.jump && !g.load) { n.vy = LEGS.jump; n.ground = false; }
  n.x = f.x + n.vx * dt;
  n.z = f.z + n.vz * dt;
  const push = (ex: number, ez: number, room: number) => { n.x += ex * room; n.z += ez * room; const into = -(n.vx * ex + n.vz * ez); if (into > 0) { n.vx += ex * into; n.vz += ez * into; } };
  for (const b of l.stones(n.x, n.z, 9)) {
    const r = b.size * 0.8 + LEGS.r;
    const [ex, ez] = [n.x - b.x, n.z - b.z];
    const d = Math.sqrt(ex * ex + ez * ez) || 0.01;
    if (d < r && f.y < b.y + b.high * 0.75 && b.size > 0.35) push(ex / d, ez / d, r - d);
  }
  for (const s of l.solids) { const [ex, ez, off] = outOf(s, n.x, n.z); if (off < LEGS.r && (s.high === undefined || f.y < s.high)) push(ex, ez, LEGS.r - off); }
  const h = l.at(n.x, n.z);
  if (n.ground) { const drop = f.y - h; if (drop > 0.35) { n.ground = false; n.vy = Math.min(0, n.vy); } else { n.y = h; n.vy = 0; } }
  if (!n.ground) {
    n.vy -= LEGS.falls * dt;
    n.y = f.y + n.vy * dt;
    if (n.y <= h) { n.lands = clamp(-n.vy / 6); n.y = h; n.vy = 0; n.ground = true; }
  }
  const v = Math.hypot(n.vx, n.vz);
  if (v > 0.25 && long > 0.01) { const want = Math.atan2(g.x, g.z) - f.turn; n.turn += Math.atan2(Math.sin(want), Math.cos(want)) * Math.min(1, dt * 8); }
  if (n.ground) n.steps += (v * dt) / stride(v);
  return n;
}
/** Is something big between here and there? Then this is the next place on the shortest way round everything, found on squares of 70 centimetres. */
function detour(f: { x: number; z: number }, to: { x: number; z: number }, l: Land): { x: number; z: number } {
  const big = l.solids.filter(q => Math.hypot(q.x - f.x, q.z - f.z) < 70 && outOf(q, to.x, to.z)[2] > LEGS.r);
  const open = (x: number, z: number, room = LEGS.r + 0.12) => big.every(q => outOf(q, x, z)[2] > room);
  const clear = (x: number, z: number, room?: number) => { const n = Math.ceil(Math.hypot(x - f.x, z - f.z) / 0.4); for (let i = 1; i <= n; i++) if (!open(f.x + ((x - f.x) * i) / n, f.z + ((z - f.z) * i) / n, room)) return false; return true; };
  if (!big.length || clear(to.x, to.z)) return to;
  const [c, more] = [0.7, 7];
  const [x0, z0] = [Math.min(f.x, to.x) - more, Math.min(f.z, to.z) - more];
  const [w, h] = [Math.min(160, Math.ceil((Math.max(f.x, to.x) + more - x0) / c)), Math.min(160, Math.ceil((Math.max(f.z, to.z) + more - z0) / c))];
  const cell = (q: { x: number; z: number }) => Math.min(h - 1, Math.floor((q.z - z0) / c)) * w + Math.min(w - 1, Math.floor((q.x - x0) / c));
  const mid = (i: number) => ({ x: x0 + ((i % w) + 0.5) * c, z: z0 + (Math.floor(i / w) + 0.5) * c });
  const way = new Int32Array(w * h).fill(-2);
  const [start, end] = [cell(f), cell(to)];
  way[end] = -1;
  let edge = [end];
  while (edge.length && way[start] === -2) {
    const next: number[] = [];
    for (const i of edge) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [x, z] = [(i % w) + a, Math.floor(i / w) + b];
      const j = z * w + x;
      if (x < 0 || z < 0 || x >= w || z >= h || way[j] !== -2) continue;
      const m = mid(j);
      if (j !== start && !open(m.x, m.z)) { way[j] = -3; continue; }
      way[j] = i; next.push(j);
    }
    edge = next;
  }
  if (way[start] < 0) return to;
  // As far along this way as one can walk in a straight line.
  let best = mid(way[start]);
  for (let i = way[start], k = 0; i >= 0 && k < 40; i = way[i], k++) { const m = mid(i); if (!clear(m.x, m.z, LEGS.r + 0.02)) break; best = m; }
  return best;
}
/** Walks to a place. */
export function steps(f: Foot, goal: { x: number; z: number }, l: Land, run = true): Go {
  const to = detour(f, goal, l);
  let [dx, dz] = [to.x - f.x, to.z - f.z];
  const d = Math.hypot(dx, dz) || 1;
  if (d < 0.25) return { x: 0, z: 0, run, jump: false };
  dx /= d; dz /= d;
  const [ax, az] = [dx, dz];
  // Away from what is in the way, and along it on the better side.
  const avoid = (ex: number, ez: number, off: number) => { const k = clamp((1.2 - off) / 1.2); if (k <= 0) return; const s = -ez * ax + ex * az < 0 ? -1 : 1; dx += (ex * 0.5 - ez * s * 1.1) * k; dz += (ez * 0.5 + ex * s * 1.1) * k; };
  for (const b of l.stones(f.x, f.z, 5)) { if (b.size < 0.35) continue; const [ex, ez] = [f.x - b.x, f.z - b.z]; const q = Math.hypot(ex, ez) || 0.1; if (Math.hypot(to.x - b.x, to.z - b.z) > b.size + 0.8) avoid(ex / q, ez / q, q - b.size * 0.8); }
  for (const s of l.solids) { const [ex, ez, off] = outOf(s, f.x, f.z); if (off < 2 && d > 1.2) avoid(ex, ez, off + 0.5); }
  const q = Math.hypot(dx, dz) || 1;
  const slow = clamp(d / 1.2, 0.25, 1);
  return { x: (dx / q) * slow, z: (dz / q) * slow, run: run && d > 2, jump: false };
}
