// An open pot of soup on the roof of a rover. The soup is a weight on a soft spring: it stays behind when the rover starts,
// runs ahead when it brakes, leans out in every bend, and jumps over every stone. Whoever drives softly brings a full pot.
import type { Feet } from './drive';
import { clamp } from './noise';
import type { Way } from './way';

export interface Soup {
  /** 0 to 1 */
  full: number;
  /** how far the soup leans: to the side and forward. 1 reaches the edge of a pot that is half full */
  x: number; z: number;
  vx: number; vz: number;
  /** how hard it has just been pushed up by a bump */
  up: number; vu: number;
  /** how much has gone over the edge just now */
  spilt: number;
  hot: number;
}
/** What the rover does to it: the push to the side, forward and up, in metres a second, every second. */
export interface Push { side: number; ahead: number; up: number }

export const newSoup = (full = 1): Soup => ({ full, x: 0, z: 0, vx: 0, vz: 0, up: 0, vu: 0, spilt: 0, hot: 1 });
const SPRING = 30;
const SLOW = 2.1;
/** How much of a push arrives in the soup. */
const TAKES = 2.5;
/** How far it may lean before it goes over. A pot that is not so full any more forgives more. */
export const edge = (full: number) => 0.7 + (1 - full) * 0.9;

export function slosh(s: Soup, p: Push, dt: number): Soup {
  const n = { ...s, spilt: 0 };
  const limit = (a: number, most: number) => Math.max(-most, Math.min(most, a));
  n.vx += (-SPRING * n.x - SLOW * n.vx - limit(p.side, 14) * TAKES) * dt;
  n.vz += (-SPRING * n.z - SLOW * n.vz - limit(p.ahead, 14) * TAKES) * dt;
  n.vu += (-70 * n.up - 6 * n.vu + limit(p.up, 60) * 2.6) * dt;
  n.x += n.vx * dt; n.z += n.vz * dt; n.up += n.vu * dt;
  const lean = Math.sqrt(n.x * n.x + n.z * n.z) + Math.max(0, n.up) * 0.75;
  const over = lean - edge(n.full);
  if (over > 0 && n.full > 0) {
    // The last of it lies deep down, and hardly finds the way out.
    n.spilt = Math.min(n.full, (over * 0.5 + over * over * 0.7) * clamp(0.06 + n.full * 1.6) * dt);
    n.full -= n.spilt;
    // What has gone over no longer pushes.
    const k = 1 - clamp(over * 3 * dt);
    n.vx *= k; n.vz *= k; n.vu *= k;
  }
  n.hot = Math.max(0, n.hot - dt / 260);
  return n;
}
/** How they will talk about it. */
export const judge = (full: number) => (full >= 0.65 ? 'full' : full >= 0.3 ? 'half' : 'empty');

/** How the rover has just been moving, with the smallest shakes taken out. */
export interface Ride { x: number; y: number; z: number }
const SOFT = 11;
/** What the last step of the rover has done to a pot on its roof. */
export function pushed(ride: Ride, from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number; turn: number }, dt: number): { ride: Ride; push: Push } {
  const k = Math.min(1, SOFT * dt);
  const d = { x: ((to.x - from.x) / dt - ride.x) * k, y: ((to.y - from.y) / dt - ride.y) * k, z: ((to.z - from.z) / dt - ride.z) * k };
  const s = Math.sin(to.turn);
  const c = Math.cos(to.turn);
  return { ride: { x: ride.x + d.x, y: ride.y + d.y, z: ride.z + d.z }, push: { ahead: (d.x * s + d.z * c) / dt, side: (d.x * c - d.z * s) / dt, up: d.y / dt } };
}

/** With a pot on the roof nobody stamps on the pedals: every key works softly, and lets go softly. */
export function gently(was: Feet, want: Feet, dt: number): Feet {
  const to = (a: number, b: number, rate: number) => a + clamp(b - a, -rate * dt, rate * dt);
  return { gas: to(was.gas, want.gas, want.gas === 0 ? 1.7 : 0.8), turn: to(was.turn, want.turn * 0.5, 1.5), brake: want.brake };
}

// ---------- the long way to the hill, with the cook's ladles on both sides ----------

/** Past the whole town, through the gap in the rim, between the stone tables and up the hill. Its corners are rubbed off. */
export const ROAD: Way = (() => {
  let way: Way = [[-58, 96], [-44, 94], [6, 91], [34, 112], [38, 168], [66, 222], [78, 266], [104, 304], [146, 324], [200, 320], [238, 300], [262, 262], [300, 268], [325, 252]];
  for (let n = 0; n < 3; n++) way = way.flatMap(([x, z], i): Way => {
    const next = way[i + 1];
    const cut = (k: number): [number, number] => [x + (next[0] - x) * k, z + (next[1] - z) * k];
    return !next ? [[x, z]] : i === 0 ? [[x, z], cut(0.75)] : i === way.length - 2 ? [cut(0.25)] : [cut(0.25), cut(0.75)];
  });
  return way;
})();
const METRES = ROAD.slice(1).reduce((l, [x, z], i) => [...l, l[i] + Math.sqrt((x - ROAD[i][0]) * (x - ROAD[i][0]) + (z - ROAD[i][1]) * (z - ROAD[i][1]))], [0]);
export const LONG = METRES[METRES.length - 1];
/** So many metres after its beginning, and a little to the left of it. "turn" is where the road goes. */
export function roadAt(metres: number, left = 0): { x: number; z: number; turn: number } {
  let i = 0;
  while (i < ROAD.length - 2 && METRES[i + 1] < metres) i++;
  const [[ax, az], [bx, bz]] = [ROAD[i], ROAD[i + 1]];
  const l = METRES[i + 1] - METRES[i];
  const k = (metres - METRES[i]) / l;
  return { x: ax + (bx - ax) * k + ((bz - az) / l) * left, z: az + (bz - az) * k - ((bx - ax) / l) * left, turn: Math.atan2(bx - ax, bz - az) };
}
/** How far along the road somebody is, and how far beside it. */
export function onRoad(x: number, z: number): { at: number; off: number } {
  let best = { at: 0, off: Infinity };
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [[ax, az], [bx, bz]] = [ROAD[i], ROAD[i + 1]];
    const l = METRES[i + 1] - METRES[i];
    const k = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l));
    const [ex, ez] = [x - ax - (bx - ax) * k, z - az - (bz - az) * k];
    const off = Math.sqrt(ex * ex + ez * ez);
    if (off < best.off) best = { at: METRES[i] + l * k, off };
  }
  return best;
}

/** Where the hens cross, and where Uma has put down planks: one every so many metres. */
export const HENS = 144;
export const PLANKS = { from: 220, to: 250, each: 1.6 };
/** The planks knock from below, and harder the faster one is. */
export function rattle(s: Soup, was: number, at: number, speed: number): Soup {
  const on = (m: number) => Math.floor(clamp(m, PLANKS.from, PLANKS.to) / PLANKS.each);
  const hits = Math.abs(on(at) - on(was));
  return hits ? { ...s, vu: s.vu + hits * Math.min(18, Math.abs(speed)) * 0.3 } : s;
}
