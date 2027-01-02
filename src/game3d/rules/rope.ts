// A heavy thing on a rope behind the rover. It slides over the sand, has a will of its own, and sometimes overtakes.
import type { Land } from './land';
import { LIMIT } from './land';
import { BACK, drive, type Extra, type Feet, type Rover } from './drive';
import { clamp, noise } from './noise';

export interface Load {
  id: string;
  x: number;
  /** its lowest point */
  y: number;
  z: number;
  vx: number; vy: number; vz: number;
  /** where the side with its hook points */
  turn: number;
  /** how big it is, from the middle */
  r: number;
  /** how many rovers it weighs */
  mass: number;
  /** how well it holds on to the ground. It slides down whatever is steeper than this */
  grip: number;
  /** false while it flies */
  ground: boolean;
  /** how hard it just hit something, 0 if it did not */
  bump?: number;
  /** something else that it hit: a rock, the ground, the rover */
  hit?: 'rock' | 'ground' | 'rover';
}
/** What one can tow. */
export const LOADS: Record<string, { r: number; mass: number; grip: number }> = {
  nose: { r: 2, mass: 1.6, grip: 0.17 },
  iron: { r: 1.5, mass: 2.3, grip: 0.19 },
  ice: { r: 1.6, mass: 1.3, grip: 0.08 },
  piano: { r: 1.7, mass: 0.8, grip: 0.2 },
  hens: { r: 1.3, mass: 0.4, grip: 0.28 },
  statue: { r: 1.5, mass: 1.5, grip: 0.18 },
};
export const newLoad = (id: string, x: number, z: number, land: Land, turn = 0): Load =>
  ({ id, x, y: land.at(x, z), z, vx: 0, vy: 0, vz: 0, turn, ...(LOADS[id] ?? LOADS.iron), ground: true });

/** From the back of the rover to the load, when the rope just begins to pull. */
export const LONG = 9;
/** From how far one can hook it. */
export const REACH = 7;
const SPRING = 24;
const DAMP = 3.2;
/** Stretched by more than this, the hook slips off. */
const TOO_LONG = 3.6;
/** Seconds of pulling for nothing, until the hook slips off. */
const PATIENCE = 5;
/** When it is too steep, the wheels dig in and a winch takes the rope in, down to this length. It is slow, but it gets there. */
const SHORT = 3.6;
const WINCH = { after: 0.5, speed: 3, force: 34 };
const FALLS = 9;
/** What stands inside something else is pushed out by this much at a time, so that nothing ever leaps. */
const SOFT = 0.3;
/** With something on the rope, the rover drives in a low gear. */
const GEAR = 0.29;

export interface Rope {
  /** how hard it pulls. 0 when it hangs, about 1 when it pulls something over flat sand, 3 is a jerk */
  tight: number;
  /** metres between its ends, as a part of its whole length */
  out: number;
  /** how long it is now, without the load itself */
  long: number;
  /** the winch takes it in */
  winds: boolean;
  /** seconds of pulling without getting anywhere */
  stuck: number;
  /** the load is in front of the rover */
  ahead: boolean;
}
export const newRope = (): Rope => ({ tight: 0, out: 0, long: LONG, winds: false, stuck: 0, ahead: false });

/** Where the rope is fixed to the rover. */
export const hookOf = (r: Rover) => ({ x: r.x - Math.sin(r.turn) * BACK, z: r.z - Math.cos(r.turn) * BACK });

/** Whether it could be hooked from here. "front" means: turn round first, the hook is at the back. */
export function reach(r: Rover, l: Load): 'yes' | 'front' | 'no' {
  const h = hookOf(r);
  const far = Math.sqrt((l.x - h.x) * (l.x - h.x) + (l.z - h.z) * (l.z - h.z)) - l.r;
  const mid = Math.sqrt((l.x - r.x) * (l.x - r.x) + (l.z - r.z) * (l.z - r.z)) || 1;
  if (Math.min(far, mid - l.r) > REACH || Math.abs(r.speed) > 9 || !r.ground) return 'no';
  const ahead = ((l.x - r.x) * Math.sin(r.turn) + (l.z - r.z) * Math.cos(r.turn)) / mid;
  return far < REACH && ahead < 0.45 ? 'yes' : 'front';
}

const ripple = (x: number, z: number) => noise(x * 0.16, z * 0.16, 21) > 0.68;
/** One moment in the life of a heavy thing, pulled by a force or by nothing. */
export function slide(l: Load, land: Land, dt: number, fx = 0, fy = 0, fz = 0): Load {
  const n: Load = { ...l, bump: 0 };
  n.vx += (fx / l.mass) * dt;
  n.vy += (fy / l.mass - FALLS) * dt;
  n.vz += (fz / l.mass) * dt;
  // Nothing on this planet slides faster than this.
  const fast = Math.sqrt(n.vx * n.vx + n.vz * n.vz);
  if (fast > 32) { n.vx *= 32 / fast; n.vz *= 32 / fast; }
  n.x = clamp(l.x + n.vx * dt, -LIMIT, LIMIT);
  n.z = clamp(l.z + n.vz * dt, -LIMIT, LIMIT);
  for (const b of land.boulders) {
    const ex = n.x - b.x;
    const ez = n.z - b.z;
    const far = b.r * 0.85 + l.r * 0.8;
    const d2 = ex * ex + ez * ez;
    if (d2 >= far * far || n.y > land.at(b.x, b.z) + b.r * 0.9) continue;
    const d = Math.sqrt(d2) || 0.01;
    const out = Math.min(far - d, SOFT);
    n.x += (ex / d) * out;
    n.z += (ez / d) * out;
    const into = -(n.vx * ex + n.vz * ez) / d;
    if (into <= 0) continue;
    n.vx += ((ex / d) * into) * 1.2;
    n.vz += ((ez / d) * into) * 1.2;
    if (into > 1.2) { n.bump = clamp(into / 12); n.hit = 'rock'; }
  }
  const h = land.at(n.x, n.z);
  n.y = l.y + n.vy * dt;
  // It stays on the ground unless the ground falls away quickly.
  const touches = n.y <= h || (l.ground && n.y - h < 0.025);
  n.ground = touches;
  if (touches) {
    n.y = h;
    const [ux, uy, uz] = land.up(n.x, n.z);
    const into = -(n.vx * ux + n.vy * uy + n.vz * uz);
    if (into > 0) { n.vx += ux * into; n.vy += uy * into; n.vz += uz * into; }
    if (!l.ground && into > 2.4) { n.bump = Math.max(n.bump!, clamp(into / 14)); n.hit = 'ground'; }
    // The harder the ground pushes back, the harder it brakes. Once it is fast it skims over the sand.
    const v = Math.sqrt(n.vx * n.vx + n.vy * n.vy + n.vz * n.vz);
    const holds = l.grip * (1 - 0.5 * clamp(v / 9));
    const less = Math.min(v, holds * Math.max(into, FALLS * uy * dt) + 0.006 * v * v * dt);
    // Hard ripples in the sand make it hop when it is quick, and light things hop higher.
    if (v > 5 && ripple(n.x, n.z) && !ripple(l.x, l.z)) n.vy += Math.min(3, (v * 0.3) / (0.6 + 0.4 * l.mass));
    if (v > 0) { n.vx -= (n.vx / v) * less; n.vy -= (n.vy / v) * less; n.vz -= (n.vz / v) * less; }
  }
  return n;
}

/** The rover and a load never stand in the same place. Both get a knock. */
function knock(r: Rover, l: Load): number {
  if (Math.abs(r.y - l.y) > 2.4) return 0;
  const sx = Math.sin(r.turn);
  const sz = Math.cos(r.turn);
  // The rover is as long as two circles with a belt round them.
  const along = clamp((l.x - r.x) * sx + (l.z - r.z) * sz, -1.3, 1.3);
  let ex = l.x - r.x - sx * along;
  let ez = l.z - r.z - sz * along;
  let d = Math.sqrt(ex * ex + ez * ez);
  const far = 1.75 + l.r * 0.85;
  if (d >= far) return 0;
  if (d < 0.01) { ex = -sz; ez = sx; d = 1; }
  ex /= d;
  ez /= d;
  const out = Math.min(far - d, SOFT);
  l.x += ex * out;
  l.z += ez * out;
  const vx = sx * r.speed - sz * r.slide;
  const vz = sz * r.speed + sx * r.slide;
  const into = (vx - l.vx) * ex + (vz - l.vz) * ez;
  if (into <= 0) return 0;
  const push = (into * 1.15) / (1 + 1 / l.mass);
  l.vx += (ex * push) / l.mass;
  l.vz += (ez * push) / l.mass;
  r.speed -= push * (ex * sx + ez * sz);
  r.slide -= push * (-ex * sz + ez * sx) * 0.6;
  return into;
}

/** One moment for the rover and everything heavy that lies about. Only the load "on" hangs on the rope. */
export function haul(r: Rover, feet: Feet, loads: Load[], on: Load | null, rope: Rope, land: Land, dt: number, storm = 0, time = 0, extra: Extra = {}): { r: Rover; loads: Load[]; on: Load | null; rope: Rope } {
  let n = r;
  const next = { ...rope };
  const pull = { x: 0, y: 0, z: 0 };
  let off = false;
  if (on) {
    const h = hookOf(r);
    const dx = on.x - h.x;
    const dy = on.y - r.y;
    const dz = on.z - h.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.01;
    const gas = feet.gas > 0.4 && !feet.brake;
    next.winds = gas && !rope.ahead && (rope.winds ? rope.long > SHORT : rope.stuck > WINCH.after && rope.long > SHORT + 1.5);
    if (next.winds) next.long = Math.max(SHORT, rope.long - WINCH.speed * dt);
    const own = on.r * 0.8;
    const more = d - next.long - own;
    const sx = Math.sin(r.turn);
    const sz = Math.cos(r.turn);
    const apart = ((on.vx - sx * r.speed + sz * r.slide) * dx + (on.vz - sz * r.speed - sx * r.slide) * dz + (on.vy - r.vy) * dy) / d;
    // A rope can pull, but it cannot push.
    let force = more > 0 ? clamp(SPRING * more + DAMP * apart, 0, next.winds ? WINCH.force : 60) : 0;
    if (!next.winds && rope.long < LONG) {
      // It is let out again just so that the load stays where it is, and by itself while everything rolls.
      const holds = on.mass * 3.3;
      const out = force > holds ? Math.min(6 * dt, (force - holds) / SPRING) : 0;
      next.long = Math.min(LONG, rope.long + Math.max(out, Math.abs(r.speed) > 2.5 ? dt : 0));
      if (out > 0) force = holds;
    }
    pull.x = (force * dx) / d;
    pull.y = (force * dy) / d;
    pull.z = (force * dz) / d;
    next.tight = force / 6;
    next.out = d / (LONG + own);
    next.ahead = (on.x - r.x) * sx + (on.z - r.z) * sz > 1;
    off = more > TOO_LONG;
    n = next.winds
      ? drive({ ...r, speed: 0, slide: 0 }, { gas: 0, turn: 0, brake: true }, land, dt, storm, time, extra)
      : drive(r, feet, land, dt, storm, time, { ...extra, gear: GEAR * (extra.gear ?? 1), pull });
  } else n = drive(r, feet, land, dt, storm, time, extra);
  let held: Load | null = null;
  const all = loads.map(l => {
    const mine = l === on;
    // What lies still and is left alone needs no sums.
    const near = Math.abs(l.x - n.x) < 9 && Math.abs(l.z - n.z) < 9;
    if (!mine && !near && l.ground && l.vx * l.vx + l.vz * l.vz < 0.0004) return l.bump ? { ...l, bump: 0 } : l;
    const m = mine ? slide(l, land, dt, -pull.x, -pull.y, -pull.z) : slide(l, land, dt);
    const into = knock(n, m);
    m.y = Math.max(m.y, land.at(m.x, m.z));
    if (into > 1) {
      m.bump = Math.max(m.bump ?? 0, clamp(into / 11));
      m.hit = 'rover';
      n.bump = Math.max(n.bump, clamp(into / 16));
    }
    if (mine) {
      // The side with the hook turns to whoever pulls.
      const want = Math.atan2(pull.x, pull.z) + Math.PI - m.turn;
      const swing = Math.atan2(Math.sin(want), Math.cos(want));
      if (next.tight > 0.05) m.turn += swing * Math.min(1, dt * Math.min(5, 1 + next.tight * 2));
      held = m;
    }
    return m;
  });
  if (on && held) {
    // Nobody gets anywhere: after a while the hook gives way, before anybody despairs.
    const moved = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z));
    const still = next.tight > 0.3 && moved(n, r) < 0.6 * dt && moved(held, on) < 0.6 * dt;
    next.stuck = still ? rope.stuck + dt : Math.max(0, rope.stuck - dt * 2);
    off ||= next.stuck > PATIENCE;
  }
  return { r: n, loads: all, on: off ? null : held, rope: off ? newRope() : next };
}
