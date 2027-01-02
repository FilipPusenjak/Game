// A rover on a rope, on a wall five hundred metres high. The winch lets it down or pulls it up, the wheels roll on the rock,
// and a push with the springs throws it off the wall for a few long seconds.
import { clamp } from '../noise';
import { EDGE } from './deep';
import type { Solid } from './land';

export interface Hang {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** how much rope is out, and how fast more of it comes */
  line: number; feed: number;
  /** the wheels are on the rock */
  on: boolean;
  /** seconds since it left the wall */
  air: number;
  /** it has been kicked off the wall. Without that it rolls over every edge, and never flies by itself */
  leaps: boolean;
  /** how hard it has just hit something, in metres a second */
  hit: number;
  /** how hard the rope pulls. 1 is the weight of the empty rover */
  load: number;
  /** the way out of the wall */
  nx: number; ny: number; nz: number;
  /** how far it is turned to one side, for the picture */
  lean: number;
  rest: number;
}
export interface Ropes { /** 1 is down, -1 is up */ down: number; side: number; kick: boolean }
export const HANG = { down: 8.5, leap: 12.5, up: 6.2, falls: 3.71, room: 1.15, kick: 4.4, side: 3.4, hurts: 4.6, wide: 2.1, holds: 5.5 };
export type High = (x: number, z: number) => number;
/** Where the rope comes over the edge. */
export const ANCHOR = { x: EDGE.x, y: EDGE.h + 2.4, z: EDGE.z + 3 };

/** The way out of the wall at a place. */
function out(h: High, x: number, z: number): [number, number, number] {
  const e = 1.6;
  const [gx, gz] = [(h(x + e, z) - h(x - e, z)) / (2 * e), (h(x, z + e) - h(x, z - e)) / (2 * e)];
  const k = 1 / Math.sqrt(gx * gx + gz * gz + 1);
  return [-gx * k, k, -gz * k];
}
export function newHang(h: High, x: number, z: number): Hang {
  const [nx, ny, nz] = out(h, x, z);
  const p = { x: x + nx * HANG.room, y: h(x, z) + ny * HANG.room, z: z + nz * HANG.room };
  return { ...p, vx: 0, vy: 0, vz: 0, line: Math.hypot(p.x - ANCHOR.x, p.y - ANCHOR.y, p.z - ANCHOR.z), feed: 0, on: true, air: 0, leaps: false, hit: 0, load: 0, nx, ny, nz, lean: 0, rest: 0 };
}
/** "full" is how many tanks are full: a heavy rover swings slower and pulls harder. */
export function hang(s: Hang, m: Ropes, h: High, solids: Solid[], dt: number, full = 0): Hang {
  const n: Hang = { ...s, hit: 0, rest: Math.max(0, s.rest - dt) };
  const mass = 1 + 0.32 * full;
  const want = m.down > 0 ? (s.leaps ? HANG.leap : HANG.down) : m.down < 0 ? -HANG.up / (1 + 0.1 * full) : 0;
  n.feed += clamp(want - s.feed, -11 * dt, 9 * dt);
  n.vy -= HANG.falls * dt;
  let push = 0;
  if (s.on) {
    // The wheels roll up and down, and hardly sideways.
    n.vx -= n.vx * Math.min(1, (m.side ? 0.9 : 2.2) * dt);
    n.vx += m.side * HANG.side * dt;
    // Downhill along the wall, and away from it on a ledge.
    if (m.down > 0) { const k = 2.6 * s.ny; n.vz -= k * s.ny * dt; n.vy -= k * Math.abs(s.nz) * dt; }
    if (m.down < 0) { push = 1.1; n.vz += push * s.ny * dt; n.vy += push * Math.abs(s.nz) * dt; }
    if (m.kick && n.rest <= 0) { n.vx += s.nx * HANG.kick * 0.5; n.vy += s.ny * HANG.kick + 0.3; n.vz += s.nz * HANG.kick; n.on = false; n.air = 0; n.leaps = true; n.rest = 1.1; }
  } else n.vx += m.side * HANG.side * 0.4 * dt;
  n.lean += (m.side * 0.45 - n.lean) * Math.min(1, dt * 4);
  n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt;
  // ------------------------------------------------ the rope
  const [rx, ry, rz] = [n.x - ANCHOR.x, n.y - ANCHOR.y, n.z - ANCHOR.z];
  const d = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
  // Nobody lets out more rope than is needed.
  n.line = Math.min(s.line + n.feed * dt, d + 1.2);
  let pull = 0;
  if (d > n.line) {
    const [ux, uy, uz] = [rx / d, ry / d, rz / d];
    const more = d - n.line;
    n.x -= ux * more; n.y -= uy * more; n.z -= uz * more;
    const away = n.vx * ux + n.vy * uy + n.vz * uz - n.feed;
    if (away > 0) { pull = away / dt; n.vx -= ux * away; n.vy -= uy * away; n.vz -= uz * away; }
  }
  n.load += ((pull * mass) / HANG.falls - n.load) * Math.min(1, dt * 7);
  // ------------------------------------------------ the wall, and what sticks out of it
  const meets = (ex: number, ey: number, ez: number) => {
    const into = -(n.vx * ex + n.vy * ey + n.vz * ez);
    if (into <= 0) return;
    n.hit = Math.max(n.hit, into);
    n.vx += ex * into * 1.08; n.vy += ey * into * 1.08; n.vz += ez * into * 1.08;
  };
  const [nx, ny, nz] = out(h, n.x, n.z);
  const k = Math.min(1, dt * 9);
  n.nx += (nx - n.nx) * k; n.ny += (ny - n.ny) * k; n.nz += (nz - n.nz) * k;
  let off = (n.y - h(n.x, n.z)) * ny;
  n.on = false;
  // Over an edge the rope lays it back onto the wall, so that the wheels stay on the rock.
  if (!n.leaps && m.down >= 0 && full < 0.1 && off > HANG.room) {
    const q = Math.min(off - HANG.room, HANG.holds * dt);
    n.x -= nx * q; n.y -= ny * q; n.z -= nz * q; off -= q;
    const away = n.vx * nx + n.vy * ny + n.vz * nz;
    if (away > 0) { const k2 = away * Math.min(1, dt * 12); n.vx -= nx * k2; n.vy -= ny * k2; n.vz -= nz * k2; }
  }
  if (off < HANG.room) { const q = HANG.room - off; n.x += nx * q; n.y += ny * q; n.z += nz * q; meets(nx, ny, nz); n.on = true; }
  else if (s.on && off < HANG.room + 0.6) n.on = true;
  for (const b of solids) {
    const y = b.high ?? 0;
    const [ex, ey, ez] = [n.x - b.x, n.y - y, n.z - b.z];
    const far = b.r + HANG.wide * 0.8;
    const q = Math.sqrt(ex * ex + ey * ey + ez * ez) || 0.01;
    if (q >= far) continue;
    const more = Math.min(far - q, 0.3);
    n.x += (ex / q) * more; n.y += (ey / q) * more; n.z += (ez / q) * more;
    meets(ex / q, ey / q, ez / q);
    // One slides off to the nearer side.
    n.vx += (ex < 0 ? -1 : 1) * 5 * dt;
  }
  n.air = n.on ? 0 : s.air + dt;
  if (n.on && n.rest < 0.8) n.leaps = false;
  return n;
}
/** Rocks that stick out of the wall. "high" is their real height here, not above the ground. */
const NOSES: [number, number, number][] = [
  [-7, 62, 4.2], [9, 78, 3.6], [1, 150, 5.2], [-13, 172, 4.0], [12, 196, 4.4], [-3, 222, 3.8], [6, 286, 5.0], [-10, 306, 4.4], [15, 330, 4.2], [-2, 352, 4.8], [9, 380, 4.0], [-8, 452, 4.6], [5, 474, 5.0], [-14, 498, 4.0], [14, 505, 4.2],
];
/** How far in front of the edge the wall is so deep. */
export function wallAt(h: High, x: number, deep: number) {
  let [a, b] = [0, 190];
  for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (h(x, EDGE.z - m) > EDGE.h - deep) a = m; else b = m; }
  return EDGE.z - (a + b) / 2;
}
export const noses = (h: High): Solid[] => NOSES.map(([dx, deep, r]) => { const x = EDGE.x + dx; const z = wallAt(h, x, deep); return { x, z: z - r * 0.15, r, high: h(x, z) + r * 0.05, name: 'nose' }; });
/** Where the wall has ledges, in metres below the edge. */
export const LEDGES = [100, 238, 407, 536];

// ------------------------------------------------ stones that come down from above
export interface Falling { x: number; y: number; z: number; v: number; r: number; spin: number; gone: boolean }
/** When stones come: so deep, and so far to the side of the rover, one after the other. */
export const SHOWERS: [number, number[]][] = [[128, [0]], [205, [-3.5, 2.5]], [262, [0, 4]], [338, [1, -4.5]], [425, [0, -3, 5]], [490, [-1]]];
/** They bounce down along the wall, a little faster all the time. */
export function falls(f: Falling, h: High, dt: number): Falling {
  const v = Math.min(24, f.v + 5 * dt);
  const n = { ...f, v, spin: f.spin + v * dt * 0.5, y: f.y - v * dt };
  // Straight down, and out as far as the wall is.
  const e = 0.9;
  for (let i = 0; i < 3 && h(n.x, n.z) + f.r * 0.7 > n.y; i++) n.z -= e;
  return n;
}
/** The computer on the rope: round the rocks, slowly onto the ledges, and out of the way of whatever falls. */
export function climber(s: Hang, solids: Solid[], stones: Falling[], up: boolean, lane = EDGE.x): Ropes {
  const way = up ? 1 : -1;
  const near = solids.map(b => ({ x: b.x, r: b.r + 3.1, far: ((b.high ?? 0) - s.y) * way })).filter(b => b.far > -5 && b.far < 46);
  const come = stones.filter(f => !f.gone && f.y > s.y - 3 && f.y < s.y + 75);
  // The best way down: free of rocks, and not far to the side.
  let [to, best] = [s.x, 1e9];
  for (let i = -28; i <= 28; i++) {
    const x = EDGE.x + i;
    let c = Math.abs(x - s.x) + Math.abs(x - lane) * 0.25;
    for (const b of near) {
      const q = b.r - Math.abs(x - b.x);
      if (q > 0) c += (q * 9 + 12) * (1.3 - b.far / 46);
      // Not through a rock that is right beside one.
      if (b.far < 9 && (b.x - s.x) * (x - b.x) > 0 && Math.abs(b.x - s.x) < Math.abs(x - s.x)) c += 60;
    }
    for (const f of come) { const q = f.r + 3 - Math.abs(x - f.x); if (q > 0) c += q * 8 + 10; }
    if (c < best) { best = c; to = x; }
  }
  const deep = EDGE.h - s.y;
  const gap = to - s.x;
  const ledge = LEDGES.some(l => l - deep > -2 && l - deep < 13);
  // So much time is left until the next rock.
  const first = near.filter(b => b.far > 0 && Math.abs(b.x - s.x) < b.r).reduce((a, b) => Math.min(a, b.far - b.r), 99);
  const slow = first < Math.abs(gap) * 3.2 + 4;
  const side = clamp(gap * 0.5 - s.vx * 0.7, -1, 1);
  const v = s.vy * way;
  return { down: (slow && v > 2.2) || (!up && ledge && v > 4.4) ? 0 : up ? -1 : 1, side: Math.abs(side) < 0.15 ? 0 : side, kick: false };
}
