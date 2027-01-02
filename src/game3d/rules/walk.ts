// On foot, where everything weighs a third: quick feet, long leaps and a soft way down.
import { clamp } from './noise';

/** Something that one cannot walk through. One may stand on it, if one can jump that high. */
export interface Wall {
  x: number;
  z: number;
  /** no part of it is further from its middle */
  r: number;
  /** its highest point, measured from the ground under its middle */
  high: number;
  /** Its shape seen from above: how high it is at a place, measured from the same ground, and far below zero beside it. Without a shape it is a round block. */
  top?: (x: number, z: number) => number;
  /** the same without masts and wires, because a camera may look through those */
  bulk?: (x: number, z: number) => number;
}
/** Whatever one walks on. The land is one, a cave is another. */
export interface Floor {
  at(x: number, z: number): number;
  up(x: number, z: number): [number, number, number];
  roof?(x: number, z: number): number;
  walls: Wall[];
  /** how far one may walk from the middle */
  reach?: number;
}
export interface Walker {
  x: number; y: number; z: number;
  /** where the nose points, 0 is towards +z */
  turn: number;
  vx: number; vy: number; vz: number;
  /** false while it flies */
  ground: boolean;
  /** seconds since the feet left the ground */
  air: number;
  /** how hard it just came down, in metres a second, 0 if it did not */
  hit: number;
  /** it jumped just now */
  sprang: boolean;
  /** it is on something too steep to stand on */
  slips: boolean;
  /** seconds until the feet are sorted out again after a long fall */
  stumble: number;
  /** how far it walked in all */
  walked: number;
  /** a step up or down is quick, but should look soft: draw it this much higher than y */
  soft: number;
  /** seconds for which a press of the jump key is still remembered */
  wants: number;
  /** the jump key was down a moment ago */
  held: boolean;
  /** it has left the ground by jumping, and how long the key was held then */
  sprung: boolean;
  hold: number;
  /** how much of the jump was cut off because the key was let go early, 0 to 1 */
  cut: number;
  /** it has kicked itself off something steep, which works once until it stands again */
  kicked: boolean;
}
export interface Steps {
  /** -1 to 1, as seen from the camera */
  ahead: number;
  right: number;
  run: boolean;
  jump: boolean;
  /** where the camera looks, as an angle like "turn" */
  cam: number;
}
/** What blows: "lift" is a push upwards in m/s², felt in the air (2.6 makes a jump 8 m high, more than 3.7 lifts one off one's feet). The wind is in m/s. */
export interface Air { lift?: number; windX?: number; windZ?: number }

export const WALK = 4.5;
export const RUN = 7.5;
export const FALLS = 3.7;
/** How tall the pilot is, and how wide. */
export const TALL = 2.5;
export const BODY = 0.42;
/** So high one steps up without thinking about it. */
export const STEP = 0.46;
/** A jump from standing is 2.4 m high, and 3.1 m from a run. */
const JUMP = Math.sqrt(2 * FALLS * 2.4);
const MORE = Math.sqrt(2 * FALLS * 3.1) - JUMP;
/** Whoever holds the key this long gets the whole jump. */
const HOLD = 0.32;
/** A press just before landing counts, and so does one just after the edge. */
const EARLY = 0.15;
const LATE = 0.13;
/** Steeper than this, and one slides. */
const STEEP = 0.66;
/** Landing faster than this (from about 9 m) makes one stumble. */
export const HARD = 8.2;
const QUICK = 36;
const BRAKES = 27;
const NOTHING = -99;
/** Shapes are felt with points that lie this far apart. */
const GRID = 0.25;
const FEEL = BODY + 0.13;

// ---------- what is under the feet and in the way ----------

interface Near { w: Wall; base: number }
/** Everything that stands close to a place. */
export function around(f: Floor, x: number, z: number, far: number): Near[] {
  const all: Near[] = [];
  for (const w of f.walls) {
    const dx = x - w.x;
    const dz = z - w.z;
    const d = w.r + far;
    if (dx * dx + dz * dz < d * d) all.push({ w, base: f.at(w.x, w.z) });
  }
  return all;
}
const topOf = ({ w, base }: Near, x: number, z: number) => {
  const dx = x - w.x;
  const dz = z - w.z;
  return dx * dx + dz * dz > w.r * w.r ? NOTHING : base + (w.top ? w.top(x, z) : w.high);
};
/** How high the ground or whatever stands on it is. Nothing higher than "below" counts. */
function highest(f: Floor, near: Near[], x: number, z: number, below = Infinity): number {
  let h = f.at(x, z);
  for (const n of near) {
    const t = topOf(n, x, z);
    if (t > h && t <= below) h = t;
  }
  return h;
}
export const heightAt = (f: Floor, x: number, z: number, below = Infinity) => highest(f, around(f, x, z, 0), x, z, below);
/** How far light gets from a place in this direction (of length 1) before a wall or a hill stands in its way, at most this far. Masts and wires do not count. */
export function lightEnds(f: Floor, from: { x: number; y: number; z: number }, way: { x: number; y: number; z: number }, far: number): number {
  const near = around(f, from.x + (way.x * far) / 2, from.z + (way.z * far) / 2, far / 2);
  for (let d = 0.2; d < far; d += d < 8 ? 0.25 : 0.6) {
    const [x, y, z] = [from.x + way.x * d, from.y + way.y * d, from.z + way.z * d];
    if (f.at(x, z) > y) return d;
    for (const { w, base } of near) {
      if ((x - w.x) ** 2 + (z - w.z) ** 2 <= w.r * w.r && base + (w.bulk ?? w.top ?? (() => w.high))(x, z) > y) return d;
    }
  }
  return far;
}

/** Which way is up under the feet. On a roof it is measured, and a roof does not get steep only because it ends. */
function upAt(f: Floor, near: Near[], x: number, z: number, y: number): [number, number, number] {
  if (y - f.at(x, z) < 0.03) return f.up(x, z);
  const e = 0.3;
  const flat = (a: number, b: number) => (Math.abs(a) < Math.abs(b) ? a : b) / e;
  const at = (dx: number, dz: number) => highest(f, near, x + dx, z + dz, y + 1.2);
  const dx = flat(at(e, 0) - y, y - at(-e, 0));
  const dz = flat(at(0, e) - y, y - at(0, -e));
  const l = Math.sqrt(dx * dx + dz * dz + 1);
  return [-dx / l, 1 / l, -dz / l];
}

interface Push { x: number; z: number; deep: number }
/** Which way, and how far, one is pushed out of a wall. */
function pushOf(n: Near, x: number, z: number, y: number): Push | null {
  const { w, base } = n;
  const limit = y + STEP - base;
  if (w.high <= limit) return null;
  const dx = x - w.x;
  const dz = z - w.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (!w.top) return d >= w.r + BODY ? null : d < 1e-6 ? { x: 1, z: 0, deep: w.r + BODY } : { x: dx / d, z: dz / d, deep: w.r + BODY - d };
  let sx = 0;
  let sz = 0;
  let close = FEEL;
  const from = (v: number) => Math.ceil((v - FEEL) / GRID - 0.5);
  const to = (v: number) => Math.floor((v + FEEL) / GRID - 0.5);
  for (let i = from(dx); i <= to(dx); i++) for (let j = from(dz); j <= to(dz); j++) {
    const ex = dx - (i + 0.5) * GRID;
    const ez = dz - (j + 0.5) * GRID;
    const e = Math.sqrt(ex * ex + ez * ez);
    if (e >= FEEL || w.top(x - ex, z - ez) <= limit) continue;
    close = Math.min(close, e);
    const k = (FEEL - e) * (FEEL - e) / (e + 0.001);
    sx += ex * k;
    sz += ez * k;
  }
  if (close === FEEL) return null;
  const l = Math.sqrt(sx * sx + sz * sz);
  return l < 1e-5 ? { x: dx / (d + 0.001), z: dz / (d + 0.001), deep: FEEL - close } : { x: sx / l, z: sz / l, deep: FEEL - close };
}
/** Somewhere in the middle of something, and not beside or on top of it. */
const inside = (f: Floor, near: Near[], x: number, z: number, y: number) => near.some(n => topOf(n, x, z) > y + STEP);
const blocked = (f: Floor, near: Near[], x: number, z: number, y: number) =>
  near.some(n => pushOf(n, x, z, y) !== null) || (!!f.roof && f.roof(x, z) - highest(f, near, x, z, y + STEP) < TALL);

/** The nearest place where there is room to stand. */
export function roomNear(f: Floor, x: number, z: number): { x: number; z: number } {
  for (let r = 0; r < 24; r += 0.5) for (let i = 0; i < (r ? 20 : 1); i++) {
    const a = i * 0.31416;
    const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
    if (!blocked(f, around(f, px, pz, 1), px, pz, f.at(px, pz)) && f.up(px, pz)[1] > STEEP) return { x: px, z: pz };
  }
  return { x, z };
}

// ---------- moving ----------

/** Somebody who stands here, or as near as there is room. */
export function newWalker(x: number, z: number, turn: number, floor: Floor): Walker {
  const p = roomNear(floor, x, z);
  return {
    x: p.x, y: floor.at(p.x, p.z), z: p.z, turn, vx: 0, vy: 0, vz: 0, ground: true, air: 0, hit: 0, sprang: false, slips: false, stumble: 0, walked: 0,
    soft: 0, wants: 0, held: false, sprung: false, hold: 0, cut: 0, kicked: false,
  };
}
export const noSteps = (cam = 0): Steps => ({ ahead: 0, right: 0, run: false, jump: false, cam });

/** One moment on foot. Long moments are cut into small ones, so that a jump is the same on every computer. */
export function walk(w: Walker, s: Steps, floor: Floor, dt: number, air: Air = {}): Walker {
  const n = { ...w, hit: 0, sprang: false };
  const near = around(floor, n.x, n.z, 2);
  // Something was put down right on top of one, or one begins inside something.
  if (inside(floor, near, n.x, n.z, n.y)) {
    const p = roomNear(floor, n.x, n.z);
    n.x = p.x;
    n.z = p.z;
    n.y = floor.at(p.x, p.z);
    n.vx = n.vy = n.vz = n.soft = 0;
    n.ground = true;
  }
  if (s.jump && !n.held) n.wants = EARLY;
  n.held = s.jump;
  const parts = Math.max(1, Math.ceil(dt * 120 - 1e-6));
  for (let i = 0; i < parts; i++) moment(n, s, floor, near, dt / parts, air);
  return n;
}

function moment(w: Walker, s: Steps, f: Floor, near: Near[], dt: number, { lift = 0, windX = 0, windZ = 0 }: Air) {
  const [sin, cos] = [Math.sin(s.cam), Math.cos(s.cam)];
  let dx = sin * s.ahead - cos * s.right;
  let dz = cos * s.ahead + sin * s.right;
  const much = Math.sqrt(dx * dx + dz * dz);
  if (much > 1) { dx /= much; dz /= much; }
  const goes = much > 0.05;
  w.stumble = Math.max(0, w.stumble - dt);
  w.soft *= Math.exp(-13 * dt);

  const up = w.ground ? upAt(f, near, w.x, w.z, w.y) : null;
  w.slips = !!up && up[1] < STEEP;
  if (up && !w.slips) {
    w.kicked = false;
    // Uphill is a little slower, downhill a little quicker.
    const climb = clamp(-(dx * up[0] + dz * up[2]) / up[1], -0.35, 1);
    const top = (s.run ? RUN : WALK) * (1 - 0.42 * climb) * (w.stumble > 0 ? 0.3 : 1);
    const ex = dx * top + windX * 0.3 - w.vx;
    const ez = dz * top + windZ * 0.3 - w.vz;
    const e = Math.sqrt(ex * ex + ez * ez);
    const k = e < 1e-9 ? 0 : Math.min(1, ((goes ? QUICK : BRAKES) * (w.stumble > 0 ? 0.45 : 1) * dt) / e);
    w.vx += ex * k;
    w.vz += ez * k;
  } else if (up) {
    // Too steep: down it goes, and the feet only steer a little to the side.
    const l = Math.sqrt(up[0] * up[0] + up[2] * up[2]);
    const against = Math.min(0, (dx * up[0] + dz * up[2]) / l) / l;
    w.vx += (up[0] * up[1] * 11 + (dx - up[0] * against) * 5) * dt;
    w.vz += (up[2] * up[1] * 11 + (dz - up[2] * against) * 5) * dt;
    const into = (w.vx * up[0] + w.vz * up[2]) / l;
    if (into < 0) {
      const k = (1 - Math.exp(-14 * dt)) * into / l;
      w.vx -= up[0] * k;
      w.vz -= up[2] * k;
    }
    const v = Math.sqrt(w.vx * w.vx + w.vz * w.vz);
    if (v > 9) { w.vx *= 9 / v; w.vz *= 9 / v; }
  } else {
    const v = Math.sqrt(w.vx * w.vx + w.vz * w.vz);
    if (goes) {
      // In the air one can only lean, but whoever is fast stays fast.
      const top = Math.max(v, s.run ? RUN * 0.8 : WALK);
      const ex = dx * top - w.vx;
      const ez = dz * top - w.vz;
      const e = Math.sqrt(ex * ex + ez * ez);
      const k = e < 1e-9 ? 0 : Math.min(1, ((dx * w.vx + dz * w.vz < 0 ? 9 : 6) * dt) / e);
      w.vx += ex * k;
      w.vz += ez * k;
    } else {
      const k = Math.exp(-0.25 * dt);
      w.vx *= k;
      w.vz *= k;
    }
    if (windX || windZ) {
      const k = 1 - Math.exp(-0.6 * dt);
      w.vx += (windX - w.vx) * k;
      w.vz += (windZ - w.vz) * k;
    }
  }
  if (goes) {
    const want = Math.atan2(dx, dz) - w.turn;
    w.turn += Math.atan2(Math.sin(want), Math.cos(want)) * (1 - Math.exp(-(w.ground ? 13 : 5) * dt));
  }

  // Jumping
  w.wants = Math.max(0, w.wants - dt);
  if (w.wants > 0 && (w.ground || (!w.sprung && w.air < LATE)) && !(w.slips && w.kicked) && w.stumble < 0.35) {
    const v = Math.sqrt(w.vx * w.vx + w.vz * w.vz);
    const fast = clamp((v - WALK) / (RUN - WALK));
    w.vy = JUMP + MORE * fast + clamp(w.vy, 0, 3) * 0.8;
    w.vx *= 1 + 0.13 * fast;
    w.vz *= 1 + 0.13 * fast;
    if (up && w.slips) { w.vx += up[0] * 3; w.vz += up[2] * 3; w.kicked = true; }
    w.ground = w.slips = false;
    w.sprung = w.sprang = true;
    w.wants = w.air = w.hold = w.cut = 0;
  }
  // A stream that is stronger than one's weight takes one along.
  if (w.ground && lift > FALLS) { w.ground = w.slips = false; w.vy = 0.5; w.air = 0; w.sprung = true; w.cut = 0; w.hold = HOLD; }

  const old = { x: w.x, y: w.y, z: w.z };
  w.x += w.vx * dt;
  w.z += w.vz * dt;
  const reach = f.reach ?? 430;
  w.x = clamp(w.x, -reach, reach);
  w.z = clamp(w.z, -reach, reach);
  for (let i = 0; i < 4; i++) {
    let free = true;
    for (const n of near) {
      const p = pushOf(n, w.x, w.z, w.y);
      if (!p) continue;
      free = false;
      const far = Math.min(p.deep + 1e-4, 0.07);
      w.x += p.x * far;
      w.z += p.z * far;
      const into = w.vx * p.x + w.vz * p.z;
      if (into < 0) { w.vx -= p.x * into; w.vz -= p.z * into; }
    }
    if (free) break;
  }
  if (inside(f, near, w.x, w.z, w.y)) { w.x = old.x; w.z = old.z; w.vx = w.vz = 0; }
  if (f.roof && f.roof(w.x, w.z) - Math.max(w.y - STEP, highest(f, near, w.x, w.z, w.y + STEP)) < TALL - 0.02 && !tight(f, near, old)) {
    // Too low to get in there: along the wall, or not at all.
    const fits = (x: number, z: number) => f.roof!(x, z) - Math.max(w.y - STEP, highest(f, near, x, z, w.y + STEP)) >= TALL - 0.02;
    if (fits(w.x, old.z)) { w.z = old.z; w.vz = 0; } else if (fits(old.x, w.z)) { w.x = old.x; w.vx = 0; } else { w.x = old.x; w.z = old.z; w.vx = w.vz = 0; }
  }

  const h = highest(f, near, w.x, w.z, w.y + STEP);
  const went = Math.sqrt((w.x - old.x) * (w.x - old.x) + (w.z - old.z) * (w.z - old.z));
  if (w.ground) {
    const rise = h - old.y;
    // It keeps its feet on the ground downhill, and leaves it where the ground ends.
    if (rise < -(0.02 + went * 1.5)) {
      if (rise < -STEP || w.y - f.at(w.x, w.z) > 1) {
        w.ground = w.slips = false;
        w.sprung = false;
        w.air = w.cut = w.hold = 0;
        w.vy = clamp(w.vy, -2, 3);
      } else {
        w.y = h;
        w.soft -= rise;
        w.vy = 0;
      }
    } else {
      w.y = h;
      // A step is taken at once and only looks soft. A slope is simply followed.
      if (rise > 0.02 + went * 1.5) { w.soft -= rise; w.vy = 0; } else w.vy += (rise / dt - w.vy) * (1 - Math.exp(-20 * dt));
      w.walked += went;
    }
  }
  if (!w.ground) {
    w.air += dt;
    if (w.sprung && w.hold < HOLD) {
      if (w.held) w.hold += dt;
      else { w.cut = lift > 0.5 ? 0 : 1 - w.hold / HOLD; w.hold = HOLD; }
    }
    const g = FALLS - lift + (w.vy > 0 ? w.cut * FALLS * 2.2 : 0);
    w.y += w.vy * dt - 0.5 * g * dt * dt;
    w.vy = clamp(w.vy - g * dt, -20, 30);
    if (f.roof) {
      const c = f.roof(w.x, w.z) - TALL;
      if (w.y > c && c > h - 0.5) { w.y = Math.max(c, h); w.vy = Math.min(w.vy, 0); }
    }
    if (w.y <= h) land(w, f, near, h);
  }
}
const tight = (f: Floor, near: Near[], p: { x: number; y: number; z: number }) => f.roof!(p.x, p.z) - Math.max(p.y - STEP, highest(f, near, p.x, p.z, p.y + STEP)) < TALL - 0.02;

function land(w: Walker, f: Floor, near: Near[], h: number) {
  const up = upAt(f, near, w.x, w.z, h);
  const into = w.vx * up[0] + w.vy * up[1] + w.vz * up[2];
  w.soft += clamp(w.y - h, -STEP, 0);
  w.y = h;
  // It only brushes past.
  if (into > 0 && w.vy > 0.5) return;
  const hard = Math.max(0, -into);
  w.hit = Math.max(w.hit, hard);
  w.ground = true;
  w.sprung = false;
  w.air = 0;
  w.slips = up[1] < STEEP;
  // Downhill a part of the fall turns into speed. On something steep all of it does.
  const k = hard * (w.slips ? 1 : 0.35);
  w.vx += up[0] * k;
  w.vz += up[2] * k;
  w.vy = 0;
  if (hard > HARD) w.stumble = 0.75;
}

// ---------- somebody who finds the way alone ----------

type Place = { x: number; z: number };
/** Walks to a place by itself, round whatever stands in the way, or over it where there is no other way. It stops when it is as near as "close". */
export function walkTo(to: Place, floor: Floor, { close = 1.2, run = true } = {}): (w: Walker) => Steps {
  let way: Place[] | null = null;
  let last = { x: 0, z: 0, calls: 0 };
  let hop = 0;
  return w => {
    const left = Math.hypot(to.x - w.x, to.z - w.z);
    if (left < close) return noSteps();
    way ??= findWay(floor, w, to);
    while (way.length > 1 && Math.hypot(way[0].x - w.x, way[0].z - w.z) < 0.8) way.shift();
    const p = way[0] ?? to;
    const [dx, dz] = [p.x - w.x, p.z - w.z];
    const d = Math.hypot(dx, dz) || 1;
    // Something low lies in the way.
    const ahead = (m: number) => heightAt(floor, w.x + (dx / d) * m, w.z + (dz / d) * m) - w.y > STEP;
    if (w.ground && hop <= 0 && (ahead(0.9) || (w.vx * w.vx + w.vz * w.vz > 9 && ahead(1.8)))) hop = 30;
    // Whoever does not get on looks for another way.
    if (++last.calls > 90) {
      if (Math.hypot(w.x - last.x, w.z - last.z) < 0.5) { way = null; hop = 30; }
      last = { x: w.x, z: w.z, calls: 0 };
    }
    hop -= 1;
    const pace = left < close + 1 ? 0.6 : 1;
    return { ahead: (dz / d) * pace, right: (-dx / d) * pace, run: run && left > 9, jump: hop > 0, cam: 0 };
  };
}

/** Free ground costs 1 for each metre, and something that one can jump over costs more. 0: no way. */
const FREE = 1;
const OVER = 7;
/** A way to a place, as a list of corners. If one cannot get there, it ends as near as possible. */
export function findWay(f: Floor, from: Place, to: Place): Place[] {
  const far = Math.hypot(to.x - from.x, to.z - from.z);
  const size = Math.max(1, far / 80);
  const edge = Math.min(40, 18 + far * 0.2);
  const [x0, z0] = [Math.min(from.x, to.x) - edge, Math.min(from.z, to.z) - edge];
  const nx = Math.ceil((Math.abs(to.x - from.x) + edge * 2) / size) + 1;
  const nz = Math.ceil((Math.abs(to.z - from.z) + edge * 2) / size) + 1;
  const place = (k: number) => ({ x: x0 + (k % nx) * size, z: z0 + Math.floor(k / nx) * size });
  const price = (x: number, z: number) => {
    const g = f.at(x, z);
    const near = around(f, x, z, 1);
    if (f.up(x, z)[1] < STEEP + 0.02) return 0;
    if (!near.length && !f.roof) return FREE;
    if (!blocked(f, near, x, z, g)) return FREE;
    return !f.roof && highest(f, near, x, z) - g < 2.35 && !blocked(f, near, x, z, g + 2.3) ? OVER : 0;
  };
  const known = new Int8Array(nx * nz).fill(-1);
  const priceOf = (k: number) => {
    if (known[k] < 0) { const p = place(k); known[k] = price(p.x, p.z); }
    return known[k];
  };
  const cell = (p: Place) => Math.round((p.z - z0) / size) * nx + Math.round((p.x - x0) / size);
  const guess = (k: number) => { const p = place(k); return Math.hypot(p.x - to.x, p.z - to.z); };
  const start = cell(from);
  const cost = new Float32Array(nx * nz).fill(Infinity);
  const before = new Int32Array(nx * nz).fill(-1);
  const done = new Uint8Array(nx * nz);
  const heap = new Heap();
  heap.push(guess(start), start);
  cost[start] = 0;
  let best = start;
  while (heap.size) {
    const k = heap.pop();
    if (done[k]) continue;
    done[k] = 1;
    if (guess(k) < guess(best)) best = k;
    if (guess(k) < size) break;
    const [i, j] = [k % nx, Math.floor(k / nx)];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if ((!a && !b) || i + a < 0 || j + b < 0 || i + a >= nx || j + b >= nz) continue;
      const q = (j + b) * nx + i + a;
      if (done[q] || !priceOf(q)) continue;
      const slant = a !== 0 && b !== 0;
      if (slant && (!priceOf(j * nx + i + a) || !priceOf((j + b) * nx + i))) continue;
      const c = cost[k] + (slant ? 1.414 : 1) * size * priceOf(q);
      if (c >= cost[q]) continue;
      cost[q] = c;
      before[q] = k;
      heap.push(c + guess(q), q);
    }
  }
  const way: Place[] = [];
  for (let k = best; k >= 0 && k !== start; k = before[k]) way.unshift(place(k));
  if (guess(best) < size * 1.5) way.push({ x: to.x, z: to.z });
  // Corners that one can see past are left out.
  const sees = (a: Place, b: Place) => {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    for (let t = 0.5; t < d; t += 0.5) if (price(a.x + ((b.x - a.x) * t) / d, a.z + ((b.z - a.z) * t) / d) !== FREE) return false;
    return true;
  };
  const short: Place[] = [];
  let here: Place = from;
  for (let i = 0; i < way.length; ) {
    let j = i;
    for (let step = 8; step >= 1; step = Math.floor(step / 2)) while (j + step < way.length && sees(here, way[j + step])) j += step;
    short.push(way[j]);
    here = way[j];
    i = j + 1;
  }
  return short;
}

/** Gives back the smallest first. */
class Heap {
  private all: [number, number][] = [];
  get size() { return this.all.length; }
  private swap(i: number, j: number) { [this.all[i], this.all[j]] = [this.all[j], this.all[i]]; }
  push(value: number, k: number) {
    const a = this.all;
    for (let i = a.push([value, k]) - 1; i > 0; ) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      this.swap(p, i);
      i = p;
    }
  }
  pop(): number {
    const a = this.all;
    const first = a[0];
    const end = a.pop()!;
    if (a.length) {
      a[0] = end;
      for (let i = 0; ; ) {
        let m = i;
        for (const c of [i * 2 + 1, i * 2 + 2]) if (c < a.length && a[c][0] < a[m][0]) m = c;
        if (m === i) break;
        this.swap(m, i);
        i = m;
      }
    }
    return first[1];
  }
}
