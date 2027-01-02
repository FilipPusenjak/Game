// The race on the Mirror: the lane, sliding on salt, and a violet car that drove all of this eleven minutes ago.
import type { Land } from './land';
import { MIRROR } from './land';
import { clamp, mix, smooth } from './noise';

/** Corners of the lane, and how round each one is. One drives west first, past the town, and keeps mostly left. */
const CORNERS: [x: number, z: number, r: number][] = [
  [-258, 301, 50], [-258, 417, 50], [-83, 417, 16.5], [-83, 384, 16.5], [-158, 384, 40], [-188, 372, 30], [-226, 384, 21], [-226, 335, 21], [-182, 335, 40], [-152, 347, 34], [-118, 335, 34], [-78, 335, 17], [-78, 301, 17],
];
/** Half as wide as the lane, and where its soft banks of crushed salt end. */
export const HALF = 7.4;
export const BANK = 12;
/** So far out is the bank in front of the people. */
const CROWD = 10.6;
/** Farther from the lane than this, and somebody fetches the rover back. */
const LOST = 21;
export const ROUNDS = 3;
const START = { x: -128, z: 301 };

export interface Place { x: number; z: number; /** where the lane goes */ turn: number; /** how round it is there, more than 0 is to the left */ bend: number; /** how far to the left the best line runs, and how fast one can be there */ line: number; fast: number }
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** One place for every metre, beginning at the start. */
function makeLane(): Place[] {
  const raw: [number, number][] = [];
  const n = CORNERS.length;
  CORNERS.forEach(([x, z, r], i) => {
    const [px, pz] = CORNERS[(i + n - 1) % n];
    const [qx, qz] = CORNERS[(i + 1) % n];
    const [a, b] = [Math.atan2(x - px, z - pz), Math.atan2(qx - x, qz - z)];
    const by = angle(b - a);
    const cut = r * Math.tan(Math.abs(by) / 2);
    const s = Math.sign(by);
    const [fx, fz] = [x - Math.sin(a) * cut, z - Math.cos(a) * cut];
    // The middle of the round piece lies on the inner side.
    const [cx, cz] = [fx + s * Math.cos(a) * r, fz - s * Math.sin(a) * r];
    const steps = Math.max(3, Math.ceil((Math.abs(by) * r) / 0.5));
    for (let k = 0; k <= steps; k++) {
      const t = a + (by * k) / steps;
      raw.push([cx - s * Math.cos(t) * r, cz + s * Math.sin(t) * r]);
    }
  });
  const far: number[] = [0];
  for (let i = 1; i <= raw.length; i++) {
    const [a, b] = [raw[i - 1], raw[i % raw.length]];
    far.push(far[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const all = far[raw.length];
  const m = Math.round(all);
  const even = (d: number): [number, number] => {
    const w = ((d % all) + all) % all;
    let lo = 0, hi = raw.length;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (far[mid] <= w) lo = mid; else hi = mid; }
    const t = (w - far[lo]) / (far[lo + 1] - far[lo] || 1);
    const [a, b] = [raw[lo], raw[(lo + 1) % raw.length]];
    return [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  };
  let from = 0, near = Infinity;
  for (let i = 0; i < m; i++) {
    const [x, z] = even((i / m) * all);
    const d = Math.hypot(x - START.x, z - START.z);
    if (d < near) { near = d; from = (i / m) * all; }
  }
  // Nobody steers in corners of a drawing: a few metres of softness before and after every bend.
  let pts = Array.from({ length: m }, (_, i) => even(from + (i / m) * all));
  for (let k = 0; k < 14; k++) pts = pts.map((p, i) => [0, 1].map(c => p[c] * 0.5 + (pts[(i + m - 1) % m][c] + pts[(i + 1) % m][c]) * 0.25) as [number, number]);
  const turns = pts.map((_, i) => Math.atan2(pts[(i + 1) % m][0] - pts[(i + m - 1) % m][0], pts[(i + 1) % m][1] - pts[(i + m - 1) % m][1]));
  const lane: Place[] = pts.map(([x, z], i) => ({ x, z, turn: turns[i], bend: angle(turns[(i + 2) % m] - turns[(i + m - 2) % m]) / 4, line: 0, fast: 0 }));
  bestLine(lane);
  return lane;
}

/** The way with the softest bends that still fits into the lane, and how fast somebody who knows everything can go there. */
function bestLine(lane: Place[]) {
  const m = lane.length;
  const at = (i: number) => lane[((i % m) + m) % m];
  const put = (i: number): [number, number] => { const p = at(i); return [p.x + Math.cos(p.turn) * p.line, p.z - Math.sin(p.turn) * p.line]; };
  for (const step of [14, 7, 3]) for (let k = 0; k < 260; k++) {
    const next = lane.map((p, i) => {
      const [a, b, c] = [put(i - step), put(i), put(i + step)];
      const [aa, cc] = [put(i - 2 * step), put(i + 2 * step)];
      const pull = (q: 0 | 1) => (4 * (a[q] + c[q]) - aa[q] - cc[q]) / 6 - b[q];
      return clamp(p.line + (pull(0) * Math.cos(p.turn) - pull(1) * Math.sin(p.turn)) * 0.5, -HALF + 2.6, HALF - 2.6);
    });
    lane.forEach((p, i) => { p.line = next[i]; });
  }
  const v = lane.map((_, i) => {
    const [a, b, c] = [put(i - 5), put(i), put(i + 5)];
    const by = Math.abs(angle(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]))) / 5;
    return Math.min(27, Math.sqrt(23 / Math.max(by, 0.001)));
  });
  for (let k = 0; k < 2; k++) {
    for (let i = m - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % m] ** 2 + 2 * 13));
    for (let i = 0; i < m; i++) v[i] = Math.min(v[i], Math.sqrt(v[(i + m - 1) % m] ** 2 + 2 * 7));
  }
  lane.forEach((p, i) => { p.fast = v[i]; });
}
export const LANE = makeLane();
export const LENGTH = LANE.length;
/** The place so many metres after the start, also between two measured ones. */
export function laneAt(s: number): Place {
  const w = ((s % LENGTH) + LENGTH) % LENGTH;
  const i = Math.floor(w);
  const t = w - i;
  const [a, b] = [LANE[i % LENGTH], LANE[(i + 1) % LENGTH]];
  return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), turn: a.turn + angle(b.turn - a.turn) * t, bend: mix(a.bend, b.bend, t), line: mix(a.line, b.line, t), fast: mix(a.fast, b.fast, t) };
}
/** Seconds that her best needs to get so far. */
const TIMES = LANE.reduce<number[]>((all, p) => [...all, all[all.length - 1] + 1 / p.fast], [0]);
const bestTime = (s: number) => Math.floor(s / LENGTH) * TIMES[LENGTH] + TIMES[Math.floor(((s % LENGTH) + LENGTH) % LENGTH)];
/** How far along the lane somebody is who was at "was" a moment ago, and how far to its left. */
export function along(x: number, z: number, was: number, reach = 3): { s: number; off: number } {
  let s = was, best = Infinity;
  const from = Math.floor(was);
  for (let i = -reach; i <= reach; i++) {
    const p = laneAt(from + i);
    const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
    if (d < best) { best = d; s = from + i; }
  }
  const p = laneAt(s);
  const [dx, dz] = [x - p.x, z - p.z];
  return { s: s + clamp(dx * Math.sin(p.turn) + dz * Math.cos(p.turn), -1, 1), off: dx * Math.cos(p.turn) - dz * Math.sin(p.turn) };
}

// ---------- the ramp ----------

/** Where it begins, how long and how high it is. After its edge there is nothing but air. */
export const RAMP = { s: 0, long: 13, high: 1.75, wide: 6.2 };
{
  // It stands at the beginning of the long way along the south.
  const i = LANE.findIndex((p, k) => k > 150 && p.z > MIRROR.z + 50 && p.x > -201);
  RAMP.s = i;
}
const foot = laneAt(RAMP.s);
function rampAt(x: number, z: number): number {
  const [dx, dz] = [x - foot.x, z - foot.z];
  const on = dx * Math.sin(foot.turn) + dz * Math.cos(foot.turn);
  const side = Math.abs(dx * Math.cos(foot.turn) - dz * Math.sin(foot.turn));
  if (on < 0 || on > RAMP.long || side > RAMP.wide) return 0;
  const k = on / RAMP.long;
  return RAMP.high * (k * k * 0.55 + k * 0.45) * smooth(RAMP.wide, RAMP.wide - 1.1, side);
}
/** The two towers of crates at the line. */
const TOWERS = [-1, 1].map(k => { const p = laneAt(2.5); const off = k * (HALF + 3.1); return { x: p.x + Math.cos(p.turn) * off, z: p.z - Math.sin(p.turn) * off, r: 1.25, turn: 0 }; });
/** The same land, with a ramp of salt and the towers at the line on it. */
export function withRamp(land: Land): Land {
  const at = (x: number, z: number) => land.at(x, z) + rampAt(x, z);
  return {
    ...land, at, boulders: [...land.boulders, ...TOWERS],
    up: (x, z) => {
      if (Math.abs(x - foot.x) > 20 || Math.abs(z - foot.z) > 14) return land.up(x, z);
      const e = 0.5;
      const [a, b] = [(at(x - e, z) - at(x + e, z)) / (2 * e), (at(x, z - e) - at(x, z + e)) / (2 * e)];
      // At the edge itself the ground is no wall, and nobody tilts.
      const [cx, cz] = [clamp(a, -0.4, 0.4), clamp(b, -0.4, 0.4)];
      const l = Math.hypot(cx, 1, cz);
      return [cx / l, 1 / l, cz / l];
    },
  };
}

// ---------- the rover on salt ----------

export interface Hands { gas: number; /** more than 0 is to the left */ turn: number; /** Space: slides in a bend, brakes without one, and spins in the air */ hold: boolean }
export interface Racer {
  x: number; y: number; z: number;
  /** where its nose points, and where it really goes */
  nose: number; way: number;
  speed: number;
  vy: number;
  ground: boolean;
  /** seconds in the air so far */
  air: number;
  /** how far the wheels are turned by now */
  steer: number;
  /** a long slide: 1 is to the left, 0 is none */
  drift: number;
  /** seconds of sliding that count */
  charge: number;
  /** seconds of push that are left, and how good it was */
  push: number; level: number;
  /** a whole turn in the air: how much of it is done */
  spin: number;
  /** how hard it just hit something or came down */
  bump: number;
  /** metres since the first start, rounds and all, and how far to the left of the middle */
  s: number; off: number;
  /** seconds off the lane, seconds the wrong way, seconds without getting anywhere */
  lost: number; wrong: number; stuck: number;
}
const TOP = 24;
/** After so many seconds of sliding the sparks turn yellow, and then blue. */
export const SPARKS = [0.55, 1.35];
/** Seconds of push for each colour. */
const PUSH = [0, 0.75, 1.7];
const FALLS = 5.6;
const SIZE = 2.2;
export const sparks = (charge: number) => (charge >= SPARKS[1] ? 2 : charge >= SPARKS[0] ? 1 : 0);

export function newRacer(s: number, off: number, land: Land, speed = 0): Racer {
  const p = laneAt(s);
  const [x, z] = [p.x + Math.cos(p.turn) * off, p.z - Math.sin(p.turn) * off];
  return { x, z, y: land.at(x, z), nose: p.turn, way: p.turn, speed, vy: 0, ground: true, air: 0, steer: 0, drift: 0, charge: 0, push: 0, level: 0, spin: 0, bump: 0, s, off, lost: 0, wrong: 0, stuck: 0 };
}

export function race(r: Racer, h: Hands, land: Land, dt: number): Racer {
  const n = { ...r, bump: 0 };
  const rough = smooth(HALF + 0.6, BANK, Math.abs(r.off));
  const fast = clamp(r.speed / TOP);
  n.steer += (clamp(h.turn, -1, 1) - r.steer) * Math.min(1, dt * 11);
  n.push = Math.max(0, r.push - dt);
  const top = (TOP + (n.push > 0 ? 8.5 : 0)) * (1 - 0.42 * rough);
  if (r.ground) {
    const slides = r.drift !== 0;
    const brakes = h.gas < 0 && r.speed > 0.5 ? 22 : h.hold && !slides && Math.abs(h.turn) < 0.3 ? 15 : 0;
    const gas = h.gas < 0 ? (r.speed <= 0.5 ? -7 : 0) : h.gas * (n.push > 0 ? 30 : 13);
    const full = gas < 0 ? 8 : slides && n.push <= 0 ? top * 0.96 : top;
    if (gas) n.speed += gas * Math.max(r.speed > full ? 0 : -1, 1 - Math.abs(r.speed) / full) * dt + (gas > 0 && r.speed < full ? dt : 0);
    if (r.speed > full) n.speed -= Math.min(r.speed - full, (4 + rough * 16 + (r.speed - full) * 1.1) * dt);
    if (!gas && !brakes) n.speed -= Math.sign(r.speed) * Math.min(Math.abs(r.speed), 4 * dt);
    n.speed -= Math.min(r.speed, brakes * dt) * (r.speed > 0 ? 1 : 0);
    if (!slides && h.hold && Math.abs(h.turn) > 0.3 && r.speed > 9) {
      n.drift = Math.sign(h.turn);
      n.charge = 0;
    }
    if (slides && (!h.hold || r.speed < 7)) {
      // Let go: the nose comes round, and whoever slid long enough gets a push.
      const level = h.hold ? 0 : sparks(r.charge);
      n.drift = 0;
      n.charge = 0;
      if (level) { n.push = Math.max(n.push, PUSH[level]); n.level = level; n.speed = Math.max(n.speed, TOP * 0.9); }
      const swing = angle(r.nose - r.way);
      n.way += swing * 0.34;
    }
    if (n.drift) {
      // In a slide it always goes round. Steering makes the bend tighter or wider.
      const into = n.steer * n.drift;
      const by = n.drift * (into > 0 ? mix(0.82, 1.52, into) : mix(0.82, 0.16, -into)) * mix(0.75, 1, fast);
      n.way += by * dt;
      const lean = n.drift * (0.5 + 0.2 * into);
      n.nose = n.way + angle(r.nose - r.way) + angle(lean - angle(r.nose - r.way)) * Math.min(1, dt * 6.5);
      n.charge = r.charge + dt * (0.78 + 0.34 * Math.max(0, into)) * (1 - rough);
    } else {
      const grip = clamp(Math.abs(r.speed) / 6) * (r.speed < 0 ? -1 : 1);
      n.nose += n.steer * 1.5 * grip * (1 - 0.34 * fast) * dt;
      // Salt: where it goes follows where it points, but takes its time.
      n.way += angle(n.nose - n.way) * Math.min(1, dt * mix(9, 4.6, fast));
      // Whoever lets go of the keys is helped a little: the swept salt leads the wheels, and a bank pushes them back.
      const p = laneAt(r.s + 5);
      const back = angle(p.turn - Math.sign(r.off) * 0.34 * smooth(HALF - 2.5, BANK, Math.abs(r.off)) - n.nose);
      if (r.speed > 3 && Math.abs(back) < 1.2) {
        const helps = back * (1 - Math.abs(n.steer)) * 1.5 * dt;
        n.nose += helps;
        n.way += helps;
      }
    }
  } else {
    n.air = r.air + dt;
    n.nose += n.steer * 0.5 * dt;
    if (h.hold && r.air > 0.06 && !r.spin) n.spin = 0.001;
    if (r.spin && r.spin < 1) n.spin = Math.min(1, r.spin + dt / 0.95);
  }
  let dx = Math.sin(n.way) * n.speed * dt;
  let dz = Math.cos(n.way) * n.speed * dt;
  for (const b of land.boulders) {
    const [ex, ez] = [r.x + dx - b.x, r.z + dz - b.z];
    const far = b.r * 0.85 + SIZE * 0.72;
    const d = Math.hypot(ex, ez) || 0.01;
    if (d >= far) continue;
    // It bounces off and slides along, and never stands still because of a stone.
    const [ox, oz] = [ex / d, ez / d];
    dx += ox * (far - d);
    dz += oz * (far - d);
    const into = -(Math.sin(n.way) * ox + Math.cos(n.way) * oz) * n.speed;
    if (into <= 0) continue;
    const [vx, vz] = [Math.sin(n.way) * n.speed + ox * into * 1.35, Math.cos(n.way) * n.speed + oz * into * 1.35];
    n.way = Math.atan2(vx, vz);
    n.nose += angle(n.way - n.nose) * 0.6;
    n.speed = Math.max(5, Math.hypot(vx, vz) * 0.92);
    n.drift = n.charge = 0;
    n.bump = Math.max(n.bump, clamp(into / 14));
  }
  n.x = r.x + dx;
  n.z = r.z + dz;
  const h1 = land.at(n.x, n.z);
  const climbs = (h1 - land.at(r.x, r.z)) / dt;
  if (r.ground) {
    n.y = h1;
    n.vy = r.vy + (clamp(climbs, -12, 12) - r.vy) * Math.min(1, dt * 14);
    // Over the edge of the ramp. A bank is not enough for that.
    if (r.vy - climbs > 3 && r.vy > 1.6 && n.speed > 9) {
      n.ground = false;
      n.vy = Math.min(r.vy * 1.05, 6.2);
      n.y = r.y + n.vy * dt;
      n.air = 0;
      n.spin = 0;
      n.drift = n.charge = 0;
    }
  } else {
    n.vy = r.vy - FALLS * dt;
    n.y = r.y + n.vy * dt;
    if (n.y <= h1) {
      n.ground = true;
      n.y = h1;
      n.bump = Math.max(n.bump, clamp(-n.vy / 18));
      n.vy = 0;
      if (r.spin >= 1) { n.push = PUSH[2]; n.level = 2; }
      // Came down in the middle of a turn: it does not fall over, but it is embarrassing.
      else if (r.spin) n.speed *= 0.6;
      n.spin = 0;
    }
  }
  const on = along(n.x, n.z, r.s);
  n.s = on.s;
  n.off = on.off;
  const here = laneAt(n.s);
  // Where the people stand, the bank is high. Nobody gets through there, and it leads past the tower.
  const from = ((n.s + LENGTH / 2) % LENGTH + LENGTH) % LENGTH - LENGTH / 2;
  const fence = CROWD - 3.1 * smooth(17, 5, Math.abs(from - 2.5));
  if (Math.abs(from - 2) < 44 && n.off < -fence) {
    const by = Math.min(-fence - n.off, 9 * dt + Math.max(0, n.off < r.off ? r.off - n.off : 0));
    n.x += Math.cos(here.turn) * by;
    n.z -= Math.sin(here.turn) * by;
    n.off += by;
    n.way += angle(here.turn + 0.12 - n.way) * Math.min(1, dt * 7);
    n.nose += angle(here.turn + 0.12 - n.nose) * Math.min(1, dt * 4);
    n.speed -= n.speed * Math.min(1, dt * 1.1);
  }
  const goes = Math.cos(n.way - here.turn) * n.speed;
  n.lost = Math.abs(n.off) > LOST ? r.lost + dt : 0;
  n.wrong = goes < -2 ? r.wrong + dt : 0;
  n.stuck = h.gas && Math.hypot(n.x - r.x, n.z - r.z) < 2.2 * dt ? r.stuck + dt : 0;
  return n;
}
/** Back in the middle of the lane, a little further back, and already rolling. */
export const fetched = (r: Racer, land: Land): Racer => newRacer(Math.max(r.s > 3 ? 0 : -14, r.s - 6), 0, land, 11);

// ---------- Vane ----------

/** Her car. It knows only its own clock: whatever one does to it, it goes on with what it did eleven minutes ago. */
export interface Ahead {
  /** metres since the start, and how far it was pushed from its line, to the left */
  s: number; side: number; sideV: number;
  x: number; z: number; nose: number; speed: number;
  /** seconds since somebody pushed it last, and how hard that was */
  since: number; hard: number; hits: number;
  /** it swings while it wobbles */
  swing: number;
  /** how much of her pirouette before the end is done */
  ring: number;
  /** her usual pace, where 1 is her best: it follows whoever drives against her */
  form: number;
  /** the pace of the last half round, and 0 before it */
  last: number;
}
/** How long it wobbles, and until when every bend is a little wrong. */
export const WOBBLES = 4;
const RIGHTS = 20;
export function newAhead(s: number, off: number): Ahead {
  const p = laneAt(s);
  return { s, side: off - p.line, sideV: 0, x: p.x + Math.cos(p.turn) * off, z: p.z - Math.sin(p.turn) * off, nose: p.turn, speed: 0, since: 99, hard: 0, hits: 0, swing: 0, ring: 0, form: 1, last: 0 };
}
/** How many metres she would like to be in front after so many rounds. She shows herself, is overtaken, and comes back: a race in which nobody passes anybody is a procession. */
const LEADS: [rounds: number, metres: number][] = [[0, 8], [0.12, 9], [0.62, 10], [0.86, -5], [1.14, -9], [1.42, 9], [1.9, 11], [2.12, -4], [2.3, 11], [3, 11]];
function leads(rounds: number) {
  const i = LEADS.findIndex(([at]) => at > rounds);
  if (i < 1) return LEADS[i < 0 ? LEADS.length - 1 : 0][1];
  const [[a, x], [b, y]] = [LEADS[i - 1], LEADS[i]];
  return mix(x, y, (rounds - a) / (b - a));
}
/** So many rounds before the end she makes up her mind: from there to the line she drives at one pace, and waits for nobody. It is chosen so that somebody who goes on as they did so far gets there together with her. What they do with the last bends decides. */
const LAST = 0.5;
/** So many seconds later she would get there. Nobody who only holds one key down is given anything, and whoever can slide needs nothing. */
const gift = (form: number) => mix(-1.3, 0.3, smooth(0.78, 0.82, form)) - 3 * smooth(0.86, 0.97, form);
/** Seconds that she loses with her pirouette. */
const COSTS = 1.5;
/** So many metres before the end she slows down, and turns once round herself for the crowd. Eleven minutes ago there was nobody close to her. */
export const SHOWS = 58;
const RING = { before: 24, r: 3.3, time: 1.4 };

export function ahead(a: Ahead, other: Racer, dt: number, time: number): Ahead {
  const n = { ...a, since: a.since + dt };
  const p = laneAt(a.s);
  const bad = n.since < WOBBLES ? 1 - n.since / WOBBLES : 0;
  const wrong = smooth(RIGHTS, WOBBLES, n.since) * a.hard;
  const left = LENGTH * ROUNDS - a.s;
  if (left < RING.before && a.ring < 1) {
    // Once round, and back to where the ring began.
    n.ring = Math.min(1, a.ring + dt / RING.time);
    const t = n.ring * Math.PI * 2;
    const way = p.line + a.side > 0 ? -1 : 1;
    const [fwd, out] = [Math.sin(t) * RING.r, p.line + a.side + (1 - Math.cos(t)) * RING.r * way];
    n.x = p.x + Math.sin(p.turn) * fwd + Math.cos(p.turn) * out;
    n.z = p.z + Math.cos(p.turn) * fwd - Math.sin(p.turn) * out;
    n.speed = (Math.PI * 2 * RING.r) / RING.time;
    n.sideV = 0;
    n.swing = 0;
    n.nose = a.nose + angle(p.turn + way * (t + 0.75 * Math.sin(n.ring * Math.PI)) - a.nose) * Math.min(1, dt * 12);
    return n;
  }
  const shows = left < SHOWS ? mix(0.7, 0.95, clamp((left - RING.before) / (SHOWS - RING.before))) : 1;
  const lead = a.s - other.s;
  const miss = leads(a.s / LENGTH) - lead;
  const end = bestTime(LENGTH * ROUNDS);
  if (left > LENGTH * LAST) n.form = clamp(mix(1, bestTime(other.s) / Math.max(time, 1), smooth(5, 25, time)), 0.62, 1.12);
  else if (!a.last) n.last = clamp((end - bestTime(a.s)) / Math.max(5, (end - bestTime(other.s)) / a.form - COSTS + gift(a.form)), 0.6, 1.36);
  // Whoever is lost far behind is waited for. Whoever does not come at all is not, or nobody would get any supper.
  const pace = n.last || n.form + clamp(miss * 0.034, lead > 300 ? 0 : lead > 70 ? -0.34 : -0.24, bad > 0 ? 0.15 : 0.42);
  const top = Math.min(33, p.fast * (a.s < 50 ? 1.06 : pace)) * (1 - 0.3 * bad * a.hard) * (1 - 0.07 * wrong) * shows;
  n.speed = a.speed + clamp(top - a.speed, -20 * dt, (a.s < 30 ? 15 : 10) * dt);
  n.s = a.s + n.speed * dt;
  // It steers as if it were on its line. It is not, so every bend carries it outwards.
  let out = -Math.sign(p.bend) * smooth(0.008, 0.03, Math.abs(p.bend)) * wrong * 5.5;
  // When she comes from behind, she happens to have been on the other side of the lane.
  const [near, by] = [-lead, other.off - p.line - a.side];
  if (near > 2 && near < 17 && Math.abs(by) < 4.6) {
    const go = by > 0 ? -4.8 : 4.8;
    out = other.off + (Math.abs(other.off + go) > HALF - 1 ? -go : go) - p.line;
  }
  // At the start she stays on her own side until she is past. Whoever wants to push her has to mean it.
  if (a.s < 70 && lead < 8) out = 3.4 - p.line;
  n.sideV += ((out - a.side) * 3.2 - a.sideV * 2.4) * dt;
  n.side = clamp(a.side + n.sideV * dt, -9, 9);
  const q = laneAt(n.s);
  const swing = Math.sin(time * 7.5) * bad * 0.75 * a.hard;
  n.swing = swing;
  const off = clamp(q.line + n.side, -HALF - 3, HALF + 3) + Math.sin(time * 5.1) * bad * 1.3 * a.hard;
  [n.x, n.z] = [q.x + Math.cos(q.turn) * off, q.z - Math.sin(q.turn) * off];
  const goes = n.speed > 1 ? Math.atan2(n.x - a.x, n.z - a.z) : q.turn;
  // She slides through every bend, of course, and much farther than she would have to.
  const lean = clamp(laneAt(n.s + 7).bend * 15, -0.72, 0.72) * clamp(n.speed / 12);
  n.nose = a.nose + angle(goes + lean + swing - a.nose) * Math.min(1, dt * 7);
  return n;
}

/** Both cars at once: the rover gives way a little, and hers gets what it did not expect. */
export function touch(r: Racer, a: Ahead): { r: Racer; a: Ahead; hit: number } {
  const [dx, dz] = [r.x - a.x, r.z - a.z];
  const d = Math.hypot(dx, dz) || 0.01;
  const far = 4.1;
  if (d >= far || r.y > -2 + 2.4) return { r, a, hit: 0 };
  const [ux, uz] = [dx / d, dz / d];
  const p = laneAt(a.s);
  const [vx, vz] = [Math.sin(r.way) * r.speed - Math.sin(p.turn) * a.speed, Math.cos(r.way) * r.speed - Math.cos(p.turn) * a.speed];
  const into = Math.max(0, -(vx * ux + vz * uz));
  const left = -(ux * Math.cos(p.turn) - uz * Math.sin(p.turn));
  const on = -(ux * Math.sin(p.turn) + uz * Math.cos(p.turn));
  const hard = clamp(0.45 + into / 9);
  const fresh = a.since > 1.2;
  const n = { ...r, x: r.x + ux * (far - d) * 0.6, z: r.z + uz * (far - d) * 0.6 };
  if (fresh) {
    // Whoever is hit from behind is pushed on, and whoever hits from behind loses a little.
    n.speed = clamp(r.speed - on * (2 + into * 0.5), 4, 34);
    n.bump = Math.max(r.bump, 0.25 + hard * 0.4);
  }
  return {
    r: n,
    a: { ...a, side: a.side + left * (far - d) * 0.5, sideV: a.sideV + (fresh ? left * (4 + into * 0.9) : 0), s: a.s + Math.max(0, on) * (far - d) * 0.4, speed: fresh ? a.speed + on * 2 : a.speed, since: fresh ? 0 : a.since, hard: fresh ? hard : a.hard, hits: a.hits + (fresh ? 1 : 0) },
    hit: fresh ? hard : 0,
  };
}

// ---------- who drives when nobody does ----------

/** Olga: looks ahead, slides in the bends, and lets go when it is blue. "calm" is how much of it she leaves out. */
export function olga(r: Racer, calm = 0): Hands {
  const look = laneAt(r.s + 9 + Math.max(0, r.speed) * 0.42);
  const on = look.line * 0.8;
  const want = angle(Math.atan2(look.x + Math.cos(look.turn) * on - r.x, look.z - Math.sin(look.turn) * on - r.z) - r.way);
  if (!r.ground) return { gas: 1, turn: clamp(want * 2, -1, 1), hold: !calm && r.air < 0.5 };
  let round = 0;
  for (let k = 4; k <= 26; k += 2) round += laneAt(r.s + k).bend * 2;
  if (r.drift) {
    const goesOn = Math.sign(round) === r.drift && Math.abs(round) > 0.22;
    const ripe = sparks(r.charge) > 0 && Math.abs(want) < 0.16 && !goesOn;
    return { gas: 1, turn: clamp(want * 4.2 - r.drift * 0.55, -1, 1), hold: !ripe && (goesOn || want * r.drift > -0.2) };
  }
  const starts = !calm && Math.abs(round) > 0.42 && Math.abs(want) > 0.1 && Math.sign(want) === Math.sign(round) && r.speed > 12;
  return { gas: 1, turn: starts ? Math.sign(round) : clamp(want * 3.2, -1, 1), hold: starts };
}
