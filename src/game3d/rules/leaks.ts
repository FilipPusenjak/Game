// The night of the stones: where the three holes are, how hard the air blows out of them, and how one holds on until the patch sticks.
import { CELL } from './land';
import { clamp, luck, mix, smooth } from './noise';
import { middle, type Spot, type Stands } from './town';
import { heightAt, walkTo, type Air, type Floor, type Steps, type Wall, type Walker } from './walk';

/** wall: out to the side, over the ground. roof: up and away, like a slide. top: straight up, like a fountain. */
export type Kind = 'wall' | 'roof' | 'top';
type V3 = [number, number, number];
export interface Leak {
  kind: Kind;
  /** the house, by its n */
  n: number;
  x: number; y: number; z: number;
  /** where the air goes */
  d: V3;
  /** how far one feels it */
  long: number;
  /** the way up to the roof, for everybody who cannot jump that high */
  ramp: Ramp | null;
}
/** Planks that lean against a house. This is their upper end, y is how high it is, "a" is the way down, and the lower end is so far away. */
export interface Ramp { x: number; z: number; y: number; a: number; long: number }
/** How high a house is at a place, measured from the ground below its middle, and far below zero beside it. */
export type Shape = (x: number, z: number) => number;
export interface Look { shape(s: Stands): Shape; ground(x: number, z: number): number; door(n: number): { x: number; z: number }; yards: Spot[] }

// ---------- three holes, far apart, with room in front ----------

const TURNS = 16;
/** So steep is the ramp that one can still run up, and so wide that late hands hit it. */
const RISE = 0.64;
export const RAMP_WIDE = 2.6;
const TAU = Math.PI * 2;
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Somebody lives there. Nobody sleeps in a mast or under solar panels, and a stone in a greenhouse would only hit tomatoes. */
const SUITS: Record<string, number> = { home: 3, school: 1.4, clinic: 1.4, bath: 1, canteen: 0.8, powerBank: 0.4, greenhouse: 0.2, iceWorks: 0.1 };
type Found = Leak & { worth: number };

/** Every good place for a hole in this house: the best one of each kind. */
function holesIn(s: Stands, town: Stands[], look: Look): Found[] {
  const m = middle(s);
  const top = look.shape(s);
  const ground = look.ground(m.x, m.z);
  const full = [...town, ...look.yards].filter(t => t.i !== s.i || t.j !== s.j);
  const at = (a: number, r: number) => ({ x: m.x + Math.sin(a) * r, z: m.z + Math.cos(a) * r });
  /** how far one can walk that way without meeting another house */
  const room = (a: number) => {
    for (let r = 8; r < 22; r += 2) {
      const p = at(a, r);
      if (full.some(t => Math.max(Math.abs(t.i * CELL - p.x), Math.abs(t.j * CELL - p.z)) < 6.4)) return r - 8;
      if (Math.abs(look.ground(p.x, p.z) - ground) > 1.2) return r - 8;
    }
    return 14;
  };
  /** where its wall begins on that side */
  const wall = (a: number, high: number) => { for (let r = 8; r > 1.5; r -= 0.125) { const p = at(a, r); if (top(p.x, p.z) > high) return r; } return 0; };
  const door = look.door(s.n);
  const doorWay = Math.atan2(door.x - m.x, door.z - m.z);
  const base = (SUITS[s.id] ?? -9) * 4;
  const best: Partial<Record<Kind, Found>> = {};
  const offer = (l: Found) => { if (l.worth > (best[l.kind]?.worth ?? 0)) best[l.kind] = l; };
  const turns = Array.from({ length: TURNS }, (_, i) => (i / TURNS) * TAU);
  // The ramp leans on a side where there is room, away from the door and from the stream. It ends where the roof is so flat that one can stand there.
  const rampFor = (to: { x: number; z: number }, away: number | null): Ramp | null => {
    let found: Ramp | null = null;
    let most = 0;
    for (const a of turns) {
      const r = wall(a, 1);
      const space = room(a);
      if (!r || space < 2 || (away !== null && apart(a, away) < 1.3)) continue;
      const roof = (q: number) => { const p = at(a, q); return top(p.x, p.z); };
      let e = r - 0.3;
      while (e > r - 2.4 && (roof(e - 0.8) - roof(e) > 0.66 || roof(e - 0.4) - roof(e) > 0.4)) e -= 0.2;
      // Nothing of the roof may stick out of the planks.
      let high = 0;
      for (const side of [-1, 0, 1]) for (let q = e - 0.3; q <= r; q += 0.125) {
        const p = at(a, q);
        high = Math.max(high, top(p.x + Math.cos(a) * side, p.z - Math.sin(a) * side) + RISE * Math.max(0, q - e) + 0.03);
      }
      if (high < 1.8 || high > 4.9) continue;
      const end = at(a, e);
      let long = high / RISE;
      for (let k = 0; k < 6; k++) { const p = at(a, e + long); long = (high + ground + 0.05 - look.ground(p.x, p.z)) / RISE; }
      if (e + long > 8.6 + space) continue;
      const far = Math.hypot(to.x - end.x, to.z - end.z);
      let rough = 0;
      let last = high;
      for (let k = 0.25; k < far; k += 0.25) {
        const h = top(end.x + ((to.x - end.x) * k) / far, end.z + ((to.z - end.z) * k) / far);
        // Steeper than this, and boots slide down again.
        rough += (h - last > 0.27 ? 2.5 : 0) + Math.max(0, last - h - 0.7) + (h < 2 ? 1.5 : 0);
        last = h;
      }
      const worth = 16 + Math.min(8, space) * 0.5 + (apart(a, doorWay) > 0.8 ? 3 : 0) - rough - far * 0.3 - long * 0.4 + (away === null ? 0 : apart(a, away) * 0.5);
      if (worth <= most) continue;
      most = worth;
      found = { ...end, y: ground + high, a, long };
    }
    return found;
  };
  for (const a of turns) {
    const r = wall(a, 1.9);
    const d: V3 = [Math.sin(a), 0, Math.cos(a)];
    if (r > 2.6 && r < 6.4 && apart(a, doorWay) * r > 2.6 && room(a) >= 8 && Math.abs(wall(a + 0.2, 1.9) - r) < 0.9 && Math.abs(wall(a - 0.2, 1.9) - r) < 0.9) {
      const p = at(a, r);
      // Best on the side that one sees from the ship.
      offer({ kind: 'wall', n: s.n, ...p, y: ground + 1.55, d, long: 11, ramp: null, worth: base + room(a) * 0.3 - d[0] * 2 + d[2] * 1.2 });
    }
    for (const q of [2.1, 1.7, 2.5]) {
      const p = at(a, q);
      const h = top(p.x, p.z);
      const back = at(a, q - 1.3);
      const slope = Math.max(...[[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].map(([u, v]) => Math.abs(top(p.x + u, p.z + v) - h)));
      if (h < 2.4 || h > 6 || slope > 0.62 || Math.abs(top(back.x, back.z) - h) > 1.3) continue;
      const ramp = rampFor(at(a, q - 1.9), a);
      offer({ kind: 'roof', n: s.n, ...p, y: ground + h, d: [d[0] * 0.68, 0.733, d[2] * 0.68], long: 13, ramp, worth: base + 6 - slope * 6 + room(a) * 0.1 - (ramp ? 0 : 9) });
    }
  }
  for (const q of [0, 0.8, 1.4]) for (const a of q ? turns : [0]) {
    const p = at(a, q);
    const h = top(p.x, p.z);
    const bumps = Math.max(...turns.map(b => Math.abs(top(p.x + Math.sin(b) * 0.9, p.z + Math.cos(b) * 0.9) - h)));
    // A parasol or a small tower is no roof: a little further out it must still go on.
    const drop = h - Math.min(...turns.filter((_, i) => i % 2 === 0).map(b => top(p.x + Math.sin(b) * 1.9, p.z + Math.cos(b) * 1.9)));
    if (h < 2.4 || h > 7.5 || bumps > 1 || drop > 1.9) continue;
    const ramp = rampFor(p, null);
    offer({ kind: 'top', n: s.n, ...p, y: ground + h, d: [0, 1, 0], long: 15, ramp, worth: base + 6 - bumps * 5 - q - (ramp ? 0 : 9) });
  }
  return Object.values(best);
}

/** One hole in a wall, one in a roof, and one that is a fountain, in three different houses. Which ones belongs to the town, not to luck. */
export function holes(town: Stands[], look: Look): Leak[] {
  const all = town.flatMap(s => holesIn(s, town, look));
  const of = (k: Kind) => all.filter(l => l.kind === k).sort((a, b) => b.worth - a.worth).slice(0, 12);
  const far = (a: Leak, b: Leak) => Math.min(Math.hypot(a.x - b.x, a.z - b.z), 46) * 0.16;
  let best: Found[] = [];
  let most = -Infinity;
  for (const a of of('wall')) for (const b of of('roof')) for (const c of of('top')) {
    if (a.n === b.n || b.n === c.n || a.n === c.n) continue;
    const worth = a.worth + b.worth + c.worth + far(a, b) + far(b, c) + far(a, c);
    if (worth > most) { most = worth; best = [a, b, c]; }
  }
  // In a very odd town two holes may be in the same house, and that is better than none.
  if (!best.length) best = (['wall', 'roof', 'top'] as const).flatMap(k => of(k).slice(0, 1));
  return best.map(({ worth: _, ...l }) => l);
}

/** The planks as something to run up on. */
export function rampWall(r: Ramp, ground: (x: number, z: number) => number): Wall {
  const [s, c] = [Math.sin(r.a), Math.cos(r.a)];
  const [x, z] = [r.x + s * r.long * 0.5, r.z + c * r.long * 0.5];
  const base = ground(x, z);
  const top = (px: number, pz: number) => {
    const out = (px - r.x) * s + (pz - r.z) * c;
    const side = (px - r.x) * c - (pz - r.z) * s;
    return out < -0.35 || out > r.long + 0.3 || Math.abs(side) > RAMP_WIDE / 2 ? -50 : r.y - RISE * Math.max(0, out) - base;
  };
  return { x, z, r: Math.hypot(r.long / 2 + 0.3, RAMP_WIDE / 2), high: r.y - base, top, bulk: top };
}

// ---------- the push ----------

/** The middle of somebody's body is this high over their boots. */
const BELLY = 1.1;
/** How strong the stream is at a place, 0 to 1. Thin and hard near the hole, wide and soft further out. */
export function stream(l: Leak, x: number, y: number, z: number): number {
  const [dx, dy, dz] = [x - l.x, y - l.y, z - l.z];
  const s = dx * l.d[0] + dy * l.d[1] + dz * l.d[2];
  if (s < -0.9 || s > l.long) return 0;
  const r2 = Math.max(0, dx * dx + dy * dy + dz * dz - s * s);
  const wide = (l.kind === 'top' ? 0.95 : 0.7) + 0.17 * Math.max(0, s);
  return Math.exp(-r2 / (wide * wide)) * (1 - clamp(s / l.long)) ** 0.7 * smooth(-0.9, 0, s);
}
/** In metres a second. Walking against it is hopeless, and running brings one just up to the hole. */
const PUSH = 26;
const LIFT = 11;
export function airOf(all: Leak[], w: { x: number; y: number; z: number }): Air {
  const a = { lift: 0, windX: 0, windZ: 0 };
  for (const l of all) {
    const k = stream(l, w.x, w.y + BELLY, w.z);
    if (k < 0.01) continue;
    a.windX += l.d[0] * k * PUSH;
    a.windZ += l.d[2] * k * PUSH;
    a.lift += l.d[1] * k * LIFT;
  }
  return a;
}
/** Close enough to press the patch on. */
export const REACH = 2.3;
export const canReach = (l: Leak, w: { x: number; y: number; z: number }) => Math.hypot(w.x - l.x, w.z - l.z) < REACH && Math.abs(w.y + (l.kind === 'wall' ? BELLY : 0) - l.y) < 2.2;
/** Somebody has stepped or jumped into the fountain, and up they go. It is wider further up, as one sees. */
export const inFountain = (l: Leak, w: { x: number; y: number; z: number }) =>
  l.kind === 'top' && Math.hypot(w.x - l.x, w.z - l.z) < 1.6 + 0.12 * clamp(w.y - l.y, 0, 8) && w.y > l.y - 1.1 && w.y < l.y + l.long;

// ---------- holding on ----------

export interface Hold {
  /** -1 to 1: how far the stream has thrown one to the left or to the right. Beyond that one flies off. */
  lean: number;
  v: number;
  /** 0 to 1: how well the patch sticks */
  done: number;
  t: number;
  /** what the stream does just now, for the picture */
  gust: number;
  off: boolean;
}
export const grip = (): Hold => ({ lean: 0, v: 0, done: 0, t: 0, gust: 0, off: false });
/** How long it takes if one hangs quite still, and how rough it is. */
export interface Rough { long: number; gusts: number }
export const ROUGH: Record<Kind, Rough> = { wall: { long: 2.3, gusts: 1 }, roof: { long: 3, gusts: 1.15 }, top: { long: 7, gusts: 1.05 } };
/** Whoever was thrown off has an easier time the next time. */
export const easier = (r: Rough, tries: number): Rough => ({ long: r.long * 0.88 ** Math.min(tries, 4), gusts: r.gusts * 0.72 ** Math.min(tries, 5) });

/** The stream pushes to one side for nearly two seconds, and then mostly to the other: long enough to feel it and to answer. */
function gustAt(seed: number, t: number): number {
  const every = 2;
  const k = Math.floor(t / every);
  const one = (i: number) => {
    if (i < 0) return 0;
    const roll = luck(seed * 977 + i * 31);
    const side = i % 2 === (seed & 1) ? 1 : -1;
    // Mostly to and fro, now and then twice to the same side.
    return (roll() < 0.3 ? -side : side) * mix(2.2, 3, roll());
  };
  return mix(one(k), one(k + 1), smooth(0.62, 1, t / every - k));
}
/** One moment of holding on. "way" is -1 for left and 1 for right. */
export function holds(h: Hold, way: number, r: Rough, seed: number, dt: number): Hold {
  const n = { ...h };
  for (let left = dt; left > 1e-7; left -= 1 / 120) {
    const d = Math.min(left, 1 / 120);
    n.t += d;
    n.gust = gustAt(seed, n.t) * r.gusts * smooth(0.15, 0.7, n.t);
    n.v += (n.lean * 1.3 + n.gust - n.v * 2.6 + clamp(way, -1, 1) * 4.8) * d;
    n.lean += n.v * d;
    // The further off, the slower it sticks.
    n.done = Math.min(1, n.done + (d / r.long) * (1.08 - 0.5 * Math.abs(n.lean)));
    if (Math.abs(n.lean) >= 1) { n.off = true; n.lean = Math.sign(n.lean); break; }
    if (n.done >= 1) break;
  }
  return n;
}
/** Where the stream puts somebody who has let go, as a speed. Softly, and always into the open. */
export function thrown(l: Leak, lean: number): { vx: number; vy: number; vz: number } {
  const side = { x: l.d[2], z: -l.d[0] };
  if (l.kind === 'top') return { vx: lean * 3.4, vy: 1.5, vz: 2.2 };
  const k = l.kind === 'wall' ? 8.5 : 6;
  return { vx: l.d[0] * k + side.x * lean * 2.5, vy: l.kind === 'wall' ? 3.4 : 5.2, vz: l.d[2] * k + side.z * lean * 2.5 };
}
/** How high one rides on the fountain when so much of the work is done. */
export const rideHigh = (h: Hold) => 11.5 * smooth(0, 1.5, h.t) * (1 - h.done) ** 0.8;

/** Holds on by itself, like somebody whose hands are this many seconds late, and who knows only left, right and nothing. */
export function holdsOn(late = 0.12): (h: Hold) => number {
  const seen: { t: number; lean: number; v: number }[] = [];
  return h => {
    seen.push({ t: h.t, lean: h.lean, v: h.v });
    while (seen.length > 1 && seen[1].t <= h.t - late) seen.shift();
    const s = seen[0].t <= h.t - late ? seen[0] : { lean: 0, v: 0 };
    const to = s.lean + s.v * 0.35;
    return Math.abs(to) < 0.13 ? 0 : -Math.sign(to);
  };
}

// ---------- somebody who finds the holes alone ----------

/** Straight towards a place, and over whatever is in the way: a tunnel, the edge of a roof. */
export function hopTo(to: { x: number; z: number }, above: (x: number, z: number) => number, { close = 0.5, run = false, leap = false } = {}): (w: Walker) => Steps {
  let hop = 0;
  let stuck = 0;
  return w => {
    const [dx, dz] = [to.x - w.x, to.z - w.z];
    const d = Math.hypot(dx, dz);
    if (d < close) return { ahead: 0, right: 0, run: false, jump: false, cam: 0 };
    const [ex, ez] = [dx / d, dz / d];
    stuck = w.ground && w.vx * w.vx + w.vz * w.vz < 0.1 ? stuck + 1 : 0;
    const wall = stuck > 40 || [0.5, 0.8, 1.3].some(k => above(w.x + ex * Math.min(k, d), w.z + ez * Math.min(k, d)) - w.y > 0.1 + 0.66 * k);
    // A dome is easier to jump onto than to climb.
    const high = leap && d < 6.5 && !w.slips && above(to.x, to.z) - w.y > 0.8 + 0.15 * d;
    if (w.ground && hop < -6 && (wall || high)) hop = 34;
    hop -= 1;
    // In the air it goes on leaning forward, and slows down before the place.
    const pace = clamp(d / 1.6, 0.35, 1);
    return { ahead: ez * pace, right: -ex * pace, run: run && d > 5, jump: hop > 0, cam: 0 };
  };
}
/** Where one goes to reach this hole, one place after the other: never through the stream. */
export function wayTo(l: Leak, from: { x: number; z: number }): { x: number; z: number }[] {
  if (l.kind === 'wall') {
    const side = { x: l.d[2], z: -l.d[0] };
    const s = Math.sign((from.x - l.x) * side.x + (from.z - l.z) * side.z) || 1;
    return [{ x: l.x + side.x * s * 5 + l.d[0] * 3.4, z: l.z + side.z * s * 5 + l.d[2] * 3.4 }, { x: l.x + side.x * s * 1.75 + l.d[0] * 0.95, z: l.z + side.z * s * 1.75 + l.d[2] * 0.95 }];
  }
  const { ramp } = l;
  const out = (m: number) => ({ x: ramp!.x + Math.sin(ramp!.a) * m, z: ramp!.z + Math.cos(ramp!.a) * m });
  return [...(ramp ? [out(ramp.long + 1.4), out(-0.2)] : []), l.kind === 'top' ? { x: l.x, z: l.z } : { x: l.x - l.d[0] * 1.9, z: l.z - l.d[2] * 1.9 }];
}
/** Uma's way to one hole: round the houses, up over the ramp, and in from the side. Whoever gets stuck begins again from where they are. */
export function runner(l: Leak, home: { x: number; z: number }, floor: Floor): (w: Walker) => Steps {
  let t = 0;
  let plan: ((w: Walker) => Steps)[] = [];
  const above = (x: number, z: number) => heightAt(floor, x, z);
  return w => {
    // Whoever has fallen off the roof, or stands beside the ramp instead of on it, goes round to its lower end again.
    const { ramp } = l;
    const low = !!ramp && w.ground && w.y - floor.at(w.x, w.z) < 1;
    const beside = low && Math.abs((w.x - ramp.x) * Math.cos(ramp.a) - (w.z - ramp.z) * Math.sin(ramp.a)) > RAMP_WIDE / 2;
    const fell = (low && plan.length === 1) || (beside && plan.length === 2);
    if (!plan.length || fell || ++t > 60 * 20) {
      t = 0;
      const way = wayTo(l, w);
      const up = l.kind !== 'wall' && w.y - floor.at(w.x, w.z) > 2.2 && Math.hypot(w.x - home.x, w.z - home.z) < 5;
      plan = (up ? way.slice(-1) : way).map((q, i, all) => (i === 0 && all.length > 1 ? walkTo(q, floor, { close: l.ramp ? 1.3 : 0.9 }) : hopTo(q, above, { close: 0.3, leap: i === all.length - 1 })));
    }
    const s = plan[0](w);
    // Standing where one wanted to be: on to the next place. In the air one waits for the ground.
    if (!s.ahead && !s.right && plan.length > 1 && w.ground) plan.shift();
    return s;
  };
}
